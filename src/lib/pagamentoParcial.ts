// Pagamento parcial REAL (v0.0.119): a despesa vira DOIS lançamentos —
// (a) um PAGO pelo valor pago (contabiliza no realizado/DRE/conciliação);
// (b) um PREVISTO pelo saldo restante, vinculado via lancamento_origem_id.
// Pagamentos seguintes acumulam: o previsto restante aponta para o pago anterior
// (cadeia) e, ao quitar, o previsto é excluído (some das pendências).

import { supabase } from '@/lib/supabase/client'
import { Lancamento } from '@/types/financeiro'

export interface ResultadoDivisao {
  pago: Lancamento
  previsto: Lancamento | null // null = quitação total (não cria previsto)
}

const TOLERANCIA = 0.005 // centavos

/** Divide a despesa em pago + previsto (saldo). Usado ao salvar no formulário. */
export async function dividirDespesaParcial(payload: {
  base: Omit<Lancamento, 'id' | 'user_id' | 'created_at' | 'updated_at'>
  valorPago: number
  dataVencimentoPrevisto?: string | null
}): Promise<ResultadoDivisao> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Usuário não autenticado')

  const valorDevido = Number(payload.base.valor)
  if (!(valorDevido > 0)) throw new Error('Valor da despesa inválido para dividir o pagamento.')
  const valorPago = Math.min(Number(payload.valorPago), valorDevido)
  if (!(valorPago > 0))
    throw new Error('Valor pago inválido: informe um valor maior que zero para dividir.')
  const saldo = valorDevido - valorPago
  const quita = saldo <= TOLERANCIA

  // (a) Lançamento PAGO pelo valor pago — contabiliza no realizado.
  // O erro vem COMPLETO (message/hint/details) e com contexto do campo —
  // bug Fabiane/Copel: falha aqui fechava a tela sem gravar e sem erro algum.
  const { data: pago, error: erroPago } = await (supabase.from('lancamentos') as any)
    .insert({
      ...payload.base,
      valor: Number(valorPago.toFixed(2)),
      status: 'realizado',
      valor_pago: null,
      lancamento_origem_id: null,
      user_id: user.id,
    })
    .select()
    .single()
  if (erroPago)
    throw new Error(
      `Não foi possível gravar a parte PAGA do lançamento: ${erroPago.message}${
        erroPago.hint ? ` (${erroPago.hint})` : ''
      }`,
    )

  if (quita) {
    return { pago: pago as Lancamento, previsto: null }
  }

  // (b) Lançamento PREVISTO pelo saldo restante, vinculado ao pago.
  const { data: previsto, error: erroPrevisto } = await (supabase.from('lancamentos') as any)
    .insert({
      ...payload.base,
      valor: Number(saldo.toFixed(2)),
      status: 'previsto',
      valor_pago: null,
      lancamento_origem_id: (pago as Lancamento).id,
      data: payload.dataVencimentoPrevisto || payload.base.data,
      data_vencimento: payload.dataVencimentoPrevisto || (payload.base.data_vencimento ?? null),
      conciliado: false,
      extrato_item_id: null,
      user_id: user.id,
    })
    .select()
    .single()
  if (erroPrevisto)
    throw new Error(
      `A parte PAGA foi gravada, mas o SALDO PREVISTO falhou: ${erroPrevisto.message}${
        erroPrevisto.hint ? ` (${erroPrevisto.hint})` : ''
      }`,
    )

  return { pago: pago as Lancamento, previsto: previsto as Lancamento }
}

