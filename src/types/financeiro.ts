export interface Financeiro {
  id: string
  user_id: string
  nome: string
  tipo: 'PF' | 'PJ'
  cpf_cnpj?: string | null
  socios?: string | null
  regime_tributario?: string | null
  cor: string
  created_at?: string
  updated_at?: string
}

export interface ContaBancaria {
  id: string
  user_id: string
  financeiro_id: string
  banco: string
  agencia?: string | null
  conta: string
  tipo: string
  pix?: string | null
  saldo_inicial: number
  limite_alerta?: number | null
  ativo: boolean
  created_at?: string
  updated_at?: string
}

export interface PlanoConta {
  id: string
  user_id: string
  codigo: string
  descricao: string
  descricao_complementar?: string | null
  tipo: 'receita' | 'despesa'
  ativo: boolean
  grupo_id?: string | null
  created_at?: string
}

// Grupo hierárquico REAL do plano de contas (tabela grupos_plano_contas).
// Agrupa categorias do mesmo tipo (receita ou despesa); o usuário pode
// mover categorias entre grupos livremente — o código não define mais o grupo.
export interface PlanoGrupo {
  id: string
  user_id: string
  nome: string
  tipo: 'receita' | 'despesa'
  ordem: number
  created_at?: string
}

export interface ContaFixa {
  id: string
  user_id: string
  financeiro_id: string
  conta_id?: string | null
  plano_conta_id?: string | null
  descricao: string
  valor_estimado: number
  dia_vencimento: number
  tipo: 'receita' | 'despesa'
  ativo: boolean
  created_at?: string
}

export interface LancamentoRecorrente {
  id: string
  user_id: string
  financeiro_id: string
  conta_id: string
  plano_conta_id: string
  descricao: string
  valor: number
  tipo: 'credito' | 'debito'
  status: 'previsto'
  dia_mes: number
  data_inicial: string // YYYY-MM-DD
  total_parcelas?: number | null // parcelado: nº total de parcelas; ausente/NULL = mensal contínua
  observacao?: string | null // texto livre exibido na linha da Projeção Anual
  ativo: boolean
  created_at?: string
  updated_at?: string
}

export interface Lancamento {
  id: string
  user_id: string
  financeiro_id: string
  conta_id: string | null
  plano_conta_id: string
  tipo: 'credito' | 'debito'
  valor: number
  data: string // YYYY-MM-DD (previsto: vencimento; realizado: data do pagamento/recebimento)
  data_vencimento?: string | null // YYYY-MM-DD, opcional: data prevista de vencimento
  descricao: string
  status: 'previsto' | 'realizado'
  contraparte?: string | null
  documento?: string | null
  observacao?: string | null
  conciliado: boolean
  extrato_item_id?: string | null
  // Pagamento parcial (legado v0.0.118): valor anotado; manter para não quebrar
  // dados antigos. NOVO (v0.0.119): a divisão é REAL — o previsto restante é um
  // lançamento que aponta para o pago/previsto anterior via lancamento_origem_id.
  valor_pago?: number | null
  // Vínculo do pagamento parcial REAL: no previsto, aponta para a origem
  // (o pago ou o previsto anterior); NULL = lançamento comum.
  lancamento_origem_id?: string | null
  created_at?: string
  updated_at?: string
}

export interface Importacao {
  id: string
  user_id: string
  financeiro_id: string
  conta_id: string
  nome_arquivo: string
  total_linhas: number
  created_at?: string
}

export interface ExtratoItem {
  id: string
  user_id: string
  importacao_id: string
  financeiro_id: string
  conta_id: string
  data: string
  descricao: string
  documento?: string | null
  valor: number
  tipo: 'credito' | 'debito'
  status: 'conciliado' | 'pendente' | 'sem_correspondencia' | 'ignorado'
  lancamento_id?: string | null
  /** true = vinculado pela conciliação AUTOMÁTICA (ao realizar); manual nunca seta */
  conciliacao_automatica?: boolean
  created_at?: string
}

export interface RegraConciliacao {
  id: string
  user_id: string
  financeiro_id: string
  padrao_texto: string
  plano_conta_id?: string | null
  tipo?: 'credito' | 'debito' | null
  created_at?: string
}

