import { useMemo } from 'react'
import {
  AlertTriangle,
  ArrowRightLeft,
  Ban,
  FileText,
  HandCoins,
  Handshake,
  Inbox,
  ListChecks,
  TrendingUp,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ValorMetrica } from '@/components/ValorMetrica'
import { formatCurrency } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { SituacaoPagamento } from '@/lib/vencimento'
import type { InfoParcelasPagar } from '@/lib/parcelasPagar'

export type TipoContrato = 'receber' | 'pagar'

// Contrato já consolidado para o dashboard: montado pela planilha
// (RecebiveisSemData) a partir do MESMO estado — sem nova carga do banco.
export interface ContratoDashboard {
  id: string
  descricao: string
  contratante: string | null
  financeiro_id: string
  nomeFinanceiro: string
  tipo: TipoContrato
  valor_total: number
  total_parcelas: number | null
  condicao_extincao: string | null
  status: string
  encerrado_em: string | null
  encerrado_motivo: string | null
  info: InfoParcelasPagar
}

interface TotaisTipo {
  totalAtivo: number
  pendente: number
  recebidoPago: number
  qtdAtivos: number
  parcelasPendentes: number
  maiorPendente: ContratoDashboard | null
}

interface Props {
  contratos: ContratoDashboard[]
  financeiroFiltroNome?: string
  situacao: (c: ContratoDashboard) => SituacaoPagamento
  onVerNaPlanilha: (id: string) => void
}

const vazio: TotaisTipo = {
  totalAtivo: 0,
  pendente: 0,
  recebidoPago: 0,
  qtdAtivos: 0,
  parcelasPendentes: 0,
  maiorPendente: null,
}

// ATIVO = status 'pendente' (não encerrado por acordo e não convertido).
// Pendente = valor total menos o já recebido/pago (info das parcelas).
function totaisDe(tipo: TipoContrato, contratos: ContratoDashboard[]): TotaisTipo {
  const ativos = contratos.filter((c) => c.tipo === tipo && c.status === 'pendente')
  const t: TotaisTipo = { ...vazio, maiorPendente: null }
  for (const c of ativos) {
    t.totalAtivo += c.valor_total
    t.recebidoPago += c.info.valorPago
    t.pendente += c.info.valorPendente
    t.qtdAtivos += 1
    t.parcelasPendentes += c.info.pendentes
    if (c.info.valorPendente > 0) {
      if (!t.maiorPendente || c.info.valorPendente > t.maiorPendente.info.valorPendente) {
        t.maiorPendente = c
      }
    }
  }
  return t
}

// ====== CARD DE TOTAL ======

function CardTotal({
  titulo,
  valor,
  qtd,
  cor,
  icone,
}: {
  titulo: string
  valor: string
  qtd: string
  cor: 'verde' | 'vermelho'
  icone: React.ReactNode
}) {
  const classes =
    cor === 'verde'
      ? { texto: 'text-[#00D68F]', borda: 'border-[#00D68F]/30 bg-[#00D68F]/5' }
      : { texto: 'text-[#FF5C5C]', borda: 'border-[#FF5C5C]/30 bg-[#FF5C5C]/5' }
  return (
    <div className={cn('rounded-lg border p-4', classes.borda)}>
      <div className="flex items-center gap-2">
        {icone}
        <p className="text-[10px] uppercase font-bold tracking-wide text-gray-400">{titulo}</p>
      </div>
      <ValorMetrica texto={valor} className={classes.texto} />
      <p className="mt-1 text-[11px] text-gray-500">{qtd}</p>
    </div>
  )
}

// ====== LINHA DE CONTRATO ======

