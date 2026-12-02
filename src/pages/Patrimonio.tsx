// =====================================================================
// Patrimônio — tela principal (etapa 1: cadastro de bens, sem baixa/venda).
// Lista com filtros (financeiro, tipo, status, busca multi-palavra sem
// acento), totais do resultado filtrado, ficha do bem (modal), editar,
// excluir com confirmação, CSV e impressão (fundo branco) e aba de
// Balanço Patrimonial (componente próprio).
// Visual: fundo #0B0F14, cards #141A22, bordas #232B36/#2A3441, verde
// #00D68F, vermelho #FF5C5C, anel de foco ring-[#00D68F]/25.
// =====================================================================
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '@/hooks/use-toast'
import { useAcessoFinanceiros } from '@/hooks/use-acesso-financeiros'
import { useAuth } from '@/hooks/use-auth'
import { useRevalidacaoPeriodica } from '@/hooks/use-revalidacao-periodica'

import { PatrimonioService } from '@/services/patrimonio'
import { PatrimonioAnexosService, type PatrimonioBemAnexo } from '@/services/patrimonioAnexos'
import BlocoAnexosBem, { type AnexoPendente } from '@/components/BlocoAnexosBem'
import DialogoVenderBem from '@/components/DialogoVenderBem'
import { FinanceiroService } from '@/services/financeiro'
import type { ContaBancaria } from '@/types/financeiro'
import {
  depreciacaoDoBem,
  rotuloTipoBem,
  TIPOS_BEM,
  TAXA_DEPRECIACAO_PADRAO,
} from '@/lib/patrimonio'
import type { PatrimonioBem, PatrimonioTipoBem, Financeiro } from '@/types/financeiro'
import { textoCasaBusca } from '@/lib/buscaTexto'
import { formatCurrency, formatDateBR, getTodayISODate } from '@/lib/formatters'
import { baixarCSV, valorCSV } from '@/lib/csv'
import { parseValorBR, numeroParaMoedaInput } from '@/lib/masks'
import {
  InputValor,
  InputData,
  InputDigitos,
  InputDecimal,
  InputPlaca,
} from '@/components/MaskedInputs'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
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
import {
  Car,
  Home,
  Wrench,
  Armchair,
  Package,
  Landmark,
  Plus,
  Search,
  Pencil,
  Trash2,
  Banknote,
  Printer,
  Download,
  Loader2,
} from 'lucide-react'
import PatrimonioBalanco from '@/components/PatrimonioBalanco'

const iconeTipo = (t: PatrimonioTipoBem, cls: string) =>
  t === 'veiculo' ? (
    <Car className={cls} />
  ) : t === 'imovel' ? (
    <Home className={cls} />
  ) : t === 'equipamento' ? (
    <Wrench className={cls} />
  ) : t === 'movel' ? (
    <Armchair className={cls} />
  ) : (
    <Package className={cls} />
  )

// Motor de busca multi-palavra sem acento (mesmo da busca refinada).
const textoBusca = (b: PatrimonioBem) =>
  [b.nome, b.marca, b.modelo, b.placa, b.renavam, b.numero_serie, b.descricao, b.documento]
    .filter(Boolean)
    .join(' ')

interface FormBem {
  financeiro: string
  tipo: PatrimonioTipoBem
  nome: string
  descricao: string
  marca: string
  modelo: string
  numero_serie: string
  placa: string
  renavam: string
  ano_fabricacao: string
  endereco: string
  matricula_imovel: string
  documento: string
  valor_aquisicao: string
  data_aquisicao: string
  forma_pagamento: string
  valor_mercado: string
  taxa_depreciacao_anual: string // em % (ex.: 20)
  status: 'ativo' | 'vendido'
  observacao: string
}

const FORM_VAZIO = (financeiroDefault = ''): FormBem => ({
  financeiro: financeiroDefault,
  tipo: 'veiculo',
  nome: '',
  descricao: '',
  marca: '',
  modelo: '',
  numero_serie: '',
  placa: '',
  renavam: '',
  ano_fabricacao: '',
  endereco: '',
  matricula_imovel: '',
  documento: '',
  valor_aquisicao: '',
  data_aquisicao: getTodayISODate(),
  forma_pagamento: '',
  valor_mercado: '',
  taxa_depreciacao_anual: String(TAXA_DEPRECIACAO_PADRAO.veiculo * 100),
  status: 'ativo',
  observacao: '',
})

