import { Lancamento } from '@/types/financeiro'

/**
 * Pagamento parcial REAL (v0.0.119): a despesa vira DOIS lançamentos —
 * um PAGO pelo valor pago e um PREVISTO pelo saldo restante, vinculado via
 * lancamento_origem_id. O "saldo devedor" de uma obrigação é o valor do
 * lançamento PREVISTO ainda em aberto na cadeia (não um campo anotado).
 */

/** Lançamento previsto que representa saldo devedor de pagamento parcial. */
export const isPrevistoSaldo = (l: Pick<Lancamento, 'status' | 'lancamento_origem_id'>) =>
  l.status === 'previsto' && l.lancamento_origem_id != null

/** Compatibilidade (v0.0.118 legado): lançamento com vínculo ou valor anotado. */
export const isOrigemParcial = (l: Pick<Lancamento, 'lancamento_origem_id' | 'valor_pago'>) =>
  l.lancamento_origem_id != null || l.valor_pago != null

/** Sobe a cadeia de vínculos até a RAIZ (o lançamento original da obrigação). */
function idsDaCadeia(l: Pick<Lancamento, 'id' | 'lancamento_origem_id'>, todos: Lancamento[]) {
  const ids = new Set<string>([l.id])
  let cursor = l.lancamento_origem_id ?? null
  while (cursor && !ids.has(cursor)) {
    ids.add(cursor)
    const ant = todos.find((x) => x.id === cursor)
    cursor = ant?.lancamento_origem_id ?? null
  }
  // Desce: qualquer lançamento cuja origem esteja na cadeia (pagamentos seguintes)
  let cresceu = true
  while (cresceu) {
    cresceu = false
    for (const x of todos) {
      if (x.lancamento_origem_id && ids.has(x.lancamento_origem_id) && !ids.has(x.id)) {
        ids.add(x.id)
        cresceu = true
      }
    }
  }
  return ids
}

/** Histórico: pagamentos (realizados) vinculados à mesma obrigação do previsto. */
export function pagamentosVinculados(
  prev: Pick<Lancamento, 'id' | 'lancamento_origem_id'>,
  todos: Lancamento[],
): Lancamento[] {
  const ids = idsDaCadeia(prev, todos)
  return todos.filter((x) => x.status === 'realizado' && ids.has(x.id) && x.id !== prev.id)
}

/** Total pago da obrigação do previsto informado (soma dos pagamentos da cadeia). */
export function totalPagoVinculado(
  prev: Pick<Lancamento, 'id' | 'lancamento_origem_id'>,
  todos: Lancamento[],
): number {
  return pagamentosVinculados(prev, todos).reduce((s, x) => s + Number(x.valor), 0)
}

/**
 * Saldo devedor de UM lançamento na listagem:
 * - previsto vinculado → o próprio valor (é o saldo restante);
 * - realizado com valor_pago legado (v0.0.118) → valor − valor_pago.
 * O previsto vinculado JÁ contabiliza inteiro nos títulos em aberto; o card do
 * Fechamento usa saldosDevedoresDaObrigacao para a visão por obrigação.
 */
export function saldoDevedorLancamento(
  l: Pick<Lancamento, 'status' | 'valor' | 'valor_pago' | 'lancamento_origem_id'>,
): number {
  if (l.status === 'previsto') return isPrevistoSaldo(l) ? Number(l.valor) : 0
  if (l.valor_pago != null && l.valor_pago < Number(l.valor)) {
    return Number(l.valor) - Number(l.valor_pago)
  }
  return 0
}

/** Uma obrigação de pagamento parcial (o previsto restante + o que já foi pago). */
export interface SaldoDevedorObrigacao {
  id: string // id do previsto restante
  descricao: string
  valorPago: number // soma dos pagamentos já realizados
  valorDevido: number // pago + saldo restante
  saldo: number // valor do previsto restante
}

/**
 * Saldos devedores por OBRIGAÇÃO (fonte do card do Fechamento): agrupa a cadeia
 * pelo previsto restante — um lançamento pago nunca é saldo devedor por si só.
 */
export function saldosDevedoresDaObrigacao(todos: Lancamento[]): SaldoDevedorObrigacao[] {
  const previstos = todos.filter((l) => isPrevistoSaldo(l))
  const previstosVistos = new Set(previstos.map((p) => p.id))
  const resultado: SaldoDevedorObrigacao[] = []
  for (const p of previstos) {
    // A mesma obrigação pode aparecer mais de uma vez na lista cruzada? Não:
    // só existe UM previsto em aberto por cadeia (o anterior é atualizado).
    const pagos = pagamentosVinculados(p, todos)
    const valorPago = pagos.reduce((s, x) => s + Number(x.valor), 0)
    const saldo = Number(p.valor)
    resultado.push({
      id: p.id,
      descricao: p.descricao,
      valorPago,
      valorDevido: valorPago + saldo,
      saldo,
    })
  }
  // Legado v0.0.118: lançamento realizado com valor_pago anotado e SEM cadeia
  for (const l of todos) {
    if (l.status !== 'realizado' || l.lancamento_origem_id != null) continue
    if (l.valor_pago == null || l.valor_pago >= Number(l.valor)) continue
    // Já coberto por alguma cadeia nova? pula
    if (previstosVistos.has(l.id)) continue
    const temFilho = todos.some((x) => x.lancamento_origem_id === l.id)
    if (temFilho) continue
    resultado.push({
      id: l.id,
      descricao: l.descricao,
      valorPago: Number(l.valor_pago),
      valorDevido: Number(l.valor),
      saldo: Number(l.valor) - Number(l.valor_pago),
    })
  }
  return resultado
}
