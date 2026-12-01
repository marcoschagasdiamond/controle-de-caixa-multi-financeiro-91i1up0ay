import { Lancamento } from '@/types/financeiro'

// Saldo devedor de pagamento parcial em lançamentos de despesa.
// valor_pago NULL ou ≥ valor = quitado (saldo zero).
// Usado pela lista de Lançamentos (indicador) e pelo Fechamento (box de saldos).
export function saldoDevedorLancamento(l: Pick<Lancamento, 'valor' | 'valor_pago'>): number {
  const vp = l.valor_pago
  if (vp == null || vp >= Number(l.valor)) return 0
  return Number(l.valor) - vp
}
