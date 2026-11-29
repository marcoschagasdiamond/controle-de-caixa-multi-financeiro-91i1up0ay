import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { formatCurrency, formatDateBR } from '@/lib/formatters'
import type {
  Financeiro,
  PastaRelatorio,
  RelatorioSalvo,
  RelatorioSnapshotLinha,
} from '@/types/financeiro'

// ===== Relatórios =====
// Área de relatórios salvos em PASTAS. Cada relatório é:
// - "vivo": guarda só os FILTROS — ao abrir, navega para Lançamentos com os
//   filtros aplicados (dados sempre atuais).
// - "congelado": guarda o SNAPSHOT do dia (linhas + totais) e nunca muda.

type LinhaRel = RelatorioSnapshotLinha

const nomesFinanceiros = (ids: string[], financeiros: Financeiro[]) => {
  const nomes = ids
    .map((id) => financeiros.find((f) => f.id === id)?.nome)
    .filter(Boolean) as string[]
  return nomes.length ? nomes.join(', ') : 'Todas as empresas'
}

// Resumo de uma linha do relatório (vivo ou congelado) para o cartão
function resumoDoRelatorio(
  r: RelatorioSalvo,
  financeiros: Financeiro[],
): {
  modo: string
  filtros: string
  totais?: { creditos: number; debitos: number; saldo: number }
  nLinhas?: number
} {
  const partes: string[] = []
  if (r.filtro_data_inicio || r.filtro_data_fim) {
    partes.push(
      `Período: ${r.filtro_data_inicio ? formatDateBR(r.filtro_data_inicio) : '…'} a ${
        r.filtro_data_fim ? formatDateBR(r.filtro_data_fim) : '…'
      }`,
    )
  }
  if (r.filtro_tipo !== 'todos') partes.push(r.filtro_tipo === 'credito' ? 'Créditos' : 'Débitos')
  if (r.filtro_status !== 'todos')
    partes.push(r.filtro_status === 'realizado' ? 'Realizados' : 'Previstos')
  if (r.termo) partes.push(`Busca: "${r.termo}"`)
  const idsFinanceiros = r.financeiro_id ? [r.financeiro_id] : []
  partes.push(nomesFinanceiros(idsFinanceiros, financeiros))
  return {
    modo: r.modo === 'congelado' ? 'Congelado' : 'Vivo',
    filtros: partes.join(' · '),
    totais:
      r.modo === 'congelado'
        ? {
            creditos: Number(r.total_creditos) || 0,
            debitos: Number(r.total_debitos) || 0,
            saldo: Number(r.total_saldo) || 0,
          }
        : undefined,
    nLinhas: r.modo === 'congelado' ? (r.snapshot?.linhas.length ?? 0) : undefined,
  }
}

