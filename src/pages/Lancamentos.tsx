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
import React, { Fragment, useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { FinanceiroService } from '@/services/financeiro'
import { Financeiro, ContaBancaria, PlanoConta, Lancamento } from '@/types/financeiro'
import { formatCurrency, formatDateBR, getTodayISODate } from '@/lib/formatters'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  ArrowDownCircle,
  ArrowUpCircle,
  PlusCircle,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Trash2,
  AlertTriangle,
  Building2,
  Calendar,
  Wallet,
  BookOpen,
  Loader2,
  RefreshCw,
  Download,
  FileBarChart2,
  Printer,
  Save,
  PencilLine,
  FolderPlus,
  FolderOpen as FolderOpenIcon,
  Pencil,
  Tag,
  ChevronDown,
  CalendarClock,
  Repeat,
  X,
  Banknote,
  CalendarDays,
  FileText,
  Landmark,
  StickyNote,
  IdCard,
  Building,
  TrendingUp,
  TrendingDown,
  Coins,
  ReceiptText,
  MousePointerClick,
  Copy,
  Link2,
  CalendarCheck,
} from 'lucide-react'
import {
  agruparLancamentosPorDia,
  rotuloDia,
  type GrupoDiaLancamentos,
} from '@/components/agrupamentoLancamentos'
import { ValorMetrica } from '@/components/ValorMetrica'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Check, ChevronsUpDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'
import { useLocation, useNavigate } from 'react-router-dom'
import { baixarCSV, valorCSV } from '@/lib/csv'
import { conciliarAoRealizar, reverterConciliacaoAutomatica } from '@/lib/conciliacaoAuto'
import {
  removerAcentos,
  normalizarParaBusca,
  matchBuscaMultiPalavra,
  FILTRO_BUSCA_PADRAO,
  tipoFiltroBusca,
  type FiltroBusca,
} from '@/lib/buscaTexto'
import {
  gerarLinhaRelatorioBusca,
  baixarCSVRelatorioBusca,
  imprimirRelatorioBusca,
  carregarChipsBusca,
  salvarChipBusca,
  renomearChipBusca,
  excluirChipBusca,
  salvarRelatorioSalvo,
  listarPastasRelatorios,
  criarPastaRelatorios,
  descreverFiltros,
  totaisRelatorioBusca,
  type ChipBusca,
} from '@/lib/relatorioBusca'
import { useAcessoFinanceiros } from '@/hooks/use-acesso-financeiros'
import { useAuth } from '@/hooks/use-auth'
import { useRevalidacaoPeriodica } from '@/hooks/use-revalidacao-periodica'
import { dataUltimaParcela, mesPorExtenso } from '@/lib/recorrentes'
import CelulaEditavelLancamento from '@/components/CelulaEditavelLancamento'
import TabelaAnualRecorrentes from '@/components/TabelaAnualRecorrentes'
import TextoComDestaque from '@/components/TextoComDestaque'
import GraficoTotaisExtrato from '@/components/GraficoTotaisExtrato'
import { AlertaSaldoBaixo } from '@/components/AlertaSaldoBaixo'
import { InputValor, InputData, InputDigitos } from '@/components/MaskedInputs'
import { parseValorBR, numeroParaMoedaInput } from '@/lib/masks'
import { RecebiveisSemData } from '@/components/RecebiveisSemData'
import { LancamentoRecorrente } from '@/types/financeiro'
import {
  saldoDevedorLancamento,
  saldosDevedoresDaObrigacao,
  isPrevistoSaldo,
  totalPagoVinculado,
  type SaldoDevedorObrigacao,
} from '@/lib/saldoDevedor'
import {
  dividirDespesaParcial,
  dividirRealizadoEmParcial,
  avisoExclusaoVinculado,
} from '@/lib/pagamentoParcial'
import { DialogoRegistrarPagamento } from '@/components/DialogoRegistrarPagamento'
import { BanknoteIcon } from 'lucide-react'