function LinhaContrato({
  contrato,
  situacao,
  onVerNaPlanilha,
}: {
  contrato: ContratoDashboard
  situacao: (c: ContratoDashboard) => SituacaoPagamento
  onVerNaPlanilha: (id: string) => void
}) {
  const c = contrato
  const pct = c.info.total > 0 ? Math.min(100, (c.info.pagas / c.info.total) * 100) : 0
  const encerrado = c.status === 'encerrado_por_acordo'
  const venceu = situacao(c) === 'em_atraso'
  const verde = c.tipo === 'receber'

  return (
    <div
      className={cn(
        'rounded-lg border bg-[#0B0F14] p-3 transition-colors',
        venceu && !encerrado ? 'border-[#FF5C5C]/30' : 'border-[#232B36]',
      )}
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            {c.condicao_extincao && (
              <span
                className="inline-flex items-center"
                title={`Condição de extinção: ${c.condicao_extincao}`}
              >
                <AlertTriangle
                  className="w-3.5 h-3.5 text-[#FFB020] flex-shrink-0"
                  aria-label={`Condição de extinção: ${c.condicao_extincao}`}
                />
              </span>
            )}
            <p className="text-sm font-semibold text-white truncate">{c.descricao}</p>
            {encerrado && (
              <Badge
                variant="outline"
                className="text-[9px] font-bold uppercase border-[#FFB020]/60 bg-[#FFB020]/10 text-[#FFB020]"
              >
                <Ban className="w-2.5 h-2.5 mr-1" aria-hidden="true" />
                Encerrado por acordo
              </Badge>
            )}
            {venceu && !encerrado && (
              <Badge
                variant="outline"
                className="text-[9px] font-bold uppercase border-[#FF5C5C]/60 bg-[#FF5C5C]/10 text-[#FF5C5C]"
              >
                Previsto vencido
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-gray-500 truncate">
            {c.nomeFinanceiro}
            {c.contratante ? ` · ${c.contratante}` : ''}
            {encerrado && c.encerrado_motivo ? ` · motivo: ${c.encerrado_motivo}` : ''}
          </p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-sm font-bold font-mono text-white">{formatCurrency(c.valor_total)}</p>
          <p className="text-[11px] text-gray-500 font-mono">
            {c.info.total > 1 ? `${c.info.pagas}/${c.info.total} parcelas` : 'pagamento único'}
          </p>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <div
          className="h-1.5 rounded-full bg-[#232B36] overflow-hidden flex-1"
          role="progressbar"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progresso do contrato ${c.descricao}`}
        >
          <div
            className={cn(
              'h-full rounded-full',
              verde ? 'bg-[#00D68F]' : 'bg-[#FF5C5C]',
              encerrado && 'opacity-40',
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-[10px] font-mono text-gray-500 flex-shrink-0">
          {Math.round(pct)}%
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
          <span className="font-mono text-gray-500">
            {verde ? 'recebido' : 'pago'} {formatCurrency(c.info.valorPago)}
          </span>
          <span className="text-gray-600" aria-hidden="true">
            ·
          </span>
          <span
            className={cn(
              'font-mono font-bold',
              c.info.valorPendente > 0
                ? verde
                  ? 'text-[#00D68F]'
                  : 'text-[#FF5C5C]'
                : 'text-gray-500',
            )}
          >
            pendente {formatCurrency(c.info.valorPendente)}
          </span>
          {encerrado && (
            <span className="font-mono text-gray-600">· parcelas restantes canceladas</span>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onVerNaPlanilha(c.id)}
          aria-label={`Ver contrato ${c.descricao} na planilha`}
          className="text-[10px] h-6 px-2 border-[#232B36] text-gray-400 hover:text-white hover:bg-[#1E2633] cursor-pointer"
        >
          <FileText className="w-3 h-3 mr-1" aria-hidden="true" />
          Ver na planilha
        </Button>
      </div>
    </div>
  )
}

// ====== DASHBOARD ======

export function DashboardContratos({
  contratos,
  financeiroFiltroNome,
  situacao,
  onVerNaPlanilha,
}: Props) {
  const receber = useMemo(() => totaisDe('receber', contratos), [contratos])
  const pagar = useMemo(() => totaisDe('pagar', contratos), [contratos])
  const totalParcelasPendentes = receber.parcelasPendentes + pagar.parcelasPendentes

  const encerrados = useMemo(
    () =>
      contratos
        .filter((c) => c.status === 'encerrado_por_acordo')
        .sort((a, b) => (b.encerrado_em || '').localeCompare(a.encerrado_em || ''))
        .slice(0, 3),
    [contratos],
  )

  // Listas principais: somente contratos ATIVOS (encerrados ficam no destaque próprio)
  const pendentesReceber = useMemo(
    () => contratos.filter((c) => c.tipo === 'receber' && c.status === 'pendente'),
    [contratos],
  )
  const pendentesPagar = useMemo(
    () => contratos.filter((c) => c.tipo === 'pagar' && c.status === 'pendente'),
    [contratos],
  )

  const SectionContratos = ({
    titulo,
    icone,
    lista,
    cor,
  }: {
    titulo: string
    icone: React.ReactNode
    lista: ContratoDashboard[]
    cor: 'verde' | 'vermelho'
  }) => (
    <div className="space-y-2">
      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-gray-400">
        {icone}
        {titulo}
        <span className="font-mono text-[10px] text-gray-600">({lista.length})</span>
      </h3>
      {lista.length === 0 ? (
        <p className="text-xs text-gray-600 border border-dashed border-[#232B36] rounded-lg p-4 text-center">
          Nenhum contrato {cor === 'verde' ? 'a receber' : 'a pagar'} ativo.
        </p>
      ) : (
        <div className="space-y-2">
          {lista.map((c) => (
            <LinhaContrato
              key={c.id}
              contrato={c}
              situacao={situacao}
              onVerNaPlanilha={onVerNaPlanilha}
            />
          ))}
        </div>
      )}
    </div>
  )

  if (contratos.length === 0) {
    return (
      <div className="space-y-3" data-testid="dashboard-contratos">
        <p className="text-xs text-gray-500">
          Nenhum contrato cadastrado{financeiroFiltroNome ? ` em ${financeiroFiltroNome}` : ''}.
          Registre contratos na aba Planilha — eles aparecem aqui automaticamente.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4" data-testid="dashboard-contratos">
      {financeiroFiltroNome && (
        <p className="text-[11px] text-gray-500">
          Mostrando apenas os contratos de{' '}
          <span className="text-gray-300 font-semibold">{financeiroFiltroNome}</span>.
        </p>
      )}

      {/* CARDS DE TOTAIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <CardTotal
          titulo="Total a receber (ativo)"
          valor={formatCurrency(receber.totalAtivo)}
          qtd={`${receber.qtdAtivos} contrato(s) · recebido ${formatCurrency(receber.recebidoPago)}`}
          cor="verde"
          icone={<TrendingUp className="w-3.5 h-3.5 text-[#00D68F]" aria-hidden="true" />}
        />
        <CardTotal
          titulo="Total a pagar (ativo)"
          valor={formatCurrency(pagar.totalAtivo)}
          qtd={`${pagar.qtdAtivos} contrato(s) · pago ${formatCurrency(pagar.recebidoPago)}`}
          cor="vermelho"
          icone={<HandCoins className="w-3.5 h-3.5 text-[#FF5C5C]" aria-hidden="true" />}
        />
        <CardTotal
          titulo="Pendente a receber"
          valor={formatCurrency(receber.pendente)}
          qtd={`${receber.parcelasPendentes} parcela(s) pendente(s)`}
          cor="verde"
          icone={<ListChecks className="w-3.5 h-3.5 text-[#00D68F]" aria-hidden="true" />}
        />
        <CardTotal
          titulo="Pendente a pagar"
          valor={formatCurrency(pagar.pendente)}
          qtd={`${pagar.parcelasPendentes} parcela(s) pendente(s)`}
          cor="vermelho"
          icone={<ListChecks className="w-3.5 h-3.5 text-[#FF5C5C]" aria-hidden="true" />}
        />
      </div>

      {/* DESTAQUES: maior pendente de cada tipo + parcelas pendentes totais */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-lg border border-[#232B36] bg-[#141A22] p-4">
          <p className="text-[10px] uppercase font-bold tracking-wide text-gray-400">
            Maior pendente a receber
          </p>
          {receber.maiorPendente ? (
            <>
              <ValorMetrica
                texto={formatCurrency(receber.maiorPendente.info.valorPendente)}
                className="text-[#00D68F]"
              />
              <p className="text-[11px] text-gray-500 truncate">
                {receber.maiorPendente.descricao}
                {receber.maiorPendente.contratante ? ` · ${receber.maiorPendente.contratante}` : ''}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-gray-600">Nenhum contrato pendente.</p>
          )}
        </div>
        <div className="rounded-lg border border-[#232B36] bg-[#141A22] p-4">
          <p className="text-[10px] uppercase font-bold tracking-wide text-gray-400">
            Maior pendente a pagar
          </p>
          {pagar.maiorPendente ? (
            <>
              <ValorMetrica
                texto={formatCurrency(pagar.maiorPendente.info.valorPendente)}
                className="text-[#FF5C5C]"
              />
              <p className="text-[11px] text-gray-500 truncate">
                {pagar.maiorPendente.descricao}
                {pagar.maiorPendente.contratante ? ` · ${pagar.maiorPendente.contratante}` : ''}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-gray-600">Nenhum contrato pendente.</p>
          )}
        </div>
        <div className="rounded-lg border border-[#232B36] bg-[#141A22] p-4">
          <p className="text-[10px] uppercase font-bold tracking-wide text-gray-400">
            Parcelas pendentes
          </p>
          <ValorMetrica texto={String(totalParcelasPendentes)} className="text-white" />
          <p className="text-[11px] text-gray-500">somando a receber e a pagar (ativos)</p>
        </div>
      </div>

      {/* ENCERRADOS POR ACORDO RECENTES */}
      {encerrados.length > 0 && (
        <div className="rounded-lg border border-[#FFB020]/30 bg-[#FFB020]/5 p-4 space-y-2">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#FFB020]">
            <Handshake className="w-4 h-4" aria-hidden="true" />
            Encerrados por acordo (recentes)
          </h3>
          {encerrados.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {c.descricao}
                  {c.contratante ? ` — ${c.contratante}` : ''}
                </p>
                <p className="text-[10px] text-gray-500 truncate">
                  {c.encerrado_motivo || 'Sem motivo registrado'}
                  {c.encerrado_em
                    ? ` · ${new Date(c.encerrado_em).toLocaleDateString('pt-BR')}`
                    : ''}
                </p>
              </div>
              <span className="font-mono text-xs text-gray-400 flex-shrink-0">
                {formatCurrency(c.valor_total)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* LISTAS DE CONTRATOS */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SectionContratos
          titulo="Contratos a receber"
          icone={<Inbox className="w-3.5 h-3.5 text-[#00D68F]" aria-hidden="true" />}
          lista={pendentesReceber}
          cor="verde"
        />
        <SectionContratos
          titulo="Contratos a pagar"
          icone={<ArrowRightLeft className="w-3.5 h-3.5 text-[#FF5C5C]" aria-hidden="true" />}
          lista={pendentesPagar}
          cor="vermelho"
        />
      </div>
    </div>
  )
}
