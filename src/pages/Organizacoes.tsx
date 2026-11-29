import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useRevalidacaoPeriodica } from '@/hooks/use-revalidacao-periodica'
import { formatCurrency } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import {
  Building2,
  Users,
  Landmark,
  Calendar,
  Search,
  RefreshCw,
  ShieldCheck,
  Info,
} from 'lucide-react'

type LinhaOrganizacao = {
  organizacao_id: string
  nome: string
  tipo: string | null
  status: string
  criada_em: string
  admin_nome: string | null
  admin_email: string | null
  total_usuarios: number
  total_financeiros: number
  financeiros_mrr: number | null
}

const STATUS_ESTILO: Record<string, string> = {
  ativa: 'bg-[#00D68F]/10 text-[#00D68F] border-[#00D68F]/30',
  suspensa: 'bg-[#FF5C5C]/10 text-[#FF5C5C] border-[#FF5C5C]/30',
  cancelada: 'bg-gray-500/10 text-gray-400 border-gray-500/30',
}

export default function OrganizacoesPage() {
  const [linhas, setLinhas] = useState<LinhaOrganizacao[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [ehDono, setEhDono] = useState(true)

  const carregar = useCallback(async () => {
    setLoading(true)
    setErro(null)
    try {
      const { data, error } = await supabase.rpc('comercial_listar_organizacoes' as any)
      if (error) throw error
      const list = (data ?? []) as unknown as LinhaOrganizacao[]
      setLinhas(list)
      setEhDono(list.length > 0)
    } catch (e) {
      console.error('Erro ao carregar organizações:', e)
      setErro('Não foi possível carregar a lista de organizações.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  // Mesma revalidação multiusuário do resto do sistema (foco + 45s).
  useRevalidacaoPeriodica(carregar)

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return linhas
    return linhas.filter(
      (l) =>
        (l.nome ?? '').toLowerCase().includes(q) ||
        (l.admin_email ?? '').toLowerCase().includes(q) ||
        (l.admin_nome ?? '').toLowerCase().includes(q),
    )
  }, [linhas, busca])

  const totais = useMemo(
    () => ({
      organizacoes: linhas.length,
      usuarios: linhas.reduce((s, l) => s + Number(l.total_usuarios ?? 0), 0),
      financeiros: linhas.reduce((s, l) => s + Number(l.total_financeiros ?? 0), 0),
      mrr: linhas.reduce((s, l) => s + Number(l.financeiros_mrr ?? 0), 0),
    }),
    [linhas],
  )

  if (!loading && !ehDono) {
    return (
      <div className="max-w-md mx-auto mt-16 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#141A22] border border-[#232B36] mb-4">
          <ShieldCheck className="w-6 h-6 text-[#00D68F]" />
        </div>
        <h1 className="text-lg font-semibold text-white">Painel do dono</h1>
        <p className="text-sm text-gray-400 mt-2">
          Esta área é exclusiva do dono do sistema. Se você deveria ter acesso, fale com o
          administrador.
        </p>
        <Button variant="outline" className="mt-6" onClick={() => window.history.back()}>
          Voltar
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-[#00D68F]" />
            Organizações
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Painel do dono — todas as organizações criadas no sistema. Somente leitura nesta etapa.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <Input
              id="busca-organizacao"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome ou e-mail do dono"
              className="pl-9 bg-[#141A22] border-[#232B36] text-white placeholder-gray-600 focus:border-[#00D68F]"
              aria-label="Buscar organizações"
            />
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={carregar}
            disabled={loading}
            aria-label="Recarregar lista"
            title="Recarregar"
            className="border-[#232B36] text-gray-300 hover:text-white cursor-pointer"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {/* Cartões resumo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { rotulo: 'Organizações', valor: String(totais.organizacoes), icone: Building2 },
          { rotulo: 'Usuários', valor: String(totais.usuarios), icone: Users },
          { rotulo: 'Financeiros', valor: String(totais.financeiros), icone: Landmark },
          {
            rotulo: 'MRR potencial (R$)',
            valor: formatCurrency(totais.mrr),
            icone: Info,
          },
        ].map((c) => (
          <div key={c.rotulo} className="bg-[#141A22] border border-[#232B36] rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-400">{c.rotulo}</span>
              <c.icone className="w-4 h-4 text-gray-500" />
            </div>
            <p className="text-xl font-bold text-white mt-1">{c.valor}</p>
          </div>
        ))}
      </div>

      {erro && (
        <div className="bg-[#FF5C5C]/10 border border-[#FF5C5C]/40 text-[#FF5C5C] rounded-lg p-3 text-sm">
          {erro}
        </div>
      )}

      {/* Lista */}
      <div className="bg-[#141A22] border border-[#232B36] rounded-xl overflow-hidden">
        <div className="hidden md:grid grid-cols-[2fr_2fr_0.8fr_0.8fr_1fr_0.8fr] gap-3 px-4 py-3 border-b border-[#232B36] text-[11px] uppercase tracking-wider text-gray-500 font-semibold">
          <span>Organização</span>
          <span>Dono</span>
          <span className="text-right">Usuários</span>
          <span className="text-right">Financeiros</span>
          <span className="text-right">Criação</span>
          <span className="text-right">Status</span>
        </div>

        {loading && linhas.length === 0 ? (
          <div className="p-6 text-center text-sm text-gray-400">Carregando organizações...</div>
        ) : filtradas.length === 0 ? (
          <div className="p-6 text-center text-sm text-gray-400">
            {busca ? 'Nenhuma organização encontrada para a busca.' : 'Nenhuma organização ainda.'}
          </div>
        ) : (
          filtradas.map((l) => (
            <div
              key={l.organizacao_id}
              className="grid grid-cols-1 md:grid-cols-[2fr_2fr_0.8fr_0.8fr_1fr_0.8fr] gap-2 md:gap-3 px-4 py-3 border-b border-[#1A222D] last:border-b-0 hover:bg-[#1A222D]/40 transition-colors text-sm"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#00D68F]/10 border border-[#00D68F]/25 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-[#00D68F]" />
                </div>
                <div className="min-w-0">
                  <p className="text-white font-medium truncate">{l.nome}</p>
                  <p className="text-xs text-gray-500">
                    {l.tipo === 'escritorio' ? 'Escritório contábil' : 'Empresa'}
                  </p>
                </div>
              </div>
              <div className="flex items-center min-w-0 text-gray-300">
                <div className="min-w-0">
                  <p className="truncate">{l.admin_nome || l.admin_email || '—'}</p>
                  {l.admin_nome && l.admin_email && (
                    <p className="text-xs text-gray-500 truncate">{l.admin_email}</p>
                  )}
                </div>
              </div>
              <div className="flex md:justify-end items-center text-gray-300">
                <span className="md:hidden text-xs text-gray-500 mr-2">Usuários:</span>
                {l.total_usuarios}
              </div>
              <div className="flex md:justify-end items-center text-gray-300">
                <span className="md:hidden text-xs text-gray-500 mr-2">Financeiros:</span>
                {l.total_financeiros}
              </div>
              <div className="flex md:justify-end items-center text-gray-400">
                <Calendar className="w-3.5 h-3.5 mr-1.5 md:hidden text-gray-500" />
                {new Date(l.criada_em).toLocaleDateString('pt-BR')}
              </div>
              <div className="flex md:justify-end items-center">
                <span
                  className={cn(
                    'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize',
                    STATUS_ESTILO[l.status] ?? STATUS_ESTILO.cancelada,
                  )}
                >
                  {l.status}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex items-start gap-2 text-xs text-gray-500">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        <p>
          Etapa 1 da comercialização: todas as organizações nascem ativas e a leitura é apenas
          informativa. Cobrança, planos e bloqueio por inadimplência chegam nas próximas etapas — o
          campo de status já está pronto para isso.
        </p>
      </div>
    </div>
  )
}