export interface Mutuo {
  id: string
  user_id: string
  origem_financeiro_id: string
  origem_conta_id: string
  destino_financeiro_id: string
  destino_conta_id: string
  data: string
  valor: number
  tipo: 'adiantamento' | 'reembolso' | 'emprestimo'
  taxa_juros: number
  documento?: string | null
  observacao?: string | null
  status: 'aberto' | 'quitado' | 'parcial'
  created_at?: string
  updated_at?: string
}

export interface Budget {
  id: string
  user_id: string
  financeiro_id: string
  plano_conta_id: string
  mes_ano: string // YYYY-MM
  valor_orcado: number
  created_at?: string
  updated_at?: string
}

// ==== PATRIMÔNIO (bens) ====
// Bem patrimonial de um financeiro (empresa dona do bem): segregação
// patrimonial igual a mutuos. Campos específicos por tipo (placa, matrícula
// etc.) ficam nulos quando não se aplicam. A depreciação é CALCULADA
// (src/lib/patrimonio.ts) — nunca gravada: valor contábil = aquisição −
// depreciação acumulada, com taxa padrão por tipo. Nesta etapa 1 não existe
// baixa/venda: status 'vendido' é reservado para rodadas futuras.
export type PatrimonioTipoBem = 'veiculo' | 'imovel' | 'equipamento' | 'movel' | 'outro'

export interface PatrimonioBem {
  id: string
  user_id: string
  organizacao_id?: string | null
  financeiro_id: string
  tipo: PatrimonioTipoBem
  nome: string
  descricao?: string | null
  marca?: string | null
  modelo?: string | null
  numero_serie?: string | null
  placa?: string | null
  renavam?: string | null
  ano_fabricacao?: number | null
  endereco?: string | null
  matricula_imovel?: string | null
  documento?: string | null
  valor_aquisicao: number
  data_aquisicao: string // YYYY-MM-DD
  forma_pagamento?: string | null
  conta_id?: string | null
  valor_mercado?: number | null
  taxa_depreciacao_anual: number // fração decimal (0.2 = 20%/ano)
  status: 'ativo' | 'vendido'
  // ==== Etapa 2 — venda (gravados quando status = 'vendido') ====
  data_venda?: string | null // YYYY-MM-DD
  valor_venda?: number | null // valor total recebido (dinheiro + troca)
  resultado_venda?: number | null // valor_venda − valor contábil na data (>0 ganho, <0 perda)
  valor_venda_dinheiro?: number | null // parcela recebida em dinheiro
  valor_venda_troca?: number | null // parcela recebida em produto (troca)
  troca_descricao?: string | null // descrição do produto recebido em troca
  troca_valor_avaliado?: number | null // valor avaliado da troca
  troca_cadastrada?: boolean // troca virou novo bem no patrimônio
  troca_bem_id?: string | null // id do bem criado a partir da troca
  observacao?: string | null
  created_at?: string
  updated_at?: string
}

// Ocorrência mensal de um recebível com recorrência (recebivel_pai_id).
// Cada ocorrência tem sua própria data prevista e alimenta os Alertas de
// vencimento; receber/converter marca só ela (não apaga as futuras).
export interface RecebivelOcorrencia {
  id: string
  user_id: string
  recebivel_pai_id: string
  financeiro_id: string
  numero: number // 1 = 1ª ocorrência, 2..N = seguintes (+1 mês)
  data_prevista?: string | null
  status: 'pendente' | 'convertido'
  lancamento_id?: string | null
  created_at?: string
  updated_at?: string
}

