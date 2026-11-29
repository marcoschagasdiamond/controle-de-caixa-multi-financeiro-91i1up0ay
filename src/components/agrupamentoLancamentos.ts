import { Lancamento } from '@/types/financeiro'

/** Um grupo de lançamentos do MESMO DIA (a lista já vem ordenada por data desc). */
export interface GrupoDiaLancamentos {
  chave: string // 'YYYY-MM-DD'
  itens: Lancamento[]
  entradas: number // soma dos créditos REALIZADOS do dia
  saidas: number // soma dos débitos REALIZADOS do dia
}

const rotulosSemana = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

/** "terça, 21/01/2026" a partir de '2026-01-21' (sem Date → sem fuso). */
export function rotuloDia(dataISO: string): string {
  const [a, m, d] = dataISO.split('-')
  if (!a || !m || !d) return dataISO
  const dow = new Date(Number(a), Number(m) - 1, Number(d)).getDay()
  return `${rotulosSemana[dow]}, ${d}/${m}/${a}`
}

/** Agrupa os lançamentos por dia, na MESMA ordem em que chegam (data desc do banco). */
export function agruparLancamentosPorDia(lancamentos: Lancamento[]): GrupoDiaLancamentos[] {
  const grupos: GrupoDiaLancamentos[] = []
  const indicePorDia = new Map<string, GrupoDiaLancamentos>()
  for (const l of lancamentos) {
    let g = indicePorDia.get(l.data)
    if (!g) {
      g = { chave: l.data, itens: [], entradas: 0, saidas: 0 }
      indicePorDia.set(l.data, g)
      grupos.push(g)
    }
    g.itens.push(l)
    // Subtotal do dia considera apenas REALIZADOS (mesma regra do extrato e do saldo)
    if (l.status === 'realizado') {
      if (l.tipo === 'credito') g.entradas += Number(l.valor)
      else g.saidas += Number(l.valor)
    }
  }
  return grupos
}
