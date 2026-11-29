// Normalização de texto para BUSCA: sem acento, minúscula, espaços colapsados.
// Usada pela busca multi-palavra dos Lançamentos (o texto dos lançamentos é
// comparado campo a campo já normalizado).
import type { Lancamento } from '@/types/financeiro'

export const removerAcentos = (s: string): string =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

export const normalizarBusca = (s: string): string =>
  removerAcentos(String(s || ''))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

// Alias legado — mesmo comportamento de normalizarBusca
export const normalizarParaBusca = normalizarBusca

// Busca multi-palavra genérica: TODAS as palavras do termo devem aparecer em
// pelo menos um dos campos (não precisam estar no mesmo campo). Ex.:
// "hb20 pastilha" acha o lançamento com o carro na descrição e a peça na obs.
export const textoCasaBusca = (campos: (string | null | undefined)[], termo: string): boolean => {
  const palavras = normalizarBusca(termo).split(' ').filter(Boolean)
  if (palavras.length === 0) return true
  const textos = campos.map((c) => normalizarBusca(c || ''))
  return palavras.every((p) => textos.some((t) => t.includes(p)))
}

// Busca multi-palavra sobre os campos de TEXTO do lançamento (descrição,
// contraparte, documento e observação) — sem acento e sem maiúscula, então
// "placa abc" acha "ABC-1234".
export const matchBuscaMultiPalavra = (l: Lancamento, termo: string): boolean =>
  textoCasaBusca([l.descricao, l.contraparte, l.documento, l.observacao], termo)

// Filtros combináveis da listagem de Lançamentos (busca + período + conta/tipo/status)
export interface FiltroBusca {
  termo: string
  financeiroId: string
  tipo: 'todos' | 'credito' | 'debito'
  status: 'todos' | 'previsto' | 'realizado'
  contaId: string
  dataInicio: string
  dataFim: string
}

export const FILTRO_BUSCA_PADRAO: FiltroBusca = {
  termo: '',
  financeiroId: '',
  tipo: 'todos',
  status: 'todos',
  contaId: 'todas',
  dataInicio: '',
  dataFim: '',
}

const FILTROS_VALIDOS = ['todos', 'credito', 'debito', 'previsto', 'realizado']

// Valida valor vindo de chip/relatório salvo: cobre o domínio de TIPO
// (todos|credito|debito) e o de STATUS (todos|previsto|realizado).
export function tipoFiltroBusca<
  T extends 'todos' | 'credito' | 'debito' | 'previsto' | 'realizado',
>(v: T | null | undefined): T {
  if (v && (FILTROS_VALIDOS as readonly string[]).includes(v)) return v
  // Fallback 'todos' (comportamento mantido); os domínios chamadores sempre o incluem
  return 'todos' as unknown as T
}