export default function LancamentosPage() {
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  // Estados dos dados mestres
  const [financeiros, setFinanceiros] = useState<Financeiro[]>([])
  const [contas, setContas] = useState<ContaBancaria[]>([])
  const [planos, setPlanos] = useState<PlanoConta[]>([])
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([])
  const [recorrentes, setRecorrentes] = useState<LancamentoRecorrente[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  // Edição: id do lançamento sendo editado (null = modo criação)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  // Edição de RECORRENTE (vindo da Projeção Anual): id do recorrente em edição
  const [editandoRecorrenteId, setEditandoRecorrenteId] = useState<string | null>(null)
  // Recorrente aguardando confirmação de exclusão (AlertDialog da Projeção Anual)
  const [recorrenteParaExcluir, setRecorrenteParaExcluir] = useState<LancamentoRecorrente | null>(
    null,
  )
  const [formTitle, setFormTitle] = useState('Novo Lançamento em 3 Passos')
  // Cartão do formulário: alvo rolável ao entrar em edição (o scroll real é o <main> do Layout)
  const formularioRef = useRef<HTMLDivElement>(null)

  // Formulário em 3 Passos
  // Passo 1: Escolha do Financeiro
  const [selectedFinId, setSelectedFinId] = useState<string>('')
  // Passo 2: Escolha de Tipo (Débito ou Crédito)
  const [tipoLancamento, setTipoLancamento] = useState<'debito' | 'credito'>('debito')
  // Passo 3: Campos do Formulário
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  // Pagamento parcial (despesa): valor efetivamente pago quando menor que o devido
  const [valorPago, setValorPago] = useState('')
  const [dataLancamento, setDataLancamento] = useState(getTodayISODate())
  // Vencimento (opcional): data prevista; a Data acima é a do pagamento/recebimento
  const [dataVencimento, setDataVencimento] = useState('')
  const [selectedContaId, setSelectedContaId] = useState('')
  const [selectedPlanoId, setSelectedPlanoId] = useState('')
  const [statusLancamento, setStatusLancamento] = useState<'previsto' | 'realizado'>('realizado')
  // Combobox de categoria (autocomplete): texto digitado + popover aberto
  const [buscaCategoria, setBuscaCategoria] = useState('')
  const [comboCategoriaAberto, setComboCategoriaAberto] = useState(false)
  const [contraparte, setContraparte] = useState('')
  const [documento, setDocumento] = useState('')
  const [observacao, setObservacao] = useState('')
  // Recorrência (passo 3): nenhuma (padrão) / mensal contínua / parcelada em N parcelas
  const [tipoRecorrencia, setTipoRecorrencia] = useState<'nenhuma' | 'continua' | 'parcelada'>(
    'nenhuma',
  )
  const [totalParcelas, setTotalParcelas] = useState('')
  // Observação da RECORRÊNCIA (coluna observacao de lancamentos_recorrentes):
  // distinta da observação do lançamento avulso; aparece na Projeção Anual.
  const [observacaoRecorrente, setObservacaoRecorrente] = useState('')

  // Pagamento parcial REAL (v0.0.119): diálogo "Registrar pagamento" na linha
  // do lançamento PREVISTO vinculado (saldo devedor) — paga parcial sem abrir
  // o formulário; pagamentos múltiplos acumulam até quitar.
  const [previstoPagamento, setPrevistoPagamento] = useState<Lancamento | null>(null)
  const [dialogoPagamentoAberto, setDialogoPagamentoAberto] = useState(false)

  // Acordeão de Recorrência do Passo 3: recolhida por padrão (resumo visível);
  // abre ao clicar ou já vem aberta quando o usuário está editando um recorrente.
  const [recorrenciaAberta, setRecorrenciaAberta] = useState(false)
  useEffect(() => {
    // Em edição de recorrente a caixa abre junto com o formulário preenchido
    if (editandoRecorrenteId) setRecorrenciaAberta(true)
  }, [editandoRecorrenteId])

  // Valor numérico de UMA parcela (o valor do campo) e o total geral do parcelamento.
  // parseValorBR entende "1.234,56", "1234.56" e "123456" (máscara de entrada).
  const valorParcela = useMemo(() => {
    const v = parseValorBR(valor)
    return isNaN(v) ? 0 : v
  }, [valor])

  // Prévia do saldo devedor enquanto digita (só despesa com valor pago menor)
  const saldoDevedorPrevisto = useMemo(() => {
    const v = parseValorBR(valor)
    if (tipoLancamento !== 'debito' || isNaN(v) || v <= 0) return null
    const vp = parseValorBR(valorPago)
    if (isNaN(vp) || vp <= 0 || vp >= v) return null
    return v - vp
  }, [valor, valorPago, tipoLancamento])

  const parcelaInfo = useMemo(() => {
    if (tipoRecorrencia !== 'parcelada') return null
    const n = parseInt(totalParcelas, 10)
    if (isNaN(n) || n < 2) return null
    const diaMes = Math.max(1, Math.min(Number(dataLancamento.slice(8, 10)) || 1, 31))
    const ultima = dataUltimaParcela(diaMes, dataLancamento, n)
    return {
      n,
      mesUltima: mesPorExtenso(ultima),
      totalGeral: valorParcela * n,
    }
  }, [tipoRecorrencia, totalParcelas, dataLancamento, valorParcela])

  // Mensagens de erro com destaque especial para violação de segregação
  const [formError, setFormError] = useState<string | null>(null)
  const [erroContraparte, setErroContraparte] = useState<string | null>(null)

  // Throttle da revalidação (foco/visibilidade/45s — multiusuário): marca quando o
  // usuário criou/editou algo localmente; evita recarregar por cima do estado atual.
  const ultimaCargaRef = useRef(Date.now())
  const ultimaAlteracaoLocalRef = useRef(0)
  const marcarAlteracaoLocal = useCallback(() => {
    ultimaAlteracaoLocalRef.current = Date.now()
  }, [])

  // Filtros da Listagem (o filtro de FINANCEIRO saiu daqui: a lista é sempre
  // filtrada pela empresa escolhida no card do Passo 1)
  const [filtroConta, setFiltroConta] = useState<string>('todas')
  const [filtroTipo, setFiltroTipo] = useState<'todos' | 'credito' | 'debito'>('todos')
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'previsto' | 'realizado'>('todos')
  const [filtroBusca, setFiltroBusca] = useState('')
  const [filtroDataInicio, setFiltroDataInicio] = useState('')
  const [filtroDataFim, setFiltroDataFim] = useState('')

  // ===== BUSCAS SALVAS (chips) e RELATÓRIOS =====
  const [chips, setChips] = useState<ChipBusca[]>([])
  const [chipParaExcluir, setChipParaExcluir] = useState<ChipBusca | null>(null)
  const [chipRenomear, setChipRenomear] = useState<ChipBusca | null>(null)
  const [nomeChip, setNomeChip] = useState('')
  const [relatorioAberto, setRelatorioAberto] = useState(false)
  const [pastasRelatorios, setPastasRelatorios] = useState<{ id: string; nome: string }[]>([])
  const [salvarRelatorioOpen, setSalvarRelatorioOpen] = useState(false)
  const [nomeRelatorioSalvar, setNomeRelatorioSalvar] = useState('')
  const [pastaRelatorioSalvar, setPastaRelatorioSalvar] = useState('')
  const [modoRelatorioSalvar, setModoRelatorioSalvar] = useState<'vivo' | 'congelado'>('vivo')
  const [salvandoRelatorio, setSalvandoRelatorio] = useState(false)
  const [novaPastaNome, setNovaPastaNome] = useState('')
  const [criandoNovaPasta, setCriandoNovaPasta] = useState(false)
  const [erroImpressao, setErroImpressao] = useState<string | null>(null)
  const [gerandoImpressao, setGerandoImpressao] = useState(false)
  const [linhasRelatorio, setLinhasRelatorio] = useState<
    ReturnType<typeof gerarLinhaRelatorioBusca>
  >([])
  const [totaisRelatorio, setTotaisRelatorio] = useState({
    creditos: 0,
    debitos: 0,
    saldo: 0,
  })

  // Financeiros visíveis ao usuário logado (master = todos; membro = só liberados)
  const { financeiros: finsAcesso } = useAcessoFinanceiros()
  const { user } = useAuth()

  // Mesma regra do RLS (auth_all_lancamentos_recorrentes): pode alterar quem é
  // dono do registro (user_id = auth.uid()) OU tem acesso ao financeiro
  // (master vê todas; membro vê as liberadas via equipe_membros + as suas).
  const podeGerenciarRecorrente = useCallback(
    (r: LancamentoRecorrente) =>
      r.user_id === user?.id || finsAcesso.some((f) => f.id === r.financeiro_id),
    [user, finsAcesso],
  )

  // ===== EDIÇÃO INLINE NA LISTA =====
  // A permissão é a mesma do RLS: o usuário só edita lançamentos de financeiros
  // que acessa (master = todos; membro = os liberados). useAcessoFinanceiros já
  // filtra a LISTA de lançamentos (getLancamentos usa o mesmo RLS), então uma
  // linha da lista sempre pertence a um financeiro acessível; a checagem abaixo
  // é defesa extra caso `financeiros` ainda esteja carregando.
  const podeEditarInline = useCallback(
    (l: Lancamento) => finsAcesso.some((f) => f.id === l.financeiro_id),
    [finsAcesso],
  )

  // Salva UM campo do lançamento no banco e atualiza a linha na lista na hora
  // (o retorno do update já vem com o registro persistido — sem recarregar tudo).
  const salvarCampoInline = useCallback(
    async (id: string, campo: keyof Lancamento, valor: string) => {
      // 'valor' é numérico; vencimento vazio remove a data (NULL); demais = texto
      const payload: Partial<Lancamento> =
        campo === 'valor'
          ? { valor: parseFloat(valor) }
          : campo === 'data_vencimento'
            ? { data_vencimento: valor || null }
            : ({ [campo]: valor || null } as Partial<Lancamento>)
      marcarAlteracaoLocal()
      const atualizado = await FinanceiroService.updateLancamento(id, payload)
      setLancamentos((prev) => prev.map((l) => (l.id === id ? { ...l, ...atualizado } : l)))
      toast({
        title: 'Lançamento atualizado',
        description: 'Alteração salva diretamente na lista.',
        duration: 2000,
      })
    },
    [marcarAlteracaoLocal],
  )

  // Status alterna na própria lista (clique no badge): previsto <-> realizado.
  // O RLS recusa membro sem acesso — o badge clicável só aparece com acesso.
  const [idSalvandoStatus, setIdSalvandoStatus] = useState<string | null>(null)
  const alternarStatus = useCallback(
    async (l: Lancamento) => {
      const novoStatus = l.status === 'realizado' ? 'previsto' : 'realizado'
      setIdSalvandoStatus(l.id)
      marcarAlteracaoLocal()
      try {
        // Regra existente do sistema: marcar realizado usa a data de HOJE,
        // sem tocar no vencimento original (mantém o histórico de atraso).
        const payload: Partial<Lancamento> =
          novoStatus === 'realizado' && l.data !== getTodayISODate()
            ? { status: novoStatus, data: getTodayISODate() }
            : { status: novoStatus }
        const atualizado = await FinanceiroService.updateLancamento(l.id, payload)
        let lancamentoFinal: Lancamento = { ...l, ...atualizado }
        setLancamentos((prev) => prev.map((x) => (x.id === l.id ? lancamentoFinal : x)))
        toast({
          title:
            novoStatus === 'realizado'
              ? 'Recebimento/pagamento confirmado'
              : 'Voltou para previsto',
          description:
            novoStatus === 'realizado'
              ? 'O valor entra no saldo atual do extrato.'
              : 'O valor sai do saldo atual (não realizado).',
          duration: 2000,
        })

        // CONCILIAÇÃO AUTOMÁTICA: roda em qualquer caminho que muda o status.
        // Realizado hoje → procura par exato no extrato pendente da mesma conta;
        // voltar para previsto → desfaz a conciliação automática (a manual fica).
        try {
          if (novoStatus === 'realizado') {
            const res = await conciliarAoRealizar(lancamentoFinal)
            if (res.tipo === 'conciliado') {
              lancamentoFinal = {
                ...lancamentoFinal,
                conciliado: true,
                extrato_item_id: res.item.id,
              }
              setLancamentos((prev) => prev.map((x) => (x.id === l.id ? lancamentoFinal : x)))
              toast({
                title: 'Conciliado automaticamente com o extrato',
                description: `Item do extrato de ${formatDateBR(res.item.data)}${
                  res.item.descricao ? ` — "${res.item.descricao}"` : ''
                } vinculado a este lançamento.`,
                duration: 5000,
              })
            } else if (res.tipo === 'multiplos') {
              toast({
                title: `Conciliação manual necessária (${res.quantidade} itens compatíveis)`,
                description:
                  'Há mais de um item igual no extrato desta conta na janela de datas. Escolha o par certo na tela de Conciliação.',
                duration: 6000,
              })
            }
          } else if (l.status === 'realizado') {
            await reverterConciliacaoAutomatica(l.id)
          }
        } catch (errConc: any) {
          // Falha na conciliação não desfaz a mudança de status — só avisa
          console.error('Erro na conciliação automática:', errConc)
          toast({
            variant: 'destructive',
            title: 'Não foi possível conciliar automaticamente',
            description: errConc.message,
            duration: 5000,
          })
        }
      } catch (err: any) {
        toast({
          variant: 'destructive',
          title: 'Erro ao alternar status',
          description: err.message,
        })
      } finally {
        setIdSalvandoStatus(null)
      }
    },
    [lancamentos],
  )

  // Pré-selecionar o primeiro financeiro acessível caso não haja seleção
  useEffect(() => {
    setFinanceiros(finsAcesso)
    if (finsAcesso.length > 0 && !selectedFinId) {
      setSelectedFinId(finsAcesso[0].id)
    }
  }, [finsAcesso, selectedFinId])

  // Carregar dados iniciais
  const carregarDados = useCallback(async () => {
    try {
      setLoading(true)
      const [cts, pls, lcs, rcs] = await Promise.all([
        FinanceiroService.getContas(),
        FinanceiroService.getPlanoContas(),
        FinanceiroService.getLancamentos(),
        FinanceiroService.getLancamentosRecorrentes(),
      ])

      setContas(cts)
      setPlanos(pls)
      setLancamentos(lcs)
      setRecorrentes(rcs)
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao carregar dados',
        description: err.message,
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    carregarDados()
    ultimaCargaRef.current = Date.now()
  }, [carregarDados])

  // REVALIDAÇÃO MULTIUSUÁRIO (idêntica ao Painel/Index): quando outro usuário (ex.: membro da equipe) cadastra
  // lançamentos com esta tela aberta, a lista e os saldos ficam velhos até um F5.
  // Recarrega ao voltar o foco/aba E a cada 45s com a aba visível (sem depender de foco).
  // carregarDados só toca estados de DADOS (contas, planos, lançamentos, recorrentes) —
  // não zera nenhum campo do formulário em edição (editandoId/editandoRecorrenteId
  // permanecem intactos). Throttle de 15s evita martelar o banco; bloqueio de 30s
  // após alteração local (marcarAlteracaoLocal) evita pisar no estado do usuário.
  useRevalidacaoPeriodica(carregarDados, {
    podeExecutar: () => !saving && !loading && !editandoId && !editandoRecorrenteId,
    ultimaCargaRef,
    ultimaAlteracaoLocalRef,
  })

  // SEGREGAÇÃO PATRIMONIAL: as contas mostram SOMENTE as do financeiro selecionado.
  // O plano de contas é GLOBAL: todas as categorias aparecem, independente do financeiro.
  const contasDoFinanceiro = useMemo(() => {
    if (!selectedFinId) return []
    return contas.filter((c) => c.financeiro_id === selectedFinId)
  }, [contas, selectedFinId])

  const planosDoFinanceiro = useMemo(() => {
    // Em edição não filtramos pelo tipo do passo 2: garante que a categoria carregada
    // do lançamento apareça no combobox mesmo que o usuário troque o tipo.
    // Vale também na edição de recorrente (categoria carregada deve aparecer).
    if (editandoId || editandoRecorrenteId) return planos
    return planos.filter((p) => p.tipo === (tipoLancamento === 'credito' ? 'receita' : 'despesa'))
  }, [planos, tipoLancamento, editandoId, editandoRecorrenteId])

  // Categoria escolhida no combobox (exibida no botão)
  const planoSelecionado = useMemo(
    () => planosDoFinanceiro.find((p) => p.id === selectedPlanoId),
    [planosDoFinanceiro, selectedPlanoId],
  )

  // Todas as categorias globais, de qualquer tipo (receita/despesa).
  // Usado para detectar o caso "plano de contas vazio".
  const planosDoFinanceiroQualquerTipo = useMemo(() => planos, [planos])

  // Saldo ATUAL por financeiro = saldos iniciais das contas + lançamentos realizados
  // (crédito − débito). Mesma fórmula do Painel (Index) — previsto NÃO altera o saldo.
  const saldosPorFinanceiro = useMemo(() => {
    const saldos: Record<string, number> = {}
    for (const f of financeiros) saldos[f.id] = 0
    for (const c of contas) {
      if (saldos[c.financeiro_id] === undefined) continue
      saldos[c.financeiro_id] += Number(c.saldo_inicial)
    }
    for (const l of lancamentos) {
      if (l.status !== 'realizado') continue
      if (saldos[l.financeiro_id] === undefined) continue
      saldos[l.financeiro_id] += l.tipo === 'credito' ? Number(l.valor) : -Number(l.valor)
    }
    return saldos
  }, [financeiros, contas, lancamentos])

  const semPlanoContas = !!selectedFinId && planosDoFinanceiroQualquerTipo.length === 0

  // Resumo da barra de ação: tipo · financeiro · valor · conta (e status)
  const resumoLancamento = useMemo(() => {
    const finNome = financeiros.find((f) => f.id === selectedFinId)?.nome || '—'
    const contaNome = contasDoFinanceiro.find((c) => c.id === selectedContaId)
    const v = parseValorBR(valor)
    return {
      tipo: tipoLancamento === 'credito' ? 'Crédito' : 'Débito',
      financeiro: finNome,
      valor: !isNaN(v) && v > 0 ? formatCurrency(v) : null,
      conta:
        contaNome && contaNome.banco && contaNome.conta
          ? `${contaNome.banco} ${contaNome.conta}`.trim()
          : contaNome
            ? contaNome.banco
            : null,
      status: statusLancamento === 'realizado' ? 'Realizado' : 'Previsto',
    }
  }, [
    financeiros,
    contasDoFinanceiro,
    selectedFinId,
    selectedContaId,
    valor,
    tipoLancamento,
    statusLancamento,
  ])

  // Atualiza selects padrão ao trocar financeiro ou tipo — exceto quando está editando
  // (a conta e a categoria carregadas do lançamento devem permanecer).
  useEffect(() => {
    if (editandoId || editandoRecorrenteId) return
    if (contasDoFinanceiro.length > 0) {
      setSelectedContaId(contasDoFinanceiro[0].id)
    } else {
      setSelectedContaId('')
    }
  }, [selectedFinId, contasDoFinanceiro, editandoId, editandoRecorrenteId])

  useEffect(() => {
    if (editandoId || editandoRecorrenteId) return
    if (planosDoFinanceiro.length > 0) {
      setSelectedPlanoId(planosDoFinanceiro[0].id)
    } else {
      setSelectedPlanoId('')
    }
  }, [selectedFinId, tipoLancamento, planosDoFinanceiro, editandoId, editandoRecorrenteId])

  // Inicia a edição: carrega o lançamento no formulário e rola até ele
  const iniciarEdicao = (l: Lancamento) => {
    setEditandoId(l.id)
    setEditandoRecorrenteId(null)
    setSelectedFinId(l.financeiro_id)
    setTipoLancamento(l.tipo)
    setDescricao(l.descricao)
    setValor(numeroParaMoedaInput(l.valor))
    setValorPago(
      l.valor_pago != null && l.valor_pago < Number(l.valor)
        ? numeroParaMoedaInput(l.valor_pago)
        : '',
    )
    setDataLancamento(l.data)
    setDataVencimento(l.data_vencimento || '')
    setStatusLancamento(l.status)
    setContraparte(l.contraparte || '')
    setDocumento(l.documento || '')
    setObservacao(l.observacao || '')
    // categoria e conta são fixados pelo usuário via selects (efeitos abaixo não sobrescrevem em edição)
    setSelectedContaId(l.conta_id)
    setSelectedPlanoId(l.plano_conta_id)
    setTipoRecorrencia('nenhuma')
    setTotalParcelas('')
    setFormTitle(`Editando: ${l.descricao || 'lançamento'}`)
    setFormError(null)
    setErroContraparte(null)
    // window.scrollTo não rola: o contêiner de rolagem é o <main> do Layout.
    // scrollIntoView rola todos os ancestrais roláveis até o formulário.
    const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    formularioRef.current?.scrollIntoView({
      behavior: reduzirMovimento ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  // Vindo do card de Alertas de vencimento (Painel): abre o lançamento em edição
  useEffect(() => {
    const idAlvo = (location.state as { editarLancamentoId?: string } | null)?.editarLancamentoId
    if (!idAlvo || loading) return
    const alvo = lancamentos.find((l) => l.id === idAlvo)
    if (!alvo) return
    iniciarEdicao(alvo)
    navigate(location.pathname, { replace: true, state: null })
  }, [location.state, lancamentos, loading])

  // Vindo do card de Alertas de vencimento (Painel): clique num RECEBÍVEL com
  // data prevista guarda o id; o componente RecebiveisSemData abre em edição.
  const [recebivelIdParaEditar, setRecebivelIdParaEditar] = useState<string | null>(null)
  // Ocorrência mensal clicada no alerta (se houver): converte/marca só aquele mês
  const [ocorrenciaIdParaEditar, setOcorrenciaIdParaEditar] = useState<string | null>(null)
  useEffect(() => {
    const st = location.state as { editarRecebivelId?: string; editarOcorrenciaId?: string } | null
    const idAlvo = st?.editarRecebivelId
    if (!idAlvo) return
    setRecebivelIdParaEditar(idAlvo)
    setOcorrenciaIdParaEditar(st?.editarOcorrenciaId || null)
    navigate(location.pathname, { replace: true, state: null })
  }, [location.state, navigate])

  // Cancela a edição e volta ao modo de criação
  const cancelarEdicao = () => {
    setEditandoId(null)
    setEditandoRecorrenteId(null)
    setFormTitle('Novo Lançamento em 3 Passos')
    setDescricao('')
    setValor('')
    setValorPago('')
    setContraparte('')
    setDocumento('')
    setObservacao('')
    setDataLancamento(getTodayISODate())
    setDataVencimento('')
    setStatusLancamento('realizado')
    setTipoRecorrencia('nenhuma')
    setTotalParcelas('')
    setObservacaoRecorrente('')
    setFormError(null)
    setErroContraparte(null)
  }

  // Inicia a edição de um RECORRENTE (vindo da Projeção Anual de Recorrentes):
  // carrega os dados no formulário em 3 passos, com destaque âmbar e rolagem.
  const iniciarEdicaoRecorrente = (r: LancamentoRecorrente) => {
    setEditandoId(null)
    setEditandoRecorrenteId(r.id)
    setSelectedFinId(r.financeiro_id)
    setTipoLancamento(r.tipo)
    setDescricao(r.descricao)
    setValor(numeroParaMoedaInput(r.valor))
    setDataLancamento(r.data_inicial)
    setDataVencimento('')
    setStatusLancamento('previsto')
    setSelectedContaId(r.conta_id)
    setSelectedPlanoId(r.plano_conta_id)
    setTipoRecorrencia(r.total_parcelas && r.total_parcelas > 0 ? 'parcelada' : 'continua')
    setTotalParcelas(r.total_parcelas ? String(r.total_parcelas) : '')
    setObservacaoRecorrente(r.observacao || '')
    setFormTitle(`Editando: ${r.descricao || 'recorrente'}`)
    setFormError(null)
    setErroContraparte(null)
    // window.scrollTo não rola: o contêiner de rolagem é o <main> do Layout.
    // scrollIntoView rola todos os ancestrais roláveis até o formulário.
    const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    formularioRef.current?.scrollIntoView({
      behavior: reduzirMovimento ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  // CONCILIAÇÃO AUTOMÁTICA no caminho do formulário (criação/edição): usa o
  // lançamento JÁ PERSISTIDO (com a data de baixa aplicada pelo banco/serviço).
  const conciliarAposSalvar = useCallback(async (lancamento: Lancamento) => {
    const res = await conciliarAoRealizar(lancamento)
    if (res.tipo === 'conciliado') {
      setLancamentos((prev) =>
        prev.map((x) =>
          x.id === lancamento.id ? { ...x, conciliado: true, extrato_item_id: res.item.id } : x,
        ),
      )
      toast({
        title: 'Conciliado automaticamente com o extrato',
        description: `Item do extrato de ${formatDateBR(res.item.data)}${
          res.item.descricao ? ` — "${res.item.descricao}"` : ''
        } vinculado a este lançamento.`,
        duration: 5000,
      })
    } else if (res.tipo === 'multiplos') {
      toast({
        title: `Conciliação manual necessária (${res.quantidade} itens compatíveis)`,
        description:
          'Há mais de um item igual no extrato desta conta na janela de datas. Escolha o par certo na tela de Conciliação.',
        duration: 6000,
      })
    }
    return res
  }, [])

  // Salvar lançamento (criação ou edição do registro existente)
  const handleSalvarLancamento = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (!selectedFinId) {
      setFormError('Selecione uma entidade financeira.')
      return
    }
    if (!selectedContaId) {
      setFormError('Selecione uma conta bancária do financeiro.')
      return
    }
    if (!selectedPlanoId) {
      setFormError('Selecione uma categoria do plano de contas.')
      return
    }
    // Recorrente não tem contraparte (o campo não existe na tabela de recorrentes)
    if (!editandoRecorrenteId && !contraparte.trim()) {
      setFormError('Informe a Contraparte (fornecedor/cliente) do lançamento.')
      setErroContraparte('Obrigatório: informe o favorecido/pagador.')
      return
    }

    const valorNum = parseValorBR(valor)
    if (isNaN(valorNum) || valorNum <= 0) {
      setFormError('Informe um valor monetário positivo válido.')
      return
    }

    // Pagamento parcial REAL: valor pago informado só vale para despesa (débito)
    // AVULSA — em CRIAÇÃO e também em EDIÇÃO (bug 0.0.121: editar um previsto e
    // registrar o pago gravava NADA). Pago o cheio (ou mais) → lançamento único
    // quitado. Pago MENOS → divisão em DOIS lançamentos vinculados.
    const ehAvulsoDebito = tipoLancamento === 'debito' && !editandoRecorrenteId
    let valorPagoNum: number | null = null
    if (ehAvulsoDebito && valorPago.trim() !== '') {
      const vp = parseValorBR(valorPago)
      if (isNaN(vp) || vp <= 0) {
        setFormError('Informe um valor pago válido (maior que zero).')
        return
      }
      if (vp < valorNum) valorPagoNum = vp
    }
    const originalEmEdicao = editandoId
      ? (lancamentos.find((l) => l.id === editandoId) ?? null)
      : null
    const dividir =
      !!valorPagoNum && (editandoId ? !!originalEmEdicao : statusLancamento === 'realizado')
    // Em edição, o valor pago é registrado sobre o SALDO que resta (o previsto
    // continua com o valor total da obrigação até a divisão).
    const valorPagoEfetivo =
      dividir && originalEmEdicao
        ? Math.min(valorPagoNum!, Number(originalEmEdicao.valor))
        : valorPagoNum

    // Validação da recorrência parcelada
    const nParcelas = tipoRecorrencia === 'parcelada' ? parseInt(totalParcelas, 10) : 0
    if (tipoRecorrencia === 'parcelada' && (isNaN(nParcelas) || nParcelas < 2)) {
      setFormError('Informe o total de parcelas (mínimo 2) para o parcelamento.')
      return
    }

    try {
      setSaving(true)
      marcarAlteracaoLocal()

      // DIVISÃO REAL (pagamento parcial): cria o PAGO pelo valor pago e o
      // PREVISTO pelo saldo restante, vinculado — sem passar pelo fluxo comum.
      if (dividir) {
        const criados = await dividirDespesaParcial({
          base: {
            financeiro_id: selectedFinId,
            conta_id: selectedContaId,
            plano_conta_id: selectedPlanoId,
            tipo: 'debito',
            valor: valorNum,
            data: dataLancamento,
            data_vencimento: dataVencimento || null,
            descricao: descricao.trim(),
            status: 'realizado',
            contraparte: contraparte.trim() || null,
            documento: documento.trim() || null,
            observacao: observacao.trim() || null,
            conciliado: false,
          },
          valorPago: valorPagoNum!,
          dataVencimentoPrevisto: dataVencimento || dataLancamento,
        })
        try {
          await conciliarAposSalvar(criados.pago)
        } catch (errConc: any) {
          console.error('Erro na conciliação automática:', errConc)
          toast({
            variant: 'destructive',
            title: 'Não foi possível conciliar automaticamente',
            description: errConc.message,
            duration: 5000,
          })
        }
        toast({
          title: 'Pagamento parcial registrado!',
          description: criados.previsto
            ? `Pago ${formatCurrency(valorPagoNum!)} — saldo devedor de ${formatCurrency(
                Number(criados.previsto.valor),
              )} ficou como previsto vinculado (editável na linha).`
            : `Pagamento de ${formatCurrency(valorPagoNum!)} registrado.`,
        })
        // Limpa o formulário (mantém o financeiro para lançar em sequência)
        setDescricao('')
        setValor('')
        setValorPago('')
        setContraparte('')
        setErroContraparte(null)
        setDocumento('')
        setObservacao('')
        setDataVencimento('')
        setStatusLancamento('realizado')
        const novosLcs = await FinanceiroService.getLancamentos()
        setLancamentos(novosLcs)
        return
      }

      // GUARDA DE CRIAÇÃO (bug Fabiane/Copel): valor pago parcial informado, mas
      // a divisão não aconteceu (status ficou "Previsto" — dividir exige
      // realizado). Sem esta guarda o "valor pago" era engolido silenciosamente.
      if (valorPagoNum && !dividir && !editandoId) {
        throw new Error(
          'Para registrar um pagamento parcial, o status do lançamento precisa ser "Realizado (Efetivado)". Ajuste o status ou limpe o campo Valor pago.',
        )
      }

      // MODO EDIÇÃO DE RECORRENTE: atualiza a programação (sem criar lançamento).
      // dia_mes vem do dia da data informada; em modo contínuo limpa total_parcelas.
      if (editandoRecorrenteId) {
        await FinanceiroService.updateLancamentoRecorrente(editandoRecorrenteId, {
          financeiro_id: selectedFinId,
          conta_id: selectedContaId,
          plano_conta_id: selectedPlanoId,
          tipo: tipoLancamento,
          valor: valorNum,
          descricao: descricao.trim(),
          dia_mes: Math.max(1, Math.min(Number(dataLancamento.slice(8, 10)) || 1, 31)),
          data_inicial: dataLancamento,
          ...(tipoRecorrencia === 'parcelada'
            ? { total_parcelas: nParcelas }
            : { total_parcelas: null }),
          observacao: observacaoRecorrente.trim() || null,
        })
        toast({
          title: 'Recorrente atualizado com sucesso!',
          description: `"${descricao.trim()}" atualizado — a projeção anual e o Fluxo de Caixa passam a usar os novos dados.`,
        })
        cancelarEdicao()
        // Recarrega a projeção (recorrentes) com os dados atualizados
        const rcs = await FinanceiroService.getLancamentosRecorrentes()
        setRecorrentes(rcs)
        return
      }

      // MODO EDIÇÃO: atualiza o registro existente (sem duplicar)
      if (editandoId) {
        const original = originalEmEdicao
        if (!original) throw new Error('Lançamento em edição não encontrado na listagem atual.')

        // EDIÇÃO com pagamento parcial REAL (bug 0.0.121): o próprio lançamento
        // vira o PAGO pelo valor pago e um PREVISTO pelo saldo é criado e
        // vinculado (mesmo desenho da criação) — em vez de gravar NADA.
        if (dividir && tipoLancamento === 'debito' && originalEmEdicao) {
          const criados = await dividirRealizadoEmParcial(
            originalEmEdicao,
            {
              financeiro_id: selectedFinId,
              conta_id: selectedContaId,
              plano_conta_id: selectedPlanoId,
              tipo: tipoLancamento,
              valor: valorNum,
              data: dataLancamento,
              data_vencimento: dataVencimento || null,
              descricao: descricao.trim(),
              status: 'realizado',
              contraparte: contraparte.trim() || null,
              documento: documento.trim() || null,
              observacao: observacao.trim() || null,
              conciliado: original.conciliado,
              extrato_item_id: original.extrato_item_id ?? null,
            },
            dataVencimento || dataLancamento,
            valorPagoEfetivo,
          )
          try {
            await conciliarAposSalvar(criados.pago)
          } catch (errConc: any) {
            console.error('Erro na conciliação automática:', errConc)
            toast({
              variant: 'destructive',
              title: 'Não foi possível conciliar automaticamente',
              description: errConc.message,
              duration: 5000,
            })
          }
          toast({
            title: 'Pagamento parcial registrado!',
            description: criados.previsto
              ? `Pago ${formatCurrency(criados.pago.valor)} — saldo devedor de ${formatCurrency(
                  Number(criados.previsto.valor),
                )} ficou como previsto vinculado (editável na linha).`
              : `Pagamento de ${formatCurrency(criados.pago.valor)} registrado.`,
          })
          cancelarEdicao()
          const novosLcs = await FinanceiroService.getLancamentos()
          setLancamentos(novosLcs)
          return
        }

        await FinanceiroService.updateLancamento(editandoId, {
          financeiro_id: selectedFinId,
          conta_id: selectedContaId,
          plano_conta_id: selectedPlanoId,
          tipo: tipoLancamento,
          valor: valorNum,
          // Sem divisão: mantém o legado; valor_pago limpa se quitado
          valor_pago:
            valorPagoNum != null && valorPagoNum >= valorNum
              ? null
              : (original?.valor_pago ?? null),
          data: dataLancamento,
          data_vencimento: dataVencimento || null,
          descricao: descricao.trim(),
          status: statusLancamento,
          contraparte: contraparte.trim() || null,
          documento: documento.trim() || null,
          observacao: observacao.trim() || null,
          conciliado: original ? original.conciliado : false,
          extrato_item_id: original ? (original.extrato_item_id ?? null) : null,
        })

        // Mudança de status pela edição: mesma regra do clique no badge.
        const virouRealizado =
          !!original && original.status !== 'realizado' && statusLancamento === 'realizado'
        const voltouPrevisto =
          !!original && original.status === 'realizado' && statusLancamento !== 'realizado'
        try {
          if (virouRealizado) {
            const salvo = await FinanceiroService.getLancamentoPorId(editandoId)
            if (salvo) await conciliarAposSalvar(salvo)
          } else if (voltouPrevisto) {
            await reverterConciliacaoAutomatica(editandoId)
          }
        } catch (errConc: any) {
          console.error('Erro na conciliação automática:', errConc)
          toast({
            variant: 'destructive',
            title: 'Não foi possível conciliar automaticamente',
            description: errConc.message,
            duration: 5000,
          })
        }

        toast({
          title: 'Lançamento atualizado com sucesso!',
          description: `${tipoLancamento === 'credito' ? 'Entrada' : 'Saída'} de ${formatCurrency(
            valorNum,
          )} alterada em ${financeiros.find((f) => f.id === selectedFinId)?.nome}.`,
        })
        cancelarEdicao()
        // Recarrega listagem
        const novosLcs = await FinanceiroService.getLancamentos()
        setLancamentos(novosLcs)
        return
      }

      const criado = await FinanceiroService.createLancamento({
        financeiro_id: selectedFinId,
        conta_id: selectedContaId,
        plano_conta_id: selectedPlanoId,
        tipo: tipoLancamento,
        valor: valorNum,
        // Divisão real: o parcial virou DOIS lançamentos acima; aqui nunca anota
        valor_pago: null,
        data: dataLancamento,
        data_vencimento: dataVencimento || null,
        descricao: descricao.trim(),
        status: statusLancamento,
        contraparte: contraparte.trim() || null,
        documento: documento.trim() || null,
        observacao: observacao.trim() || null,
        conciliado: false,
      })

      // Lançamento JÁ CRIADO como realizado hoje → conciliação automática também vale aqui
      if (statusLancamento === 'realizado' && criado) {
        try {
          await conciliarAposSalvar(criado)
        } catch (errConc: any) {
          console.error('Erro na conciliação automática:', errConc)
          toast({
            variant: 'destructive',
            title: 'Não foi possível conciliar automaticamente',
            description: errConc.message,
            duration: 5000,
          })
        }
      }

      // RECORRÊNCIA: cria a programação (mensal contínua ou parcelada) além do lançamento atual.
      // O lançamento salvo acima é a 1ª ocorrência; as futuras aparecem no Fluxo de Caixa
      // e nos Próximos Vencimentos via ocorrências geradas em recorrentes.ts/projecao.ts.
      if (tipoRecorrencia !== 'nenhuma') {
        try {
          await FinanceiroService.createLancamentoRecorrente({
            financeiro_id: selectedFinId,
            conta_id: selectedContaId,
            plano_conta_id: selectedPlanoId,
            tipo: tipoLancamento,
            valor: valorNum,
            status: 'previsto',
            dia_mes: Number(dataLancamento.slice(8, 10)),
            data_inicial: dataLancamento,
            descricao: descricao.trim(),
            observacao: observacaoRecorrente.trim() || null,
            ...(tipoRecorrencia === 'parcelada' ? { total_parcelas: nParcelas } : {}),
          })
        } catch (errRec: any) {
          console.error(errRec)
          toast({
            variant: 'destructive',
            title: 'Lançamento salvo, mas a recorrência não foi criada',
            description: errRec.message,
          })
        }
      }

      // REGRA: Toast e MANTER o financeiro para lançar em sequência
      toast({
        title: 'Lançamento salvo com sucesso!',
        description: `${tipoLancamento === 'credito' ? 'Entrada' : 'Saída'} de ${formatCurrency(
          valorNum,
        )} registrada em ${financeiros.find((f) => f.id === selectedFinId)?.nome}.`,
      })

      // Limpar campos de formulário, mas manter selectedFinId para sequência rápida
      setDescricao('')
      setValor('')
      setContraparte('')
      setErroContraparte(null)
      setDocumento('')
      setObservacao('')
      setDataLancamento(getTodayISODate())
      setDataVencimento('')
      setTipoRecorrencia('nenhuma')
      setTotalParcelas('')
      setObservacaoRecorrente('')

      // Recarrega listagem
      const novosLcs = await FinanceiroService.getLancamentos()
      setLancamentos(novosLcs)
    } catch (err: any) {
      // Falha NUNCA silenciosa (bug Fabiane/Copel): além do erro no formulário,
      // um toast destrutivo garante que a tela JAMAIS feche sem explicar nada.
      const mensagem = err?.message || err?.details || err?.hint || 'Erro ao registrar lançamento.'
      setFormError(mensagem)
      toast({
        variant: 'destructive',
        title: 'Não foi possível salvar o lançamento',
        description: mensagem,
        duration: 8000,
      })
    } finally {
      setSaving(false)
    }
  }

  const handleExcluirLancamento = async (id: string) => {
    const alvo = lancamentos.find((l) => l.id === id)
    const aviso = alvo ? avisoExclusaoVinculado(alvo, lancamentos) : null
    if (
      !window.confirm(
        aviso
          ? `${aviso}\n\nDeseja realmente excluir este lançamento?`
          : 'Deseja realmente excluir este lançamento?',
      )
    )
      return
    try {
      marcarAlteracaoLocal()
      await FinanceiroService.deleteLancamento(id)
      setLancamentos((prev) => prev.filter((l) => l.id !== id))
      toast({
        title: 'Lançamento excluído',
        description: aviso
          ? 'Registro removido; os vinculados continuam na lista.'
          : 'Registro removido com sucesso.',
      })
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao excluir',
        description: err.message,
      })
    }
  }

  // Pagamento parcial pela LINHA do previsto (botão "Registrar pagamento").
  const abrirDialogoPagamento = useCallback((l: Lancamento) => {
    setPrevistoPagamento(l)
    setDialogoPagamentoAberto(true)
  }, [])

  // Após registrar pagamento pela linha: recarrega a listagem.
  const aposRegistrarPagamento = useCallback(async () => {
    marcarAlteracaoLocal()
    const novosLcs = await FinanceiroService.getLancamentos()
    setLancamentos(novosLcs)
  }, [marcarAlteracaoLocal])

  // Exclui um RECORRENTE (após confirmação no AlertDialog da Projeção Anual):
  // remove a programação; as ocorrências futuras saem da projeção e do Fluxo
  // de Caixa (os lançamentos já realizados NÃO são apagados).
  const handleExcluirRecorrente = async (r: LancamentoRecorrente) => {
    try {
      await FinanceiroService.deleteLancamentoRecorrente(r.id)
      setRecorrentes((prev) => prev.filter((x) => x.id !== r.id))
      if (editandoRecorrenteId === r.id) cancelarEdicao()
      toast({
        title: 'Recorrente excluído',
        description: `"${r.descricao}" removido — as ocorrências futuras saem da projeção.`,
      })
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao excluir recorrente',
        description: err.message,
      })
    }
  }

  // Copiar um lançamento para o formulário (Ação rápida "duplicar"): preenche o
  // form em modo de CRIAÇÃO, sem tocar no registro original. A segregação segue a
  // do form: o financeiro selecionável passa a ser o do lançamento copiado.
  const duplicarParaFormulario = useCallback((l: Lancamento) => {
    setEditandoId(null)
    setEditandoRecorrenteId(null)
    setSelectedFinId(l.financeiro_id)
    setTipoLancamento(l.tipo)
    setDescricao(l.descricao)
    setValor(numeroParaMoedaInput(l.valor))
    setValorPago(
      l.valor_pago != null && l.valor_pago < Number(l.valor)
        ? numeroParaMoedaInput(l.valor_pago)
        : '',
    )
    setDataLancamento(getTodayISODate())
    setDataVencimento(l.data_vencimento || '')
    setStatusLancamento(l.status)
    setContraparte(l.contraparte || '')
    setDocumento(l.documento || '')
    setObservacao(l.observacao || '')
    setSelectedContaId(l.conta_id || '')
    setSelectedPlanoId(l.plano_conta_id)
    setTipoRecorrencia('nenhuma')
    setTotalParcelas('')
    setFormTitle(`Duplicando: ${l.descricao || 'lançamento'}`)
    setFormError(null)
    setErroContraparte(null)
    toast({
      title: 'Lançamento copiado para o formulário',
      description: 'Revise os dados e salve para criar uma cópia.',
      duration: 3000,
    })
    const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    formularioRef.current?.scrollIntoView({
      behavior: reduzirMovimento ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [])

  // Filtragem local para exibição rápida
  const lancamentosFiltrados = useMemo(() => {
    return lancamentos.filter((l) => {
      // A lista vem sempre filtrada pela empresa selecionada no card do Passo 1
      if (selectedFinId && l.financeiro_id !== selectedFinId) return false
      if (filtroConta !== 'todas' && l.conta_id !== filtroConta) return false
      if (filtroTipo !== 'todos' && l.tipo !== filtroTipo) return false
      if (filtroStatus !== 'todos' && l.status !== filtroStatus) return false
      if (filtroDataInicio && l.data < filtroDataInicio) return false
      if (filtroDataFim && l.data > filtroDataFim) return false
      // BUSCA MULTI-PALAVRA, SEM ACENTO E SEM MAIÚSCULA: TODAS as palavras
      // precisam aparecer, em QUALQUER campo de texto (descrição, contraparte,
      // documento, observação) — não precisam estar no mesmo campo.
      if (filtroBusca && !matchBuscaMultiPalavra(l, filtroBusca)) return false
      return true
    })
  }, [
    lancamentos,
    selectedFinId,
    filtroConta,
    filtroTipo,
    filtroStatus,
    filtroDataInicio,
    filtroDataFim,
    filtroBusca,
  ])

  // Linhas de SALDO INICIAL no topo do extrato: uma por conta do financeiro
  // selecionado (respeitando o filtro de conta, se ativo). Apenas exibição.
  const contasParaLinhasSaldo = useMemo(
    () => contasDoFinanceiro.filter((c) => filtroConta === 'todas' || c.id === filtroConta),
    [contasDoFinanceiro, filtroConta],
  )

  const saldoInicialTotal = useMemo(
    () => contasParaLinhasSaldo.reduce((s, c) => s + Number(c.saldo_inicial), 0),
    [contasParaLinhasSaldo],
  )

  // Totais do extrato: apenas lançamentos REALIZADOS entram (previsto não altera o
  // saldo — mesma regra do card do Passo 1 e do Painel). O saldo inicial entra nos
  // créditos para a conta fechar: inicial + créditos − débitos = saldo atual.
  const totaisExtrato = useMemo(() => {
    let creditos = 0
    let debitos = 0
    for (const l of lancamentosFiltrados) {
      if (l.status !== 'realizado') continue
      if (l.tipo === 'credito') creditos += Number(l.valor)
      else debitos += Number(l.valor)
    }
    return {
      creditos: saldoInicialTotal + creditos,
      debitos,
      saldoAtual: saldoInicialTotal + creditos - debitos,
    }
  }, [lancamentosFiltrados, saldoInicialTotal])

  // GRUPOS POR DIA (com subtotais de entradas/saídas realizadas do dia) + contagem
  // de conciliados por dia para o selo do cabeçalho do grupo.
  const gruposPorDia = useMemo(
    () => agruparLancamentosPorDia(lancamentosFiltrados),
    [lancamentosFiltrados],
  )

  const conciliadosPorDia = useMemo(() => {
    const mapa: Record<string, number> = {}
    for (const g of gruposPorDia) {
      mapa[g.chave] = g.itens.filter((l) => l.conciliado).length
    }
    return mapa
  }, [gruposPorDia])

  // Exporta exatamente a listagem filtrada atual em CSV (formato BR)
  const handleExportarCSV = () => {
    if (lancamentosFiltrados.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Nada para exportar',
        description: 'Nenhum lançamento corresponde aos filtros atuais.',
      })
      return
    }
    const linhas = lancamentosFiltrados.map((item) => {
      const fin = financeiros.find((f) => f.id === item.financeiro_id)
      const conta = contas.find((c) => c.id === item.conta_id)
      const plano = planos.find((p) => p.id === item.plano_conta_id)
      return [
        formatDateBR(item.data),
        item.descricao,
        fin ? `${fin.nome} (${fin.tipo})` : '',
        conta ? `${conta.banco} (${conta.conta})` : '',
        plano ? `${plano.codigo} - ${plano.descricao}` : '',
        item.tipo === 'credito' ? 'Crédito (Entrada)' : 'Débito (Saída)',
        valorCSV(item.valor),
        item.status === 'realizado' ? 'Realizado' : 'Previsto',
        item.contraparte || '',
        item.documento || '',
      ]
    })
    // Nome do arquivo pelo período filtrado (ou mês atual, se não houver período)
    const base = filtroDataInicio ? filtroDataInicio.slice(0, 7) : getTodayISODate().slice(0, 7)
    baixarCSV(
      `lancamentos-${base}.csv`,
      [
        'Data',
        'Descrição',
        'Financeiro',
        'Conta',
        'Plano de Contas',
        'Tipo',
        'Valor (R$)',
        'Status',
        'Contraparte',
        'Documento',
      ],
      linhas,
    )
  }

  // ===== CHIPS DE BUSCAS SALVAS =====
  const [chipNovoNome, setChipNovoNome] = useState('')
  const [chipSalvandoOpen, setChipSalvandoOpen] = useState(false)
  const carregarChips = useCallback(() => {
    carregarChipsBusca()
      .then(setChips)
      .catch(() => {
        /* silencioso: chips são opcionais */
      })
  }, [])
  useEffect(() => {
    carregarChips()
  }, [carregarChips])

  const filtroAtual: FiltroBusca = {
    termo: filtroBusca,
    financeiroId: selectedFinId,
    tipo: filtroTipo,
    status: filtroStatus,
    contaId: filtroConta,
    dataInicio: filtroDataInicio,
    dataFim: filtroDataFim,
  }

  const aplicarFiltroBusca = useCallback((f: FiltroBusca) => {
    setFiltroBusca(f.termo || '')
    if (f.financeiroId) setSelectedFinId(f.financeiroId)
    setFiltroTipo(tipoFiltroBusca(f.tipo))
    setFiltroStatus(tipoFiltroBusca(f.status))
    setFiltroConta(f.contaId || 'todas')
    setFiltroDataInicio(f.dataInicio || '')
    setFiltroDataFim(f.dataFim || '')
  }, [])

  // Abre um relatório VIVO salvo (deep link do Painel de Relatórios)
  const abrirFiltroBusca = useCallback(
    (f: FiltroBusca) => {
      aplicarFiltroBusca(f)
      // scroll suave até a listagem
      window.setTimeout(() => {
        document.getElementById('listagem-lancamentos')?.scrollIntoView({ behavior: 'smooth' })
      }, 120)
    },
    [aplicarFiltroBusca],
  )

  // Aplica automaticamente quando chega um deep link de relatório vivo
  // (/relatorios → /lancamentos com state.abrirRelatorio)
  const locationStateFiltro = (location.state as { abrirRelatorio?: FiltroBusca } | null)
    ?.abrirRelatorio
  useEffect(() => {
    if (locationStateFiltro) {
      aplicarFiltroBusca(locationStateFiltro)
      // limpa o state para F5 não reaplicar
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [locationStateFiltro, aplicarFiltroBusca, navigate, location.pathname])

  const salvarChipAtual = async () => {
    if (!chipNovoNome.trim()) return
    try {
      const chip = await salvarChipBusca(chipNovoNome.trim(), filtroAtual)
      setChips((prev) => [...prev, chip])
      setChipNovoNome('')
      setChipSalvandoOpen(false)
      toast({ title: 'Busca salva', description: `Chip "${chip.nome}" criado.` })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao salvar chip', description: err.message })
    }
  }

  const renomearChipAtual = async () => {
    if (!chipRenomear || !chipNovoNome.trim()) return
    try {
      await renomearChipBusca(chipRenomear.id, chipNovoNome.trim())
      setChips((prev) =>
        prev.map((c) => (c.id === chipRenomear.id ? { ...c, nome: chipNovoNome.trim() } : c)),
      )
      setChipRenomear(null)
      setChipNovoNome('')
      toast({ title: 'Chip renomeado' })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao renomear chip', description: err.message })
    }
  }

  const excluirChipAtual = async () => {
    if (!chipParaExcluir) return
    try {
      await excluirChipBusca(chipParaExcluir.id)
      setChips((prev) => prev.filter((c) => c.id !== chipParaExcluir.id))
      setChipParaExcluir(null)
      toast({ title: 'Chip excluído' })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao excluir chip', description: err.message })
    }
  }

  // ===== RELATÓRIO DA BUSCA =====
  const gerarRelatorio = () => {
    if (lancamentosFiltrados.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Nada para relatar',
        description: 'Nenhum lançamento corresponde aos filtros atuais.',
      })
      return
    }
    const linhas = gerarLinhaRelatorioBusca(lancamentosFiltrados, contextoRelatorio)
    setLinhasRelatorio(linhas)
    setTotaisRelatorio(totaisRelatorioBusca(linhas))
    setErroImpressao(null)
    setRelatorioAberto(true)
  }

  // Impressão em janela dedicada (fundo branco, totais no cabeçalho)
  const imprimirAgora = () => {
    setGerandoImpressao(true)
    try {
      imprimirRelatorioBusca(
        nomeFinanceiroAtual(),
        descreverFiltros(filtroAtual, contextoRelatorio),
        linhasRelatorio.length > 0
          ? linhasRelatorio
          : gerarLinhaRelatorioBusca(lancamentosFiltrados, contextoRelatorio),
      )
      setErroImpressao(null)
    } catch (err: any) {
      // Pop-up bloqueado é o caso mais comum: orientar o usuário em vez de falhar calado
      const msg =
        err?.name === 'SecurityError' || /blocked|bloquead/i.test(err?.message || '')
          ? 'O navegador bloqueou a janela de impressão. Permita pop-ups para este site e tente de novo.'
          : err?.message || 'Não foi possível abrir a janela de impressão.'
      setErroImpressao(msg)
      toast({ variant: 'destructive', title: 'Erro ao imprimir', description: msg })
    } finally {
      setGerandoImpressao(false)
    }
  }

  // CSV do resultado filtrado (mesmas linhas do painel de relatório)
  const baixarCSVAgora = () => {
    const linhas =
      linhasRelatorio.length > 0
        ? linhasRelatorio
        : gerarLinhaRelatorioBusca(lancamentosFiltrados, contextoRelatorio)
    baixarCSVRelatorioBusca(
      nomeFinanceiroAtual(),
      descreverFiltros(filtroAtual, contextoRelatorio),
      linhas,
    )
  }

  const contextoRelatorio = useMemo(
    () => ({
      lancamentos: lancamentosFiltrados,
      financeiros,
      contas,
      planos,
      filtro: filtroAtual,
      nomeFinanceiro:
        financeiros.find((f) => f.id === selectedFinId)?.nome ||
        (selectedFinId ? '' : 'Todas as empresas'),
    }),
    [
      lancamentosFiltrados,
      financeiros,
      contas,
      planos,
      selectedFinId,
      filtroBusca,
      filtroTipo,
      filtroStatus,
      filtroConta,
      filtroDataInicio,
      filtroDataFim,
    ],
  )

  // Nome do financeiro do filtro atual (para o texto dos filtros do relatório)
  const nomeFinanceiroAtual = () =>
    financeiros.find((f) => f.id === selectedFinId)?.nome ||
    (selectedFinId ? '' : 'Todas as empresas')

  const salvarRelatorioNaPasta = async () => {
    if (!nomeRelatorioSalvar.trim() || !pastaRelatorioSalvar) return
    setSalvandoRelatorio(true)
    try {
      await salvarRelatorioSalvo({
        pastaId: pastaRelatorioSalvar,
        nome: nomeRelatorioSalvar.trim(),
        modo: modoRelatorioSalvar,
        filtro: filtroAtual,
        filtrosTexto: descreverFiltros(filtroAtual, contextoRelatorio),
        lancamentos: lancamentosFiltrados,
        contas,
        planos,
      })
      setSalvarRelatorioOpen(false)
      setNomeRelatorioSalvar('')
      toast({
        title:
          modoRelatorioSalvar === 'congelado'
            ? 'Relatório congelado salvo'
            : 'Relatório vivo salvo',
        description: 'Veja em Relatórios no menu.',
      })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao salvar relatório', description: err.message })
    } finally {
      setSalvandoRelatorio(false)
    }
  }

  // Cria uma pasta nova direto no diálogo de salvar relatório
  const criarPastaNoDialogo = async () => {
    const nome = novaPastaNome.trim()
    if (!nome) return
    setCriandoNovaPasta(true)
    try {
      const pasta = await criarPastaRelatorios(nome)
      setPastasRelatorios((prev) => [...prev, pasta].sort((a, b) => a.nome.localeCompare(b.nome)))
      setPastaRelatorioSalvar(pasta.id)
      setNovaPastaNome('')
      toast({ title: 'Pasta criada', description: `Pasta "${pasta.nome}" disponível.` })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao criar pasta', description: err.message })
    } finally {
      setCriandoNovaPasta(false)
    }
  }

  // Carrega pastas ao abrir o diálogo de salvar relatório
  useEffect(() => {
    if (salvarRelatorioOpen) {
      listarPastasRelatorios()
        .then(setPastasRelatorios)
        .catch(() => toast({ variant: 'destructive', title: 'Erro ao carregar pastas' }))
    }
  }, [salvarRelatorioOpen])

  // Se não houver nenhum financeiro, orienta para o Onboarding
  if (!loading && financeiros.length === 0) {
    return (
      <div className="text-center py-16 bg-[#141A22] border border-[#232B36] rounded-xl p-8 max-w-2xl mx-auto">
        <Building2 className="w-12 h-12 text-[#00D68F] mx-auto mb-4" />
        <h2 className="text-xl font-bold text-white mb-2">Nenhum Financeiro Cadastrado</h2>
        <p className="text-gray-400 text-sm mb-6">
          Para realizar lançamentos mantendo a segregação patrimonial entre PF e PJ, realize o
          cadastro guiado.
        </p>
        <Button
          onClick={() => navigate('/onboarding')}
          className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-semibold cursor-pointer"
        >
          Iniciar Onboarding em 4 Passos
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Lançamentos de Caixa</h1>
          <p className="text-sm text-gray-400">
            Registro rigoroso por financeiro com isolamento patrimonial imediato
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={carregarDados}
            disabled={loading}
            className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633]"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {/* ALERTA DE SALDO BAIXO: contas com limite configurado que cruzam o limite
          (ou zero) na janela de 7 dias, incluindo fixas e recorrentes futuras.
          Deriva dos mesmos estados da revalidação periódica — sem carga paralela. */}
      <AlertaSaldoBaixo
        contas={contasDoFinanceiro}
        lancamentos={lancamentos}
        contasFixas={[]}
        recorrentes={recorrentes}
        financeiroId={selectedFinId || 'todos'}
        destino="/lancamentos"
      />

      {/* PASSO 1 — CARD FIXO (sticky): o seletor de empresa e o saldo ficam sempre
          visíveis no topo ao rolar a página. O contêiner de rolagem é o <main> do
          Layout, então o sticky funciona dentro dele (sem position:fixed). */}
      <div className="md:sticky md:top-0 md:z-30 -mx-4 px-4 md:-mx-8 md:px-8 py-2 bg-[#0B0F14]">
        <Card className="bg-[#141A22] text-white border-[#232B36] shadow-xl">
          <CardContent className="py-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs uppercase tracking-wider text-gray-300 font-bold flex items-center gap-2 whitespace-nowrap">
                <span className="w-5 h-5 rounded-full bg-[#00D68F] text-[#0B0F14] text-xs flex items-center justify-center font-black">
                  1
                </span>
                Passo 1: Selecione a Entidade Financeira (PF / PJ)
              </Label>
              <span className="hidden lg:inline text-xs text-gray-500">
                A segregação impede lançamentos entre entidades diferentes
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {financeiros.map((f) => {
                const isSelected = selectedFinId === f.id
                // Contas e saldo ATUAL deste financeiro (base + lançamentos realizados)
                const finContas = contas.filter((c) => c.financeiro_id === f.id)
                const saldoContas = saldosPorFinanceiro[f.id] ?? 0

                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-label={`Selecionar financeiro ${f.nome}`}
                    onClick={() => {
                      setSelectedFinId(f.id)
                      setFormError(null)
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden ${
                      isSelected
                        ? 'bg-[#1E2633] shadow-lg scale-[1.02]'
                        : 'bg-[#0B0F14] hover:bg-[#161D27] opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      borderColor: isSelected ? f.cor || '#00D68F' : '#232B36',
                      boxShadow: isSelected ? `0 0 15px ${f.cor || '#00D68F'}33` : 'none',
                    }}
                  >
                    <div
                      className="absolute top-0 left-0 bottom-0 w-1.5"
                      style={{ backgroundColor: f.cor || '#00D68F' }}
                    />
                    <div className="pl-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white truncate max-w-[140px]">
                          {f.nome}
                        </span>
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0 font-mono font-bold"
                          style={{
                            borderColor: f.cor || '#00D68F',
                            color: f.cor || '#00D68F',
                          }}
                        >
                          {f.tipo}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-1 truncate">
                        {finContas.length} conta(s) bancária(s)
                      </p>
                      <div
                        className={`mt-2 text-xs font-mono font-semibold ${
                          saldoContas < 0 ? 'text-[#FF5C5C]' : 'text-gray-300'
                        }`}
                      >
                        Saldo: {formatCurrency(saldoContas)}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* FORMULÁRIO EM 3 PASSOS (Passos 2 e 3 — o Passo 1 ficou no card fixo acima).
          scroll-mt compensa a altura do card sticky para o scrollIntoView da edição
          não deixar o topo do formulário escondido atrás dele. */}
      <Card
        ref={formularioRef}
        className={`bg-[#141A22] text-white shadow-2xl scroll-mt-4 md:scroll-mt-[280px] lg:scroll-mt-[180px] transition-colors ${
          editandoId || editandoRecorrenteId
            ? 'border-2 border-[#FFB020] ring-4 ring-[#FFB020]/20'
            : 'border-[#232B36]'
        }`}
      >
        <CardHeader className="pb-4 border-b border-[#232B36]">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-bold flex items-center gap-2 text-white">
              <PlusCircle className="w-5 h-5 text-[#00D68F]" />
              {formTitle}
            </CardTitle>
            {editandoId || editandoRecorrenteId ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={cancelarEdicao}
                className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633]"
              >
                <X className="w-3.5 h-3.5 mr-1.5" />
                Cancelar edição
              </Button>
            ) : (
              <span className="text-xs text-gray-400 uppercase font-semibold">
                Lançamento em Sequência Ativo
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          {formError && (
            <Alert className="bg-[#FF5C5C]/15 border-[#FF5C5C]/50 text-[#FF5C5C]">
              <AlertTriangle className="w-4 h-4 mr-2" />
              <AlertDescription className="font-medium">{formError}</AlertDescription>
            </Alert>
          )}

          {/* PASSO 2: ESCOLHER DÉBITO OU CRÉDITO */}
          <div className="space-y-2 pt-2">
            <Label className="text-xs uppercase tracking-wider text-gray-300 font-bold flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#00D68F] text-[#0B0F14] text-xs flex items-center justify-center font-black">
                2
              </span>
              Passo 2: Escolha o Tipo de Movimentação
            </Label>
            <div className="grid grid-cols-2 gap-4 max-w-md">
              <button
                type="button"
                onClick={() => setTipoLancamento('debito')}
                className={`p-3 rounded-lg border flex items-center justify-center gap-2 font-bold text-sm transition-all cursor-pointer ${
                  tipoLancamento === 'debito'
                    ? 'bg-[#FF5C5C]/20 border-[#FF5C5C] text-[#FF5C5C] shadow-lg shadow-[#FF5C5C]/10'
                    : 'bg-[#0B0F14] border-[#232B36] text-gray-400 hover:text-white'
                }`}
              >
                <ArrowDownCircle className="w-5 h-5 text-[#FF5C5C]" />
                DÉBITO (Saída)
              </button>
              <button
                type="button"
                onClick={() => setTipoLancamento('credito')}
                className={`p-3 rounded-lg border flex items-center justify-center gap-2 font-bold text-sm transition-all cursor-pointer ${
                  tipoLancamento === 'credito'
                    ? 'bg-[#00D68F]/20 border-[#00D68F] text-[#00D68F] shadow-lg shadow-[#00D68F]/10'
                    : 'bg-[#0B0F14] border-[#232B36] text-gray-400 hover:text-white'
                }`}
              >
                <ArrowUpCircle className="w-5 h-5 text-[#00D68F]" />
                CRÉDITO (Entrada)
              </button>
            </div>
          </div>

          {/* PASSO 3: FORMULÁRIO COMPLETO */}
          <form onSubmit={handleSalvarLancamento} className="space-y-4 pt-2">
            <div className="flex items-center gap-2 pb-1">
              <span className="w-5 h-5 rounded-full bg-[#00D68F] text-[#0B0F14] text-xs flex items-center justify-center font-black">
                3
              </span>
              <span className="text-xs uppercase tracking-wider text-gray-300 font-bold">
                Passo 3: Detalhes do Lançamento
              </span>
            </div>

            {/* AVISO: financeiro sem NENHUMA categoria no plano de contas */}
            {semPlanoContas && (
              <div className="bg-[#FFB020]/10 border border-[#FFB020]/30 rounded-lg p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-[#FFB020]/10 border border-[#FFB020]/30">
                  <AlertTriangle className="w-5 h-5 text-[#FFB020]" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold text-white leading-tight">
                    Este financeiro ainda não tem plano de contas
                  </h4>
                  <p className="text-xs text-gray-400 mt-1">
                    Cadastre uma categoria em Configurações (aba Plano de Contas) para poder
                    registrar lançamentos de{' '}
                    {tipoLancamento === 'credito' ? 'entrada (crédito)' : 'saída (débito)'} neste
                    financeiro.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => navigate('/configuracoes?tab=plano')}
                    className="mt-2.5 bg-[#FFB020] hover:bg-[#FFB020]/85 text-[#0B0F14] font-bold text-xs h-8 px-3 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 mr-1.5" />
                    Cadastrar Categoria em Configurações
                  </Button>
                </div>
              </div>
            )}

            {/* CARTÃO 1 — QUANTO E QUANDO: valor em destaque, datas e status */}
            <section
              aria-labelledby="titulo-quanto-quando"
              className="rounded-xl border border-[#232B36] bg-[#0B0F14] p-4 md:p-5"
            >
              <h3
                id="titulo-quanto-quando"
                className="flex items-center gap-2 text-[11px] uppercase tracking-wider font-bold text-gray-300 border-b border-[#232B36] pb-3"
              >
                <Banknote className="w-4 h-4 text-[#00D68F]" />
                Quanto e quando
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4">
                {/* Valor — destaque principal (cor conforme o tipo do Passo 2) */}
                <div className="md:col-span-2 space-y-1.5">
                  <Label
                    htmlFor="lanc-valor"
                    className="text-xs font-bold text-white flex items-center gap-1.5"
                  >
                    <Banknote className="w-3.5 h-3.5 text-[#00D68F]" />
                    Valor (R$)
                    <span className="text-[#00D68F]" aria-hidden="true">
                      *
                    </span>
                    <span className="sr-only">(obrigatório)</span>
                  </Label>
                  <div className="relative">
                    <span
                      className={`absolute left-4 top-1/2 -translate-y-1/2 text-base font-mono font-bold pointer-events-none ${
                        tipoLancamento === 'credito' ? 'text-[#00D68F]' : 'text-[#FF5C5C]'
                      }`}
                    >
                      R$
                    </span>
                    <InputValor
                      id="lanc-valor"
                      required
                      value={valor}
                      onValueChange={setValor}
                      prefixo={false}
                      placeholder="0,00"
                      className={`pl-11 bg-[#141A22] border-2 text-2xl font-mono font-bold h-14 rounded-lg transition-colors ${
                        tipoLancamento === 'credito'
                          ? 'border-[#00D68F]/40 text-[#00D68F] focus-visible:border-[#00D68F] focus-visible:ring-[#00D68F]/25'
                          : 'border-[#FF5C5C]/40 text-[#FF5C5C] focus-visible:border-[#FF5C5C] focus-visible:ring-[#FF5C5C]/25'
                      }`}
                    />
                  </div>
                </div>

                {/* Valor pago (opcional, despesa): pagamento parcial da dívida.
                    Só aparece quando o fluxo de divisão realmente roda (status
                    Realizado) — bug Fabiane/Copel: com status Previsto o campo
                    aparecia e o valor pago era engolido sem aviso nenhum. */}
                {tipoLancamento === 'debito' &&
                  !editandoRecorrenteId &&
                  statusLancamento === 'realizado' && (
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="lanc-valor-pago"
                        className="text-xs text-gray-400 flex items-center gap-1.5"
                      >
                        <Wallet className="w-3.5 h-3.5 text-gray-500" />
                        Valor pago
                        <span className="text-[10px] uppercase tracking-wide text-gray-500">
                          opcional
                        </span>
                      </Label>
                      <InputValor
                        id="lanc-valor-pago"
                        value={valorPago}
                        onValueChange={setValorPago}
                        prefixo={false}
                        placeholder="0,00"
                        className="bg-[#141A22] border-2 border-[#2A3441] text-white h-11 rounded-lg focus-visible:border-[#00D68F] focus-visible:ring-[#00D68F]/25"
                      />
                      <p className="text-[10px] text-gray-500">
                        Menor que o valor? O restante fica como saldo devedor.
                      </p>
                      {saldoDevedorPrevisto != null && (
                        <p className="text-[11px] font-bold text-[#FFB020]" role="status">
                          Saldo devedor: {formatCurrency(saldoDevedorPrevisto)}
                        </p>
                      )}
                    </div>
                  )}

                {/* Data do pagamento/recebimento (padrão hoje) */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="lanc-data"
                    className="text-xs font-bold text-white flex items-center gap-1.5"
                  >
                    <CalendarDays className="w-3.5 h-3.5 text-[#00D68F]" />
                    Data do pagto/receb.
                    <span className="text-[#00D68F]" aria-hidden="true">
                      *
                    </span>
                    <span className="sr-only">(obrigatório)</span>
                  </Label>
                  <InputData
                    id="lanc-data"
                    required
                    value={dataLancamento}
                    onValueChange={setDataLancamento}
                    className="bg-[#141A22] border-2 border-[#2A3441] text-white h-11 rounded-lg focus-visible:border-[#00D68F] focus-visible:ring-[#00D68F]/25"
                  />
                </div>

                {/* Vencimento (opcional): data prevista; pagar depois dela = em atraso */}
                {!editandoRecorrenteId && (
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="lanc-vencimento"
                      className="text-xs text-gray-400 flex items-center gap-1.5"
                    >
                      <CalendarClock className="w-3.5 h-3.5 text-gray-500" />
                      Vencimento
                      <span className="text-[10px] uppercase tracking-wide text-gray-500">
                        opcional
                      </span>
                    </Label>
                    <InputData
                      id="lanc-vencimento"
                      value={dataVencimento}
                      onValueChange={setDataVencimento}
                      className="bg-[#141A22] border border-[#232B36] text-gray-300 h-11 rounded-lg focus-visible:border-[#00D68F] focus-visible:ring-[#00D68F]/25"
                    />
                  </div>
                )}

                {/* Status (Previsto / Realizado) */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="statusSelect"
                    className="text-xs text-gray-400 flex items-center gap-1.5"
                  >
                    <Clock className="w-3.5 h-3.5 text-gray-500" />
                    Status
                  </Label>
                  <select
                    id="statusSelect"
                    aria-label="Status do lançamento"
                    value={statusLancamento}
                    onChange={(e) => {
                      const novo = e.target.value as 'previsto' | 'realizado'
                      setStatusLancamento(novo)
                      // Trocou para Previsto: o Valor pago parcial deixa de valer
                      // (o campo some) — limpa para não engolir valor em silêncio.
                      if (novo === 'previsto') setValorPago('')
                    }}
                    className="w-full h-11 px-3 rounded-lg bg-[#141A22] border-2 border-[#2A3441] text-gray-300 text-sm outline-none focus:border-[#00D68F] focus:ring-2 focus:ring-[#00D68F]/25 cursor-pointer"
                  >
                    <option value="realizado">Realizado (Efetivado)</option>
                    <option value="previsto">Previsto (A vencer/receber)</option>
                  </select>
                  {/* Aviso inline (bug Fabiane/Copel): com status Previsto o campo
                      "Valor pago" nem aparece; se ele veio preenchido de antes,
                      explica por que o valor parcial não será registrado. */}
                  {tipoLancamento === 'debito' &&
                    !editandoRecorrenteId &&
                    statusLancamento === 'previsto' &&
                    valorPago.trim() !== '' && (
                      <p className="text-[11px] font-bold text-[#FFB020] mt-1.5" role="alert">
                        Com status "Previsto" o campo Valor pago não se aplica: o valor total fica
                        como previsto. Troque para "Realizado" para registrar o pagamento parcial.
                      </p>
                    )}
                </div>
              </div>
            </section>

            {/* CARTÃO 2 — ONDE E EM QUÊ: conta bancária e categoria lado a lado */}
            <section
              aria-labelledby="titulo-onde-emque"
              className="rounded-xl border border-[#232B36] bg-[#0B0F14] p-4 md:p-5"
            >
              <h3
                id="titulo-onde-emque"
                className="flex items-center gap-2 text-[11px] uppercase tracking-wider font-bold text-gray-300 border-b border-[#232B36] pb-3"
              >
                <Landmark className="w-4 h-4 text-[#00D68F]" />
                Onde e em quê
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4">
                {/* Conta Bancária (SOMENTE do financeiro selecionado) */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Landmark className="w-3.5 h-3.5 text-[#00D68F]" />
                    Conta bancária (segregada)
                    <span className="text-[#00D68F]" aria-hidden="true">
                      *
                    </span>
                    <span className="sr-only">(obrigatório)</span>
                  </Label>
                  <select
                    required
                    value={selectedContaId}
                    onChange={(e) => setSelectedContaId(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg bg-[#141A22] border-2 border-[#2A3441] text-white text-sm outline-none focus:border-[#00D68F] focus:ring-2 focus:ring-[#00D68F]/25 cursor-pointer"
                  >
                    {contasDoFinanceiro.length === 0 ? (
                      <option value="">Nenhuma conta neste financeiro</option>
                    ) : (
                      contasDoFinanceiro.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.banco} — C/C: {c.conta}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {/* Plano de Contas — combobox com autocomplete (globais, filtradas por tipo) */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-white flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#00D68F]" />
                    Categoria (Plano de Contas)
                    <span className="text-[#00D68F]" aria-hidden="true">
                      *
                    </span>
                    <span className="sr-only">(obrigatório)</span>
                  </Label>
                  <Popover
                    open={comboCategoriaAberto}
                    onOpenChange={(aberto) => {
                      setComboCategoriaAberto(aberto)
                      if (aberto) setBuscaCategoria('')
                    }}
                  >
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        role="combobox"
                        aria-expanded={comboCategoriaAberto}
                        aria-controls="lista-categorias"
                        aria-label="Selecionar categoria do plano de contas"
                        className="w-full h-11 px-3 rounded-lg bg-[#141A22] border-2 border-[#2A3441] text-white text-sm flex items-center justify-between gap-2 cursor-pointer outline-none focus-visible:border-[#00D68F] focus-visible:ring-2 focus-visible:ring-[#00D68F]/25"
                      >
                        <span
                          className={cn('truncate text-left', !selectedPlanoId && 'text-gray-500')}
                        >
                          {planoSelecionado
                            ? `${planoSelecionado.codigo} - ${planoSelecionado.descricao}`
                            : 'Selecione a categoria...'}
                        </span>
                        <ChevronsUpDown className="w-4 h-4 shrink-0 opacity-50" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      align="start"
                      className="w-[--radix-popover-trigger-width] p-0 bg-[#141A22] border-[#232B36]"
                    >
                      <Command
                        filter={(value, search) =>
                          value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0
                        }
                      >
                        <CommandInput
                          placeholder="Buscar categoria por código ou descrição..."
                          value={buscaCategoria}
                          onValueChange={setBuscaCategoria}
                          className="text-white placeholder:text-gray-500"
                        />
                        <CommandList id="lista-categorias">
                          <CommandEmpty className="py-4 text-center text-xs text-gray-500">
                            Nenhuma categoria encontrada.
                          </CommandEmpty>
                          <CommandGroup>
                            {planosDoFinanceiro.map((p) => (
                              <CommandItem
                                key={p.id}
                                value={`${p.codigo} - ${p.descricao}${
                                  p.descricao_complementar ? ` - ${p.descricao_complementar}` : ''
                                }`}
                                onSelect={() => {
                                  setSelectedPlanoId(p.id)
                                  setComboCategoriaAberto(false)
                                }}
                                className="text-gray-200 aria-selected:bg-[#1E2633] aria-selected:text-[#00D68F] cursor-pointer"
                              >
                                <Check
                                  className={cn(
                                    'mr-2 h-4 w-4',
                                    selectedPlanoId === p.id ? 'opacity-100' : 'opacity-0',
                                  )}
                                />
                                <span className="font-mono text-xs text-gray-400">{p.codigo}</span>
                                <span className="truncate">
                                  — {p.descricao}
                                  {p.descricao_complementar && (
                                    <span className="block text-[11px] text-gray-500 leading-snug">
                                      {p.descricao_complementar}
                                    </span>
                                  )}
                                </span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </section>

            {/* CARTÃO 3 — IDENTIFICAÇÃO: descrição, contraparte e opcionais mais leves */}
            <section
              aria-labelledby="titulo-identificacao"
              className="rounded-xl border border-[#232B36] bg-[#0B0F14] p-4 md:p-5"
            >
              <h3
                id="titulo-identificacao"
                className="flex items-center gap-2 text-[11px] uppercase tracking-wider font-bold text-gray-300 border-b border-[#232B36] pb-3"
              >
                <FileText className="w-4 h-4 text-[#00D68F]" />
                Identificação
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                {/* Descrição */}
                <div className="md:col-span-2 space-y-1.5">
                  <Label
                    htmlFor="lanc-descricao"
                    className="text-xs font-bold text-white flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#00D68F]" />
                    Descrição
                    <span className="text-[#00D68F]" aria-hidden="true">
                      *
                    </span>
                    <span className="sr-only">(obrigatório)</span>
                  </Label>
                  <Input
                    id="lanc-descricao"
                    required
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    placeholder="Ex: Pagamento Fornecedor XYZ, Recebimento Cliente ABC"
                    className="bg-[#141A22] border-2 border-[#2A3441] text-white h-11 rounded-lg focus-visible:border-[#00D68F] focus-visible:ring-[#00D68F]/25"
                  />
                </div>

                {/* Contraparte */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="contraparte"
                    className="text-xs font-bold text-white flex items-center gap-1.5"
                  >
                    <Building className="w-3.5 h-3.5 text-[#00D68F]" />
                    Contraparte / Fornecedor / Cliente
                    <span className="text-[#00D68F]" aria-hidden="true">
                      *
                    </span>
                    <span className="sr-only">(obrigatório)</span>
                  </Label>
                  <Input
                    id="contraparte"
                    value={contraparte}
                    onChange={(e) => {
                      setContraparte(e.target.value)
                      if (erroContraparte) setErroContraparte(null)
                    }}
                    placeholder="Nome do favorecido/pagador"
                    aria-invalid={!!erroContraparte}
                    className={`bg-[#141A22] border-2 h-11 rounded-lg text-white focus-visible:border-[#00D68F] focus-visible:ring-[#00D68F]/25 ${
                      erroContraparte ? 'border-[#FF5C5C]' : 'border-[#2A3441]'
                    }`}
                  />
                  {erroContraparte && (
                    <p role="alert" className="text-[11px] text-[#FF5C5C] font-medium">
                      {erroContraparte}
                    </p>
                  )}
                </div>

                {/* Documento (opcional) */}
                <div className="space-y-1.5">
                  <Label className="text-xs text-gray-400 flex items-center gap-1.5">
                    <IdCard className="w-3.5 h-3.5 text-gray-500" />
                    Nº Documento / NF / Comprovante
                    <span className="text-[10px] uppercase tracking-wide text-gray-500">
                      opcional
                    </span>
                  </Label>
                  <Input
                    value={documento}
                    onChange={(e) => setDocumento(e.target.value)}
                    placeholder="NF 12345, TED 99"
                    className="bg-[#141A22] border border-[#232B36] text-gray-300 h-11 rounded-lg focus-visible:border-[#00D68F] focus-visible:ring-[#00D68F]/25"
                  />
                </div>

                {/* Observação do lançamento (some na edição de recorrente:
                    lá a observação fica na caixa de Recorrência) */}
                {!editandoRecorrenteId && (
                  <div className="md:col-span-2 space-y-1.5">
                    <Label className="text-xs text-gray-400 flex items-center gap-1.5">
                      <StickyNote className="w-3.5 h-3.5 text-gray-500" />
                      Observações
                      <span className="text-[10px] uppercase tracking-wide text-gray-500">
                        opcional
                      </span>
                    </Label>
                    <Input
                      value={observacao}
                      onChange={(e) => setObservacao(e.target.value)}
                      placeholder="Detalhes adicionais..."
                      className="bg-[#141A22] border border-[#232B36] text-gray-300 h-11 rounded-lg focus-visible:border-[#00D68F] focus-visible:ring-[#00D68F]/25"
                    />
                  </div>
                )}
              </div>
            </section>

            {/* RECORRÊNCIA — acordeão discreto: recolhida com resumo, abre só ao usar.
                Vale para crédito e débito (mesmo formulário). */}
            <Accordion
              type="single"
              collapsible
              value={recorrenciaAberta ? 'recorrencia' : ''}
              onValueChange={(v) => setRecorrenciaAberta(v === 'recorrencia')}
              className="rounded-xl border border-[#232B36] bg-[#0B0F14] px-4"
            >
              <AccordionItem value="recorrencia" className="border-0">
                <AccordionTrigger className="py-3.5 hover:no-underline [&>svg]:text-[#00D68F] [&>svg]:w-5 [&>svg]:h-5">
                  <span className="flex items-center gap-2 flex-wrap text-left">
                    <Repeat className="w-4 h-4 text-[#00D68F]" />
                    <span className="text-xs uppercase tracking-wider font-bold text-gray-300">
                      Recorrência
                    </span>
                    <span className="text-[11px] text-gray-500 font-normal normal-case tracking-normal">
                      {tipoRecorrencia === 'nenhuma'
                        ? 'Sem recorrência — clique para agendar'
                        : tipoRecorrencia === 'continua'
                          ? 'Mensal contínua ativa'
                          : `Parcelado em ${totalParcelas || 'N'} parcelas`}
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pb-4 space-y-3">
                  <p className="text-[11px] text-gray-500">
                    Crédito ou débito — as parcelas futuras entram no Fluxo de Caixa.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setTipoRecorrencia('nenhuma')}
                      className={`p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                        tipoRecorrencia === 'nenhuma'
                          ? 'bg-[#1E2633] border-[#00D68F] text-white'
                          : 'bg-[#141A22] border-[#232B36] text-gray-400 hover:text-white'
                      }`}
                    >
                      Sem recorrência
                    </button>
                    <button
                      type="button"
                      onClick={() => setTipoRecorrencia('continua')}
                      className={`p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                        tipoRecorrencia === 'continua'
                          ? 'bg-[#1E2633] border-[#00D68F] text-white'
                          : 'bg-[#141A22] border-[#232B36] text-gray-400 hover:text-white'
                      }`}
                    >
                      Mensal contínua
                    </button>
                    <button
                      type="button"
                      onClick={() => setTipoRecorrencia('parcelada')}
                      className={`p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                        tipoRecorrencia === 'parcelada'
                          ? 'bg-[#1E2633] border-[#00D68F] text-white'
                          : 'bg-[#141A22] border-[#232B36] text-gray-400 hover:text-white'
                      }`}
                    >
                      Parcelado em N parcelas
                    </button>
                  </div>
                  {tipoRecorrencia === 'parcelada' && (
                    <div className="space-y-2">
                      <div className="flex items-end gap-3">
                        <div className="space-y-1">
                          <Label
                            htmlFor="totalParcelas"
                            className="text-xs text-gray-400 font-medium"
                          >
                            Total de parcelas *
                          </Label>
                          <InputDigitos
                            id="totalParcelas"
                            min={2}
                            max={360}
                            value={totalParcelas}
                            onValueChange={setTotalParcelas}
                            placeholder="Ex: 12"
                            className="w-32 bg-[#141A22] border-[#232B36] text-white font-mono"
                          />
                        </div>
                        <p className="text-[11px] text-gray-500 pb-2.5">
                          Valor informado = valor de CADA parcela, no dia{' '}
                          {formatDateBR(dataLancamento)} e nos meses seguintes.
                        </p>
                      </div>
                      {parcelaInfo && (
                        <div className="flex items-start gap-2 rounded-md bg-[#00D68F]/10 border border-[#00D68F]/30 p-2.5">
                          <CalendarClock className="w-3.5 h-3.5 text-[#00D68F] mt-0.5 shrink-0" />
                          <p className="text-[11px] text-gray-300">
                            {parcelaInfo.n} parcelas de {formatCurrency(valorParcela)} — total{' '}
                            {formatCurrency(parcelaInfo.totalGeral)}; última em{' '}
                            <b className="text-white">{parcelaInfo.mesUltima}</b>. O sistema avisa 1
                            mês antes do encerramento.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  {tipoRecorrencia === 'continua' && (
                    <p className="text-[11px] text-gray-500">
                      Repete todo mês no mesmo dia, até você desativar em Configurações →
                      Recorrentes.
                    </p>
                  )}
                  {tipoRecorrencia !== 'nenhuma' && (
                    <div className="space-y-1">
                      <Label
                        htmlFor="observacaoRecorrente"
                        className="text-xs text-gray-400 font-medium"
                      >
                        Observação da recorrência
                      </Label>
                      <Input
                        id="observacaoRecorrente"
                        value={observacaoRecorrente}
                        onChange={(e) => setObservacaoRecorrente(e.target.value)}
                        placeholder="Ex.: Boleto mensal do condomínio, contrato 2026/12..."
                        className="bg-[#141A22] border-[#232B36] text-white"
                      />
                      <p className="text-[11px] text-gray-500">
                        Aparece em letra pequena na linha correspondente da Projeção Anual.
                      </p>
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            {/* BARRA DE AÇÃO — resumo do lançamento antes de confirmar */}
            <div className="rounded-xl border border-[#232B36] bg-[#141A22] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="min-w-0" aria-live="polite">
                <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">
                  Resumo do lançamento
                </p>
                <p className="text-sm font-semibold text-gray-200 flex items-center gap-2 flex-wrap mt-0.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      tipoLancamento === 'credito'
                        ? 'bg-[#00D68F]/15 text-[#00D68F]'
                        : 'bg-[#FF5C5C]/15 text-[#FF5C5C]'
                    }`}
                  >
                    {resumoLancamento.tipo}
                  </span>
                  <span aria-hidden="true" className="text-gray-600">
                    ·
                  </span>
                  <span className="truncate">{resumoLancamento.financeiro}</span>
                  {resumoLancamento.valor && (
                    <>
                      <span aria-hidden="true" className="text-gray-600">
                        ·
                      </span>
                      <span
                        className={`font-mono ${
                          tipoLancamento === 'credito' ? 'text-[#00D68F]' : 'text-[#FF5C5C]'
                        }`}
                      >
                        {resumoLancamento.valor}
                      </span>
                    </>
                  )}
                  {resumoLancamento.conta && (
                    <>
                      <span aria-hidden="true" className="text-gray-600">
                        ·
                      </span>
                      <span className="truncate text-gray-400">Conta {resumoLancamento.conta}</span>
                    </>
                  )}
                  <span aria-hidden="true" className="text-gray-600">
                    ·
                  </span>
                  <span className="text-gray-500">{resumoLancamento.status}</span>
                </p>
              </div>
              <Button
                type="submit"
                disabled={
                  saving || !selectedFinId || contasDoFinanceiro.length === 0 || semPlanoContas
                }
                className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-bold px-6 h-11 text-sm shadow-lg shadow-[#00D68F]/20 cursor-pointer shrink-0"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Gravando com Isolamento...
                  </>
                ) : editandoId || editandoRecorrenteId ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Salvar Alterações
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4 mr-2" />
                    Salvar e Lançar Próximo
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* LISTAGEM DE LANÇAMENTOS COM FILTROS */}
      <Card className="bg-[#141A22] border-[#232B36] text-white shadow-xl">
        <CardHeader className="pb-4 border-b border-[#232B36]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
                  <ReceiptText className="w-5 h-5 text-[#00D68F]" aria-hidden="true" />
                  Extrato de Lançamentos
                </CardTitle>
                <Badge variant="outline" className="border-[#232B36] text-gray-400 text-xs">
                  {lancamentosFiltrados.length} registros
                </Badge>
              </div>
              <span className="text-[11px] text-gray-500 flex items-center gap-1.5">
                <MousePointerClick className="w-3.5 h-3.5 text-gray-500" aria-hidden="true" />
                Clique em data, descrição, valor, vencimento ou observação para editar na hora;
                clique no status para alternar previsto/realizado.
              </span>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportarCSV}
                className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] shrink-0"
              >
                <Download className="w-3.5 h-3.5 mr-2" />
                Exportar CSV
              </Button>
              {/* Busca Rápida */}
              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={filtroBusca}
                  onChange={(e) => setFiltroBusca(e.target.value)}
                  placeholder="Buscar por descrição, NF, favorecido..."
                  className="pl-9 bg-[#0B0F14] border-[#232B36] text-white text-xs"
                />
              </div>
            </div>
          </div>

          {/* CHIPS DE BUSCAS SALVAS: clicar refaz a busca; renomear/excluir no menu */}
          {chips.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap pt-3">
              <span className="text-[10px] text-gray-400 uppercase font-bold">Buscas salvas</span>
              {chips.map((chip) => (
                <div key={chip.id} className="flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      aplicarFiltroBusca({
                        termo: chip.termo,
                        financeiroId: chip.financeiroId,
                        tipo: chip.tipo,
                        status: chip.status,
                        contaId: chip.contaId,
                        dataInicio: chip.dataInicio,
                        dataFim: chip.dataFim,
                      })
                      document
                        .getElementById('listagem-lancamentos')
                        ?.scrollIntoView({ behavior: 'smooth' })
                    }}
                    title={`Refazer busca: ${chip.nome}`}
                    className="max-w-[220px] truncate rounded-l-full border border-[#00D68F]/40 bg-[#00D68F]/10 px-3 py-1 text-xs text-[#00D68F] hover:bg-[#00D68F]/20 cursor-pointer"
                  >
                    {chip.nome}
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label={`Opções da busca salva ${chip.nome}`}
                        className="rounded-r-full border border-l-0 border-[#00D68F]/40 bg-[#00D68F]/10 px-1.5 py-1 text-[#00D68F] hover:bg-[#00D68F]/20 cursor-pointer"
                      >
                        <ChevronDown className="w-3 h-3" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="bg-[#141A22] border-[#232B36] text-white">
                      <DropdownMenuItem
                        onClick={() => {
                          setChipRenomear(chip)
                          setChipNovoNome(chip.nome)
                        }}
                      >
                        <Pencil className="w-3.5 h-3.5 mr-2" />
                        Renomear
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setChipParaExcluir(chip)}
                        className="text-[#FF5C5C] focus:text-[#FF5C5C]"
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-2" />
                        Excluir
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ))}
            </div>
          )}

          {/* AÇÕES SOBRE O RESULTADO: salvar busca atual como chip + gerar relatório */}
          <div className="flex items-center gap-2 flex-wrap pt-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setChipNovoNome('')
                setChipSalvandoOpen(true)
              }}
              className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633]"
            >
              <Tag className="w-3.5 h-3.5 mr-2" />
              Salvar busca
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={gerarRelatorio}
              className="border-[#00D68F]/40 text-[#00D68F] hover:bg-[#00D68F]/10"
            >
              <FileBarChart2 className="w-3.5 h-3.5 mr-2" />
              Gerar relatório
            </Button>
          </div>

          {/* Barra de Filtros */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 pt-3">
            <div>
              <Label className="text-[10px] text-gray-400 uppercase font-bold">Tipo</Label>
              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value as any)}
                className="w-full h-8 px-2 rounded bg-[#0B0F14] border border-[#232B36] text-white text-xs mt-1"
              >
                <option value="todos">Todos os Tipos</option>
                <option value="credito">Créditos (+)</option>
                <option value="debito">Débitos (-)</option>
              </select>
            </div>

            <div>
              <Label className="text-[10px] text-gray-400 uppercase font-bold">Status</Label>
              <select
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value as any)}
                className="w-full h-8 px-2 rounded bg-[#0B0F14] border border-[#232B36] text-white text-xs mt-1"
              >
                <option value="todos">Todos os Status</option>
                <option value="realizado">Realizados</option>
                <option value="previsto">Previstos</option>
              </select>
            </div>

            <div>
              <Label className="text-[10px] text-gray-400 uppercase font-bold">Data Início</Label>
              <InputData
                value={filtroDataInicio}
                onValueChange={setFiltroDataInicio}
                className="h-8 bg-[#0B0F14] border-[#232B36] text-white text-xs mt-1"
              />
            </div>

            <div>
              <Label className="text-[10px] text-gray-400 uppercase font-bold">Data Fim</Label>
              <InputData
                value={filtroDataFim}
                onValueChange={setFiltroDataFim}
                className="h-8 bg-[#0B0F14] border-[#232B36] text-white text-xs mt-1"
              />
            </div>

            <div className="flex items-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFiltroConta('todas')
                  setFiltroTipo('todos')
                  setFiltroStatus('todos')
                  setFiltroBusca('')
                  setFiltroDataInicio('')
                  setFiltroDataFim('')
                }}
                className="w-full text-xs text-gray-400 hover:text-white h-8"
              >
                Limpar Filtros
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {/* GRÁFICO DOS TOTAIS DO EXTRATO: créditos vs. débitos do MESMO recorte
              da tabela (lancamentosFiltrados + saldos iniciais) — muda junto com
              os filtros e a busca rápida. */}
          <div className="px-4 pt-4 pb-3 border-b border-[#232B36] max-w-md">
            <GraficoTotaisExtrato
              creditos={totaisExtrato.creditos}
              debitos={totaisExtrato.debitos}
              contexto={
                financeiros.find((f) => f.id === selectedFinId)?.nome || 'Todas as empresas'
              }
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-300">
              <thead className="bg-[#0B0F14] border-b border-[#2A3441] text-xs text-gray-400 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">Descrição</th>
                  <th className="py-3 px-4">Financeiro</th>
                  <th className="py-3 px-4">Categoria / Conta</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">
                    <span className="inline-flex items-center gap-1.5">
                      <Coins className="w-3.5 h-3.5 text-[#00D68F]" aria-hidden="true" />
                      Valor
                    </span>
                  </th>
                  <th className="py-3 px-4 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232B36]">
                {/* Linhas de SALDO INICIAL: exibição apenas — não são lançamentos,
                    não têm ações (sem lápis nem lixeira) e entram nos créditos do
                    extrato para a matemática do saldo fechar. */}
                {contasParaLinhasSaldo.map((c) => {
                  const fin = financeiros.find((f) => f.id === c.financeiro_id)
                  return (
                    <tr
                      key={`saldo-inicial-${c.id}`}
                      className="bg-[#0E141D] border-b border-[#232B36]"
                    >
                      <td className="py-3 px-4 text-xs text-gray-600 font-mono italic">—</td>
                      <td className="py-3 px-4 text-xs text-gray-600 italic">
                        {fin ? fin.nome : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-sm text-gray-400 italic">
                          Saldo inicial — {c.banco}
                        </div>
                        <div className="text-[11px] text-gray-500 italic">Conta {c.conta}</div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-flex items-center text-[10px] italic uppercase tracking-wide text-gray-500 border border-[#232B36] px-2 py-0.5 rounded-full bg-[#0B0F14]">
                          Abertura
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap font-mono font-semibold text-sm text-[#00D68F]/70 italic">
                        + {formatCurrency(Number(c.saldo_inicial))}
                      </td>
                      <td className="py-3 px-4 text-center text-xs text-gray-600 italic">—</td>
                    </tr>
                  )
                })}
                {gruposPorDia.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-500 text-sm">
                      Nenhum lançamento encontrado para os filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  gruposPorDia.map((grupo) => {
                    const qtdConciliados = conciliadosPorDia[grupo.chave] || 0
                    return (
                      <Fragment key={`dia-${grupo.chave}`}>
                        {/* CABEÇALHO DO DIA: data + subtotal de entradas/saídas realizadas */}
                        <tr className="bg-[#0B0F14] border-y border-[#2A3441]">
                          <td colSpan={6} className="py-2 px-4">
                            <div className="flex items-center gap-3 flex-wrap min-w-0">
                              <div className="flex items-center gap-2">
                                <CalendarCheck
                                  className="w-3.5 h-3.5 text-[#00D68F] shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="text-xs font-bold text-white whitespace-nowrap">
                                  {rotuloDia(grupo.chave)}
                                </span>
                                <span className="text-[11px] text-gray-500">
                                  {grupo.itens.length}{' '}
                                  {grupo.itens.length === 1 ? 'lançamento' : 'lançamentos'}
                                  {qtdConciliados > 0 ? ` · ${qtdConciliados} conciliado(s)` : ''}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 ml-auto flex-wrap text-[11px] whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5 text-gray-500">
                                  <TrendingUp
                                    className="w-3 h-3 text-[#00D68F]"
                                    aria-hidden="true"
                                  />
                                  Entradas
                                  <span className="font-mono font-bold text-[#00D68F]">
                                    + {formatCurrency(grupo.entradas)}
                                  </span>
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-gray-500">
                                  <TrendingDown
                                    className="w-3 h-3 text-[#FF5C5C]"
                                    aria-hidden="true"
                                  />
                                  Saídas
                                  <span className="font-mono font-bold text-[#FF5C5C]">
                                    − {formatCurrency(grupo.saidas)}
                                  </span>
                                </span>
                                <span className="text-gray-500">
                                  Dia{' '}
                                  <span
                                    className={
                                      grupo.entradas - grupo.saidas < 0
                                        ? 'text-[#FF5C5C] font-bold'
                                        : 'text-[#00D68F] font-bold'
                                    }
                                  >
                                    {grupo.entradas - grupo.saidas >= 0 ? '+' : '−'}{' '}
                                    {formatCurrency(Math.abs(grupo.entradas - grupo.saidas))}
                                  </span>
                                </span>
                              </div>
                            </div>
                          </td>
                        </tr>
                        {grupo.itens.map((item) => {
                          const fin = financeiros.find((f) => f.id === item.financeiro_id)
                          const conta = contas.find((c) => c.id === item.conta_id)
                          const plano = planos.find((p) => p.id === item.plano_conta_id)
                          const isCredito = item.tipo === 'credito'

                          return (
                            <tr
                              key={item.id}
                              className="bg-[#141A22] border-b border-[#2A3441] hover:bg-[#1A222D]/60 transition-colors"
                            >
                              {/* BARRA DE TIPO + descrição (data vira o cabeçalho do grupo do dia) */}
                              <td className="py-3 pl-3 pr-4">
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <span
                                    aria-hidden="true"
                                    className={cn(
                                      'mt-0.5 h-[calc(100%-4px)] min-h-[2rem] w-1 rounded-full shrink-0',
                                      isCredito ? 'bg-[#00D68F]' : 'bg-[#FF5C5C]',
                                    )}
                                  />
                                  <div className="min-w-0">
                                    <div className="font-medium text-white">
                                      {podeEditarInline(item) ? (
                                        <CelulaEditavelLancamento
                                          rotuloLancamento={item.descricao || item.data}
                                          campo="descricao"
                                          nomeCampo="descrição"
                                          valorExibido={
                                            <TextoComDestaque
                                              texto={item.descricao}
                                              busca={filtroBusca}
                                            />
                                          }
                                          valorBruto={item.descricao}
                                          tipo="texto"
                                          onSalvar={(v) =>
                                            salvarCampoInline(item.id, 'descricao', v)
                                          }
                                        />
                                      ) : (
                                        <TextoComDestaque
                                          texto={item.descricao}
                                          busca={filtroBusca}
                                        />
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-wrap mt-1 text-[11px]">
                                      <span className="inline-flex items-center gap-1 text-gray-400 font-mono">
                                        <CalendarDays
                                          className="w-3 h-3 text-gray-500"
                                          aria-hidden="true"
                                        />
                                        {podeEditarInline(item) ? (
                                          <CelulaEditavelLancamento
                                            rotuloLancamento={item.descricao || item.data}
                                            campo="data"
                                            nomeCampo="data"
                                            valorExibido={formatDateBR(item.data)}
                                            valorBruto={item.data}
                                            tipo="data"
                                            onSalvar={(v) => salvarCampoInline(item.id, 'data', v)}
                                          />
                                        ) : (
                                          formatDateBR(item.data)
                                        )}
                                      </span>
                                      {item.conciliado && (
                                        <span
                                          className="inline-flex items-center gap-1 rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#38BDF8]"
                                          title="Conciliado com o extrato bancário"
                                        >
                                          <Link2 className="w-3 h-3" aria-hidden="true" />
                                          Conciliado
                                        </span>
                                      )}
                                      {item.tipo === 'debito' &&
                                        item.status === 'previsto' &&
                                        isPrevistoSaldo(item) && (
                                          <span
                                            className="inline-flex items-center gap-1 rounded-full border border-[#FFB020]/40 bg-[#FFB020]/10 px-2 py-0.5 text-[10px] font-bold text-[#FFB020]"
                                            title="Pagamento parcial: falta quitar o saldo devedor"
                                          >
                                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                            {(() => {
                                              const pago = totalPagoVinculado(item, lancamentos)
                                              const saldo = Number(item.valor)
                                              return (
                                                <>
                                                  Pago {formatCurrency(pago)} de{' '}
                                                  {formatCurrency(pago + saldo)} (saldo{' '}
                                                  {formatCurrency(saldo)})
                                                </>
                                              )
                                            })()}
                                          </span>
                                        )}
                                      {item.tipo === 'debito' &&
                                        item.status === 'realizado' &&
                                        item.valor_pago != null &&
                                        saldoDevedorLancamento(item) > 0 && (
                                          <span
                                            className="inline-flex items-center gap-1 rounded-full border border-[#FFB020]/40 bg-[#FFB020]/10 px-2 py-0.5 text-[10px] font-bold text-[#FFB020]"
                                            title="Pagamento parcial (legado): falta quitar o saldo devedor"
                                          >
                                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                            Pago {formatCurrency(Number(item.valor_pago))} de{' '}
                                            {formatCurrency(Number(item.valor))} (saldo{' '}
                                            {formatCurrency(saldoDevedorLancamento(item))})
                                          </span>
                                        )}
                                      {item.contraparte && (
                                        <span className="text-gray-400">
                                          ·{' '}
                                          <TextoComDestaque
                                            texto={item.contraparte}
                                            busca={filtroBusca}
                                          />
                                        </span>
                                      )}
                                      {item.documento && (
                                        <span className="text-gray-500 font-mono">
                                          · Doc:{' '}
                                          <TextoComDestaque
                                            texto={item.documento}
                                            busca={filtroBusca}
                                          />
                                        </span>
                                      )}
                                      {item.data_vencimento && (
                                        <span className="text-amber-400/80">
                                          · Vence:{' '}
                                          {podeEditarInline(item) ? (
                                            <CelulaEditavelLancamento
                                              rotuloLancamento={item.descricao || item.data}
                                              campo="data_vencimento"
                                              nomeCampo="vencimento"
                                              valorExibido={formatDateBR(item.data_vencimento)}
                                              valorBruto={item.data_vencimento}
                                              tipo="data"
                                              onSalvar={(v) =>
                                                salvarCampoInline(item.id, 'data_vencimento', v)
                                              }
                                            />
                                          ) : (
                                            formatDateBR(item.data_vencimento)
                                          )}
                                        </span>
                                      )}
                                      {item.observacao && (
                                        <span className="text-gray-500">
                                          · Obs:{' '}
                                          {podeEditarInline(item) ? (
                                            <CelulaEditavelLancamento
                                              rotuloLancamento={item.descricao || item.data}
                                              campo="observacao"
                                              nomeCampo="observação"
                                              valorExibido={
                                                <TextoComDestaque
                                                  texto={item.observacao || ''}
                                                  busca={filtroBusca}
                                                />
                                              }
                                              valorBruto={item.observacao}
                                              tipo="texto"
                                              onSalvar={(v) =>
                                                salvarCampoInline(item.id, 'observacao', v)
                                              }
                                            />
                                          ) : (
                                            <TextoComDestaque
                                              texto={item.observacao || ''}
                                              busca={filtroBusca}
                                            />
                                          )}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                {fin ? (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] font-semibold border"
                                    style={{
                                      borderColor: `${fin.cor}66`,
                                      color: fin.cor,
                                      backgroundColor: `${fin.cor}15`,
                                    }}
                                  >
                                    {fin.nome} ({fin.tipo})
                                  </Badge>
                                ) : (
                                  <span className="text-xs text-gray-500">-</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-xs">
                                <div className="text-gray-300">
                                  {plano ? `${plano.codigo} - ${plano.descricao}` : 'Sem plano'}
                                </div>
                                <div className="text-[11px] text-gray-500">
                                  {conta ? `${conta.banco} (${conta.conta})` : 'Sem conta'}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-center whitespace-nowrap">
                                {podeEditarInline(item) ? (
                                  <button
                                    type="button"
                                    title="Alternar entre previsto e realizado"
                                    aria-label={`Alternar status de ${item.descricao || item.data} (atual: ${item.status})`}
                                    disabled={idSalvandoStatus === item.id}
                                    onClick={() => alternarStatus(item)}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border uppercase tracking-wide cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D68F]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141A22] disabled:opacity-60"
                                    style={
                                      item.status === 'realizado'
                                        ? {
                                            color: '#00D68F',
                                            backgroundColor: '#00D68F26',
                                            borderColor: '#00D68F4D',
                                          }
                                        : {
                                            color: '#FBBF24',
                                            backgroundColor: '#FBBF2414',
                                            borderColor: '#FBBF2440',
                                          }
                                    }
                                  >
                                    {idSalvandoStatus === item.id ? (
                                      <Loader2
                                        className="w-3 h-3 animate-spin"
                                        aria-hidden="true"
                                      />
                                    ) : item.status === 'realizado' ? (
                                      <>
                                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                        Realizado
                                      </>
                                    ) : (
                                      <>
                                        <Clock className="w-3 h-3" aria-hidden="true" />
                                        Previsto
                                      </>
                                    )}
                                  </button>
                                ) : item.status === 'realizado' ? (
                                  <span
                                    role="img"
                                    aria-label="Realizado"
                                    className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[#00D68F] bg-[#00D68F]/15 px-2.5 py-1 rounded-full border border-[#00D68F]/30"
                                  >
                                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                    Realizado
                                  </span>
                                ) : (
                                  <span
                                    role="img"
                                    aria-label="Previsto"
                                    className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-400 bg-amber-400/15 px-2.5 py-1 rounded-full border border-amber-400/30"
                                  >
                                    <Clock className="w-3 h-3" aria-hidden="true" />
                                    Previsto
                                  </span>
                                )}
                              </td>
                              <td
                                className={`py-3 px-4 text-right whitespace-nowrap font-mono font-bold text-sm ${
                                  isCredito ? 'text-[#00D68F]' : 'text-[#FF5C5C]'
                                }`}
                              >
                                {podeEditarInline(item) ? (
                                  <CelulaEditavelLancamento
                                    rotuloLancamento={item.descricao || item.data}
                                    campo="valor"
                                    nomeCampo="valor"
                                    valorExibido={`${isCredito ? '+' : '-'} ${formatCurrency(item.valor)}`}
                                    valorBruto={String(item.valor)}
                                    tipo="valor"
                                    className={cn(
                                      'text-right',
                                      isCredito ? 'text-[#00D68F]' : 'text-[#FF5C5C]',
                                    )}
                                    onSalvar={(v) => salvarCampoInline(item.id, 'valor', v)}
                                  />
                                ) : (
                                  <>
                                    {isCredito ? '+' : '-'} {formatCurrency(item.valor)}
                                  </>
                                )}
                                {item.status === 'previsto' &&
                                  isPrevistoSaldo(item) &&
                                  (() => {
                                    const pago = totalPagoVinculado(item, lancamentos)
                                    const saldo = Number(item.valor)
                                    return (
                                      <div className="mt-0.5 font-sans text-[10px] font-semibold text-amber-400">
                                        Pago {formatCurrency(pago)} de{' '}
                                        {formatCurrency(pago + saldo)} (saldo{' '}
                                        {formatCurrency(saldo)})
                                      </div>
                                    )
                                  })()}
                                {item.status === 'realizado' &&
                                  item.valor_pago != null &&
                                  saldoDevedorLancamento(item) > 0 && (
                                    <div className="mt-0.5 font-sans text-[10px] font-semibold text-amber-400">
                                      Pago {formatCurrency(Number(item.valor_pago))} de{' '}
                                      {formatCurrency(Number(item.valor))} (saldo{' '}
                                      {formatCurrency(saldoDevedorLancamento(item))})
                                    </div>
                                  )}
                              </td>
                              {/* AÇÕES RÁPIDAS na linha: editar, duplicar e excluir direto —
                            sem menu escondido. */}
                              <td className="py-3 px-4 text-center whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  {podeEditarInline(item) ? (
                                    <>
                                      {item.tipo === 'debito' &&
                                        item.status === 'previsto' &&
                                        isPrevistoSaldo(item) && (
                                          <button
                                            type="button"
                                            onClick={() => abrirDialogoPagamento(item)}
                                            title="Registrar pagamento parcial deste saldo devedor"
                                            aria-label={`Registrar pagamento de ${item.descricao || item.data} (saldo ${formatCurrency(Number(item.valor))})`}
                                            className="p-1.5 text-gray-400 hover:text-[#FFB020] hover:bg-[#FFB020]/10 rounded transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB020]/60"
                                          >
                                            <BanknoteIcon className="w-4 h-4" />
                                          </button>
                                        )}
                                      <button
                                        onClick={() => iniciarEdicao(item)}
                                        title="Editar Lançamento"
                                        aria-label={`Editar lançamento ${item.descricao || item.data}`}
                                        className="p-1.5 text-gray-400 hover:text-[#00D68F] hover:bg-[#00D68F]/10 rounded transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D68F]/60"
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() => duplicarParaFormulario(item)}
                                        title="Duplicar Lançamento (preenche o formulário com os dados)"
                                        aria-label={`Duplicar lançamento ${item.descricao || item.data}`}
                                        className="p-1.5 text-gray-400 hover:text-blue-400 hover:bg-blue-400/10 rounded transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60"
                                      >
                                        <Copy className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() => handleExcluirLancamento(item.id)}
                                        title="Excluir Lançamento"
                                        aria-label={`Excluir lançamento ${item.descricao || item.data}`}
                                        className="p-1.5 text-gray-400 hover:text-[#FF5C5C] hover:bg-[#FF5C5C]/10 rounded transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5C5C]/60"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </>
                                  ) : (
                                    <span className="text-[10px] text-gray-600 italic">
                                      só leitura
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </Fragment>
                    )
                  })
                )}
              </tbody>
              <tfoot className="border-t-2 border-[#232B36] bg-[#0B0F14] text-sm">
                <tr>
                  <td
                    colSpan={4}
                    className="py-2.5 px-4 text-right text-[11px] uppercase tracking-wide text-gray-400 font-semibold"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-[#00D68F]" aria-hidden="true" />
                      Total de Créditos
                      <span className="normal-case font-normal">
                        (saldos iniciais + entradas realizadas)
                      </span>
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-base text-[#00D68F] whitespace-nowrap">
                    + {formatCurrency(totaisExtrato.creditos)}
                  </td>
                  <td aria-hidden="true" />
                </tr>
                <tr>
                  <td
                    colSpan={4}
                    className="py-2.5 px-4 text-right text-[11px] uppercase tracking-wide text-gray-400 font-semibold"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingDown className="w-3.5 h-3.5 text-[#FF5C5C]" aria-hidden="true" />
                      Total de Débitos
                      <span className="normal-case font-normal">(saídas realizadas)</span>
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-base text-[#FF5C5C] whitespace-nowrap">
                    − {formatCurrency(totaisExtrato.debitos)}
                  </td>
                  <td aria-hidden="true" />
                </tr>
                <tr className="border-t border-[#2A3441] bg-[#0E141D]">
                  <td colSpan={4} className="py-3 px-4 text-right text-white font-bold text-sm">
                    Saldo Atual{' '}
                    <span className="font-normal text-xs text-gray-400">
                      (= saldos iniciais + créditos − débitos realizados; previsto não entra)
                    </span>
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono font-bold text-base whitespace-nowrap ${
                      totaisExtrato.saldoAtual < 0 ? 'text-[#FF5C5C]' : 'text-[#00D68F]'
                    }`}
                  >
                    {formatCurrency(totaisExtrato.saldoAtual)}
                  </td>
                  <td aria-hidden="true" />
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* TABELA ANUAL: recorrentes e parcelados, jan–dez do ano corrente.
          Segue a segregação patrimonial do Passo 1: com um financeiro selecionado,
          mostra só os recorrentes dele; sem seleção, mostra todas as empresas. */}
      <TabelaAnualRecorrentes
        recorrentes={recorrentes}
        lancamentos={lancamentos}
        financeiros={financeiros}
        financeiroIdFiltro={selectedFinId || null}
        podeGerenciar={podeGerenciarRecorrente}
        onEditar={iniciarEdicaoRecorrente}
        onExcluir={(r) => setRecorrenteParaExcluir(r)}
      />

      {/* RECEBÍVEIS SEM DATA: contratos a receber sem data definida, fora da projeção.
          editarRecebivelId: vem do card Alertas de vencimento do Painel (clique no item). */}
      <RecebiveisSemData
        financeiros={financeiros}
        planos={planos}
        financeiroPadraoId={selectedFinId || undefined}
        editarRecebivelId={recebivelIdParaEditar}
        editarOcorrenciaId={ocorrenciaIdParaEditar}
      />

      {/* PAINEL DO RELATÓRIO DA BUSCA ATUAL (totais + imprimir + CSV + salvar) */}
      <Dialog open={relatorioAberto} onOpenChange={setRelatorioAberto}>
        <DialogContent className="bg-[#141A22] border-[#232B36] text-white max-w-3xl max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Relatório da busca</DialogTitle>
            <DialogDescription className="text-gray-400">
              {descreverFiltros(filtroAtual, contextoRelatorio)}
            </DialogDescription>
          </DialogHeader>

          {/* Totais da busca atual */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-[#232B36] bg-[#0B0F14] p-3">
              <p className="text-[10px] uppercase font-bold text-gray-400">Créditos (realizados)</p>
              <p className="text-lg font-bold text-[#00D68F] font-mono">
                + {formatCurrency(totaisRelatorio.creditos)}
              </p>
            </div>
            <div className="rounded-lg border border-[#232B36] bg-[#0B0F14] p-3">
              <p className="text-[10px] uppercase font-bold text-gray-400">Débitos (realizados)</p>
              <p className="text-lg font-bold text-[#FF5C5C] font-mono">
                − {formatCurrency(totaisRelatorio.debitos)}
              </p>
            </div>
            <div className="rounded-lg border border-[#232B36] bg-[#0B0F14] p-3">
              <p className="text-[10px] uppercase font-bold text-gray-400">Saldo</p>
              <p
                className={`text-lg font-bold font-mono ${
                  totaisRelatorio.saldo < 0 ? 'text-[#FF5C5C]' : 'text-white'
                }`}
              >
                {formatCurrency(totaisRelatorio.saldo)}
              </p>
            </div>
          </div>
          <p className="text-xs text-gray-500">
            {linhasRelatorio.length} lançamento(s) no resultado filtrado.
          </p>

          {erroImpressao && (
            <Alert className="border-[#FF5C5C]/40 bg-[#FF5C5C]/10">
              <AlertTriangle className="w-4 h-4 text-[#FF5C5C]" />
              <AlertDescription className="text-[#FF5C5C] text-xs">
                {erroImpressao}
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={imprimirAgora}
              disabled={gerandoImpressao}
              className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
            >
              <Printer className={`w-3.5 h-3.5 mr-2 ${gerandoImpressao ? 'animate-pulse' : ''}`} />
              Imprimir
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={baixarCSVAgora}
              className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 mr-2" />
              Baixar CSV
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setNomeRelatorioSalvar('')
                setPastaRelatorioSalvar(pastasRelatorios[0]?.id || '')
                setModoRelatorioSalvar('vivo')
                setSalvarRelatorioOpen(true)
              }}
              className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 mr-2" />
              Salvar relatório
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SALVAR BUSCA ATUAL COMO CHIP */}
      <Dialog open={chipSalvandoOpen} onOpenChange={setChipSalvandoOpen}>
        <DialogContent className="bg-[#141A22] border-[#232B36] text-white max-w-md">
          <DialogHeader>
            <DialogTitle>Salvar busca atual</DialogTitle>
            <DialogDescription className="text-gray-400">
              A busca vira um chip acima do campo de busca: clicar nele refaz os filtros atuais.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="chip-nome" className="text-xs text-gray-300">
              Nome da busca
            </Label>
            <Input
              id="chip-nome"
              value={chipNovoNome}
              onChange={(e) => setChipNovoNome(e.target.value)}
              placeholder="Ex.: HB20 pastilha de freio"
              className="bg-[#0B0F14] border-[#232B36] text-white"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  salvarChipAtual()
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setChipSalvandoOpen(false)}
              className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              size="sm"
              onClick={salvarChipAtual}
              disabled={!chipNovoNome.trim()}
              className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-semibold cursor-pointer"
            >
              Salvar chip
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* RENOMEAR CHIP */}
      <Dialog open={!!chipRenomear} onOpenChange={(aberto) => !aberto && setChipRenomear(null)}>
        <DialogContent className="bg-[#141A22] border-[#232B36] text-white max-w-md">
          <DialogHeader>
            <DialogTitle>Renomear busca salva</DialogTitle>
            <DialogDescription className="text-gray-400">
              Novo nome para o chip “{chipRenomear?.nome}”.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="chip-renomear" className="text-xs text-gray-300">
              Novo nome
            </Label>
            <Input
              id="chip-renomear"
              value={chipNovoNome}
              onChange={(e) => setChipNovoNome(e.target.value)}
              className="bg-[#0B0F14] border-[#232B36] text-white"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  renomearChipAtual()
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setChipRenomear(null)}
              className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              size="sm"
              onClick={renomearChipAtual}
              disabled={!chipNovoNome.trim()}
              className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-semibold cursor-pointer"
            >
              Renomear
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* EXCLUIR CHIP */}
      <AlertDialog
        open={!!chipParaExcluir}
        onOpenChange={(aberto) => {
          if (!aberto) setChipParaExcluir(null)
        }}
      >
        <AlertDialogContent className="bg-[#141A22] border-[#232B36] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir busca salva?</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-300">
              O chip “{chipParaExcluir?.nome}” será removido para este usuário.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-[#0B0F14] border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer">
              Manter
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={excluirChipAtual}
              className="bg-[#FF5C5C] hover:bg-[#FF5C5C]/85 text-[#0B0F14] font-bold cursor-pointer"
            >
              Sim, excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* SALVAR RELATÓRIO: pasta (existente ou nova) + modo vivo/congelado */}
      <Dialog open={salvarRelatorioOpen} onOpenChange={setSalvarRelatorioOpen}>
        <DialogContent className="bg-[#141A22] border-[#232B36] text-white max-w-md">
          <DialogHeader>
            <DialogTitle>Salvar relatório</DialogTitle>
            <DialogDescription className="text-gray-400">
              VIVO refaz a busca ao abrir; CONGELADO grava o resultado de hoje (imutável).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="rel-nome" className="text-xs text-gray-300">
                Nome do relatório
              </Label>
              <Input
                id="rel-nome"
                value={nomeRelatorioSalvar}
                onChange={(e) => setNomeRelatorioSalvar(e.target.value)}
                placeholder="Ex.: HB20 — manutenções 2026"
                className="bg-[#0B0F14] border-[#232B36] text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rel-pasta" className="text-xs text-gray-300">
                Pasta
              </Label>
              <Select value={pastaRelatorioSalvar} onValueChange={setPastaRelatorioSalvar}>
                <SelectTrigger id="rel-pasta" className="bg-[#0B0F14] border-[#232B36] text-white">
                  <SelectValue placeholder="Escolha a pasta" />
                </SelectTrigger>
                <SelectContent className="bg-[#141A22] border-[#232B36] text-white">
                  {pastasRelatorios.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="rel-nova-pasta" className="text-xs text-gray-300">
                  Ou crie uma pasta nova
                </Label>
                <Input
                  id="rel-nova-pasta"
                  value={novaPastaNome}
                  onChange={(e) => setNovaPastaNome(e.target.value)}
                  placeholder="Nome da nova pasta"
                  className="bg-[#0B0F14] border-[#232B36] text-white"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={criarPastaNoDialogo}
                disabled={!novaPastaNome.trim() || criandoNovaPasta}
                className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer mb-0.5"
              >
                <FolderPlus className="w-3.5 h-3.5 mr-2" />
                Criar
              </Button>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-[#232B36] bg-[#0B0F14] p-3">
              <div>
                <p className="text-xs font-semibold text-white">
                  {modoRelatorioSalvar === 'congelado' ? 'Congelado' : 'Vivo'}
                </p>
                <p className="text-[11px] text-gray-400">
                  {modoRelatorioSalvar === 'congelado'
                    ? 'Grava os dados de hoje; não muda depois.'
                    : 'Refaz a busca com dados atuais ao abrir.'}
                </p>
              </div>
              <Switch
                checked={modoRelatorioSalvar === 'congelado'}
                onCheckedChange={(v) => setModoRelatorioSalvar(v ? 'congelado' : 'vivo')}
                aria-label="Alternar entre relatório vivo e congelado"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSalvarRelatorioOpen(false)}
              className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              size="sm"
              onClick={salvarRelatorioNaPasta}
              disabled={!nomeRelatorioSalvar.trim() || !pastaRelatorioSalvar || salvandoRelatorio}
              className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-semibold cursor-pointer"
            >
              {salvandoRelatorio ? (
                <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5 mr-2" />
              )}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação de exclusão de recorrente (Projeção Anual) */}
      <AlertDialog
        open={!!recorrenteParaExcluir}
        onOpenChange={(aberto) => {
          if (!aberto) setRecorrenteParaExcluir(null)
        }}
      >
        <AlertDialogContent className="bg-[#141A22] border-[#232B36] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lançamento recorrente?</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-300">
              {recorrenteParaExcluir && (
                <>
                  “{recorrenteParaExcluir.descricao}” deixará de ser gerado a partir do próximo mês
                  e sairá da Projeção Anual e do Fluxo de Caixa. Lançamentos já realizados não são
                  apagados.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-[#0B0F14] border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer">
              Manter recorrente
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (recorrenteParaExcluir) {
                  handleExcluirRecorrente(recorrenteParaExcluir)
                }
                setRecorrenteParaExcluir(null)
              }}
              className="bg-[#FF5C5C] hover:bg-[#FF5C5C]/85 text-[#0B0F14] font-bold cursor-pointer"
            >
              Sim, excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* REGISTRAR PAGAMENTO parcial na linha do previsto (saldo devedor) */}
      <DialogoRegistrarPagamento
        aberto={dialogoPagamentoAberto}
        onOpenChange={setDialogoPagamentoAberto}
        previsto={previstoPagamento}
        todosLancamentos={lancamentos}
        onSucesso={aposRegistrarPagamento}
      />
    </div>
  )
}
