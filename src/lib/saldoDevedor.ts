import { Lancamento } from '@/types/financeiro'

/** Pagamento parcial REAL: o previsto guarda a origem do vínculo. */
export const isPrevistoSaldo = (l: Pick<Lancamento, 'status' | 'lancamento_origem_id'>) =>
  l.status === 'previsto' && l.lancamento_origem_id != null

export const isOrigemParcial = (l: Pick<Lancamento, 'lancamento_origem_id' | 'valor_pago'>) =>
  l.lancamento_origem_id != null || l.valor_pago != null

/** Histórico: soma dos pagamentos vinculados (os filhos pagos) desta origem. */
export function totalPagoVinculado(l: Pick<Lancamento, 'id'>, todos: Lancamento[]): number {
  return todos
    .filter((x) => x.status === 'realizado' && x.lancamento_origem_id === l.id)
    .reduce((s, x) => s + Number(x.valor), 0)
}

/** Histórico: pagamentos (realizados) vinculados à origem — diretos ou pela cadeia. */
export function pagamentosVinculados(l: Pick<Lancamento, 'id'>, todos: Lancamento[]): Lancamento[] {
  const diretos = todos.filter((x) => x.status === 'realizado' && x.lancamento_origem_id === l.id)
  // Cadeia: o previsto atual pode apontar para um pagamento anterior (encadeado)
  const idsCadeia = new Set<string>([l.id])
  let atuais = diretos
  let avancou = true
  while (avancou) {
    avancou = false
    for (const x of todos) {
      if (x.lancamento_origem_id && idsCadeia.has(x.lancamento_origem_id) && !idsCadeia.has(x.id)) {
        idsCadeia.add(x.id)
        avancou = true
      }
    }
    atuais = todos.filter((x) => idsCadeia.has(x.id) && x.status === 'realizado' && x.id !== l.id)
  }
  return atuais
}
