// =====================================================================
// Patrimônio — CRUD de bens + VENDA com baixa automática (etapa 2).
// Segue o padrão dos demais serviços (FinanceiroService): insert com
// user_id explícito (o dono do bem é quem o criou). A tabela patrimonio_bens ainda não está
// nos tipos gerados do Supabase e o `from()` do client é sobrecarregado
// por relation, então as queries passam pelo cliente sem tipagem
// (`queryFrom`) — mesmo caminho usado para tabelas novas em rodadas
// anteriores.
// =====================================================================
import { supabase } from '@/lib/supabase/client'
import type { Lancamento, PatrimonioBem, PlanoConta } from '@/types/financeiro'
import { FinanceiroService } from '@/services/financeiro'
import { TAXA_DEPRECIACAO_PADRAO, depreciacaoDoBem, rotuloTipoBem } from '@/lib/patrimonio'

export type BemInput = Omit<
  PatrimonioBem,
  'id' | 'user_id' | 'created_at' | 'updated_at' | 'troca_bem_id'
> & { troca_bem_id?: string | null }

// Client sem a união de relations tipada (a migração é mais nova que os
// types gerados); devolve o builder padrão do PostgREST.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const queryFrom = (supabase as any).from.bind(supabase) as (relation: string) => any

export const PatrimonioService = {
  // Lista TODOS os bens que o RLS autorizar (dono do financeiro, membros da
  // equipe com o financeiro liberado, master da equipe) — NÃO filtra por
  // user_id, senão um membro não vê bens cadastrados por outro usuário no
  // mesmo financeiro. A criação continua gravando o user_id do criador.
  async getBens(): Promise<PatrimonioBem[]> {
    const { data, error } = await queryFrom('patrimonio_bens')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data as PatrimonioBem[]) || []
  },

  async createBem(payload: BemInput): Promise<PatrimonioBem> {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error('Usuário não autenticado')
    const { data, error } = await queryFrom('patrimonio_bens')
      .insert({ ...payload, user_id: user.id })
      .select()
      .single()
    if (error) throw error
    return data as PatrimonioBem
  },

  async updateBem(id: string, payload: Partial<BemInput>): Promise<PatrimonioBem> {
    const { data, error } = await queryFrom('patrimonio_bens')
      .update(payload)
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data as PatrimonioBem
  },

  async deleteBem(id: string): Promise<void> {
    const { error } = await queryFrom('patrimonio_bens').delete().eq('id', id)
    if (error) throw error
  },
}

// =====================================================================
// VENDA DE BEM — baixa automática com lançamentos no caixa.
// Entrada composta: dinheiro (com conta) + produto de menor valor (troca,
// crédito sem conta bancária — lancamentos.conta_id é opcional).
// Gera: crédito do dinheiro, crédito da troca e o RESULTADO (ganho =
// crédito na categoria de ganho; perda = débito na categoria de perda).
// =====================================================================

export interface CategoriasVenda {
  recebimento: PlanoConta | null // "Venda de bens" (receita) — créditos do recebimento
  ganho: PlanoConta | null // "Ganho na venda de bens" (receita)
  perda: PlanoConta | null // "Perda na venda de bens" (despesa)
}

export interface VendaBemInput {
  bem: PatrimonioBem
  dataVenda: string // YYYY-MM-DD
  valorTotal: number
  valorDinheiro: number
  contaId: string | null // conta de destino do dinheiro (mesma empresa do bem)
  valorTroca: number
  trocaDescricao?: string | null
  trocaCadastrar: boolean // criar a troca como novo bem no patrimônio
  trocaTipo?: PatrimonioBem['tipo']
  comprador?: string | null // contraparte dos lançamentos
  categorias?: Partial<CategoriasVenda>
}

export interface VendaBemResultado {
  bem: PatrimonioBem
  trocaBem: PatrimonioBem | null
  lancamentos: Lancamento[]
  resultado: number // valor_venda − valor contábil na data (>0 ganho, <0 perda)
  valorContabil: number
}

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

const DESCRICOES_PADRAO = {
  recebimento: 'Venda de bens',
  ganho: 'Ganho na venda de bens',
  perda: 'Perda na venda de bens',
} as const

// Códigos candidatos para as categorias padrão (o plano atual usa 1.01–1.06
// e 2.03–2.18; procura o próximo código livre, com sufixo -V1… como fallback).
const CODIGOS_CANDIDATOS: Record<'receita' | 'despesa', string[]> = {
  receita: ['1.07', '1.08', '1.09', '1.10'],
  despesa: ['2.99', '2.98', '2.97', '2.96'],
}

