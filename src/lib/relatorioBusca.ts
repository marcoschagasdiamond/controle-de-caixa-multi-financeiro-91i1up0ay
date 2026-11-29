// Helpers de RELATÓRIO DA BUSCA dos Lançamentos + persistência de CHIPS e
// RELATÓRIOS SALVOS (pastas). Tudo persiste nas tabelas `buscas_salvas`,
// `relatorios_pastas` e `relatorios_salvos` (RLS aplicada no banco).
import { supabase } from '@/lib/supabase/client'
import { baixarCSV, valorCSV } from '@/lib/csv'
import { formatCurrency, formatDateBR, getTodayISODate } from '@/lib/formatters'
import type { Financeiro, ContaBancaria, Lancamento, PlanoConta } from '@/types/financeiro'
import type { FiltroBusca } from '@/lib/buscaTexto'

export interface FiltrosRelatoriosContexto {
  financeiros: Financeiro[]
  contas: ContaBancaria[]
  planos: PlanoConta[]
}

// Linha do relatório (mesma forma do snapshot congelado)
export interface LinhaRelatorioBusca {
  data: string
  descricao: string
  financeiro: string
  conta: string
  plano: string
  tipo: 'credito' | 'debito'
  valor: number
  status: 'previsto' | 'realizado'
  contraparte: string
  documento: string
  observacao: string
}

// Texto legível dos filtros usados (mostrado no cabeçalho do relatório e
// guardado no relatório congelado, para o snapshot explicar a si mesmo)
export function descreverFiltros(filtro: FiltroBusca, ctx: FiltrosRelatoriosContexto): string {
  const partes: string[] = []
  const fin = ctx.financeiros.find((x) => x.id === filtro.financeiroId)
  partes.push(fin ? `Empresa: ${fin.nome}` : 'Todas as empresas')
  if (filtro.contaId && filtro.contaId !== 'todas') {
    const conta = ctx.contas.find((x) => x.id === filtro.contaId)
    if (conta) partes.push(`Conta: ${conta.banco} (${conta.conta})`)
  }
  if (filtro.tipo !== 'todos')
    partes.push(filtro.tipo === 'credito' ? 'Somente créditos' : 'Somente débitos')
  if (filtro.status !== 'todos')
    partes.push(filtro.status === 'realizado' ? 'Somente realizados' : 'Somente previstos')
  if (filtro.dataInicio && filtro.dataFim)
    partes.push(`Período: ${formatDateBR(filtro.dataInicio)} a ${formatDateBR(filtro.dataFim)}`)
  else if (filtro.dataInicio) partes.push(`De ${formatDateBR(filtro.dataInicio)}`)
  else if (filtro.dataFim) partes.push(`Até ${formatDateBR(filtro.dataFim)}`)
  if (filtro.termo.trim()) partes.push(`Busca: "${filtro.termo.trim()}"`)
  return partes.join(' · ')
}