/** Registra um pagamento sobre um lançamento previsto (saldo) existente. */
export async function registrarPagamentoParcial(
  previsto: Pick<Lancamento, 'id' | 'valor' | 'financeiro_id'>,
  valorPago: number,
  data: string,
  todosLancamentos: Lancamento[],
): Promise<ResultadoDivisao> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Usuário não autenticado')

  const atual = todosLancamentos.find((l) => l.id === previsto.id) ?? (previsto as Lancamento)
  const valorPrevisto = Number(atual.valor)
  const valor = Math.min(Number(valorPago), valorPrevisto)
  const saldo = valorPrevisto - valor
  const quita = saldo <= TOLERANCIA

  // Descobre a ORIGEM da obrigação (raiz da cadeia) para os próximos vínculos.
  let origemId = atual.lancamento_origem_id ?? null
  const vistos = new Set<string>()
  while (origemId && !vistos.has(origemId) && todosLancamentos.length > 0) {
    vistos.add(origemId)
    const ant = todosLancamentos.find((l) => l.id === origemId)
    if (!ant || !ant.lancamento_origem_id) break
    origemId = ant.lancamento_origem_id
  }
  // A raiz da cadeia é um lançamento PAGO (status realizado).
  if (origemId) {
    const raiz = todosLancamentos.find((l) => l.id === origemId)
    if (!raiz || raiz.status !== 'realizado') origemId = null
  }

  // (a) Lançamento PAGO pelo valor informado, vinculado à raiz da obrigação.
  const { data: pago, error: erroPago } = await (supabase.from('lancamentos') as any)
    .insert({
      financeiro_id: atual.financeiro_id,
      conta_id: atual.conta_id,
      plano_conta_id: atual.plano_conta_id,
      tipo: atual.tipo,
      valor: Number(valor.toFixed(2)),
      data,
      descricao: atual.descricao,
      status: 'realizado',
      contraparte: atual.contraparte ?? null,
      documento: atual.documento ?? null,
      observacao: atual.observacao ?? null,
      lancamento_origem_id: null,
      user_id: user.id,
    })
    .select()
    .single()
  if (erroPago) throw erroPago

  if (quita) {
    // Quitou: o previsto sai da lista (excluído) — a dívida virou pagamentos.
    const { error } = await (supabase.from('lancamentos') as any).delete().eq('id', atual.id)
    if (error) throw error
    return { pago: pago as Lancamento, previsto: null }
  }

  // (b) Atualiza o previsto para o novo saldo, vinculado ao pagamento novo
  // (cadeia: previsto → pago → … → previsto). A origem dos próximos vínculos
  // continua sendo o pagamento mais recente (raiz = lançamento pago).
  const { data: novoPrevisto, error: erroUpdate } = await (supabase.from('lancamentos') as any)
    .update({
      valor: Number(saldo.toFixed(2)),
      lancamento_origem_id: (pago as Lancamento).id,
      data: atual.data,
    })
    .eq('id', atual.id)
    .select()
    .single()
  if (erroUpdate) throw erroUpdate

  return { pago: pago as Lancamento, previsto: novoPrevisto as Lancamento }
}

/**
 * EDIÇÃO de um lançamento REALIZADO (avulso) com valor pago menor que o devido:
 * o próprio lançamento vira o PAGO pelo valor pago (com os campos do formulário
 * aplicados) e um novo PREVISTO pelo saldo é criado vinculado a ele (cadeia real,
 * mesmo desenho da criação — nada fica só anotado).
 */