// Garante (procurando ou criando) as categorias globais usadas pela venda.
// Cria apenas quando não existe nenhuma categoria com a mesma descrição.
export async function garantirCategoriasVenda(): Promise<CategoriasVenda> {
  const plano = await FinanceiroService.getPlanoContas()
  const achar = (descricao: string, tipo: 'receita' | 'despesa') =>
    plano.find((p) => normalizar(p.descricao) === normalizar(descricao) && p.tipo === tipo) || null

  const encontradas: CategoriasVenda = {
    recebimento: achar(DESCRICOES_PADRAO.recebimento, 'receita'),
    ganho: achar(DESCRICOES_PADRAO.ganho, 'receita'),
    perda: achar(DESCRICOES_PADRAO.perda, 'despesa'),
  }

  const faltantes = (Object.keys(DESCRICOES_PADRAO) as Array<keyof CategoriasVenda>).filter(
    (k) => !encontradas[k],
  )
  if (faltantes.length === 0) return encontradas

  // Grupo padrão por tipo (preferindo "Geral" quando existir) para as novas
  // categorias aparecerem na árvore do Plano de Contas.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: grupos } = await (supabase.from('grupos_plano_contas') as any).select('*')
  const grupoPara = (tipo: 'receita' | 'despesa'): string | null => {
    const doTipo = ((grupos as any[]) || []).filter((g) => g.tipo === tipo)
    if (doTipo.length === 0) return null
    const geral = doTipo.find((g) => normalizar(g.nome || '') === 'geral')
    return (geral || doTipo[0]).id
  }

  const resultado: CategoriasVenda = { ...encontradas }
  for (const chave of faltantes) {
    const tipo = chave === 'perda' ? 'despesa' : 'receita'
    const descricao = DESCRICOES_PADRAO[chave]
    const { data: todas } = await (supabase.from('plano_contas') as any).select('codigo')
    const ocupados = new Set(
      ((todas as any[]) || []).map((p) => normalizar(String(p.codigo || ''))),
    )
    let codigo = ''
    for (const candidato of CODIGOS_CANDIDATOS[tipo]) {
      if (!ocupados.has(normalizar(candidato))) {
        codigo = candidato
        break
      }
    }
    if (!codigo) {
      let n = 1
      codigo = `${tipo === 'receita' ? '1.10' : '2.99'}-V${n}`
      while (ocupados.has(normalizar(codigo)) && n < 50) {
        n += 1
        codigo = `${tipo === 'receita' ? '1.10' : '2.99'}-V${n}`
      }
    }
    try {
      const criada = await FinanceiroService.createPlanoConta({
        codigo,
        descricao,
        tipo,
        ativo: true,
        grupo_id: grupoPara(tipo),
      })
      resultado[chave] = criada
    } catch {
      // Falhou a criação (ex.: RLS de membro) — o diálogo deixa selecionar.
      resultado[chave] = resultado[chave] ?? null
    }
  }
  return resultado
}