export default function PatrimonioPage({
  finSelecionado,
  setFinSelecionado,
}: {
  finSelecionado?: string
  setFinSelecionado?: (v: string) => void
} = {}) {
  const { user } = useAuth()
  const { financeiros } = useAcessoFinanceiros()
  // No Painel Gerencial a seleção de financeiro vive no pai (seletor no topo,
  // compartilhado entre abas). Fora do Painel, comportamento local como antes.
  const [finIdLocal, setFinIdLocal] = useState<string>('todos')
  const filtroFinanceiro = finSelecionado !== undefined ? finSelecionado : finIdLocal
  const setFiltroFinanceiro = (v: string) => {
    if (finSelecionado !== undefined) setFinSelecionado?.(v)
    else setFinIdLocal(v)
  }
  const [bens, setBens] = useState<PatrimonioBem[]>([])
  const [carregando, setCarregando] = useState(true)
  const [aba, setAba] = useState('lista')

  // Filtros (filtroFinanceiro vem do bloco acima quando embutido no Painel)
  const [filtroTipo, setFiltroTipo] = useState('todos')
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [busca, setBusca] = useState('')

  // Ficha (modal)
  const [aberta, setAberta] = useState(false)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [form, setForm] = useState<FormBem>(FORM_VAZIO())
  const [salvando, setSalvando] = useState(false)

  // Anexos do bem em edição (gravados) e fila local do bem novo
  const [anexosAbertos, setAnexosAbertos] = useState<PatrimonioBemAnexo[]>([])
  const [pendentesAnexo, setPendentesAnexo] = useState<AnexoPendente[]>([])
  const anexosCarregando = useRef(false)

  // Excluir
  const [excluir, setExcluir] = useState<PatrimonioBem | null>(null)
  const [excluindo, setExcluindo] = useState(false)

  // Venda (etapa 2)
  const [vender, setVender] = useState<PatrimonioBem | null>(null)
  const [contas, setContas] = useState<ContaBancaria[]>([])

  useEffect(() => {
    if (!user) return
    setCarregando(true)
    // Sem filtro de user_id: o RLS autoriza o que este usuário pode ver
    // (financeiros próprios e liberados pela equipe) — bens criados por
    // outro usuário no mesmo financeiro aparecem para todos com acesso.
    PatrimonioService.getBens()
      .then(setBens)
      .catch((e) =>
        toast({
          title: 'Erro ao carregar bens',
          description: String(e?.message || e),
          variant: 'destructive',
        }),
      )
      .finally(() => setCarregando(false))
    // Contas bancárias (para a conta de destino do dinheiro na venda)
    FinanceiroService.getContas()
      .then(setContas)
      .catch(() => setContas([]))
  }, [user])

  // REVALIDAÇÃO MULTIUSUÁRIO (mesmo padrão do Painel/Lançamentos): ao voltar o foco
  // para a janela (ou trocar de aba e voltar), recarrega os bens do banco. Throttle
  // de 15s; nunca roda com a ficha aberta em edição nem com salvamento/exclusão em
  // curso. Também roda a cada 45s com a aba visível (sem depender de foco).
  useRevalidacaoPeriodica(
    () => {
      if (!user) return
      setCarregando(true)
      PatrimonioService.getBens()
        .then(setBens)
        .catch(() => {})
        .finally(() => setCarregando(false))
    },
    {
      podeExecutar: () => !!user && !carregando && !salvando && !excluindo && !aberta,
    },
  )

  // Bem vendido: atualiza/insere na lista (troca pode ser novo bem) e sai dos ativos
  const handleVendido = (bemAtualizado: PatrimonioBem, trocaBem: PatrimonioBem | null) => {
    setBens((bs) => {
      const existe = bs.some((b) => b.id === bemAtualizado.id)
      const novaLista = existe
        ? bs.map((b) => (b.id === bemAtualizado.id ? bemAtualizado : b))
        : [bemAtualizado, ...bs]
      if (!trocaBem) return novaLista
      return novaLista.some((b) => b.id === trocaBem.id) ? novaLista : [trocaBem, ...novaLista]
    })
    setVender(null)
  }

  const filtrados = useMemo(() => {
    const termos = busca.trim()
    return bens.filter((b) => {
      if (filtroFinanceiro !== 'todos' && b.financeiro_id !== filtroFinanceiro) return false
      if (filtroTipo !== 'todos' && b.tipo !== filtroTipo) return false
      if (filtroStatus !== 'todos' && b.status !== filtroStatus) return false
      if (termos && !textoCasaBusca([textoBusca(b)], termos)) return false
      return true
    })
  }, [bens, filtroFinanceiro, filtroTipo, filtroStatus, busca])

  const totais = useMemo(() => {
    let aquisicao = 0
    let depreciacao = 0
    let contabil = 0
    for (const b of filtrados) {
      const dep = depreciacaoDoBem(b)
      aquisicao += Number(b.valor_aquisicao) || 0
      depreciacao += dep.depreciaoAcumulada
      contabil += dep.valorContabil
    }
    return { aquisicao, depreciacao, contabil }
  }, [filtrados])

  const nomeFinanceiro = (id: string) => financeiros.find((f) => f.id === id)?.nome || '-'

  // ---- Anexos -------------------------------------------------------
  const limparAnexos = () => {
    setAnexosAbertos([])
    setPendentesAnexo([])
  }

  const aoAddPendentes = (arquivos: File[]) => {
    setPendentesAnexo((ps) => [
      ...ps,
      ...arquivos.map((arquivo) => ({
        id: crypto.randomUUID(),
        arquivo,
      })),
    ])
  }

  const aoRemoverPendente = (id: string) => {
    setPendentesAnexo((ps) => ps.filter((p) => p.id !== id))
  }

  const carregarAnexos = async (bemId: string) => {
    anexosCarregando.current = true
    try {
      const lista = await PatrimonioAnexosService.listar(bemId)
      setAnexosAbertos(lista)
    } catch {
      setAnexosAbertos([])
    } finally {
      anexosCarregando.current = false
    }
  }

  const aoAnexoEnviado = (anexo: PatrimonioBemAnexo) => {
    setAnexosAbertos((as) => [...as, anexo])
  }

  const aoAnexoExcluido = (id: string) => {
    setAnexosAbertos((as) => as.filter((a) => a.id !== id))
  }

  // Bem novo: sobe a fila local depois do cadastro (falhas individuais
  // avisam, mas não desfazem o cadastro do bem).
  const enviarPendentes = async (bemId: string) => {
    if (pendentesAnexo.length === 0) return
    const fila = pendentesAnexo
    setPendentesAnexo([])
    for (const item of fila) {
      try {
        const anexo = await PatrimonioAnexosService.enviar(bemId, item.arquivo)
        setAnexosAbertos((as) => [...as, anexo])
      } catch (e) {
        toast({
          title: `Anexo "${item.arquivo.name}" não enviado`,
          description: String(e?.message || e),
          variant: 'destructive',
        })
      }
    }
  }

  const abrirNova = () => {
    setEditandoId(null)
    setForm(FORM_VAZIO())
    limparAnexos()
    setAberta(true)
  }

  const abrirEdicao = (b: PatrimonioBem) => {
    setEditandoId(b.id)
    setForm({
      tipo: b.tipo,
      nome: b.nome,
      marca: b.marca || '',
      modelo: b.modelo || '',
      numero_serie: b.numero_serie || '',
      placa: b.placa || '',
      renavam: b.renavam || '',
      ano_fabricacao: b.ano_fabricacao ? String(b.ano_fabricacao) : '',
      endereco: b.endereco || '',
      matricula_imovel: b.matricula_imovel || '',
      documento: b.documento || '',
      valor_aquisicao: numeroParaMoedaInput(Number(b.valor_aquisicao)),
      data_aquisicao: b.data_aquisicao?.slice(0, 10) || getTodayISODate(),
      financeiro: b.financeiro_id,
      descricao: b.descricao || '',
      forma_pagamento: b.forma_pagamento || '',
      valor_mercado: b.valor_mercado != null ? numeroParaMoedaInput(Number(b.valor_mercado)) : '',
      taxa_depreciacao_anual: String((Number(b.taxa_depreciacao_anual) || 0) * 100).replace(
        '.',
        ',',
      ),
      status: b.status,
      observacao: b.observacao || '',
    })
    setPendentesAnexo([])
    setAnexosAbertos([])
    setAberta(true)
    void carregarAnexos(b.id)
  }

  const aoMudarTipo = (tipo: PatrimonioTipoBem) => {
    setForm((f) => ({
      ...f,
      tipo,
      taxa_depreciacao_anual: String((TAXA_DEPRECIACAO_PADRAO[tipo] ?? 0) * 100),
    }))
  }

  const salvar = async () => {
    if (!form.nome.trim()) {
      toast({ title: 'Informe o nome do bem', variant: 'destructive' })
      return
    }
    const valor = parseValorBR(form.valor_aquisicao)
    if (!form.financeiro) {
      toast({ title: 'Selecione a empresa (financeiro) dona do bem', variant: 'destructive' })
      return
    }
    if (!Number.isFinite(valor) || valor <= 0) {
      toast({ title: 'Informe um valor de aquisição válido', variant: 'destructive' })
      return
    }
    const financeiroId = form.financeiro
    if (!financeiroId) {
      toast({ title: 'Selecione a empresa (financeiro) dona do bem', variant: 'destructive' })
      return
    }
    setSalvando(true)
    try {
      const payload = {
        financeiro_id: financeiroId,
        tipo: form.tipo,
        nome: form.nome.trim(),
        descricao: form.descricao?.trim() || null,
        marca: form.marca?.trim() || null,
        modelo: form.modelo?.trim() || null,
        numero_serie: form.numero_serie?.trim() || null,
        placa: form.placa?.trim().replace(/-/g, '').toUpperCase() || null,
        renavam: form.renavam?.trim() || null,
        ano_fabricacao: form.ano_fabricacao ? Number(form.ano_fabricacao) : null,
        endereco: form.endereco?.trim() || null,
        matricula_imovel: form.matricula_imovel?.trim() || null,
        documento: form.documento?.trim() || null,
        valor_aquisicao: valor,
        data_aquisicao: form.data_aquisicao || getTodayISODate(),
        forma_pagamento: form.forma_pagamento?.trim() || null,
        valor_mercado: form.valor_mercado ? parseValorBR(form.valor_mercado) : null,
        taxa_depreciacao_anual: (parseValorBR(form.taxa_depreciacao_anual) || 0) / 100,
        status: form.status,
        observacao: form.observacao?.trim() || null,
      }
      if (editandoId) {
        const atualizado = await PatrimonioService.updateBem(editandoId, payload)
        setBens((bs) => bs.map((b) => (b.id === editandoId ? atualizado : b)))
        toast({ title: 'Bem atualizado' })
      } else {
        const criado = await PatrimonioService.createBem(payload)
        setBens((bs) => [criado, ...bs])
        toast({ title: 'Bem cadastrado' })
        // Anexos escolhidos antes do cadastro sobem agora (o bem precisa
        // existir: o caminho no Storage e o metadado dependem do bem_id).
        await enviarPendentes(criado.id)
      }
      setAberta(false)
    } catch (e) {
      toast({
        title: 'Erro ao salvar bem',
        description: String(e?.message || e),
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  const confirmarExcluir = async () => {
    if (!excluir) return
    setExcluindo(true)
    try {
      // Anexos: remove os objetos do Storage ANTES do bem (a policy do bucket
      // valida o acesso via join com o bem; o CASCADE limpa os metadados).
      await PatrimonioAnexosService.removerArquivosDoBem(excluir.id).catch(() => {})
      await PatrimonioService.deleteBem(excluir.id)
      setBens((bs) => bs.filter((b) => b.id !== excluir.id))
      toast({ title: 'Bem excluído' })
      setExcluir(null)
    } catch (e) {
      toast({
        title: 'Erro ao excluir',
        description: String(e?.message || e),
        variant: 'destructive',
      })
    } finally {
      setExcluindo(false)
    }
  }

  // Bem original (com campos de venda) da ficha em edição — para o histórico
  const bemEmEdicao = editandoId ? bens.find((b) => b.id === editandoId) || null : null

  const handleCSV = () => {
    const linhas = filtrados.map((b) => {
      const dep = depreciacaoDoBem(b)
      return [
        b.nome,
        rotuloTipoBem(b.tipo),
        nomeFinanceiro(b.financeiro_id),
        formatDateBR(b.data_aquisicao),
        valorCSV(Number(b.valor_aquisicao) || 0),
        valorCSV(dep.depreciaoAcumulada),
        valorCSV(dep.valorContabil),
        b.status === 'ativo' ? 'Ativo' : 'Vendido',
      ]
    })
    linhas.push([
      'TOTAL',
      '',
      '',
      '',
      valorCSV(totais.aquisicao),
      valorCSV(totais.depreciacao),
      valorCSV(totais.contabil),
      '',
    ])
    baixarCSV(
      `patrimonio-bens-${getTodayISODate()}.csv`,
      [
        'Bem',
        'Tipo',
        'Empresa',
        'Aquisição',
        'Valor Aquisição (R$)',
        'Depreciação (R$)',
        'Valor Contábil (R$)',
        'Status',
      ],
      linhas,
    )
  }

  const handleImprimir = () => {
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const linhasHtml = filtrados
      .map((b) => {
        const dep = depreciacaoDoBem(b)
        return `<tr>
          <td>${esc(b.nome)}</td>
          <td>${esc(rotuloTipoBem(b.tipo))}</td>
          <td>${esc(nomeFinanceiro(b.financeiro_id))}</td>
          <td class="num">${esc(formatDateBR(b.data_aquisicao))}</td>
          <td class="num">${formatCurrency(Number(b.valor_aquisicao) || 0)}</td>
          <td class="num neg">${formatCurrency(dep.depreciaoAcumulada)}</td>
          <td class="num">${formatCurrency(dep.valorContabil)}</td>
          <td>${esc(b.status === 'ativo' ? 'Ativo' : 'Vendido')}</td>
        </tr>`
      })
      .join('')
    const win = window.open('', '_blank', 'width=1100,height=800')
    if (!win) {
      alert('Bloqueador de pop-up: permita pop-ups para imprimir a lista.')
      return
    }
    win.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Patrimônio — Lista de Bens</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
    color: #1a1a1a; background: #ffffff; margin: 24px; font-size: 12px; }
  h1 { font-size: 18px; margin: 0 0 2px; }
  .filtros { color: #555; font-size: 11px; margin-bottom: 14px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #d8d8d8; padding: 5px 7px; text-align: left; vertical-align: top; }
  th { background: #f2f2f2; font-size: 10px; text-transform: uppercase; letter-spacing: 0.4px; }
  .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .neg { color: #b3261e; }
  tfoot td { font-weight: 600; background: #f8f8f8; }
  @media print { body { margin: 8mm; } .acoes { display: none; } }
</style>
</head>
<body>
  <h1>Patrimônio — Lista de Bens</h1>
  <div class="filtros">${filtrados.length} bem(ns) · Gerado em ${esc(formatDateBR(new Date()))}</div>
  <table>
    <thead>
      <tr><th>Bem</th><th>Tipo</th><th>Empresa</th><th class="num">Aquisição</th>
        <th class="num">Valor Aquisição (R$)</th><th class="num">Depreciação (R$)</th>
        <th class="num">Valor Contábil (R$)</th><th>Status</th></tr>
    </thead>
    <tbody>${linhasHtml || '<tr><td colspan="8">Nenhum bem.</td></tr>'}</tbody>
    <tfoot>
      <tr><td colspan="4">TOTAL</td>
        <td class="num">${formatCurrency(totais.aquisicao)}</td>
        <td class="num neg">${formatCurrency(totais.depreciacao)}</td>
        <td class="num">${formatCurrency(totais.contabil)}</td><td></td></tr>
    </tfoot>
  </table>
  <p class="acoes" style="margin-top:18px"><button onclick="window.print()">Imprimir / Salvar PDF</button></p>
  <script>window.onload = function () { window.print() }</script>
</body>
</html>`)
    win.document.close()
  }

  return (
    <div className="space-y-4">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#00D68F]/10 border border-[#00D68F]/30">
              <Landmark className="w-6 h-6 text-[#00D68F]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Patrimônio</h1>
              <p className="text-xs text-gray-400">
                Cadastro de bens, depreciação automática e Balanço Patrimonial
              </p>
            </div>
          </div>
          <Button
            onClick={abrirNova}
            className="bg-[#00D68F] hover:bg-[#00C080] text-[#0B0F14] font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Novo bem
          </Button>
        </div>

        <Tabs value={aba} onValueChange={setAba}>
          <TabsList className="bg-[#141A22] border border-[#232B36]">
            <TabsTrigger value="lista" className="cursor-pointer data-[state=active]:text-white">
              Lista de Bens
            </TabsTrigger>
            <TabsTrigger value="balanco" className="cursor-pointer data-[state=active]:text-white">
              Balanço Patrimonial
            </TabsTrigger>
          </TabsList>

          <TabsContent value="lista" className="space-y-4 mt-4">
            {/* conteúdo da lista */}
            <Card className="bg-[#141A22] border-[#232B36] p-4">
              <div className="flex flex-wrap items-end gap-3">
                {/* Empresa (oculto no Painel Gerencial: o seletor do topo vale) */}
                {finSelecionado === undefined && (
                  <div className="space-y-1.5">
                    <Label className="text-xs text-gray-400">Empresa</Label>
                    <Select value={filtroFinanceiro} onValueChange={setFiltroFinanceiro}>
                      <SelectTrigger className="w-[200px] bg-[#0B0F14] border-[#2A3441] text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#141A22] border-[#2A3441]">
                        <SelectItem value="todos">Todas as empresas</SelectItem>
                        {financeiros.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label className="text-xs text-gray-400">Tipo</Label>
                  <Select value={filtroTipo} onValueChange={setFiltroTipo}>
                    <SelectTrigger className="w-[160px] bg-[#0B0F14] border-[#2A3441] text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#141A22] border-[#2A3441]">
                      <SelectItem value="todos">Todos os tipos</SelectItem>
                      {TIPOS_BEM.map((t) => (
                        <SelectItem key={t} value={t}>
                          {rotuloTipoBem(t)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-gray-400">Status</Label>
                  <Select value={filtroStatus} onValueChange={setFiltroStatus}>
                    <SelectTrigger className="w-[140px] bg-[#0B0F14] border-[#2A3441] text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#141A22] border-[#2A3441]">
                      <SelectItem value="todos">Todos</SelectItem>
                      <SelectItem value="ativo">Ativo</SelectItem>
                      <SelectItem value="vendido">Vendido</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 flex-1 min-w-[220px]">
                  <Label htmlFor="pat-busca" className="text-xs text-gray-400">
                    Busca
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <Input
                      id="pat-busca"
                      value={busca}
                      onChange={(e) => setBusca(e.target.value)}
                      placeholder="Nome, marca, placa, RENAVAM, série…"
                      className="pl-9 bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                    />
                  </div>
                </div>
                <div className="flex gap-2 ml-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCSV}
                    className="border-[#2A3441] text-gray-300 hover:text-white cursor-pointer"
                  >
                    <Download className="w-4 h-4 mr-1.5" /> CSV
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleImprimir}
                    className="border-[#2A3441] text-gray-300 hover:text-white cursor-pointer"
                  >
                    <Printer className="w-4 h-4 mr-1.5" /> Imprimir / PDF
                  </Button>
                </div>
              </div>
            </Card>

            <Card className="bg-[#141A22] border-[#232B36] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#232B36] text-left text-[11px] uppercase tracking-wider text-gray-400">
                      <th className="px-4 py-2.5 font-medium">Bem</th>
                      <th className="px-4 py-2.5 font-medium">Empresa</th>
                      <th className="px-4 py-2.5 font-medium text-right">Aquisição</th>
                      <th className="px-4 py-2.5 font-medium text-right">Valor Aquisição (R$)</th>
                      <th className="px-4 py-2.5 font-medium text-right">Depreciação (R$)</th>
                      <th className="px-4 py-2.5 font-medium text-right">Valor Contábil (R$)</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {carregando && (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-gray-400">
                          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Carregando…
                        </td>
                      </tr>
                    )}
                    {!carregando && filtrados.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-gray-500">
                          Nenhum bem encontrado. Clique em "Novo bem" para cadastrar o primeiro.
                        </td>
                      </tr>
                    )}
                    {!carregando &&
                      filtrados.map((b) => {
                        const dep = depreciacaoDoBem(b)
                        return (
                          <tr
                            key={b.id}
                            className="border-b border-[#232B36]/60 hover:bg-[#1A222D]/40"
                          >
                            <td className="px-4 py-2.5">
                              <button
                                onClick={() => abrirEdicao(b)}
                                className="text-left font-medium text-white hover:text-[#00D68F] cursor-pointer"
                                title="Abrir ficha do bem"
                              >
                                {b.nome}
                              </button>
                            </td>
                            <td className="px-4 py-2.5 text-gray-300">
                              {nomeFinanceiro(b.financeiro_id)}
                            </td>
                            <td className="px-4 py-2.5 text-right text-gray-300">
                              {formatDateBR(b.data_aquisicao)}
                            </td>
                            <td className="px-4 py-2.5 text-right text-gray-200">
                              {formatCurrency(Number(b.valor_aquisicao) || 0)}
                            </td>
                            <td className="px-4 py-2.5 text-right text-[#FF5C5C]">
                              −{formatCurrency(dep.depreciaoAcumulada)}
                            </td>
                            <td className="px-4 py-2.5 text-right text-[#00D68F] font-mono">
                              {formatCurrency(dep.valorContabil)}
                            </td>
                            <td className="px-4 py-2.5">
                              <Badge
                                className={
                                  b.status === 'ativo'
                                    ? 'bg-[#00D68F]/15 text-[#00D68F] border border-[#00D68F]/30'
                                    : 'bg-gray-500/15 text-gray-400 border border-gray-500/30'
                                }
                              >
                                {b.status === 'ativo' ? 'Ativo' : 'Vendido'}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => abrirEdicao(b)}
                                  aria-label={`Editar ${b.nome}`}
                                  className="text-gray-400 hover:text-white cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </Button>
                                {b.status === 'ativo' && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setVender(b)}
                                    aria-label={`Vender ${b.nome}`}
                                    title="Vender bem"
                                    className="text-gray-400 hover:text-[#00D68F] cursor-pointer"
                                  >
                                    <Banknote className="w-4 h-4" />
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setExcluir(b)}
                                  aria-label={`Excluir ${b.nome}`}
                                  className="text-gray-400 hover:text-[#FF5C5C] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                  </tbody>
                  {filtrados.length > 0 && (
                    <tfoot>
                      <tr className="border-t border-[#2A3441] bg-[#0E131A] font-semibold">
                        <td className="px-4 py-3 text-white" colSpan={3}>
                          TOTAIS ({filtrados.length} bem(ns))
                        </td>
                        <td className="px-4 py-3 text-right text-gray-200">
                          {formatCurrency(totais.aquisicao)}
                        </td>
                        <td className="px-4 py-3 text-right text-[#FF5C5C]">
                          −{formatCurrency(totais.depreciacao)}
                        </td>
                        <td className="px-4 py-3 text-right text-[#00D68F] font-mono">
                          {formatCurrency(totais.contabil)}
                        </td>
                        <td colSpan={2} aria-label="Células vazias do rodapé de totais" />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="balanco" className="mt-4">
            <PatrimonioBalanco bens={bens} financeiros={financeiros} />
          </TabsContent>
        </Tabs>

        {/* Diálogo de venda (etapa 2 — baixa automática com lançamentos) */}
        {vender && (
          <DialogoVenderBem
            bem={vender}
            open={!!vender}
            onOpenChange={(o) => !o && setVender(null)}
            financeiros={financeiros}
            contas={contas}
            onVendido={handleVendido}
          />
        )}

        {/* Ficha do bem */}
        <Dialog open={aberta} onOpenChange={setAberta}>
          <DialogContent className="bg-[#141A22] border-[#2A3441] text-white max-w-2xl max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editandoId ? 'Editar bem' : 'Novo bem'}</DialogTitle>
              <DialogDescription className="text-gray-400">
                Campos com <span className="text-[#FF5C5C]">*</span> são obrigatórios. Depreciação
                calculada automaticamente pela taxa anual.
              </DialogDescription>
            </DialogHeader>
            {/* História do bem vendido (etapa 2): compra → venda → resultado */}
            {bemEmEdicao?.status === 'vendido' && (
              <div className="rounded-lg border border-[#2A3441] bg-[#0B0F14] p-3 text-sm space-y-1">
                <p className="text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2">
                  Histórico do bem
                </p>
                <div className="flex justify-between">
                  <span className="text-gray-400">
                    Comprado em {formatDateBR(bemEmEdicao.data_aquisicao)}
                  </span>
                  <span className="text-gray-200 font-mono">
                    {formatCurrency(Number(bemEmEdicao.valor_aquisicao) || 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">
                    Vendido em {bemEmEdicao.data_venda ? formatDateBR(bemEmEdicao.data_venda) : '—'}
                  </span>
                  <span className="text-gray-200 font-mono">
                    {formatCurrency(Number(bemEmEdicao.valor_venda) || 0)}
                  </span>
                </div>
                {(Number(bemEmEdicao.valor_venda_troca) || 0) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">
                      {bemEmEdicao.troca_descricao
                        ? `Recebido em troca: ${bemEmEdicao.troca_descricao}`
                        : 'Recebido em produto/troca'}
                    </span>
                    <span className="text-gray-300 font-mono">
                      {formatCurrency(Number(bemEmEdicao.valor_venda_troca) || 0)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#232B36] pt-1">
                  <span className="text-gray-300 font-medium">Resultado da venda</span>
                  {(Number(bemEmEdicao.resultado_venda) || 0) > 0 ? (
                    <span className="text-[#00D68F] font-mono font-semibold">
                      GANHO {formatCurrency(Number(bemEmEdicao.resultado_venda) || 0)}
                    </span>
                  ) : (Number(bemEmEdicao.resultado_venda) || 0) < 0 ? (
                    <span className="text-[#FF5C5C] font-mono font-semibold">
                      PERDA {formatCurrency(Math.abs(Number(bemEmEdicao.resultado_venda) || 0))}
                    </span>
                  ) : (
                    <span className="text-gray-400 font-mono">SEM GANHO/PERDA</span>
                  )}
                </div>
              </div>
            )}
            <form
              className="grid grid-cols-1 md:grid-cols-2 gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                salvar()
              }}
            >
              {/* financeiro_id */}
              <div className="space-y-1.5">
                <Label htmlFor="pat-empresa" className="text-xs text-gray-400">
                  Empresa <span className="text-[#FF5C5C]">*</span>
                </Label>
                <Select
                  value={form.financeiro}
                  onValueChange={(v) => setForm((f) => ({ ...f, financeiro: v }))}
                >
                  <SelectTrigger
                    id="pat-empresa"
                    className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                  >
                    <SelectValue placeholder="Selecione a empresa" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141A22] border-[#2A3441]">
                    {financeiros.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {/* tipo */}
              <div className="space-y-1.5">
                <Label htmlFor="pat-tipo" className="text-xs text-gray-400">
                  Tipo <span className="text-[#FF5C5C]">*</span>
                </Label>
                <Select
                  value={form.tipo}
                  onValueChange={(v) => aoMudarTipo(v as PatrimonioTipoBem)}
                >
                  <SelectTrigger
                    id="pat-tipo"
                    className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141A22] border-[#2A3441]">
                    {TIPOS_BEM.map((t) => (
                      <SelectItem key={t} value={t}>
                        {rotuloTipoBem(t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="pat-nome" className="text-xs text-gray-400">
                  Nome <span className="text-[#FF5C5C]">*</span>
                </Label>
                <Input
                  id="pat-nome"
                  value={form.nome}
                  onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                  placeholder="Ex.: Hilux 2022, Serviço de câmeras…"
                  autoComplete="off"
                  className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pat-valor" className="text-xs text-gray-400">
                  Valor de aquisição (R$) <span className="text-[#FF5C5C]">*</span>
                </Label>
                <InputValor
                  id="pat-valor"
                  value={form.valor_aquisicao}
                  onValueChange={(v) => setForm((f) => ({ ...f, valor_aquisicao: v }))}
                  placeholder="0,00"
                  className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pat-data" className="text-xs text-gray-400">
                  Data de aquisição <span className="text-[#FF5C5C]">*</span>
                </Label>
                <InputData
                  id="pat-data"
                  value={form.data_aquisicao}
                  onValueChange={(iso) => setForm((f) => ({ ...f, data_aquisicao: iso }))}
                  className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pat-taxa" className="text-xs text-gray-400">
                  Depreciação anual (%)
                </Label>
                <InputDecimal
                  id="pat-taxa"
                  value={form.taxa_depreciacao_anual}
                  onValueChange={(v) => setForm((f) => ({ ...f, taxa_depreciacao_anual: v }))}
                  className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pat-status" className="text-xs text-gray-400">
                  Status
                </Label>
                <Select
                  value={form.status}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, status: v as 'ativo' | 'vendido' }))
                  }
                >
                  <SelectTrigger
                    id="pat-status"
                    className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141A22] border-[#2A3441]">
                    <SelectItem value="ativo">Ativo</SelectItem>
                    <SelectItem value="vendido">Vendido</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Campos por tipo */}
              {form.tipo === 'veiculo' && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="pat-placa" className="text-xs text-gray-400">
                      Placa
                    </Label>
                    <InputPlaca
                      id="pat-placa"
                      value={form.placa}
                      onValueChange={(v) => setForm((f) => ({ ...f, placa: v }))}
                      autoComplete="off"
                      className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pat-renavam" className="text-xs text-gray-400">
                      RENAVAM
                    </Label>
                    <InputDigitos
                      id="pat-renavam"
                      value={form.renavam}
                      onValueChange={(v) => setForm((f) => ({ ...f, renavam: v }))}
                      autoComplete="off"
                      className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pat-ano" className="text-xs text-gray-400">
                      Ano de fabricação
                    </Label>
                    <InputDigitos
                      id="pat-ano"
                      value={form.ano_fabricacao}
                      onValueChange={(v) => setForm((f) => ({ ...f, ano_fabricacao: v }))}
                      maxLength={4}
                      autoComplete="off"
                      className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                    />
                  </div>
                </>
              )}
              {form.tipo === 'imovel' && (
                <>
                  <div className="space-y-1.5 md:col-span-2">
                    <Label htmlFor="pat-endereco" className="text-xs text-gray-400">
                      Endereço
                    </Label>
                    <Input
                      id="pat-endereco"
                      value={form.endereco}
                      onChange={(e) => setForm((f) => ({ ...f, endereco: e.target.value }))}
                      autoComplete="street-address"
                      className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pat-matricula" className="text-xs text-gray-400">
                      Matrícula do imóvel
                    </Label>
                    <Input
                      id="pat-matricula"
                      value={form.matricula_imovel}
                      onChange={(e) => setForm((f) => ({ ...f, matricula_imovel: e.target.value }))}
                      autoComplete="off"
                      className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                    />
                  </div>
                </>
              )}
              {(form.tipo === 'equipamento' || form.tipo === 'movel') && (
                <div className="space-y-1.5">
                  <Label htmlFor="pat-serie" className="text-xs text-gray-400">
                    Número de série{form.tipo === 'equipamento' ? ' (recomendado)' : ''}
                  </Label>
                  <Input
                    id="pat-serie"
                    value={form.numero_serie}
                    onChange={(e) => setForm((f) => ({ ...f, numero_serie: e.target.value }))}
                    autoComplete="off"
                    className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                  />
                </div>
              )}

              {/* Campos comuns */}
              <div className="space-y-1.5">
                <Label htmlFor="pat-marca" className="text-xs text-gray-400">
                  Marca
                </Label>
                <Input
                  id="pat-marca"
                  value={form.marca}
                  onChange={(e) => setForm((f) => ({ ...f, marca: e.target.value }))}
                  autoComplete="off"
                  className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pat-modelo" className="text-xs text-gray-400">
                  Modelo
                </Label>
                <Input
                  id="pat-modelo"
                  value={form.modelo}
                  onChange={(e) => setForm((f) => ({ ...f, modelo: e.target.value }))}
                  autoComplete="off"
                  className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pat-documento" className="text-xs text-gray-400">
                  Documento (NF/recibo)
                </Label>
                <Input
                  id="pat-documento"
                  value={form.documento}
                  onChange={(e) => setForm((f) => ({ ...f, documento: e.target.value }))}
                  autoComplete="off"
                  className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pat-pagamento" className="text-xs text-gray-400">
                  Forma de pagamento
                </Label>
                <Input
                  id="pat-pagamento"
                  value={form.forma_pagamento}
                  onChange={(e) => setForm((f) => ({ ...f, forma_pagamento: e.target.value }))}
                  placeholder="Ex.: PIX, parcelado 12x, conta itaú…"
                  autoComplete="off"
                  className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pat-mercado" className="text-xs text-gray-400">
                  Valor de mercado (opcional)
                </Label>
                <InputValor
                  id="pat-mercado"
                  value={form.valor_mercado}
                  onValueChange={(v) => setForm((f) => ({ ...f, valor_mercado: v }))}
                  className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="pat-descricao" className="text-xs text-gray-400">
                  Descrição
                </Label>
                <Textarea
                  id="pat-descricao"
                  value={form.descricao || ''}
                  rows={2}
                  onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
                  className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="pat-observacao" className="text-xs text-gray-400">
                  Observação
                </Label>
                <Textarea
                  id="pat-observacao"
                  value={form.observacao}
                  rows={2}
                  onChange={(e) => setForm((f) => ({ ...f, observacao: e.target.value }))}
                  className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>

              {/* Anexos (PDF/imagens): upload na ficha, lista com download/excluir */}
              <BlocoAnexosBem
                bemId={editandoId}
                anexos={anexosAbertos}
                pendentes={pendentesAnexo}
                onAddPendentes={aoAddPendentes}
                onRemoverPendente={aoRemoverPendente}
                onAnexoEnviado={aoAnexoEnviado}
                onAnexoExcluido={aoAnexoExcluido}
              />

              <DialogFooter className="md:col-span-2 mt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAberta(false)}
                  className="border-[#2A3441] text-gray-300 hover:text-white cursor-pointer"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={salvando}
                  className="bg-[#00D68F] hover:bg-[#00C080] text-[#0B0F14] font-semibold cursor-pointer"
                >
                  {salvando ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
                  {editandoId ? 'Salvar alterações' : 'Cadastrar bem'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Excluir */}
        <AlertDialog open={!!excluir} onOpenChange={(o) => !o && setExcluir(null)}>
          <AlertDialogContent className="bg-[#141A22] border-[#2A3441] text-white">
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir bem</AlertDialogTitle>
              <AlertDialogDescription className="text-gray-400">
                Excluir "{excluir?.nome}"? Esta ação não pode ser desfeita.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="border-[#2A3441] bg-transparent text-gray-300 hover:text-white cursor-pointer">
                Cancelar
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmarExcluir}
                disabled={excluindo}
                className="bg-[#FF5C5C] hover:bg-[#E04848] text-white font-semibold cursor-pointer"
              >
                {excluindo ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
                Excluir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
