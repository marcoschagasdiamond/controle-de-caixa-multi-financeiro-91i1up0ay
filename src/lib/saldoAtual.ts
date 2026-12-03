// SALDO ATUAL POR CONTA = saldo_inicial + SOMA dos lançamentos REALIZADOS da
// conta (crédito − débito). Previstos NÃO mexem no saldo (dinheiro ainda não
// se moveu). Pagamento parcial: conta o lançamento com status realizado — o
// previsto vinculado (lancamento_origem_id) não soma.
//
// Fonte única do cálculo, usada por Configurações (listagem de contas), Painel
// (Index) e Relatório de Contas — assim "saldo atual" é o mesmo número em toda
// a tela. Projeção (alertasSaldo, projecao, FluxoCaixa) usa a mesma regra com
// os lançamentos já em memória.

import { supabase } from '@/lib/supabase/client'
import { ContaBancaria, Lancamento } from '@/types/financeiro'

/** Somatório de uma lista de lançamentos realizado, agrupado por conta_id */
export function saldoRealizadoPorConta(lancamentos: Lancamento[]): Map<string, number> {
  const mapa = new Map<string, number>()
  for (const l of lancamentos) {
    if (l.status !== 'realizado' || !l.conta_id) continue
    const atual = mapa.get(l.conta_id) || 0
    mapa.set(l.conta_id, atual + (l.tipo === 'credito' ? Number(l.valor) : -Number(l.valor)))
  }
  return mapa
}

/**
 * Consulta AGREGADA (uma ida ao banco): soma dos realizados por conta_id.
 * RLS garante que só entram lançamentos que o usuário pode ver.
 */
export async function buscarRealizadoPorConta(): Promise<Map<string, number>> {
  const { data, error } = await (supabase.from('lancamentos') as any)
    .select('conta_id, tipo, valor')
    .eq('status', 'realizado')
    .not('conta_id', 'is', null)
  if (error) throw error
  const mapa = new Map<string, number>()
  for (const row of (data as { conta_id: string | null; tipo: string; valor: number }[]) || []) {
    if (!row.conta_id) continue
    const atual = mapa.get(row.conta_id) || 0
    mapa.set(
      row.conta_id,
      atual + (row.tipo === 'credito' ? Number(row.valor) : -Number(row.valor)),
    )
  }
  return mapa
}

/** Saldo atual de UMA conta: saldo_inicial + realizados daquela conta */
export function saldoAtualConta(conta: ContaBancaria, realizado: Map<string, number>): number {
  return Number(conta.saldo_inicial) + (realizado.get(conta.id) || 0)
}

/**
 * Saldo atual de cada conta da lista (mesma fórmula), para mapas por id —
 * usado onde o número é procurado por conta (Painel, Relatório).
 */
export function saldosAtuaisPorConta(
  contas: ContaBancaria[],
  realizado: Map<string, number>,
): Map<string, number> {
  const mapa = new Map<string, number>()
  for (const c of contas) mapa.set(c.id, saldoAtualConta(c, realizado))
  return mapa
}

/**
 * Saldo atual TOTAL de uma lista de contas (cabeçalho do grupo em
 * Configurações, saldo geral do relatório): soma dos saldos atuais.
 */
export function saldoAtualTotal(contas: ContaBancaria[], realizado: Map<string, number>): number {
  let total = 0
  for (const c of contas) total += saldoAtualConta(c, realizado)
  return total
}