export default function RelatoriosPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [pastas, setPastas] = useState<PastaRelatorio[]>([])
  const [relatorios, setRelatorios] = useState<RelatorioSalvo[]>([])
  const [financeiros, setFinanceiros] = useState<Financeiro[]>([])
  const [loading, setLoading] = useState(true)

  // Pasta aberta (null = grade de pastas)
  const [pastaAberta, setPastaAberta] = useState<PastaRelatorio | null>(null)

  // Diálogos
  const [novaPastaOpen, setNovaPastaOpen] = useState(false)
  const [nomeNovaPasta, setNomeNovaPasta] = useState('')
  const [renomearPasta, setRenomearPasta] = useState<PastaRelatorio | null>(null)
  const [nomeRenomear, setNomeRenomear] = useState('')
  const [excluirPasta, setExcluirPasta] = useState<PastaRelatorio | null>(null)
  const [novoRelatorio, setNovoRelatorio] = useState<{ modo: 'vivo' | 'congelado' } | null>(null)
  const [nomeNovoRelatorio, setNomeNovoRelatorio] = useState('')
  const [relatorioRenomear, setRelatorioRenomear] = useState<RelatorioSalvo | null>(null)
  const [nomeRelRenomear, setNomeRelRenomear] = useState('')
  const [relatorioExcluir, setRelatorioExcluir] = useState<RelatorioSalvo | null>(null)
  const [relatorioAbrir, setRelatorioAbrir] = useState<RelatorioSalvo | null>(null)
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      const [p, r, f] = await Promise.all([
        supabase.from('relatorios_pastas').select('*').order('nome'),
        supabase.from('relatorios_salvos').select('*').order('created_at', { ascending: false }),
        supabase.from('financeiros').select('id, nome, tipo, cor'),
      ])
      if (p.error) throw p.error
      if (r.error) throw r.error
      if (f.error) throw f.error
      setPastas((p.data as PastaRelatorio[]) || [])
      // snapshot chega do banco como Json — converte via unknown para o tipo
      setRelatorios((r.data as unknown as RelatorioSalvo[]) || [])
      setFinanceiros((f.data as Financeiro[]) || [])
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao carregar relatórios',
        description: err.message,
      })
    } finally {
      setLoading(false)
    }
  }, [user, toast])

  useEffect(() => {
    carregar()
  }, [carregar])

  const relatoriosDaPasta = useMemo(
    () => (pastaAberta ? relatorios.filter((r) => r.pasta_id === pastaAberta.id) : []),
    [pastaAberta, relatorios],
  )

  // ===== Ações =====
  const criarPasta = async () => {
    const nome = nomeNovaPasta.trim()
    if (!nome || !user) return
    setSalvando(true)
    try {
      const { data, error } = await supabase
        .from('relatorios_pastas')
        .insert({ nome, user_id: user.id })
        .select()
        .single()
      if (error) throw error
      setPastas((prev) =>
        [...prev, data as PastaRelatorio].sort((a, b) => a.nome.localeCompare(b.nome)),
      )
      setNovaPastaOpen(false)
      setNomeNovaPasta('')
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao criar pasta', description: err.message })
    } finally {
      setSalvando(false)
    }
  }

  const renomearPastaFn = async () => {
    if (!renomearPasta) return
    const nome = nomeRenomear.trim()
    if (!nome) return
    setSalvando(true)
    try {
      const { error } = await supabase
        .from('relatorios_pastas')
        .update({ nome })
        .eq('id', renomearPasta.id)
      if (error) throw error
      setPastas((prev) =>
        prev
          .map((p) => (p.id === renomearPasta.id ? { ...p, nome } : p))
          .sort((a, b) => a.nome.localeCompare(b.nome)),
      )
      if (pastaAberta?.id === renomearPasta.id) setPastaAberta({ ...pastaAberta, nome })
      setRenomearPasta(null)
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao renomear pasta', description: err.message })
    } finally {
      setSalvando(false)
    }
  }

  const excluirPastaFn = async () => {
    if (!excluirPasta) return
    setSalvando(true)
    try {
      const { error } = await supabase.from('relatorios_pastas').delete().eq('id', excluirPasta.id)
      if (error) throw error
      setPastas((prev) => prev.filter((p) => p.id !== excluirPasta.id))
      setRelatorios((prev) => prev.filter((r) => r.pasta_id !== excluirPasta.id))
      if (pastaAberta?.id === excluirPasta.id) setPastaAberta(null)
      setExcluirPasta(null)
      toast({ title: 'Pasta excluída', description: 'Relatórios da pasta também foram removidos.' })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao excluir pasta', description: err.message })
    } finally {
      setSalvando(false)
    }
  }

  const criarRelatorio = async () => {
    if (!novoRelatorio || !pastaAberta) return
    const nome = nomeNovoRelatorio.trim()
    if (!nome || !user) return
    setSalvando(true)
    try {
      // NOVO: cria com filtros vazios; os filtros reais são gravados pelo
      // botão "Salvar nos Relatórios" dos Lançamentos (com dados completos).
      const { data, error } = await supabase
        .from('relatorios_salvos')
        .insert({
          pasta_id: pastaAberta.id,
          nome,
          modo: novoRelatorio.modo,
          termo: '',
          filtro_tipo: 'todos',
          filtro_status: 'todos',
          user_id: user.id,
        })
        .select()
        .single()
      if (error) throw error
      // snapshot chega do banco como Json — converte via unknown
      setRelatorios((prev) => [data as unknown as RelatorioSalvo, ...prev])
      setNovoRelatorio(null)
      setNomeNovoRelatorio('')
      toast({
        title: 'Relatório criado',
        description:
          novoRelatorio.modo === 'vivo'
            ? 'Vivo: abra-o para ver os dados atuais da busca.'
            : 'Congelado: snapshot vazio — gere-o nos Lançamentos para gravar os dados do dia.',
      })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao criar relatório', description: err.message })
    } finally {
      setSalvando(false)
    }
  }

  const renomearRelatorioFn = async () => {
    if (!relatorioRenomear) return
    const nome = nomeRelRenomear.trim()
    if (!nome) return
    setSalvando(true)
    try {
      const { error } = await supabase
        .from('relatorios_salvos')
        .update({ nome })
        .eq('id', relatorioRenomear.id)
      if (error) throw error
      setRelatorios((prev) => prev.map((r) => (r.id === relatorioRenomear.id ? { ...r, nome } : r)))
      setRelatorioRenomear(null)
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao renomear', description: err.message })
    } finally {
      setSalvando(false)
    }
  }

  const excluirRelatorioFn = async () => {
    if (!relatorioExcluir) return
    setSalvando(true)
    try {
      const { error } = await supabase
        .from('relatorios_salvos')
        .delete()
        .eq('id', relatorioExcluir.id)
      if (error) throw error
      setRelatorios((prev) => prev.filter((r) => r.id !== relatorioExcluir.id))
      setRelatorioExcluir(null)
      toast({ title: 'Relatório excluído' })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao excluir', description: err.message })
    } finally {
      setSalvando(false)
    }
  }

  const abrirRelatorio = (r: RelatorioSalvo) => {
    if (r.modo === 'vivo') {
      navigate('/lancamentos', {
        state: {
          abrirRelatorio: {
            termo: r.termo || '',
            financeiroId: r.financeiro_id || '',
            tipo: r.filtro_tipo || 'todos',
            status: r.filtro_status || 'todos',
            // A coluna real é filtro_conta (texto; 'todas' ou o id da conta)
            contaId: r.filtro_conta || 'todas',
            dataInicio: r.filtro_data_inicio || '',
            dataFim: r.filtro_data_fim || '',
          },
        },
      })
    } else {
      setRelatorioAbrir(r)
    }
  }

  // ===== Render =====
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-gray-400">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[#00D68F]" />
      </div>
    )
  }

  // ---- Visão da pasta aberta ----
  if (pastaAberta) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPastaAberta(null)}
              className="text-gray-400 hover:text-white hover:bg-[#1E2633] mb-1 -ml-2"
            >
              ← Pastas
            </Button>
            <h1 className="text-2xl font-bold text-white tracking-tight">{pastaAberta.nome}</h1>
            <p className="text-sm text-gray-400">
              {relatoriosDaPasta.length} relatório(s) — vivos refeitos com dados atuais; congelados
              guardam o snapshot do dia.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                setNovoRelatorio({ modo: 'vivo' })
                setNomeNovoRelatorio('')
              }}
              className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-bold"
            >
              Novo relatório vivo
            </Button>
            <Button
              onClick={() => {
                setNovoRelatorio({ modo: 'congelado' })
                setNomeNovoRelatorio('')
              }}
              className="bg-[#141A22] hover:bg-[#1E2633] text-white border border-[#232B36]"
            >
              Novo congelado
            </Button>
          </div>
        </div>

        {relatoriosDaPasta.length === 0 ? (
          <Card className="bg-[#141A22] border-[#232B36]">
            <CardContent className="py-12 text-center text-gray-400">
              <p className="text-2xl mb-2">📄</p>
              <p className="font-medium text-white">Nenhum relatório nesta pasta</p>
              <p className="text-sm mt-1">
                Crie um relatório vivo (refaz a busca ao abrir) ou congelado (snapshot fixo).
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {relatoriosDaPasta.map((r) => {
              const resumo = resumoDoRelatorio(r, financeiros)
              return (
                <Card
                  key={r.id}
                  className="bg-[#141A22] border-[#232B36] hover:border-[#00D68F]/40 transition-colors"
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{r.nome}</p>
                        <Badge
                          className={
                            r.modo === 'congelado'
                              ? 'bg-[#00D68F]/15 text-[#00D68F] border border-[#00D68F]/30 mt-1'
                              : 'bg-blue-500/15 text-blue-400 border border-blue-500/30 mt-1'
                          }
                        >
                          {resumo.modo}
                        </Badge>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Renomear relatório ${r.nome}`}
                          className="h-8 w-8 text-gray-400 hover:text-white"
                          onClick={() => {
                            setRelatorioRenomear(r)
                            setNomeRelRenomear(r.nome)
                          }}
                        >
                          ✎
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Excluir relatório ${r.nome}`}
                          className="h-8 w-8 text-gray-400 hover:text-[#FF5C5C]"
                          onClick={() => setRelatorioExcluir(r)}
                        >
                          🗑
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 line-clamp-2">{resumo.filtros}</p>
                    {resumo.totais && (
                      <div className="text-xs space-y-0.5 text-gray-300">
                        <div>
                          Créditos:{' '}
                          <span className="text-[#00D68F]">
                            {formatCurrency(resumo.totais.creditos)}
                          </span>
                        </div>
                        <div>
                          Débitos:{' '}
                          <span className="text-[#FF5C5C]">
                            {formatCurrency(resumo.totais.debitos)}
                          </span>
                        </div>
                        <div>
                          Saldo:{' '}
                          <span
                            className={
                              resumo.totais.saldo >= 0 ? 'text-[#00D68F]' : 'text-[#FF5C5C]'
                            }
                          >
                            {formatCurrency(resumo.totais.saldo)}
                          </span>
                        </div>
                        <div className="text-gray-500">
                          {resumo.nLinhas} lançamento(s) no snapshot
                        </div>
                      </div>
                    )}
                    <Button
                      onClick={() => abrirRelatorio(r)}
                      className="w-full bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-bold"
                    >
                      {r.modo === 'vivo' ? 'Abrir com dados atuais' : 'Ver snapshot'}
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {/* Diálogo: novo relatório */}
        <Dialog
          open={!!novoRelatorio}
          onOpenChange={(o) => {
            if (!o) setNovoRelatorio(null)
          }}
        >
          <DialogContent className="bg-[#141A22] border-[#232B36] text-white">
            <DialogHeader>
              <DialogTitle>
                {novoRelatorio?.modo === 'congelado'
                  ? 'Novo relatório congelado'
                  : 'Novo relatório vivo'}
              </DialogTitle>
              <DialogDescription className="text-gray-400">
                {novoRelatorio?.modo === 'congelado'
                  ? 'Crie vazio e gere o snapshot nos Lançamentos com os filtros aplicados (botão "Salvar nos Relatórios").'
                  : 'Abra este relatório para refazer a busca salva com os dados atuais.'}
              </DialogDescription>
            </DialogHeader>
            <div>
              <label htmlFor="nome-relatorio" className="text-sm text-gray-300 mb-1 block">
                Nome do relatório
              </label>
              <Input
                id="nome-relatorio"
                value={nomeNovoRelatorio}
                onChange={(e) => setNomeNovoRelatorio(e.target.value)}
                placeholder="Ex.: Manutenção frota — 1º semestre"
                className="bg-[#0B0F14] border-[#232B36] text-white"
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setNovoRelatorio(null)}
                className="border-[#232B36]"
              >
                Cancelar
              </Button>
              <Button
                onClick={criarRelatorio}
                disabled={salvando || !nomeNovoRelatorio.trim()}
                className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-bold"
              >
                {salvando ? 'Salvando…' : 'Criar'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Diálogo: renomear relatório */}
        <Dialog
          open={!!relatorioRenomear}
          onOpenChange={(o) => {
            if (!o) setRelatorioRenomear(null)
          }}
        >
          <DialogContent className="bg-[#141A22] border-[#232B36] text-white">
            <DialogHeader>
              <DialogTitle>Renomear relatório</DialogTitle>
            </DialogHeader>
            <div>
              <label htmlFor="renomear-rel" className="text-sm text-gray-300 mb-1 block">
                Novo nome
              </label>
              <Input
                id="renomear-rel"
                value={nomeRelRenomear}
                onChange={(e) => setNomeRelRenomear(e.target.value)}
                className="bg-[#0B0F14] border-[#232B36] text-white"
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setRelatorioRenomear(null)}
                className="border-[#232B36]"
              >
                Cancelar
              </Button>
              <Button
                onClick={renomearRelatorioFn}
                disabled={salvando || !nomeRelRenomear.trim()}
                className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-bold"
              >
                Salvar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* AlertDialog: excluir relatório */}
        <AlertDialog
          open={!!relatorioExcluir}
          onOpenChange={(o) => !o && setRelatorioExcluir(null)}
        >
          <AlertDialogContent className="bg-[#141A22] border-[#232B36] text-white">
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir relatório?</AlertDialogTitle>
              <AlertDialogDescription className="text-gray-400">
                "{relatorioExcluir?.nome}" será removido definitivamente
                {relatorioExcluir?.modo === 'congelado' ? ', junto com o snapshot gravado.' : '.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent text-gray-300 border border-[#232B36] hover:bg-[#1E2633]">
                Cancelar
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={excluirRelatorioFn}
                className="bg-[#FF5C5C] hover:bg-[#e04a4a] text-white font-bold"
              >
                Excluir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Dialog: snapshot de relatório congelado */}
        <Dialog
          open={!!relatorioAbrir}
          onOpenChange={(o) => {
            if (!o) setRelatorioAbrir(null)
          }}
        >
          <DialogContent className="bg-[#141A22] border-[#232B36] text-white max-w-4xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{relatorioAbrir?.nome}</DialogTitle>
              <DialogDescription className="text-gray-400">
                Snapshot congelado — não muda com lançamentos novos.{' '}
                {relatorioAbrir?.snapshot?.gerado_em
                  ? ` · Gerado em ${formatDateBR(relatorioAbrir.snapshot.gerado_em.slice(0, 10))}`
                  : ''}
              </DialogDescription>
            </DialogHeader>
            {(() => {
              const r = relatorioAbrir
              if (!r) return null
              const linhas: LinhaRel[] = r.snapshot?.linhas || []
              const creditos = Number(r.total_creditos) || 0
              const debitos = Number(r.total_debitos) || 0
              const saldo = Number(r.total_saldo) || 0
              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="bg-[#0B0F14] rounded-lg p-3 border border-[#232B36]">
                      <p className="text-xs text-gray-400">Créditos (realizados)</p>
                      <p className="text-[#00D68F] font-bold">{formatCurrency(creditos)}</p>
                    </div>
                    <div className="bg-[#0B0F14] rounded-lg p-3 border border-[#232B36]">
                      <p className="text-xs text-gray-400">Débitos (realizados)</p>
                      <p className="text-[#FF5C5C] font-bold">{formatCurrency(debitos)}</p>
                    </div>
                    <div className="bg-[#0B0F14] rounded-lg p-3 border border-[#232B36]">
                      <p className="text-xs text-gray-400">Saldo</p>
                      <p
                        className={`font-bold ${saldo >= 0 ? 'text-[#00D68F]' : 'text-[#FF5C5C]'}`}
                      >
                        {formatCurrency(saldo)}
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto border border-[#232B36] rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-[#0B0F14]">
                        <tr className="text-left text-xs text-gray-400 uppercase">
                          <th className="px-3 py-2">Data</th>
                          <th className="px-3 py-2">Descrição</th>
                          <th className="px-3 py-2">Tipo</th>
                          <th className="px-3 py-2 text-right">Valor</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Contraparte</th>
                        </tr>
                      </thead>
                      <tbody>
                        {linhas.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-3 py-6 text-center text-gray-500">
                              Snapshot vazio — gere-o nos Lançamentos para gravar os dados do dia.
                            </td>
                          </tr>
                        ) : (
                          linhas.map((l, i) => (
                            <tr key={i} className="border-t border-[#232B36]/60">
                              <td className="px-3 py-2 whitespace-nowrap">
                                {formatDateBR(l.data)}
                              </td>
                              <td className="px-3 py-2">{l.descricao}</td>
                              <td className="px-3 py-2">
                                {l.tipo === 'credito' ? 'Crédito' : 'Débito'}
                              </td>
                              <td
                                className={`px-3 py-2 text-right whitespace-nowrap ${
                                  l.tipo === 'credito' ? 'text-[#00D68F]' : 'text-[#FF5C5C]'
                                }`}
                              >
                                {formatCurrency(l.valor)}
                              </td>
                              <td className="px-3 py-2">
                                {l.status === 'realizado' ? 'Realizado' : 'Previsto'}
                              </td>
                              <td className="px-3 py-2">{l.contraparte}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            })()}
          </DialogContent>
        </Dialog>
      </div>
    )
  }

  // ---- Visão de pastas ----
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Relatórios</h1>
          <p className="text-sm text-gray-400">
            Pastas de relatórios salvos — vivos (refazem a busca com dados atuais) e congelados
            (snapshot do dia, nunca muda).
          </p>
        </div>
        <Button
          onClick={() => {
            setNomeNovaPasta('')
            setNovaPastaOpen(true)
          }}
          className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-bold"
        >
          + Nova pasta
        </Button>
      </div>

      {pastas.length === 0 ? (
        <Card className="bg-[#141A22] border-[#232B36]">
          <CardContent className="py-16 text-center text-gray-400">
            <p className="text-4xl mb-3">📂</p>
            <p className="font-medium text-white">Nenhuma pasta ainda</p>
            <p className="text-sm mt-1 max-w-md mx-auto">
              Crie pastas como "Frota" ou "Manutenção 2026" e salve relatórios dentro delas — nos
              Lançamentos, use "Gerar relatório" e depois "Salvar nos Relatórios".
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {pastas.map((p) => {
            const total = relatorios.filter((r) => r.pasta_id === p.id)
            const vivos = total.filter((r) => r.modo === 'vivo').length
            const congelados = total.length - vivos
            return (
              <Card
                key={p.id}
                className="bg-[#141A22] border-[#232B36] hover:border-[#00D68F]/40 transition-colors"
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label={`Abrir pasta ${p.nome}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        setPastaAberta(p)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setPastaAberta(p)
                      }}
                      className="min-w-0 flex-1"
                    >
                      <p className="text-2xl mb-1">📁</p>
                      <p className="font-semibold text-white truncate">{p.nome}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        {total.length} relatório(s) — {vivos} vivo(s), {congelados} congelado(s)
                      </p>
                    </div>
                    <div
                      role="presentation"
                      className="flex gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Renomear pasta ${p.nome}`}
                        className="h-8 w-8 text-gray-400 hover:text-white"
                        onClick={() => {
                          setRenomearPasta(p)
                          setNomeRenomear(p.nome)
                        }}
                      >
                        ✎
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Excluir pasta ${p.nome}`}
                        className="h-8 w-8 text-gray-400 hover:text-[#FF5C5C]"
                        onClick={() => setExcluirPasta(p)}
                      >
                        🗑
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Diálogo: nova pasta */}
      <Dialog
        open={novaPastaOpen}
        onOpenChange={(o) => {
          if (!o) setNovaPastaOpen(false)
        }}
      >
        <DialogContent className="bg-[#141A22] border-[#232B36] text-white">
          <DialogHeader>
            <DialogTitle>Nova pasta de relatórios</DialogTitle>
            <DialogDescription className="text-gray-400">
              Ex.: "Frota", "Manutenção 2026".
            </DialogDescription>
          </DialogHeader>
          <div>
            <label htmlFor="nome-pasta" className="text-sm text-gray-300 mb-1 block">
              Nome da pasta
            </label>
            <Input
              id="nome-pasta"
              value={nomeNovaPasta}
              onChange={(e) => setNomeNovaPasta(e.target.value)}
              placeholder="Ex.: Frota"
              className="bg-[#0B0F14] border-[#232B36] text-white"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setNovaPastaOpen(false)}
              className="border-[#232B36]"
            >
              Cancelar
            </Button>
            <Button
              onClick={criarPasta}
              disabled={salvando || !nomeNovaPasta.trim()}
              className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-bold"
            >
              {salvando ? 'Criando…' : 'Criar pasta'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo: renomear pasta */}
      <Dialog
        open={!!renomearPasta}
        onOpenChange={(o) => {
          if (!o) setRenomearPasta(null)
        }}
      >
        <DialogContent className="bg-[#141A22] border-[#232B36] text-white">
          <DialogHeader>
            <DialogTitle>Renomear pasta</DialogTitle>
          </DialogHeader>
          <div>
            <label htmlFor="renomear-pasta" className="text-sm text-gray-300 mb-1 block">
              Novo nome
            </label>
            <Input
              id="renomear-pasta"
              value={nomeRenomear}
              onChange={(e) => setNomeRenomear(e.target.value)}
              className="bg-[#0B0F14] border-[#232B36] text-white"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRenomearPasta(null)}
              className="border-[#232B36]"
            >
              Cancelar
            </Button>
            <Button
              onClick={renomearPastaFn}
              disabled={salvando || !nomeRenomear.trim()}
              className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-bold"
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AlertDialog: excluir pasta */}
      <AlertDialog open={!!excluirPasta} onOpenChange={(o) => !o && setExcluirPasta(null)}>
        <AlertDialogContent className="bg-[#141A22] border-[#232B36] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pasta "{excluirPasta?.nome}"?</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              Todos os relatórios dentro dela (vivos e congelados) serão excluídos junto. Os
              lançamentos não são afetados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-transparent text-gray-300 border border-[#232B36] hover:bg-[#1E2633]">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={excluirPastaFn}
              className="bg-[#FF5C5C] hover:bg-[#e04a4a] text-white font-bold"
            >
              Excluir pasta
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
