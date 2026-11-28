// Helpers de RELATÓRIO DA BUSCA dos Lançamentos:
// - descrição legível dos filtros aplicados (cabeçalho do relatório)
// - montagem das linhas/totais (usada na visão de relatório, na impressão e
//   no snapshot de relatório congelado)
// - exportação CSV no padrão brasileiro (baixarCSV: ";", vírgula decimal)
import { baixarCSV, valorCSV } from '@/lib/csv'
import { formatCurrency, formatDateBR, getTodayISODate } from '@/lib/formatters'
import type {
  BuscaSalva,
  ContaBancaria,
  Financeiro,
  Lancamento,
  PlanoConta,
  RelatorioSalvo,
  RelatorioSnapshotLinha,
} from '@/types/financeiro'

export interface FiltrosBuscaLancamentos {
  termo: string
  financeiroId: string
  tipo: 'todos' | 'credito' | 'debito'
  status: 'todos' | 'previsto' | 'realizado'
  contaId: string
  dataInicio: string
  dataFim: string
}

export interface FiltrosRelatoriosContexto {
  financeiros: Financeiro[]
  contas: ContaBancaria[]
  planos: PlanoConta[]
}

// Texto legível dos filtros usados (mostrado no cabeçalho do relatório e
// guardado no relatório congelado, para o snapshot explicar a si mesmo)
export function descreverFiltros(
  f: FiltrosBuscaLancamentos,
  ctx: FiltrosRelatoriosContexto,
): string {
  const partes: string[] = []
  const fin = ctx.financeiros.find((x) => x.id === f.financeiroId)
  partes.push(fin ? `Empresa: ${fin.nome}` : 'Todas as empresas')
  if (f.contaId !== 'todas') {
    const conta = ctx.contas.find((x) => x.id === f.contaId)
    if (conta) partes.push(`Conta: ${conta.banco} (${conta.conta})`)
  }
  if (f.tipo !== 'todos') partes.push(f.tipo === 'credito' ? 'Somente créditos' : 'Somente débitos')
  if (f.status !== 'todos')
    partes.push(f.status === 'realizado' ? 'Somente realizados' : 'Somente previstos')
  if (f.dataInicio && f.dataFim)
    partes.push(`Período: ${formatDateBR(f.dataInicio)} a ${formatDateBR(f.dataFim)}`)
  else if (f.dataInicio) partes.push(`De ${formatDateBR(f.dataInicio)}`)
  else if (f.dataFim) partes.push(`Até ${formatDateBR(f.dataFim)}`)
  if (f.termo.trim()) partes.push(`Busca: "${f.termo.trim()}"`)
  return partes.join(' · ')
}

// Linhas do relatório (mesma forma do snapshot congelado)
export function linhasRelatorio(
  lancamentos: Lancamento[],
  ctx: FiltrosRelatoriosContexto,
): RelatorioSnapshotLinha[] {
  return lancamentos.map((item) => {
    const fin = ctx.financeiros.find((f) => f.id === item.financeiro_id)
    const conta = ctx.contas.find((c) => c.id === item.conta_id)
    const plano = ctx.planos.find((p) => p.id === item.plano_conta_id)
    return {
      data: item.data,
      descricao: item.descricao || '',
      financeiro: fin ? `${fin.nome} (${fin.tipo})` : '',
      conta: conta ? `${conta.banco} (${conta.conta})` : '',
      plano: plano ? `${plano.codigo} - ${plano.descricao}` : '',
      tipo: item.tipo,
      valor: Number(item.valor) || 0,
      status: item.status,
      contraparte: item.contraparte || '',
      documento: item.documento || '',
      observacao: item.observacao || '',
    }
  })
}

// Totais de créditos/débitos/saldo (só realizados entram, mesma regra do extrato)
export function totaisRelatorio(linhas: RelatorioSnapshotLinha[]) {
  let creditos = 0
  let debitos = 0
  for (const l of linhas) {
    if (l.status !== 'realizado') continue
    if (l.tipo === 'credito') creditos += l.valor
    else debitos += l.valor
  }
  return { creditos, debitos, saldo: creditos - debitos }
}

// CSV do relatório da busca: contexto (empresa/filtros) nas primeiras linhas,
// colunas, lançamentos filtrados e bloco de totais ao final. Padrão brasileiro
// (baixarCSV: separador ";", vírgula decimal, BOM).
export function baixarRelatorioBuscaCSV(
  nomeFinanceiro: string,
  filtrosTexto: string,
  linhas: RelatorioSnapshotLinha[],
) {
  const tot = totaisRelatorio(linhas)
  const cabecalho = [
    `Relatório de Lançamentos — ${nomeFinanceiro}`,
    filtrosTexto,
    '',
    'Data',
    'Descrição',
    'Financeiro',
    'Conta',
    'Plano de Contas',
    'Tipo',
    'Valor (R$)',
    'Status',
    'Contraparte',
    'Documento',
    'Observação',
  ]
  const corpo: unknown[][] = linhas.map((l) => [
    formatDateBR(l.data),
    l.descricao,
    l.financeiro || nomeFinanceiro,
    l.conta,
    l.plano,
    l.tipo === 'credito' ? 'Crédito (Entrada)' : 'Débito (Saída)',
    valorCSV(l.valor),
    l.status === 'realizado' ? 'Realizado' : 'Previsto',
    l.contraparte,
    l.documento,
    l.observacao,
  ])
  const totais: unknown[][] = [
    [],
    ['TOTAIS', '', '', '', '', '', '', '', '', '', ''],
    ['Total de Créditos (realizados)', '', '', '', '', '', valorCSV(tot.creditos)],
    ['Total de Débitos (realizados)', '', '', '', '', '', valorCSV(tot.debitos)],
    ['Saldo (créditos − débitos)', '', '', '', '', '', valorCSV(tot.saldo)],
  ]
  baixarCSV(`relatorio-busca-${getTodayISODate()}.csv`, cabecalho, [...corpo, ...totais])
}

// Reconstrói o estado dos filtros a partir de uma busca/relatório salvo
export function filtrosDeBuscaSalva(b: BuscaSalva): FiltrosBuscaLancamentos {
  return {
    termo: b.termo || '',
    financeiroId: b.filtro_financeiro_id || '',
    tipo: b.filtro_tipo || 'todos',
    status: b.filtro_status || 'todos',
    contaId: b.filtro_conta_id || 'todas',
    dataInicio: b.filtro_data_inicio || '',
    dataFim: b.filtro_data_fim || '',
  }
}

export function filtrosDeRelatorioSalvo(r: RelatorioSalvo): FiltrosBuscaLancamentos {
  return {
    termo: r.termo || '',
    financeiroId: r.financeiro_id || '',
    tipo: r.filtro_tipo || 'todos',
    status: r.filtro_status || 'todos',
    contaId: r.filtro_conta_id || 'todas',
    dataInicio: r.filtro_data_inicio || '',
    dataFim: r.filtro_data_fim || '',
  }
}

// Rótulo curto para exibir um valor monetário no cartão do relatório
export const moedaRelatorio = (n: number) => formatCurrency(n)
