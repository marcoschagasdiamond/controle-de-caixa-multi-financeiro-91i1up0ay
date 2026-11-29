import { useEffect, useMemo, useRef, useState } from 'react'
import { useToast } from '@/hooks/use-toast'
import { FinanceiroService } from '@/services/financeiro'
import { Financeiro, PlanoConta, RecebivelOcorrencia, RecebivelSemData } from '@/types/financeiro'
import { useRevalidacaoPeriodica } from '@/hooks/use-revalidacao-periodica'
import { formatCurrency, formatDateBR, getTodayISODate } from '@/lib/formatters'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { diasAtraso as calcDiasAtraso, diasEntre } from '@/lib/vencimento'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { DialogoConverterRecebivel } from '@/components/DialogoConverterRecebivel'
import { DialogoImportarRecebiveis } from '@/components/DialogoImportarRecebiveis'
import { DialogoParcelasPagar } from '@/components/DialogoParcelasPagar'
import { DialogoEncerrarAcordo } from '@/components/DialogoEncerrarAcordo'
import { DashboardContratos, type ContratoDashboard } from '@/components/DashboardContratos'
import { infoParcelasPagar } from '@/lib/parcelasPagar'
import { situacaoRealizado } from '@/lib/vencimento'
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
  exportarRecebiveisCSV,
  exportarRecebiveisConsolidadoCSV,
  removerAcentos,
} from '@/lib/csvRecebiveis'
import { parseValorBR, numeroParaMoedaInput } from '@/lib/masks'
import { InputValor, InputData, InputDigitos } from '@/components/MaskedInputs'
import {
  Inbox,
  LayoutDashboard,
  Table2,
  PlusCircle,
  Pencil,
  Trash2,
  X,
  CalendarClock,
  Hourglass,
  FileSignature,
  MoreHorizontal,
  Loader2,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertTriangle,
  Landmark,
  FileText,
  Ban,
  ListChecks,
  FileWarning,
} from 'lucide-react'

// Rótulos do "status do gatilho" (sem data definida)
export const GATILHOS: Array<{ valor: RecebivelSemData['status_gatilho']; label: string }> = [
  { valor: 'aguardando_despacho', label: 'Aguardando despacho' },
  { valor: 'aguardando_termino', label: 'Aguardando término do contrato' },
  { valor: 'outro', label: 'Outro' },
]

export const labelGatilho = (r: RecebivelSemData) =>
  r.status_gatilho === 'outro'
    ? r.gatilho_outro || 'Outro'
    : GATILHOS.find((g) => g.valor === r.status_gatilho)?.label || 'Outro'

export const iconeGatilho = (r: RecebivelSemData) =>
  r.status_gatilho === 'aguardando_despacho' ? (
    <Hourglass className="w-3 h-3 text-amber-400 flex-shrink-0" aria-hidden="true" />
  ) : r.status_gatilho === 'aguardando_termino' ? (
    <FileSignature className="w-3 h-3 text-amber-400 flex-shrink-0" aria-hidden="true" />
  ) : (
    <MoreHorizontal className="w-3 h-3 text-amber-400 flex-shrink-0" aria-hidden="true" />
  )

// CONTRATOS A PAGAR: parcela de cálculo mútuo (total + nº → parcela;
// total + parcela → nº). Valores em string mascarada (pt-BR, "1.234,56").
const calcularParcelaMutuo = (
  totalStr: string,
  nStr: string,
  parcelaStr: string,
): { total: string; parcelas: string; parcela: string } => {
  const total = parseValorBR(totalStr)
  const n = nStr ? parseInt(nStr, 10) : NaN
  const parcela = parseValorBR(parcelaStr)
  if (!isNaN(total) && total > 0 && !isNaN(n) && n >= 1) {
    return { total: totalStr, parcelas: nStr, parcela: numeroParaMoedaInput(total / n) }
  }
  if (!isNaN(total) && total > 0 && !isNaN(parcela) && parcela > 0) {
    const nSugerido = Math.max(1, Math.ceil(total / parcela))
    return { total: totalStr, parcelas: String(nSugerido), parcela: parcelaStr }
  }
  return { total: totalStr, parcelas: nStr, parcela: parcelaStr }
}

interface Props {
  financeiros: Financeiro[]
  planos: PlanoConta[]
  // Financeiro padrão para linhas sem coluna de financeiro (filtro da tela)
  financeiroPadraoId?: string
  // Id do recebível a abrir em edição (clique num item do card Alertas de vencimento)
  editarRecebivelId?: string | null
  // Ocorrência mensal clicada no alerta: abre a conversão daquele mês específico
  editarOcorrenciaId?: string | null
}

