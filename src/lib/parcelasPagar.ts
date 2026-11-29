import { RecebivelOcorrencia, RecebivelSemData } from '@/types/financeiro'
import { formatCurrency } from '@/lib/formatters'

// CONTRATOS A PAGAR (tipo = 'pagar'): resumo das parcelas de um contrato —
// total = total_parcelas (ou 1, pagamento único); pagas = contador
// parcelas_pagas; ocorrências mensais convertidas contam como pagas.
export interface InfoParcelasPagar {
  total: number
  pagas: number
  pendentes: number
  valorParcela: number
  valorPago: number
  valorPendente: number
  /** Progresso 0..1 (0 quando não há parcelas) */
  progresso: number
  /** Rótulo pronto: "3/12 pagas — pago R$ 3.000,00 de R$ 12.000,00" */
  resumo: string
}

export const infoParcelasPagar = (
  r: RecebivelSemData,
  ocorrencias: RecebivelOcorrencia[] = [],
): InfoParcelasPagar => {
  const total = Math.max(1, r.total_parcelas ?? 1)
  const ocorrenciasPagas = ocorrencias.filter(
    (o) => o.recebivel_pai_id === r.id && o.status === 'convertido',
  ).length
  const pagas = Math.min(total, Math.max(r.parcelas_pagas ?? 0, ocorrenciasPagas))
  const valorTotal = Number(r.valor_total) || 0
  const valorParcela =
    r.valor_parcela != null && Number(r.valor_parcela) > 0
      ? Number(r.valor_parcela)
      : valorTotal / total
  const valorPago = Math.min(valorTotal, valorParcela * pagas)
  const valorPendente = Math.max(0, valorTotal - valorPago)
  return {
    total,
    pagas,
    pendentes: total - pagas,
    valorParcela,
    valorPago,
    valorPendente,
    progresso: total > 0 ? pagas / total : 0,
    resumo: `${pagas}/${total} pagas — pago ${formatCurrency(valorPago)} de ${formatCurrency(valorTotal)}`,
  }
}