export async function venderBem(input: VendaBemInput): Promise<VendaBemResultado> {
  const {
    bem,
    dataVenda,
    valorTotal,
    valorDinheiro,
    contaId,
    valorTroca,
    trocaDescricao,
    trocaCadastrar,
    trocaTipo,
    comprador,
    categorias,
  } = input

  if (valorTotal <= 0) throw new Error('Informe o valor total da venda.')
  if (Math.abs(valorDinheiro + valorTroca - valorTotal) > 0.009) {
    throw new Error('Dinheiro + troca precisa somar o valor total da venda.')
  }
  if (valorDinheiro > 0 && !contaId) {
    throw new Error('Selecione a conta bancária que recebeu o dinheiro.')
  }
  if (valorDinheiro < 0 || valorTroca < 0) {
    throw new Error('Valores de dinheiro e troca não podem ser negativos.')
  }

  const cats =
    categorias && (categorias.recebimento || categorias.ganho || categorias.perda)
      ? await garantirCategoriasVenda().then((padrao) => ({ ...padrao, ...categorias }))
      : await garantirCategoriasVenda()

  const catRecebimento = cats.recebimento
  const catGanho = cats.ganho
  const catPerda = cats.perda
  if (!catRecebimento) {
    throw new Error('Selecione a categoria de recebimento ("Venda de bens") no diálogo.')
  }
  if (!catGanho || !catPerda) {
    throw new Error('Selecione as categorias de ganho/perda na venda no diálogo.')
  }

  // Valor contábil na DATA DA VENDA (mesma fórmula da lista/balanço).
  const dep = depreciacaoDoBem(bem, dataVenda)
  const valorContabil = dep.valorContabil
  const resultado = Number((valorTotal - valorContabil).toFixed(2))

  const contraparte = (comprador || '').trim() || bem.nome
  const identificacao = bem.placa
    ? `placa ${bem.placa}`
    : bem.modelo
      ? bem.modelo
      : rotuloTipoBem(bem.tipo)

  // 1) Bem da troca (antes dos lançamentos, para gravar troca_bem_id no bem)
  let trocaBem: PatrimonioBem | null = null
  if (trocaCadastrar && valorTroca > 0) {
    const tipo = trocaTipo || 'outro'
    trocaBem = await PatrimonioService.createBem({
      financeiro_id: bem.financeiro_id,
      organizacao_id: bem.organizacao_id ?? null,
      tipo,
      nome: (trocaDescricao || '').trim() || `Bem recebido em troca de ${bem.nome}`,
      valor_aquisicao: valorTroca,
      data_aquisicao: dataVenda,
      forma_pagamento: 'Recebido em troca na venda',
      conta_id: null,
      valor_mercado: valorTroca,
      taxa_depreciacao_anual: TAXA_DEPRECIACAO_PADRAO[tipo] ?? 0,
      status: 'ativo',
    })
  }

  // 2) Lançamentos do financeiro do bem, na data da venda (status realizado)
  const criarLancamento = async (l: {
    tipo: 'credito' | 'debito'
    valor: number
    conta_id: string | null
    plano_conta_id: string
    descricao: string
    observacao?: string | null
  }): Promise<Lancamento> => {
    const criado = await FinanceiroService.createLancamento({
      financeiro_id: bem.financeiro_id,
      conta_id: l.conta_id,
      plano_conta_id: l.plano_conta_id,
      tipo: l.tipo,
      valor: l.valor,
      data: dataVenda,
      descricao: l.descricao,
      status: 'realizado',
      contraparte,
      observacao: l.observacao ?? `Venda do bem: ${bem.nome} (${identificacao})`,
      conciliado: false,
    })
    return criado
  }

  const lancamentos: Lancamento[] = []
  if (valorDinheiro > 0) {
    lancamentos.push(
      await criarLancamento({
        tipo: 'credito',
        valor: valorDinheiro,
        conta_id: contaId,
        plano_conta_id: catRecebimento.id,
        descricao: `Recebimento da venda de ${bem.nome} (dinheiro)`,
      }),
    )
  }
  if (valorTroca > 0) {
    lancamentos.push(
      await criarLancamento({
        tipo: 'credito',
        valor: valorTroca,
        conta_id: null, // recebido em bem (troca) — sem conta bancária
        plano_conta_id: catRecebimento.id,
        descricao: `Recebimento da venda de ${bem.nome} (bem recebido em troca${
          trocaDescricao ? `: ${trocaDescricao}` : ''
        })`,
      }),
    )
  }
  if (resultado > 0) {
    lancamentos.push(
      await criarLancamento({
        tipo: 'credito',
        valor: resultado,
        conta_id: contaId || null,
        plano_conta_id: catGanho.id,
        descricao: `Ganho na venda de ${bem.nome}`,
        observacao: `Resultado da venda: venda ${valorTotal.toFixed(2)} − valor contábil ${valorContabil.toFixed(2)}`,
      }),
    )
  } else if (resultado < 0) {
    lancamentos.push(
      await criarLancamento({
        tipo: 'debito',
        valor: Math.abs(resultado),
        conta_id: contaId || null,
        plano_conta_id: catPerda.id,
        descricao: `Perda na venda de ${bem.nome}`,
        observacao: `Resultado da venda: venda ${valorTotal.toFixed(2)} − valor contábil ${valorContabil.toFixed(2)}`,
      }),
    )
  }

  // 3) Baixa do bem: status vendido + histórico da venda gravado no bem.
  //    Último passo: se algo falhar antes, o bem continua ativo e sem lixo.
  const bemAtualizado = await PatrimonioService.updateBem(bem.id, {
    status: 'vendido',
    data_venda: dataVenda,
    valor_venda: valorTotal,
    resultado_venda: resultado,
    valor_venda_dinheiro: valorDinheiro,
    valor_venda_troca: valorTroca,
    troca_descricao: (trocaDescricao || '').trim() || null,
    troca_valor_avaliado: valorTroca > 0 ? valorTroca : null,
    troca_cadastrada: !!trocaBem,
    troca_bem_id: trocaBem?.id ?? null,
  })

  return { bem: bemAtualizado, trocaBem, lancamentos, resultado, valorContabil }
}