// Seção "Recebíveis sem Data (Contratos a Receber)" dentro de Lançamentos.
// Cadastro opcionalmente com data prevista (alimenta os Alertas de vencimento
// do Painel enquanto pendente) e observação; fica fora da projeção de caixa.
export function RecebiveisSemData({
  financeiros,
  planos,
  financeiroPadraoId,
  editarRecebivelId,
  editarOcorrenciaId,
}: Props) {
  const { toast } = useToast()
  const [recebiveis, setRecebiveis] = useState<RecebivelSemData[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Formulário de cadastro
  const [descricao, setDescricao] = useState('')
  const [valorTotal, setValorTotal] = useState('')
  const [numParcelas, setNumParcelas] = useState('')
  const [contratante, setContratante] = useState('')
  const [selectedFinId, setSelectedFinId] = useState('')
  const [statusGatilho, setStatusGatilho] =
    useState<RecebivelSemData['status_gatilho']>('aguardando_despacho')
  const [gatilhoOutro, setGatilhoOutro] = useState('')
  const [observacao, setObservacao] = useState('')
  const [dataPrevista, setDataPrevista] = useState('')
  const [recorrenciaMeses, setRecorrenciaMeses] = useState('')
  const [selectedPlanoId, setSelectedPlanoId] = useState('')

  // CONTRATOS A PAGAR (tipo = 'pagar'): tipo ativo do formulário, parcela de
  // cálculo mútuo, condição de extinção e encerramento por acordo.
  const [tipoForm, setTipoForm] = useState<'receber' | 'pagar'>('receber')
  const [valorParcelaStr, setValorParcelaStr] = useState('')
  const [condicaoExtincao, setCondicaoExtincao] = useState('')
  const [encerrando, setEncerrando] = useState<RecebivelSemData | null>(null)
  const [parcelaValor, setParcelaValor] = useState('')
  const [parcelaEditada, setParcelaEditada] = useState<'numero' | 'valor' | null>(null)
  const [parcelasAberto, setParcelasAberto] = useState<RecebivelSemData | null>(null)
  // FILTRO POR TIPO no cabeçalho da lista: 'todos' | 'receber' | 'pagar'
  const [filtroTipo, setFiltroTipo] = useState<'todos' | 'receber' | 'pagar'>('todos')
  // Alternância de visão: 'planilha' (lista com filtros e ações) | 'dashboard'
  const [modoVisao, setModoVisao] = useState<'planilha' | 'dashboard'>('planilha')

  // FILTROS DA LISTA (estado local, sem persistência)
  const [filtroTexto, setFiltroTexto] = useState('')
  const [filtroValorMin, setFiltroValorMin] = useState('')
  const [filtroValorMax, setFiltroValorMax] = useState('')
  const [filtroDataDe, setFiltroDataDe] = useState('')
  const [filtroDataAte, setFiltroDataAte] = useState('')
  // Modo edição: id do recebível sendo editado (lápis no card de Pendentes)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const formularioRef = useRef<HTMLDivElement>(null)

  // Conversão
  const [convertendo, setConvertendo] = useState<RecebivelSemData | null>(null)
  const [convertendoOcorrenciaId, setConvertendoOcorrenciaId] = useState<string | null>(null)
  const [carregandoOcorrencias, setCarregandoOcorrencias] = useState(false)
  const [ocorrenciasCarregadas, setOcorrenciasCarregadas] = useState<RecebivelOcorrencia[]>([])

  // Importação CSV
  const [importOpen, setImportOpen] = useState(false)
  // Pré-seleciona o primeiro financeiro acessível
  useEffect(() => {
    if (financeiros.length > 0 && !selectedFinId) setSelectedFinId(financeiros[0].id)
  }, [financeiros, selectedFinId])

  const carregar = async () => {
    try {
      setLoading(true)
      setRecebiveis(await FinanceiroService.getRecebiveisSemData())
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao carregar contratos sem data',
        description: err.message,
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Revalidação multiusuário (mesmo padrão das outras telas de dados):
  // foco na janela / volta de aba + intervalo de ~45s chamando o MESMO carregar.
  useRevalidacaoPeriodica(
    () => {
      carregar()
      carregarOcorrencias()
    },
    { podeExecutar: () => !saving && !editandoId && !encerrando && !importOpen },
  )

  // Ocorrências mensais dos recorrentes: alimentam a lista de pendentes
  const carregarOcorrencias = async () => {
    try {
      setOcorrenciasCarregadas(await FinanceiroService.getRecebivelOcorrencias())
    } catch {
      // Lista funciona sem as ocorrências (só deixa de mostrar as parcelas)
    }
  }
  useEffect(() => {
    carregarOcorrencias()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Vindo do card Alertas de vencimento do Painel: abre o recebível em edição
  // quando a lista já tiver carregado (e uma única vez por id recebido).
  // Com ocorrência clicada, abre o diálogo de conversão daquele mês específico.
  const editadoViaAlerta = useRef<string | null>(null)
  useEffect(() => {
    if (!editarRecebivelId || loading) return
    if (editadoViaAlerta.current === editarRecebivelId) return
    const alvo = recebiveis.find((r) => r.id === editarRecebivelId)
    if (!alvo) return
    editadoViaAlerta.current = editarRecebivelId
    if (editarOcorrenciaId) {
      const oc = ocorrenciasCarregadas.find((o) => o.id === editarOcorrenciaId)
      if (oc && oc.status === 'pendente') {
        setConvertendoOcorrenciaId(oc.id)
        setConvertendo(alvo)
      } else {
        iniciarEdicao(alvo)
      }
    } else {
      iniciarEdicao(alvo)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editarRecebivelId, editarOcorrenciaId, recebiveis, ocorrenciasCarregadas, loading])

  const valorNum = parseValorBR(valorTotal)
  const nParcelasCadastro = numParcelas ? parseInt(numParcelas, 10) : 0
  const valorParcelaCadastro =
    nParcelasCadastro > 1 && !isNaN(valorNum) ? valorNum / nParcelasCadastro : valorNum
  // Nº de vezes da recorrência mensal (escopo do componente: usado na dica do JSX)
  const nRecorrenciaCadastro = recorrenciaMeses ? parseInt(recorrenciaMeses, 10) : 0

  const limparFormulario = () => {
    setDescricao('')
    setValorTotal('')
    setNumParcelas('')
    setContratante('')
    setObservacao('')
    setDataPrevista('')
    setRecorrenciaMeses('')
    setGatilhoOutro('')
    setStatusGatilho('aguardando_despacho')
    setSelectedPlanoId('')
    setValorParcelaStr('')
    setCondicaoExtincao('')
    setEditandoId(null)
  }

  // Inicia a edição: carrega o recebível no formulário e rola até ele
  const iniciarEdicao = (r: RecebivelSemData) => {
    setEditandoId(r.id)
    setTipoForm(r.tipo === 'pagar' ? 'pagar' : 'receber')
    setSelectedFinId(r.financeiro_id)
    setDescricao(r.descricao)
    setValorTotal(numeroParaMoedaInput(r.valor_total))
    setNumParcelas(r.total_parcelas ? String(r.total_parcelas) : '')
    setContratante(r.contratante || '')
    setStatusGatilho(r.status_gatilho)
    setGatilhoOutro(r.gatilho_outro || '')
    setObservacao(r.observacao || '')
    setDataPrevista(r.data_prevista || '')
    setRecorrenciaMeses(r.recorrencia_meses ? String(r.recorrencia_meses) : '')
    setSelectedPlanoId(r.plano_conta_id || '')
    setValorParcelaStr(r.valor_parcela != null ? numeroParaMoedaInput(r.valor_parcela) : '')
    setCondicaoExtincao(r.condicao_extincao || '')
    setFormError(null)
    // O contêiner de rolagem é o <main> do Layout: scrollIntoView rola os
    // ancestrais roláveis até o formulário (reduzido se preferência ativa).
    const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    formularioRef.current?.scrollIntoView({
      behavior: reduzirMovimento ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  const cancelarEdicao = () => {
    limparFormulario()
    setFormError(null)
  }

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (!selectedFinId) {
      setFormError('Selecione o financeiro dono do recebível.')
      return
    }
    if (!descricao.trim()) {
      setFormError('Informe a descrição do contrato/recebível.')
      return
    }
    const v = parseValorBR(valorTotal)
    if (isNaN(v) || v <= 0) {
      setFormError('Informe um valor total positivo (ex.: 150000,00).')
      return
    }
    if (statusGatilho === 'outro' && !gatilhoOutro.trim()) {
      setFormError('Descreva o gatilho que definirá a data de recebimento.')
      return
    }
    if (numParcelas && (isNaN(nParcelasCadastro) || nParcelasCadastro < 2)) {
      setFormError('Se informar parcelas, use um número ≥ 2. Deixe vazio para pagamento único.')
      return
    }
    const nRecorrencia = recorrenciaMeses ? parseInt(recorrenciaMeses, 10) : 0
    if (recorrenciaMeses && (isNaN(nRecorrencia) || nRecorrencia < 2 || nRecorrencia > 120)) {
      setFormError(
        'Se informar recorrência, use um número de vezes entre 2 e 120. Deixe vazio para não repetir.',
      )
      return
    }
    if (nRecorrencia >= 2 && !dataPrevista) {
      setFormError(
        'Recorrência mensal exige a data prevista da 1ª ocorrência: informe-a para gerar as seguintes (+1 mês).',
      )
      return
    }
    // Contratos A PAGAR: parcela de cálculo mútuo e condição de extinção.
    // O cálculo mútuo já sugere o campo que falta; aqui só garantimos que
    // total × nº de parcelas fecha com o valor da parcela informado.
    let parcelaAplicada: number | null = null
    if (tipoForm === 'pagar') {
      const nP = numParcelas ? parseInt(numParcelas, 10) : 0
      const parcela = parseValorBR(valorParcelaStr)
      if (nP >= 2) {
        if (isNaN(parcela) || parcela <= 0) {
          setFormError('Informe o valor da parcela (maior que zero).')
          return
        }
        if (Math.round(parcela * nP * 100) !== Math.round(v * 100)) {
          setFormError(
            'O cálculo total × parcela não fechou: ajuste os campos (o sistema sugere o valor faltante).',
          )
          return
        }
        parcelaAplicada = parcela
      }
    }

    // +1 mês por ocorrência (mesmo dia). Dia 29/30/31 cai no último dia do mês
    // quando o mês seguinte não o tem (Date normaliza o excedente).
    const somarMes = (iso: string, n: number) => {
      const [a, m, d] = iso.split('-').map(Number)
      const dt = new Date(Date.UTC(a, m - 1 + n, d))
      return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
    }

    try {
      setSaving(true)
      if (editandoId) {
        // MODO EDIÇÃO: atualiza o registro existente (sem duplicar)
        const anterior = recebiveis.find((r) => r.id === editandoId)
        await FinanceiroService.updateRecebivelSemData(editandoId, {
          financeiro_id: selectedFinId,
          descricao: descricao.trim(),
          data_prevista: dataPrevista || null,
          valor_total: v,
          total_parcelas: nParcelasCadastro > 1 ? nParcelasCadastro : null,
          contratante: contratante.trim() || null,
          status_gatilho: statusGatilho,
          gatilho_outro: statusGatilho === 'outro' ? gatilhoOutro.trim() : null,
          observacao: observacao.trim() || null,
          plano_conta_id: selectedPlanoId || null,
          recorrencia_meses: nRecorrencia >= 2 ? nRecorrencia : null,
          // Contratos A PAGAR: tipo, valor da parcela e condição de extinção
          tipo: tipoForm,
          valor_parcela: tipoForm === 'pagar' && parcelaAplicada != null ? parcelaAplicada : null,
          condicao_extincao: tipoForm === 'pagar' ? condicaoExtincao.trim() || null : null,
        })

        // Sincroniza as ocorrências futuras com a nova data prevista/recorrência
        const nAnterior = anterior?.recorrencia_meses ? anterior.recorrencia_meses : 1
        if (nRecorrencia >= 2 && dataPrevista) {
          const atuais = await FinanceiroService.getRecebivelOcorrencias(editandoId)
          // Recria do zero (menos a 1ª, que é o próprio registro): simples e sólido
          if (atuais.length > 0) {
            await FinanceiroService.deleteRecebivelOcorrenciasFuturas(editandoId, 2)
          }
          const novas = [] as Array<
            Parameters<typeof FinanceiroService.createRecebivelOcorrencias>[0][number]
          >
          for (let i = 2; i <= nRecorrencia; i++) {
            novas.push({
              recebivel_pai_id: editandoId,
              financeiro_id: selectedFinId,
              numero: i,
              data_prevista: somarMes(dataPrevista, i - 1),
              status: 'pendente',
              lancamento_id: null,
            })
          }
          await FinanceiroService.createRecebivelOcorrencias(novas)
        } else if (nRecorrencia < 2 && nAnterior >= 2) {
          // Recorrência removida na edição: apaga as ocorrências futuras
          await FinanceiroService.deleteRecebivelOcorrenciasFuturas(editandoId, 2)
        }
        toast({
          title: 'Recebível atualizado!',
          description:
            nRecorrencia >= 2
              ? `${descricao.trim()} — salvo; ${nRecorrencia - 1} ocorrência(s) mensal(is) atualizada(s).`
              : `${descricao.trim()} — alterações salvas com sucesso.`,
        })
        limparFormulario()
        await carregar()
        return
      }
      const criado = await FinanceiroService.createRecebivelSemData({
        financeiro_id: selectedFinId,
        descricao: descricao.trim(),
        data_prevista: dataPrevista || null,
        valor_total: v,
        total_parcelas: nParcelasCadastro > 1 ? nParcelasCadastro : null,
        contratante: contratante.trim() || null,
        status_gatilho: statusGatilho,
        gatilho_outro: statusGatilho === 'outro' ? gatilhoOutro.trim() : null,
        observacao: observacao.trim() || null,
        plano_conta_id: selectedPlanoId || null,
        recorrencia_meses: nRecorrencia >= 2 ? nRecorrencia : null,
        // Contratos A PAGAR: tipo, valor da parcela e condição de extinção
        tipo: tipoForm,
        valor_parcela: tipoForm === 'pagar' && parcelaAplicada != null ? parcelaAplicada : null,
        condicao_extincao: tipoForm === 'pagar' ? condicaoExtincao.trim() || null : null,
      })
      // Ocorrências 2..N (+1 mês cada); a 1ª é o próprio registro
      if (nRecorrencia >= 2 && dataPrevista) {
        const novas = [] as Array<
          Parameters<typeof FinanceiroService.createRecebivelOcorrencias>[0][number]
        >
        for (let i = 2; i <= nRecorrencia; i++) {
          novas.push({
            recebivel_pai_id: criado.id,
            financeiro_id: selectedFinId,
            numero: i,
            data_prevista: somarMes(dataPrevista, i - 1),
            status: 'pendente',
            lancamento_id: null,
          })
        }
        await FinanceiroService.createRecebivelOcorrencias(novas)
      }
      toast({
        title: 'Recebível sem data registrado!',
        description:
          nRecorrencia >= 2
            ? `${descricao.trim()} — ${formatCurrency(v)} em ${nRecorrencia} ocorrências mensais, fora da projeção até você definir a data.`
            : `${descricao.trim()} — ${formatCurrency(v)} fora da projeção até você definir a data.`,
      })
      limparFormulario()
      await carregar()
    } catch (err: any) {
      setFormError(err.message || 'Erro ao salvar recebível.')
    } finally {
      setSaving(false)
    }
  }

  // Alcance da exclusão/edição num recebível com recorrência:
  // 'so-esta' = só o registro clicado (o pai/1ª ocorrência);
  // 'esta-e-futuras' = registro + ocorrências 2..N (comportamento antigo).
  type AlcanceExclusao = 'so-esta' | 'esta-e-futuras'

  const [exclusao, setExclusao] = useState<{
    id: string
    desc: string
    recorrente: boolean
  } | null>(null)

  const handleExcluir = (id: string, desc: string) => {
    const r = recebiveis.find((x) => x.id === id)
    const recorrente = Boolean(r?.recorrencia_meses && r.recorrencia_meses >= 2)
    // Sem recorrência (ou 1ª sozinha): confirmação direta, como antes
    if (!recorrente) setExclusao({ id, desc, recorrente: false })
    else setExclusao({ id, desc, recorrente: true })
  }

  const confirmarExclusao = async (alcance: AlcanceExclusao) => {
    if (!exclusao) return
    const { id, desc } = exclusao
    try {
      if (alcance === 'so-esta') {
        // "Só esta": apaga apenas as ocorrências filhas e transforma o pai em
        // recebível simples (sem recorrência) — o histórico permanece.
        await FinanceiroService.deleteRecebivelOcorrenciasFuturas(id, 2)
        await FinanceiroService.updateRecebivelSemData(id, { recorrencia_meses: null })
      } else {
        // "Esta e todas as futuras": exclui o pai; as ocorrências apagam em cascata
        await FinanceiroService.deleteRecebivelSemData(id)
        setRecebiveis((prev) => prev.filter((x) => x.id !== id))
      }
      toast({ title: 'Recebível excluído' })
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao excluir',
        description: err.message,
      })
    } finally {
      setExclusao(null)
      carregarOcorrencias()
    }
  }

  // SEGREGAÇÃO PATRIMONIAL (Passo 1 de Lançamentos): as listas e os totais mostram
  // somente os recebíveis da empresa selecionada; com "todos" (ou sem seleção),
  // mostram todas as empresas — o badge de empresa por item identifica a origem.
  const passaFiltroFinanceiro = (financeiroId: string) =>
    !financeiroPadraoId || financeiroPadraoId === 'todos' || financeiroId === financeiroPadraoId
  // Filtros de estado local (texto, valor, período, tipo) aplicados ao financeiro do Passo 1
  const passaFiltrosLocais = (r: RecebivelSemData) => {
    if (filtroTipo !== 'todos' && (r.tipo || 'receber') !== filtroTipo) return false
    if (filtroTexto) {
      const t = removerAcentos(filtroTexto.toLowerCase())
      const alvo = removerAcentos(
        `${r.descricao} ${r.observacao || ''} ${r.contratante || ''}`.toLowerCase(),
      )
      if (!alvo.includes(t)) return false
    }
    const valor = Number(r.valor_total)
    if (filtroValorMin && !isNaN(Number(filtroValorMin)) && valor < Number(filtroValorMin))
      return false
    if (filtroValorMax && !isNaN(Number(filtroValorMax)) && valor > Number(filtroValorMax))
      return false
    if (filtroDataDe && (!r.data_prevista || r.data_prevista < filtroDataDe)) return false
    if (filtroDataAte && (!r.data_prevista || r.data_prevista > filtroDataAte)) return false
    return true
  }
  // Recebíveis pendentes (registros pai). Recorrentes seguem aqui: cada um
  // aparece como "1/…N" e as parcelas seguintes entram como itens próprios.
  const recebiveisPendentes = useMemo(
    () =>
      recebiveis.filter(
        (r) =>
          r.status === 'pendente' &&
          passaFiltroFinanceiro(r.financeiro_id) &&
          passaFiltrosLocais(r),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      recebiveis,
      financeiroPadraoId,
      filtroTipo,
      filtroTexto,
      filtroValorMin,
      filtroValorMax,
      filtroDataDe,
      filtroDataAte,
    ],
  )
  // Itens listáveis de pendentes: registro pai (+ ocorrências 2..N pendentes,
  // com data própria e fração n/N), todos passando pelos mesmos filtros.
  const itensPendentes = useMemo(() => {
    const itens: Array<{ recebivel: RecebivelSemData; ocorrencia?: RecebivelOcorrencia }> = []
    for (const r of recebiveisPendentes) {
      itens.push({ recebivel: r })
      if (!(r.recorrencia_meses && r.recorrencia_meses >= 2)) continue
      const ocs = ocorrenciasCarregadas
        .filter(
          (o) =>
            o.recebivel_pai_id === r.id &&
            o.status === 'pendente' &&
            passaFiltroFinanceiro(o.financeiro_id),
        )
        .sort((a, b) => a.numero - b.numero)
      for (const o of ocs) {
        const dataOc = o.data_prevista || null
        const passaPeriodo =
          (!filtroDataDe || (dataOc !== null && dataOc >= filtroDataDe)) &&
          (!filtroDataAte || (dataOc !== null && dataOc <= filtroDataAte))
        if (!passaPeriodo) continue
        itens.push({ recebivel: r, ocorrencia: o })
      }
    }
    return itens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recebiveisPendentes, ocorrenciasCarregadas, financeiroPadraoId, filtroDataDe, filtroDataAte])
  const recebiveisConvertidos = useMemo(
    () =>
      recebiveis.filter(
        (r) =>
          r.status === 'convertido' &&
          passaFiltroFinanceiro(r.financeiro_id) &&
          passaFiltrosLocais(r),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      recebiveis,
      financeiroPadraoId,
      filtroTipo,
      filtroTexto,
      filtroValorMin,
      filtroValorMax,
      filtroDataDe,
      filtroDataAte,
    ],
  )
  const totalPendente = itensPendentes.reduce(
    (acc, it) => acc + Number(it.recebivel.valor_total),
    0,
  )
  const financeiroFiltro =
    financeiroPadraoId && financeiroPadraoId !== 'todos'
      ? financeiros.find((f) => f.id === financeiroPadraoId)
      : undefined

  const finPadrao =
    financeiroPadraoId && financeiroPadraoId !== 'todos'
      ? financeiroPadraoId
      : selectedFinId || (financeiros[0]?.id ?? '')

  // Situação de vencimento por contrato no dashboard (previsto vencido).
  const situacaoContrato = (c: ContratoDashboard) => {
    const r = recebiveis.find((x) => x.id === c.id)
    return r?.data_prevista
      ? situacaoRealizado(getTodayISODate(), r.data_prevista)
      : 'sem_vencimento'
  }

  // DASHBOARD: os MESMOS recebíveis visíveis na planilha (mesmos filtros de
  // financeiro e locais) consolidados em ContratoDashboard — sem nova carga do
  // banco. Inclui encerrados por acordo (fora das listas pendentes/convertidos).
  // A fonte de estado é única: marcar parcela paga na planilha re-renderiza aqui.
  const contratosDashboard = useMemo<ContratoDashboard[]>(() => {
    const visiveis = recebiveis.filter(
      (r) => passaFiltroFinanceiro(r.financeiro_id) && passaFiltrosLocais(r),
    )
    return visiveis.map((r) => ({
      id: r.id,
      descricao: r.descricao,
      contratante: r.contratante ?? null,
      financeiro_id: r.financeiro_id,
      nomeFinanceiro: financeiros.find((f) => f.id === r.financeiro_id)?.nome || '',
      tipo: r.tipo === 'pagar' ? 'pagar' : 'receber',
      valor_total: Number(r.valor_total) || 0,
      total_parcelas: r.total_parcelas ?? null,
      condicao_extincao: r.condicao_extincao ?? null,
      status: r.status,
      encerrado_em: r.encerrado_em ?? null,
      encerrado_motivo: r.encerrado_motivo ?? null,
      info: infoParcelasPagar(r, ocorrenciasCarregadas),
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    recebiveis,
    financeiroPadraoId,
    filtroTipo,
    filtroTexto,
    filtroValorMin,
    filtroValorMax,
    filtroDataDe,
    filtroDataAte,
    financeiros,
    ocorrenciasCarregadas,
  ])

  return (
    <div id="recebiveis-sem-data" className="space-y-6 scroll-mt-24">
      {/* DASHBOARD — no modo dashboard aparece NO TOPO, acima do card de cadastro */}
      {modoVisao === 'dashboard' && (
        <Card className="bg-[#141A22] border-[#232B36] text-white shadow-xl">
          <CardContent className="pt-6">
            <DashboardContratos
              contratos={contratosDashboard}
              financeiroFiltroNome={financeiroFiltro?.nome}
              situacao={situacaoContrato}
              onVerNaPlanilha={(id) => {
                setModoVisao('planilha')
                const alvo = recebiveis.find((r) => r.id === id)
                if (alvo) iniciarEdicao(alvo)
              }}
            />
          </CardContent>
        </Card>
      )}

      {/* CADASTRO — borda âmbar e título "Editando: …" no modo edição */}
      <div ref={formularioRef} className="scroll-mt-24">
        <Card
          className={`bg-[#141A22] text-white shadow-2xl transition-colors ${
            editandoId ? 'border-2 border-[#FFB020] ring-4 ring-[#FFB020]/20' : 'border-[#232B36]'
          }`}
        >
          <CardHeader className="pb-4 border-b border-[#232B36]">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="text-lg font-bold flex items-center gap-2 text-white">
                <Inbox className="w-5 h-5 text-amber-400" aria-hidden="true" />
                {editandoId
                  ? `Editando: ${
                      recebiveis.find((r) => r.id === editandoId)?.descricao || 'contrato'
                    }`
                  : 'Contratos sem Data'}
              </CardTitle>
              <div className="flex items-center gap-2 flex-wrap">
                {/* ALTERNÂNCIA PLANILHA / DASHBOARD */}
                <div
                  className="flex items-center gap-1"
                  role="group"
                  aria-label="Alternar visão entre planilha e dashboard"
                >
                  <Button
                    type="button"
                    size="sm"
                    aria-pressed={modoVisao === 'planilha'}
                    onClick={() => setModoVisao('planilha')}
                    className={cn(
                      'text-xs font-bold cursor-pointer',
                      modoVisao === 'planilha'
                        ? 'bg-[#2A3441] hover:bg-[#33404F] text-white'
                        : 'border border-[#232B36] bg-transparent text-gray-400 hover:text-white hover:bg-[#1E2633]',
                    )}
                  >
                    <Table2 className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                    Planilha
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    aria-pressed={modoVisao === 'dashboard'}
                    onClick={() => setModoVisao('dashboard')}
                    className={cn(
                      'text-xs font-bold cursor-pointer',
                      modoVisao === 'dashboard'
                        ? 'bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14]'
                        : 'border border-[#232B36] bg-transparent text-gray-400 hover:text-white hover:bg-[#1E2633]',
                    )}
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                    Dashboard
                  </Button>
                </div>
                <span className="text-[11px] text-gray-500 uppercase tracking-wide font-semibold">
                  Fora da projeção de caixa
                </span>
                {/* SELETOR DO TIPO DO CONTRATO: A Receber (original) / A Pagar */}
                {!editandoId ? (
                  <div
                    className="flex items-center gap-1"
                    role="group"
                    aria-label="Tipo do contrato"
                  >
                    <Button
                      type="button"
                      size="sm"
                      aria-pressed={tipoForm === 'receber'}
                      onClick={() => setTipoForm('receber')}
                      className={cn(
                        'text-xs font-bold cursor-pointer',
                        tipoForm === 'receber'
                          ? 'bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14]'
                          : 'border border-[#232B36] bg-transparent text-gray-400 hover:text-white hover:bg-[#1E2633]',
                      )}
                    >
                      <Inbox className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                      A Receber
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      aria-pressed={tipoForm === 'pagar'}
                      onClick={() => setTipoForm('pagar')}
                      className={cn(
                        'text-xs font-bold cursor-pointer',
                        tipoForm === 'pagar'
                          ? 'bg-[#FF5C5C] hover:bg-[#E04B4B] text-[#0B0F14]'
                          : 'border border-[#232B36] bg-transparent text-gray-400 hover:text-white hover:bg-[#1E2633]',
                      )}
                    >
                      <Landmark className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                      A Pagar
                    </Button>
                  </div>
                ) : (
                  (() => {
                    const tipoEdicao =
                      recebiveis.find((r) => r.id === editandoId)?.tipo === 'pagar'
                        ? 'pagar'
                        : 'receber'
                    return (
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[10px] font-bold uppercase tracking-wide py-0.5 px-2',
                          tipoEdicao === 'pagar'
                            ? 'border-[#FF5C5C]/60 bg-[#FF5C5C]/10 text-[#FF5C5C]'
                            : 'border-[#00D68F]/60 bg-[#00D68F]/10 text-[#00D68F]',
                        )}
                      >
                        {tipoEdicao === 'pagar' ? 'A Pagar' : 'A Receber'}
                      </Badge>
                    )
                  })()
                )}
                {editandoId ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={cancelarEdicao}
                    className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    Cancelar edição
                  </Button>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        exportarRecebiveisCSV(
                          [...itensPendentes.map((it) => it.recebivel), ...recebiveisConvertidos],
                          financeiros,
                        )
                      }
                      className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 mr-2" aria-hidden="true" />
                      Exportar CSV
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        exportarRecebiveisConsolidadoCSV(
                          [...itensPendentes.map((it) => it.recebivel), ...recebiveisConvertidos],
                          financeiros,
                        )
                      }
                      className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 mr-2" aria-hidden="true" />
                      Exportar consolidado
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setImportOpen(true)}
                      className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 mr-2" aria-hidden="true" />
                      Importar CSV
                    </Button>
                  </>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            {formError && (
              <Alert className="mb-4 bg-[#FF5C5C]/15 border-[#FF5C5C]/50 text-[#FF5C5C]">
                <AlertTriangle className="w-4 h-4 mr-2" />
                <AlertDescription className="font-medium">{formError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSalvar} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="rec-desc" className="text-xs text-gray-300 font-semibold">
                    Descrição do contrato <span aria-hidden="true">*</span>
                  </Label>
                  <Input
                    id="rec-desc"
                    name="descricao"
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    placeholder="Ex.: Serviço de consultoria — Contrato 2026/001"
                    className="bg-[#0B0F14] border-[#232B36] text-white"
                    autoComplete="off"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rec-contratante" className="text-xs text-gray-300 font-semibold">
                    Contratante
                  </Label>
                  <Input
                    id="rec-contratante"
                    name="contratante"
                    value={contratante}
                    onChange={(e) => setContratante(e.target.value)}
                    placeholder="Ex.: Prefeitura Municipal"
                    className="bg-[#0B0F14] border-[#232B36] text-white"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rec-valor" className="text-xs text-gray-300 font-semibold">
                    Valor total (R$) <span aria-hidden="true">*</span>
                  </Label>
                  <InputValor
                    id="rec-valor"
                    name="valor"
                    value={valorTotal}
                    onValueChange={(v) => {
                      setValorTotal(v)
                      if (tipoForm === 'pagar') {
                        // Cálculo mútuo disparado pelo total
                        const m = calcularParcelaMutuo(v, numParcelas, valorParcelaStr)
                        if (parcelaEditada === 'valor') {
                          if (m.parcelas !== numParcelas) setNumParcelas(m.parcelas)
                        } else if (m.parcela !== valorParcelaStr) {
                          setValorParcelaStr(m.parcela)
                        }
                      }
                    }}
                    placeholder="0,00"
                    className="bg-[#0B0F14] border-[#232B36] text-white"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rec-parcelas" className="text-xs text-gray-300 font-semibold">
                    Nº de parcelas (opcional)
                  </Label>
                  <InputDigitos
                    id="rec-parcelas"
                    name="parcelas"
                    value={numParcelas}
                    onValueChange={(v) => {
                      setNumParcelas(v)
                      if (tipoForm === 'pagar') {
                        setParcelaEditada('numero')
                        // Cálculo mútuo: total + nº → recalcula o valor da parcela
                        const m = calcularParcelaMutuo(valorTotal, v, valorParcelaStr)
                        if (m.parcela !== valorParcelaStr) setValorParcelaStr(m.parcela)
                      }
                    }}
                    placeholder="Vazio = pagamento único"
                    className="bg-[#0B0F14] border-[#232B36] text-white"
                  />
                  {nParcelasCadastro > 1 && !isNaN(valorNum) && valorNum > 0 && (
                    <p className="text-[11px] text-gray-500">
                      {nParcelasCadastro}x de {formatCurrency(valorParcelaCadastro)}
                    </p>
                  )}
                </div>
                {tipoForm === 'pagar' && (
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="rec-parcela-valor"
                      className="text-xs text-gray-300 font-semibold"
                    >
                      Valor da parcela (R$)
                    </Label>
                    <InputValor
                      id="rec-parcela-valor"
                      name="parcela_valor"
                      value={parcelaValor}
                      onValueChange={(v) => {
                        setParcelaValor(v)
                        setParcelaEditada('valor')
                        // Cálculo mútuo: total + valor da parcela → sugere nº de parcelas
                        const m = calcularParcelaMutuo(valorTotal, numParcelas, v)
                        if (m.parcelas !== numParcelas) setNumParcelas(m.parcelas)
                      }}
                      placeholder="0,00"
                      className="bg-[#0B0F14] border-[#232B36] text-white"
                    />
                    <p className="text-[11px] text-gray-500">
                      Preencha total + nº de parcelas OU total + valor da parcela — o outro campo é
                      calculado.
                    </p>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="rec-fin" className="text-xs text-gray-300 font-semibold">
                    Financeiro (dono do recebível) <span aria-hidden="true">*</span>
                  </Label>
                  <select
                    id="rec-fin"
                    value={selectedFinId}
                    onChange={(e) => setSelectedFinId(e.target.value)}
                    className="h-10 w-full px-3 rounded-md bg-[#0B0F14] border border-[#232B36] text-white text-sm cursor-pointer"
                    required
                  >
                    <option value="">Selecione…</option>
                    {financeiros.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.nome} ({f.tipo})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rec-gatilho" className="text-xs text-gray-300 font-semibold">
                    Status do gatilho <span aria-hidden="true">*</span>
                  </Label>
                  <select
                    id="rec-gatilho"
                    value={statusGatilho}
                    onChange={(e) =>
                      setStatusGatilho(e.target.value as RecebivelSemData['status_gatilho'])
                    }
                    className="h-10 w-full px-3 rounded-md bg-[#0B0F14] border border-[#232B36] text-white text-sm cursor-pointer"
                  >
                    {GATILHOS.map((g) => (
                      <option key={g.valor} value={g.valor}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>
                {statusGatilho === 'outro' && (
                  <div className="space-y-1.5 md:col-span-2">
                    <Label
                      htmlFor="rec-gatilho-outro"
                      className="text-xs text-gray-300 font-semibold"
                    >
                      Descreva o gatilho <span aria-hidden="true">*</span>
                    </Label>
                    <Input
                      id="rec-gatilho-outro"
                      name="gatilho_outro"
                      value={gatilhoOutro}
                      onChange={(e) => setGatilhoOutro(e.target.value)}
                      placeholder="Ex.: Aguardando publicação no diário oficial"
                      className="bg-[#0B0F14] border-[#232B36] text-white"
                      autoComplete="off"
                      required
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="rec-plano" className="text-xs text-gray-300 font-semibold">
                    Categoria (opcional)
                  </Label>
                  <select
                    id="rec-plano"
                    value={selectedPlanoId}
                    onChange={(e) => setSelectedPlanoId(e.target.value)}
                    className="h-10 w-full px-3 rounded-md bg-[#0B0F14] border border-[#232B36] text-white text-sm cursor-pointer"
                  >
                    <option value="">Definir na conversão</option>
                    {planos
                      .filter((p) => p.tipo === (tipoForm === 'pagar' ? 'despesa' : 'receita'))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.codigo ? `${p.codigo} - ` : ''}
                          {p.descricao}
                        </option>
                      ))}
                  </select>
                </div>
                {tipoForm !== 'pagar' && (
                  <div className="space-y-1.5">
                    <Label htmlFor="rec-meses" className="text-xs text-gray-300 font-semibold">
                      Repetir mensalmente por (vezes)
                    </Label>
                    <InputDigitos
                      id="rec-meses"
                      name="recorrencia_meses"
                      value={recorrenciaMeses}
                      onValueChange={setRecorrenciaMeses}
                      placeholder="Ex.: 12 — vazio = não repetir"
                      className="bg-[#0B0F14] border-[#232B36] text-white"
                    />
                    {nRecorrenciaCadastro >= 2 &&
                      dataPrevista &&
                      !isNaN(valorNum) &&
                      valorNum > 0 && (
                        <p className="text-[11px] text-gray-500">
                          {nRecorrenciaCadastro} ocorrências mensais de {formatCurrency(valorNum)} —
                          a 1ª em {formatDateBR(dataPrevista)}, as seguintes +1 mês. Cada uma
                          alimenta os Alertas de vencimento e é recebida separadamente.
                        </p>
                      )}
                  </div>
                )}
                {tipoForm === 'pagar' && (
                  <div className="space-y-1.5 md:col-span-2">
                    <Label htmlFor="rec-extincao" className="text-xs text-gray-300 font-semibold">
                      Condição de extinção (opcional)
                    </Label>
                    <Textarea
                      id="rec-extincao"
                      name="condicao_extincao"
                      value={condicaoExtincao}
                      onChange={(e) => setCondicaoExtincao(e.target.value)}
                      placeholder="Ex.: Se vender outro carro, cessa o depósito das parcelas."
                      className="bg-[#0B0F14] border-[#232B36] text-white"
                      rows={2}
                    />
                    <p className="text-[11px] text-gray-500">
                      Texto livre. Com a condição registrada, use “Encerrar por acordo” na lista
                      para encerrar sem lançar todas as parcelas.
                    </p>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="rec-prevista" className="text-xs text-gray-300 font-semibold">
                    Data prevista da 1ª ocorrência (opcional)
                  </Label>
                  <InputData
                    id="rec-prevista"
                    name="data_prevista"
                    value={dataPrevista}
                    onValueChange={setDataPrevista}
                    className="bg-[#0B0F14] border-[#232B36] text-white"
                  />
                  <p className="text-[11px] text-gray-500">
                    Informada: entra nos Alertas de vencimento do Painel.
                  </p>
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="rec-obs" className="text-xs text-gray-300 font-semibold">
                    Observação
                  </Label>
                  <Textarea
                    id="rec-obs"
                    name="observacao"
                    value={observacao}
                    onChange={(e) => setObservacao(e.target.value)}
                    placeholder="Detalhes do contrato, processo, protocolo…"
                    className="bg-[#0B0F14] border-[#232B36] text-white"
                    rows={2}
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <Button
                  type="submit"
                  aria-disabled={saving}
                  onClick={(e) => saving && e.preventDefault()}
                  className="bg-amber-400 hover:bg-amber-300 text-[#0B0F14] font-bold cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                  ) : editandoId ? (
                    <Pencil className="w-4 h-4 mr-2" aria-hidden="true" />
                  ) : (
                    <PlusCircle className="w-4 h-4 mr-2" aria-hidden="true" />
                  )}
                  {saving
                    ? 'Salvando…'
                    : editandoId
                      ? 'Salvar Alterações'
                      : tipoForm === 'pagar'
                        ? 'Registrar Contrato a Pagar'
                        : 'Registrar Recebível sem Data'}
                </Button>
                <p className="text-[11px] text-gray-500">
                  Sem data exigida. Fica fora do caixa projetado até você definir a data.
                </p>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* LISTA DE PENDENTES — só no modo planilha */}
      {modoVisao === 'planilha' && (
        <Card className="bg-[#141A22] border-[#232B36] text-white shadow-xl">
          <CardHeader className="pb-3 border-b border-[#232B36] flex flex-row items-center justify-between">
            <CardTitle className="text-base font-bold text-white flex items-center gap-2">
              <Hourglass className="w-4 h-4 text-amber-400" aria-hidden="true" />
              Pendentes
              <Badge
                variant="outline"
                className="text-[10px] font-mono font-bold border-[#2A3441] bg-[#0B0F14] text-gray-300"
              >
                {itensPendentes.length}
              </Badge>
            </CardTitle>
            <span className="text-xs text-gray-300 font-semibold">
              Total:{' '}
              <span className="font-mono font-bold text-base text-[#00D68F]">
                {formatCurrency(totalPendente)}
              </span>
              {financeiroFiltro && (
                <span className="text-gray-500 font-normal"> · {financeiroFiltro.nome}</span>
              )}
            </span>
          </CardHeader>
          {/* FILTROS — texto, faixa de valor e período; total do card acompanha */}
          <div className="px-6 pt-4 pb-2 border-b border-[#232B36]/60">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="col-span-2 space-y-1">
                <Label
                  htmlFor="filtro-rec-texto"
                  className="text-[11px] text-gray-400 font-semibold"
                >
                  Buscar (descrição, observação, contratante)
                </Label>
                <Input
                  id="filtro-rec-texto"
                  value={filtroTexto}
                  onChange={(e) => setFiltroTexto(e.target.value)}
                  placeholder="Ex.: contrato, prefeitura…"
                  className="h-9 bg-[#0B0F14] border-[#232B36] text-white"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1">
                <Label
                  htmlFor="filtro-rec-vmin"
                  className="text-[11px] text-gray-400 font-semibold"
                >
                  Valor mínimo (R$)
                </Label>
                <InputValor
                  id="filtro-rec-vmin"
                  value={filtroValorMin}
                  onValueChange={setFiltroValorMin}
                  placeholder="0,00"
                  className="h-9 bg-[#0B0F14] border-[#232B36] text-white"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1">
                <Label
                  htmlFor="filtro-rec-vmax"
                  className="text-[11px] text-gray-400 font-semibold"
                >
                  Valor máximo (R$)
                </Label>
                <InputValor
                  id="filtro-rec-vmax"
                  value={filtroValorMax}
                  onValueChange={setFiltroValorMax}
                  placeholder="∞"
                  className="h-9 bg-[#0B0F14] border-[#232B36] text-white"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="filtro-rec-de" className="text-[11px] text-gray-400 font-semibold">
                  Previsto de
                </Label>
                <InputData
                  id="filtro-rec-de"
                  value={filtroDataDe}
                  onValueChange={setFiltroDataDe}
                  className="h-9 bg-[#0B0F14] border-[#232B36] text-white"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="filtro-rec-ate" className="text-[11px] text-gray-400 font-semibold">
                  Previsto até
                </Label>
                <InputData
                  id="filtro-rec-ate"
                  value={filtroDataAte}
                  onValueChange={setFiltroDataAte}
                  className="h-9 bg-[#0B0F14] border-[#232B36] text-white"
                />
              </div>
            </div>
            {(filtroTexto || filtroValorMin || filtroValorMax || filtroDataDe || filtroDataAte) && (
              <button
                type="button"
                onClick={() => {
                  setFiltroTexto('')
                  setFiltroValorMin('')
                  setFiltroValorMax('')
                  setFiltroDataDe('')
                  setFiltroDataAte('')
                }}
                className="mt-2 text-[11px] text-amber-400 hover:text-amber-300 underline cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
            {/* SELETOR A RECEBER / A PAGAR no cabeçalho da lista */}
            <div
              className="mt-3 flex items-center gap-1.5 flex-wrap"
              role="group"
              aria-label="Filtrar por tipo de contrato"
            >
              {(
                [
                  { v: 'todos', l: 'Todos' },
                  { v: 'receber', l: 'A Receber' },
                  { v: 'pagar', l: 'A Pagar' },
                ] as const
              ).map(({ v, l }) => (
                <Button
                  key={v}
                  type="button"
                  size="sm"
                  aria-pressed={filtroTipo === v}
                  onClick={() => setFiltroTipo(v)}
                  className={cn(
                    'text-[11px] font-bold cursor-pointer h-7 px-2.5',
                    filtroTipo === v
                      ? v === 'pagar'
                        ? 'bg-[#FF5C5C] hover:bg-[#E04B4B] text-[#0B0F14]'
                        : v === 'receber'
                          ? 'bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14]'
                          : 'bg-[#2A3441] hover:bg-[#33404F] text-white'
                      : 'border border-[#232B36] bg-transparent text-gray-400 hover:text-white hover:bg-[#1E2633]',
                  )}
                >
                  {l}
                </Button>
              ))}
            </div>
          </div>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-8 text-center text-xs text-gray-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Carregando…
              </div>
            ) : itensPendentes.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-500">
                Nenhum contrato pendente. Contratos a receber e a pagar aparecem aqui.
              </div>
            ) : (
              <div className="divide-y divide-[#232B36]">
                {itensPendentes.map(({ recebivel: r, ocorrencia }) => {
                  const fin = financeiros.find((f) => f.id === r.financeiro_id)
                  // Hierarquia visual: pendência com previsão vencida fica em
                  // destaque vermelho; o resto fica mais leve.
                  const dataRef = ocorrencia?.data_prevista || r.data_prevista || null
                  const emAtraso = dataRef ? diasEntre(dataRef, getTodayISODate()) > 0 : false
                  const diasAtraso = dataRef ? calcDiasAtraso(getTodayISODate(), dataRef) : 0
                  // CONTRATOS A PAGAR: selo vermelho, progresso de parcelas e ações próprias
                  const ehPagar = r.tipo === 'pagar'
                  const parcelas = infoParcelasPagar(r, ocorrenciasCarregadas)
                  const encerrado = r.status === 'encerrado_por_acordo'
                  return (
                    <div
                      key={ocorrencia ? `oc-${ocorrencia.id}` : r.id}
                      className={cn(
                        'p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors',
                        emAtraso
                          ? 'bg-[#FF5C5C]/10 border-l-4 border-[#FF5C5C]'
                          : ehPagar
                            ? 'bg-[#FF5C5C]/[0.04] border-l-4 border-[#FF5C5C]/50'
                            : 'bg-[#141A22]/60 border-l-2 border-transparent',
                      )}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm flex items-center gap-1.5 flex-wrap">
                          {iconeGatilho(r)}
                          <span className={emAtraso ? 'text-white' : 'text-gray-300'}>
                            {r.descricao}
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              'text-[9px] py-0 px-1.5 font-bold uppercase tracking-wide',
                              ehPagar
                                ? 'border-[#FF5C5C]/60 bg-[#FF5C5C]/15 text-[#FF5C5C]'
                                : 'border-[#00D68F]/60 bg-[#00D68F]/10 text-[#00D68F]',
                            )}
                          >
                            {ehPagar ? 'A Pagar' : 'A Receber'}
                          </Badge>
                          {encerrado && (
                            <Badge
                              variant="outline"
                              className="text-[9px] py-0 px-1.5 font-bold uppercase tracking-wide border-[#FFB020]/60 bg-[#FFB020]/10 text-[#FFB020]"
                            >
                              <Ban className="w-2.5 h-2.5 mr-1" aria-hidden="true" />
                              Encerrado por acordo
                            </Badge>
                          )}
                          {ocorrencia && (
                            <Badge
                              variant="outline"
                              className="text-[9px] py-0 px-1.5 font-mono font-bold uppercase tracking-wide border-[#2A3441] bg-[#0B0F14] text-gray-300"
                            >
                              parcela {ocorrencia.numero}/{r.recorrencia_meses ?? '?'}
                            </Badge>
                          )}
                          {emAtraso && (
                            <Badge
                              variant="outline"
                              className="text-[9px] py-0.5 px-1.5 font-bold uppercase tracking-wide border-[#FF5C5C]/60 bg-[#FF5C5C]/15 text-[#FF5C5C]"
                            >
                              <AlertTriangle className="w-2.5 h-2.5 mr-1" aria-hidden="true" />
                              {diasAtraso === 1
                                ? '1 dia de atraso'
                                : `${diasAtraso} dias de atraso`}
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] text-gray-500 flex items-center gap-2 mt-0.5 flex-wrap">
                          <span>{labelGatilho(r)}</span>
                          {(ocorrencia?.data_prevista || r.data_prevista) && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span className="text-gray-300">
                                Previsto:{' '}
                                {formatDateBR(
                                  ocorrencia?.data_prevista || (r.data_prevista as string),
                                )}
                              </span>
                            </>
                          )}
                          {r.contratante && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span>{r.contratante}</span>
                            </>
                          )}
                          {fin && (
                            <>
                              <span aria-hidden="true">•</span>
                              <Badge
                                variant="outline"
                                className="text-[9px] py-0 px-1 font-mono"
                                style={{ borderColor: fin.cor, color: fin.cor }}
                              >
                                {fin.nome}
                              </Badge>
                            </>
                          )}
                          {ehPagar && parcelas.total > 1 ? (
                            <>
                              <span aria-hidden="true">•</span>
                              <span
                                className={cn(
                                  'font-mono font-bold',
                                  parcelas.pagas >= parcelas.total
                                    ? 'text-gray-400'
                                    : 'text-[#FF5C5C]',
                                )}
                              >
                                {parcelas.pagas}/{parcelas.total} pagas
                              </span>
                              {parcelas.pendentes > 0 && (
                                <span className="text-gray-500">
                                  · pendente {formatCurrency(parcelas.valorPendente)}
                                </span>
                              )}
                            </>
                          ) : null}
                          {!ehPagar && r.total_parcelas ? (
                            <>
                              <span aria-hidden="true">•</span>
                              <span>{r.total_parcelas}x</span>
                            </>
                          ) : null}
                          {!ehPagar &&
                          r.recorrencia_meses &&
                          r.recorrencia_meses >= 2 &&
                          !ocorrencia ? (
                            <>
                              <span aria-hidden="true">•</span>
                              <Badge
                                variant="outline"
                                className="text-[9px] py-0 px-1 font-mono border-amber-400/60 text-amber-400"
                              >
                                {r.recorrencia_meses} ocorrências mensais
                              </Badge>
                            </>
                          ) : null}
                        </div>
                        {r.observacao && (
                          <div
                            className="text-[10px] text-gray-600 italic mt-1 max-w-xl truncate"
                            title={r.observacao}
                          >
                            {r.observacao}
                          </div>
                        )}
                        {r.condicao_extincao && (
                          <div
                            className="text-[10px] text-[#FFB020]/90 mt-1 flex items-start gap-1.5 max-w-xl"
                            title={r.condicao_extincao}
                          >
                            <FileWarning
                              className="w-3 h-3 mt-0.5 flex-shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              Condição de extinção: {r.condicao_extincao}
                            </span>
                          </div>
                        )}
                        {ehPagar && parcelas.total > 0 && (
                          <div className="mt-2 flex items-center gap-2 max-w-md">
                            <div className="h-1.5 flex-1 rounded-full bg-[#0B0F14] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#FF5C5C]/70"
                                style={{
                                  width: `${parcelas.total ? (parcelas.pagas / parcelas.total) * 100 : 0}%`,
                                }}
                              />
                            </div>
                            <span className="text-[10px] font-mono text-gray-500 flex-shrink-0">
                              {parcelas.pagas}/{parcelas.total}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span
                          className={cn(
                            'font-mono font-bold text-base whitespace-nowrap',
                            emAtraso ? 'text-[#FF5C5C]' : ehPagar ? 'text-white' : 'text-[#00D68F]',
                          )}
                          title={
                            emAtraso ? 'Previsão vencida — definir data na ação ao lado' : undefined
                          }
                        >
                          {emAtraso ? '⚠ ' : ''}
                          {formatCurrency(Number(r.valor_total))}
                        </span>
                        {!ehPagar && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={
                              ocorrencia
                                ? `Editar ocorrência ${ocorrencia.numero} de ${r.descricao}`
                                : `Editar recebível ${r.descricao}`
                            }
                            onClick={() => iniciarEdicao(r)}
                            className="text-gray-500 hover:text-[#00D68F] hover:bg-[#00D68F]/10 h-8 w-8 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                        )}
                        {!ehPagar && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setConvertendoOcorrenciaId(ocorrencia?.id ?? null)
                              setConvertendo(r)
                            }}
                            className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-bold text-xs cursor-pointer"
                          >
                            <CalendarClock className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                            {ocorrencia ? 'Definir data (parcela)' : 'Definir data'}
                          </Button>
                        )}
                        {ehPagar && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Ver/editar parcelas do contrato ${r.descricao}`}
                            onClick={() => setParcelasAberto(r)}
                            className="text-gray-500 hover:text-[#FFB020] hover:bg-[#FFB020]/10 h-8 w-8 cursor-pointer"
                          >
                            <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                        )}
                        {ehPagar && !encerrado && (
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label={`Encerrar por acordo o contrato ${r.descricao}`}
                            onClick={() => setEncerrando(r)}
                            className="border-[#FFB020]/50 text-[#FFB020] hover:bg-[#FFB020]/10 hover:text-[#FFB020] text-xs font-semibold cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                            Encerrar por acordo
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Excluir contrato ${r.descricao}`}
                          onClick={() => handleExcluir(r.id, r.descricao)}
                          className="text-gray-500 hover:text-[#FF5C5C] h-8 w-8 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* CONVERTIDOS (HISTÓRICO MANTIDO) — só no modo planilha */}
      {modoVisao === 'planilha' && recebiveisConvertidos.length > 0 && (
        <Card className="bg-[#141A22] border-[#232B36] text-white shadow-xl">
          <CardHeader className="pb-3 border-b border-[#232B36]">
            <CardTitle className="text-base font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#00D68F]" aria-hidden="true" />
              Convertidos em Lançamento ({recebiveisConvertidos.length})
              {financeiroFiltro && (
                <span className="text-[11px] font-normal text-gray-500 font-sans">
                  · {financeiroFiltro.nome}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-[#232B36]">
              {recebiveisConvertidos.map((r) => {
                const fin = financeiros.find((f) => f.id === r.financeiro_id)
                return (
                  <div key={r.id} className="p-3 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-white">{r.descricao}</div>
                        <div className="text-[11px] text-gray-400 flex items-center gap-2 mt-0.5">
                          <span>{labelGatilho(r)}</span>
                          {r.data_prevista && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span>Previsto: {formatDateBR(r.data_prevista)}</span>
                            </>
                          )}
                          {fin && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span>{fin.nome}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-gray-400 flex-shrink-0">
                        {formatCurrency(Number(r.valor_total))}
                      </span>
                    </div>
                    {r.observacao && (
                      <div
                        className="text-[11px] text-gray-500 mt-1 max-w-xl truncate"
                        title={r.observacao}
                      >
                        {r.observacao}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* DIÁLOGO DE CONVERSÃO */}
      <DialogoConverterRecebivel
        recebivel={convertendo}
        planos={planos}
        ocorrenciaId={convertendoOcorrenciaId}
        onClose={() => {
          setConvertendo(null)
          setConvertendoOcorrenciaId(null)
        }}
        onConvertido={() => {
          carregar()
          carregarOcorrencias()
        }}
      />

      {/* DIÁLOGO DE IMPORTAÇÃO CSV */}
      <DialogoImportarRecebiveis
        open={importOpen}
        onClose={() => setImportOpen(false)}
        financeiros={financeiros}
        planos={planos}
        financeiroPadraoId={finPadrao}
        onImportado={carregar}
      />

      {/* DIÁLOGO DE PARCELAS — CONTRATOS A PAGAR */}
      <DialogoParcelasPagar
        contrato={parcelasAberto}
        ocorrencias={ocorrenciasCarregadas}
        onClose={() => setParcelasAberto(null)}
        onAtualizado={() => {
          carregar()
          carregarOcorrencias()
        }}
      />

      {/* DIÁLOGO DE ENCERRAMENTO POR ACORDO */}
      <DialogoEncerrarAcordo
        contrato={encerrando}
        onClose={() => setEncerrando(null)}
        onEncerrado={() => {
          carregar()
          carregarOcorrencias()
        }}
      />
    </div>
  )
}