export async function dividirRealizadoEmParcial(
  original: Lancamento,
  campos: Partial<Lancamento> & Pick<Lancamento, 'valor'>,
  dataVencimentoPrevisto?: string | null,
  valorPagoInformado?: number | null,
): Promise<ResultadoDivisao> {
  // O VALOR PAGO INFORMADO no formulário é quem manda (bug 0.0.121: era
  // recalculado de campos.valor — sempre o total — e a divisão nunca acontecia).
  // Sem valor informado, presume pagamento integral (quitação).
  const valorDevido = Number(campos.valor)
  const valorPago =
    valorPagoInformado != null && Number(valorPagoInformado) > 0
      ? Math.min(Number(valorPagoInformado), valorDevido)
      : valorDevido
  const saldo = valorDevido - valorPago
  const quita = saldo <= TOLERANCIA

  // (a) O original vira o PAGO pelo valor pago.
  const { data: pago, error: erroUpdate } = await (supabase.from('lancamentos') as any)
    .update({
      ...campos,
      valor: Number(valorPago.toFixed(2)),
      status: 'realizado',
      valor_pago: null,
    })
    .eq('id', original.id)
    .select()
    .single()
  if (erroUpdate) throw erroUpdate
  const pagoAtualizado = pago as Lancamento

  if (quita) return { pago: pagoAtualizado, previsto: null }

  // (b) Novo PREVISTO pelo saldo, vinculado ao pago.
  const { data: previsto, error: erroPrevisto } = await (supabase.from('lancamentos') as any)
    .insert({
      financeiro_id: pagoAtualizado.financeiro_id,
      conta_id: pagoAtualizado.conta_id,
      plano_conta_id: pagoAtualizado.plano_conta_id,
      tipo: pagoAtualizado.tipo,
      valor: Number(saldo.toFixed(2)),
      data: dataVencimentoPrevisto || pagoAtualizado.data,
      data_vencimento: dataVencimentoPrevisto || pagoAtualizado.data_vencimento || null,
      descricao: pagoAtualizado.descricao,
      status: 'previsto',
      contraparte: pagoAtualizado.contraparte,
      documento: pagoAtualizado.documento,
      observacao: pagoAtualizado.observacao,
      conciliado: false,
      lancamento_origem_id: pagoAtualizado.id,
      user_id: pagoAtualizado.user_id,
    })
    .select()
    .single()
  if (erroPrevisto) throw erroPrevisto
  return { pago: pagoAtualizado, previsto: previsto as Lancamento }
}

/** Excluir o pago deve avisar sobre o vinculado — monta a mensagem. */
export function avisoExclusaoVinculado(lancamento: Lancamento, todos: Lancamento[]): string | null {
  // Pagos: avisa se existe previsto vinculado (direto ou cadeia)
  if (lancamento.status === 'realizado') {
    const previsto = todos.find(
      (l) => l.status === 'previsto' && l.lancamento_origem_id === lancamento.id,
    )
    if (previsto) {
      return `Este pagamento tem um saldo previsto vinculado ("${previsto.descricao}" de ${Number(
        previsto.valor,
      ).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      })}). Excluir o pagamento NÃO exclui o previsto.`
    }
    return null
  }
  // Previstos (saldo): avisa sobre os pagamentos da mesma obrigação
  const pagos = pagamentosDaObrigacao(lancamento, todos)
  if (pagos.length > 0) {
    return `Este saldo previsto tem ${pagos.length} pagamento(s) vinculado(s). Excluir o previsto NÃO exclui os pagamentos já realizados.`
  }
  return null
}

/** Todos os pagamentos (realizados) da mesma obrigação do previsto informado. */
export function pagamentosDaObrigacao(
  previsto: Pick<Lancamento, 'id' | 'lancamento_origem_id'>,
  todos: Lancamento[],
): Lancamento[] {
  // Sobe até a raiz (primeiro pago) e desce coletando todos os realizados da cadeia.
  const naCadeia = new Set<string>()
  let cursor: string | null = previsto.id
  // Sobe: previsto → pago → (previsto anterior)…
  while (cursor) {
    naCadeia.add(cursor)
    const l = todos.find((x) => x.id === cursor)
    if (!l) break
    if (l.lancamento_origem_id && !naCadeia.has(l.lancamento_origem_id)) {
      cursor = l.lancamento_origem_id
    } else break
  }
  // Desce: qualquer lançamento cuja origem esteja na cadeia
  let cresceu = true
  while (cresceu) {
    cresceu = false
    for (const x of todos) {
      if (x.lancamento_origem_id && naCadeia.has(x.lancamento_origem_id) && !naCadeia.has(x.id)) {
        naCadeia.add(x.id)
        cresceu = true
      }
    }
  }
  return todos.filter((x) => x.status === 'realizado' && naCadeia.has(x.id))
}
