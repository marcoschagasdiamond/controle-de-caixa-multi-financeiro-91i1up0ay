import { supabase } from '@/lib/supabase/client'
import { ExtratoItem, Lancamento } from '@/types/financeiro'
import { addDays } from '@/lib/formatters'

/**
 * Conciliação AUTOMÁTICA ao realizar um lançamento.
 *
 * Regras combinadas com o usuário:
 * - Procura itens do extrato JÁ IMPORTADOS e PENDENTES (não conciliados) da
 *   MESMA CONTA do lançamento: valor igual e data até ±3 dias da data do
 *   pagamento (o campo `data` do lançamento é a data do pagamento quando
 *   realizado — vencimento fica em data_vencimento).
 * - 1 par compatível → concilia automaticamente (status 'conciliado' +
 *   lancamento_id no item; conciliado + extrato_item_id no lançamento), com a
 *   flag conciliacao_automatica=true para a reversão saber o que é dela.
 * - 2+ pares → NÃO escolhe sozinho: devolve aviso para a UI sugerir a
 *   conciliação manual na tela de Conciliação.
 * - Nenhum par → fluxo normal, sem aviso.
 * - Itens já conciliados (manual ou automático) nunca são candidatos: um item
 *   do extrato nunca é usado por dois lançamentos.
 *
 * REVERSÃO: ao voltar o lançamento de realizado para previsto, desfaz SOMENTE
 * a conciliação automática (flag conciliacao_automatica=true). Conciliação
 * manual feita pelo usuário na tela de Conciliação tem prioridade e nunca é
 * desfeita pela automação.
 */

export type ResultadoConciliacaoAutomatica =
  | { tipo: 'nenhum' }
  | { tipo: 'conciliado'; item: ExtratoItem }
  | { tipo: 'multiplos'; quantidade: number }

const JANELA_DIAS = 3

/** Valor igual com tolerância de centavos (floats de numeric/planilha). */
const mesmoValor = (a: number, b: number) => Math.abs(Number(a) - Number(b)) < 0.01

/** Data do extrato dentro da janela de ±3 dias da data do pagamento. */
const dentroDaJanela = (dataExtrato: string, dataPagamento: string) => {
  const min = addDays(dataPagamento, -JANELA_DIAS)
  const max = addDays(dataPagamento, JANELA_DIAS)
  return dataExtrato >= min && dataExtrato <= max
}

/**
 * Roda quando um lançamento VIRA realizado com data de hoje.
 * Busca candidatos pendentes da mesma conta, valor igual, ±3 dias.
 * RLS do banco aplica o acesso por financeiro/organização.
 */
export async function conciliarAoRealizar(
  lancamento: Lancamento,
): Promise<ResultadoConciliacaoAutomatica> {
  // Só concilia com o extrato quando a data do pagamento é hoje
  const hoje = getHojeISO()
  if (lancamento.data !== hoje) return { tipo: 'nenhum' }

  // Candidatos: itens pendentes DA MESMA CONTA, mesmo tipo e valor igual.
  // (status <> 'conciliado' cobre pendente/sem_correspondencia/ignorado
  //  — ignorado não deve voltar a ser candidato; filtramos 'pendente' abaixo.)
  let query = supabase
    .from('extrato_itens')
    .select('*')
    .eq('conta_id', lancamento.conta_id)
    .eq('tipo', lancamento.tipo)
    .eq('status', 'pendente')
    .is('lancamento_id', null)

  const { data, error } = await query
  if (error) throw error

  const candidatos = ((data as ExtratoItem[]) || []).filter(
    (item) =>
      mesmoValor(item.valor, lancamento.valor) &&
      dentroDaJanela(item.data, lancamento.data) &&
      item.status === 'pendente',
  )

  if (candidatos.length === 0) return { tipo: 'nenhum' }
  if (candidatos.length > 1) {
    return { tipo: 'multiplos', quantidade: candidatos.length }
  }

  const item = candidatos[0]

  // Vincula o item ao lançamento (mesmo par de flags da conciliação manual)
  const { data: itemAtualizado, error: errItem } = await supabase
    .from('extrato_itens')
    .update({ status: 'conciliado', lancamento_id: lancamento.id, conciliacao_automatica: true })
    .eq('id', item.id)
    .select()
    .single()
  if (errItem) throw errItem

  // Marca o lançamento como conciliado (mesma escrita da tela de Conciliação)
  const { error: errLanc } = await supabase
    .from('lancamentos')
    .update({ conciliado: true, extrato_item_id: item.id })
    .eq('id', lancamento.id)
  if (errLanc) throw errLanc

  return { tipo: 'conciliado', item: itemAtualizado as ExtratoItem }
}

/**
 * Roda quando um lançamento REALIZADO volta para previsto:
 * desfaz a conciliação automática (item volta a pendente, lançamento
 * perde o vínculo) somente se o vínculo foi feito pela automação.
 */
export async function reverterConciliacaoAutomatica(lancamentoId: string): Promise<void> {
  // Busca o item vinculado a este lançamento
  const { data: itens, error } = await supabase
    .from('extrato_itens')
    .select('id, conciliacao_automatica')
    .eq('lancamento_id', lancamentoId)
  if (error) throw error

  const itensAutomaticos = (itens || []).filter((i: any) => i.conciliacao_automatica)
  if (itensAutomaticos.length === 0) return // manual: não toca

  for (const item of itensAutomaticos) {
    const { error: errItem } = await supabase
      .from('extrato_itens')
      .update({ status: 'pendente', lancamento_id: null, conciliacao_automatica: false })
      .eq('id', item.id)
    if (errItem) throw errItem
  }

  const { error: errLanc } = await supabase
    .from('lancamentos')
    .update({ conciliado: false, extrato_item_id: null })
    .eq('id', lancamentoId)
  if (errLanc) throw errLanc
}

function getHojeISO(): string {
  const d = new Date()
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mes}-${dia}`
}