// Recebível sem data definida (contrato a receber): recebível real cuja data
// depende de gatilho externo (despacho, término do contrato). NÃO entra na
// projeção de caixa; quando a data sai, é convertido em lançamento previsto.
// Com recorrência mensal (recorrencia_meses > 0), a 1ª ocorrência é o próprio
// registro e as seguintes vivem em recebiveis_ocorrencias.
export interface RecebivelSemData {
  id: string
  user_id: string
  financeiro_id: string
  descricao: string
  valor_total: number
  total_parcelas?: number | null // NULL = pagamento único
  contratante?: string | null
  status_gatilho: 'aguardando_despacho' | 'aguardando_termino' | 'outro'
  gatilho_outro?: string | null
  observacao?: string | null
  // Data prevista de recebimento (opcional): alimenta os Alertas de vencimento
  data_prevista?: string | null
  plano_conta_id?: string | null
  status: 'pendente' | 'convertido' | 'encerrado_por_acordo'
  lancamento_id?: string | null
  // Recorrência mensal: nº de ocorrências desejado (1ª = o próprio registro)
  recorrencia_meses?: number | null
  // CONTRATOS A PAGAR (tipo = 'pagar'): acordos sem data definida, parcelados,
  // com condição de extinção (ex.: "se vender outro carro, cessa o depósito").
  tipo: 'receber' | 'pagar'
  valor_parcela?: number | null // valor de cada parcela (cálculo mútuo com o total)
  parcelas_pagas?: number | null // contador de parcelas pagas (0..total_parcelas)
  condicao_extincao?: string | null // texto livre: quando o acordo deixa de valer
  encerrado_em?: string | null // quando status = 'encerrado_por_acordo'
  encerrado_motivo?: string | null
  created_at?: string
  updated_at?: string
}

export interface FechamentoFinanceiroView {
  financeiro_id: string
  user_id: string
  financeiro_nome: string
  financeiro_tipo: string
  saldo_inicial_total: number
  total_entradas_realizadas: number
  total_saidas_realizadas: number
  resultado_realizado: number
  saldo_atual: number
  a_receber_previsto: number
  a_pagar_previsto: number
}

// ==== BUSCAS SALVAS (chips da busca dos Lançamentos) ====
// Uma busca salva é POR USUÁRIO: guarda o texto multi-palavra + os filtros
// (financeiro, tipo, status, conta, período). Clicar no chip refaz tudo.
export interface BuscaSalva {
  id: string
  user_id: string
  nome: string
  termo: string
  filtro_financeiro_id?: string | null
  filtro_tipo: 'todos' | 'credito' | 'debito'
  filtro_status: 'todos' | 'previsto' | 'realizado'
  // Coluna real em buscas_salvas: filtro_conta (texto; 'todas' ou o id da conta)
  filtro_conta?: string | null
  filtro_data_inicio?: string | null
  filtro_data_fim?: string | null
  created_at?: string
}

// ==== PASTAS DE RELATÓRIOS ====
// Agrupa relatórios salvos (ex.: "Frota", "Manutenção 2026"). Por usuário.
export interface PastaRelatorio {
  id: string
  user_id: string
  nome: string
  created_at?: string
}

// Relatório salvo dentro de uma pasta.
// - modo 'vivo': guarda só os FILTROS; ao abrir, refaz a busca com dados atuais.
// - modo 'congelado': guarda o SNAPSHOT do dia (linhas + totais + texto dos
//   filtros) e nunca muda, mesmo que os lançamentos mudem depois.
export interface RelatorioSalvo {
  id: string
  user_id: string
  pasta_id?: string | null
  nome: string
  modo: 'vivo' | 'congelado'
  financeiro_id?: string | null
  termo: string
  filtro_tipo: 'todos' | 'credito' | 'debito'
  filtro_status: 'todos' | 'previsto' | 'realizado'
  // Coluna real em relatorios_salvos: filtro_conta (texto; 'todas' ou o id da conta)
  filtro_conta?: string | null
  filtro_data_inicio?: string | null
  filtro_data_fim?: string | null
  filtros_texto?: string | null
  total_creditos?: number | null
  total_debitos?: number | null
  total_saldo?: number | null
  snapshot?: RelatorioSnapshot | null
  created_at?: string
}

// Linha do snapshot de um relatório congelado (dados do dia da gravação)
export interface RelatorioSnapshotLinha {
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

export interface RelatorioSnapshot {
  gerado_em: string // ISO do momento da gravação
  linhas: RelatorioSnapshotLinha[]
  creditos: number
  debitos: number
  saldo: number
}

// ==== EQUIPE ====
// Membro da equipe: acesso concedido a financeiros (empresas) do dono.
// O master é o dono dos financeiros (user_id = financeiro.user_id).
export interface EquipeMembroAcesso {
  id: string
  owner_user_id: string
  member_user_id: string
  financeiro_id: string
  papel: 'master' | 'membro'
  pode_criar_empresas?: boolean
  created_at?: string
  updated_at?: string
}

export interface MembroEquipeView {
  member_user_id: string
  email: string
  nome: string
  financeiros: string[] // ids liberados
  pode_criar_empresas: boolean
}