// Linhas do relatório a partir dos lançamentos já filtrados
export function gerarLinhaRelatorioBusca(
  lancamentos: Lancamento[],
  ctx: FiltrosRelatoriosContexto,
): LinhaRelatorioBusca[] {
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

// Totais de créditos/débitos/saldo (só REALIZADOS entram, mesma regra do extrato)
export function totaisRelatorioBusca(linhas: LinhaRelatorioBusca[]) {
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
export function baixarCSVRelatorioBusca(
  nomeFinanceiro: string,
  filtrosTexto: string,
  linhas: LinhaRelatorioBusca[],
) {
  const tot = totaisRelatorioBusca(linhas)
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

// Impressão do relatório: fundo branco, texto escuro, cabeçalho com os filtros
// e bloco de totais. Abre uma janela dedicada (o CSS do app não interfere).
export function imprimirRelatorioBusca(
  nomeFinanceiro: string,
  filtrosTexto: string,
  linhas: LinhaRelatorioBusca[],
) {
  const tot = totaisRelatorioBusca(linhas)
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const linhasHtml = linhas
    .map(
      (l) => `<tr>
        <td>${esc(formatDateBR(l.data))}</td>
        <td>${esc(l.descricao)}</td>
        <td>${esc(l.financeiro || nomeFinanceiro)}</td>
        <td>${esc(l.conta)}</td>
        <td>${esc(l.plano)}</td>
        <td class="num ${l.tipo === 'credito' ? 'cre' : 'deb'}">${
          l.tipo === 'credito' ? '+' : '−'
        } ${formatCurrency(l.valor)}</td>
        <td>${l.status === 'realizado' ? 'Realizado' : 'Previsto'}</td>
        <td>${esc(l.contraparte)}</td>
      </tr>`,
    )
    .join('')
  const win = window.open('', '_blank', 'width=1100,height=800')
  if (!win) {
    throw new Error('Bloqueador de pop-up: permita pop-ups para imprimir o relatório.')
  }
  win.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Relatório de Lançamentos — ${esc(nomeFinanceiro)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
    color: #1a1a1a; background: #ffffff; margin: 24px; font-size: 12px; }
  h1 { font-size: 18px; margin: 0 0 2px; }
  .filtros { color: #555; font-size: 11px; margin-bottom: 14px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #d8d8d8; padding: 5px 7px; text-align: left;
    vertical-align: top; }
  th { background: #f2f2f2; font-size: 10px; text-transform: uppercase;
    letter-spacing: 0.4px; }
  .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .cre { color: #0a7d46; }
  .deb { color: #b3261e; }
  tfoot td { font-weight: 600; background: #f8f8f8; }
  @media print { body { margin: 8mm; } .acoes { display: none; } }
</style>
</head>
<body>
  <h1>Relatório de Lançamentos — ${esc(nomeFinanceiro)}</h1>
  <div class="filtros">${esc(filtrosTexto)}</div>
  <table>
    <thead>
      <tr>
        <th>Data</th><th>Descrição</th><th>Financeiro</th><th>Conta</th>
        <th>Plano de Contas</th><th class="num">Valor (R$)</th><th>Status</th>
        <th>Contraparte</th>
      </tr>
    </thead>
    <tbody>${linhasHtml || '<tr><td colspan="8">Nenhum lançamento.</td></tr>'}</tbody>
    <tfoot>
      <tr><td colspan="5">Total de Créditos (realizados)</td>
        <td class="num cre">${formatCurrency(tot.creditos)}</td><td colspan="2"></td></tr>
      <tr><td colspan="5">Total de Débitos (realizados)</td>
        <td class="num deb">${formatCurrency(tot.debitos)}</td><td colspan="2"></td></tr>
      <tr><td colspan="5">Saldo (créditos − débitos)</td>
        <td class="num">${formatCurrency(tot.saldo)}</td><td colspan="2"></td></tr>
    </tfoot>
  </table>
  <p class="acoes" style="margin-top:18px">
    <button onclick="window.print()">Imprimir / Salvar PDF</button>
  </p>
  <script>window.onload = function () { window.print() }</script>
</body>
</html>`)
  win.document.close()
}

// ===== TIPOS E PERSISTÊNCIA: CHIPS (buscas salvas) =====
export interface ChipBusca {
  id: string
  nome: string
  termo: string
  financeiroId: string
  tipo: 'todos' | 'credito' | 'debito'
  status: 'todos' | 'previsto' | 'realizado'
  contaId: string
  dataInicio: string
  dataFim: string
}

const deFiltro = (filtro: FiltroBusca) => ({
  termo: filtro.termo || '',
  financeiro_id: filtro.financeiroId || null,
  filtro_tipo: filtro.tipo,
  filtro_status: filtro.status,
  filtro_conta: filtro.contaId === 'todas' ? 'todas' : filtro.contaId || 'todas',
  filtro_data_inicio: filtro.dataInicio || null,
  filtro_data_fim: filtro.dataFim || null,
})

const paraChip = (row: Record<string, any>): ChipBusca => ({
  id: row.id,
  nome: row.nome,
  termo: row.termo || '',
  financeiroId: row.financeiro_id || '',
  tipo: row.filtro_tipo || 'todos',
  status: row.filtro_status || 'todos',
  contaId: row.filtro_conta || 'todas',
  dataInicio: row.filtro_data_inicio || '',
  dataFim: row.filtro_data_fim || '',
})

export async function carregarChipsBusca(): Promise<ChipBusca[]> {
  const { data, error } = await (supabase.from('buscas_salvas') as any)
    .select('*')
    .order('created_at', { ascending: true })
  if (error) throw error
  return ((data as Record<string, any>[]) || []).map(paraChip)
}

export async function salvarChipBusca(nome: string, filtro: FiltroBusca): Promise<ChipBusca> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Usuário não autenticado')
  const { data, error } = await (supabase.from('buscas_salvas') as any)
    .insert({ nome, ...deFiltro(filtro), user_id: user.id })
    .select()
    .single()
  if (error) throw error
  return paraChip(data)
}

export async function renomearChipBusca(id: string, nome: string): Promise<void> {
  const { error } = await (supabase.from('buscas_salvas') as any).update({ nome }).eq('id', id)
  if (error) throw error
}

export async function excluirChipBusca(id: string): Promise<void> {
  const { error } = await (supabase.from('buscas_salvas') as any).delete().eq('id', id)
  if (error) throw error
}

// ===== PERSISTÊNCIA: PASTAS E RELATÓRIOS SALVOS =====
export interface SalvarRelatorioPayload {
  pastaId: string
  nome: string
  modo: 'vivo' | 'congelado'
  filtro: FiltroBusca
  filtrosTexto: string
  lancamentos: Lancamento[]
  contas: ContaBancaria[]
  planos: PlanoConta[]
}

export async function listarPastasRelatorios(): Promise<{ id: string; nome: string }[]> {
  const { data, error } = await (supabase.from('relatorios_pastas') as any)
    .select('id, nome')
    .order('nome', { ascending: true })
  if (error) throw error
  return (data as { id: string; nome: string }[]) || []
}

export async function criarPastaRelatorios(nome: string): Promise<{ id: string; nome: string }> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Usuário não autenticado')
  const { data, error } = await (supabase.from('relatorios_pastas') as any)
    .insert({ nome, user_id: user.id })
    .select('id, nome')
    .single()
  if (error) throw error
  return data as { id: string; nome: string }
}

export async function salvarRelatorioSalvo(p: SalvarRelatorioPayload): Promise<void> {
  // filtrosTexto: descrição legível dos filtros — guardada no snapshot do
  // congelado para que o relatório impresso explique a si mesmo.
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Usuário não autenticado')
  const linhas = gerarLinhaRelatorioBusca(p.lancamentos, {
    contas: p.contas,
    planos: p.planos,
    financeiros: [],
  })
  const tot = totaisRelatorioBusca(linhas)
  const { error } = await (supabase.from('relatorios_salvos') as any).insert({
    pasta_id: p.pastaId,
    nome: p.nome,
    modo: p.modo,
    financeiro_id: p.filtro.financeiroId || null,
    termo: p.filtro.termo || '',
    filtro_tipo: p.filtro.tipo,
    filtro_status: p.filtro.status,
    filtro_conta: p.filtro.contaId === 'todas' ? 'todas' : p.filtro.contaId || 'todas',
    filtro_data_inicio: p.filtro.dataInicio || null,
    filtro_data_fim: p.filtro.dataFim || null,
    // Congelado guarda o snapshot inteiro (linhas + totais + texto dos filtros)
    ...(p.modo === 'congelado'
      ? {
          snapshot: {
            gerado_em: new Date().toISOString(),
            filtros_texto: p.filtrosTexto || '',
            linhas,
            creditos: tot.creditos,
            debitos: tot.debitos,
            saldo: tot.saldo,
          },
          total_creditos: tot.creditos,
          total_debitos: tot.debitos,
          total_saldo: tot.saldo,
        }
      : {}),
    user_id: user.id,
  })
  if (error) throw error
}
