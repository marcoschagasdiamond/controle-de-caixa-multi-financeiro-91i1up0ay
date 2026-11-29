// =====================================================================
// Patrimônio — depreciação automática (linear, proporcional por mês).
// O valor contábil nunca fica negativo (depreciação limitada a 100%).
// Campos específicos por tipo vivem na mesma tabela (nulos quando não
// se aplicam); a taxa padrão depende do tipo do bem.
// =====================================================================

export type PatrimonioTipo = 'veiculo' | 'imovel' | 'equipamento' | 'movel' | 'outro'

export const TIPOS_BEM: PatrimonioTipo[] = ['veiculo', 'imovel', 'equipamento', 'movel', 'outro']

export const rotuloTipoBem = (t: PatrimonioTipo): string =>
  ({
    veiculo: 'Veículo',
    imovel: 'Imóvel',
    equipamento: 'Equipamento',
    movel: 'Móvel',
    outro: 'Outro',
  })[t] || t

// Padrão por tipo (taxa anual). "outro" não deprecia por padrão (0%).
export const TAXA_DEPRECIACAO_PADRAO: Record<PatrimonioTipo, number> = {
  veiculo: 0.2,
  imovel: 0.04,
  equipamento: 0.1,
  movel: 0.1,
  outro: 0,
}

// Bem já recebido em troca (futuro): a taxa herda do tipo informado.
export function bemRecebidoEmTroca(params: {
  nome: string
  tipo: PatrimonioTipo
  valor_aquisicao: number
  data_aquisicao: string
}): { taxa_depreciacao_anual: number } {
  return { taxa_depreciacao_anual: TAXA_DEPRECIACAO_PADRAO[params.tipo] ?? 0 }
}

// Meses inteiros (completos) entre a aquisição e a data de referência.
// Proporcional por mês — não precisa dia exato: um bem adquirido em
// 2024-03-20 completa 1 mês em 2024-04-20 (diferença de meses no calendário,
// corrigida quando o dia da referência ainda não chegou no mês corrente).
export function mesesDesdeAquisicao(dataAquisicao: string, referenciaISO: string): number {
  const [ay, am, ad] = dataAquisicao.slice(0, 10).split('-').map(Number)
  const [ry, rm, rd] = referenciaISO.slice(0, 10).split('-').map(Number)
  let meses = (ry - ay) * 12 + (rm - am)
  if (rd < ad) meses -= 1
  return Math.max(0, meses)
}

// ---------------------------------------------------------------------
// Venda / baixa do bem (etapa 2)
// ---------------------------------------------------------------------

export interface ResultadoVenda {
  valorVenda: number
  contabilNaData: number
  ganho: number // > 0 = ganho na venda; < 0 = perda; 0 = neutro
}

/** Resultado da venda: valor contábil do bem NA DATA da venda vs. valor total recebido. */
export const vendaDoBem = (
  bem: { valor_aquisicao: number; data_aquisicao: string; taxa_depreciacao_anual: number },
  dataVenda: string,
  valorVenda: number,
): ResultadoVenda => {
  const dep = calcularDepreciacao(
    Number(bem.valor_aquisicao) || 0,
    Number(bem.taxa_depreciacao_anual) || 0,
    bem.data_aquisicao,
    dataVenda || undefined,
  )
  const contabil = dep.valorContabil
  return { valorVenda, contabilNaData: contabil, ganho: valorVenda - contabil }
}

export interface DepreciacaoBem {
  meses: number
  anosDecorridos: number
  taxaAnual: number // fração (0.2 = 20%/ano)
  depreciaoAcumulada: number
  valorContabil: number
  percentualDepreciado: number // 0..1 (limitado a 1)
}

// Depreciação linear: valor_aquisicao × taxa_anual × (meses/12),
// limitada ao valor de aquisição (valor contábil ≥ 0).
export function calcularDepreciacao(params: {
  valorAquisicao: number
  taxaAnual: number // fração decimal (0.2 = 20%/ano)
  dataAquisicao: string // YYYY-MM-DD
  dataReferencia?: string // default: hoje
  status?: 'ativo' | 'vendido'
}): DepreciacaoBem {
  const { valorAquisicao, taxaAnual, dataAquisicao } = params
  const hoje = new Date().toISOString().slice(0, 10)
  const referencia = params.dataReferencia || hoje
  const meses = mesesDesdeAquisicao(dataAquisicao, referencia)
  const anosDecorridos = meses / 12
  const bruta = valorAquisicao * taxaAnual * anosDecorridos
  const acumulada = Math.min(Math.max(bruta, 0), Math.max(valorAquisicao, 0))
  const contabil = Math.max(valorAquisicao - acumulada, 0)
  const percentual = valorAquisicao > 0 ? acumulada / valorAquisicao : 0
  return {
    meses,
    anosDecorridos,
    taxaAnual,
    depreciaoAcumulada: acumulada,
    valorContabil: contabil,
    percentualDepreciado: Math.min(percentual, 1),
  }
}

// Helpers prontos para a listagem / balanço (usa a taxa gravada no bem;
// taxa 0 quando o bem não informa — "outro" por padrão).
export function depreciacaoDoBem(
  bem: { valor_aquisicao: number; data_aquisicao: string; taxa_depreciacao_anual: number },
  dataReferencia?: string,
): DepreciacaoBem {
  return calcularDepreciacao({
    valorAquisicao: Number(bem.valor_aquisicao) || 0,
    taxaAnual: Number(bem.taxa_depreciacao_anual) || 0,
    dataAquisicao: bem.data_aquisicao,
    dataReferencia,
  })
}
