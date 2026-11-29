// ALERTAS DE SALDO BAIXO — derivados dos MESMOS estados que carregarDados atualiza
// (contas, lançamentos, fixas, recorrentes), então recalculam junto com a
// revalidação periódica (foco + interval 45s em use-revalidacao-periodica).
//
// A regra de ocorrência é a MESMA de src/lib/projecao.ts (recorrenteOcorreEm,
// ciclo mensal de contas fixas, dedupe por descrição+data) — sem duplicar regra.

import { ContaBancaria, Lancamento, ContaFixa, LancamentoRecorrente } from '@/types/financeiro'
import { formatCurrency, formatDateBR, getTodayISODate, addDays } from '@/lib/formatters'
import { recorrenteOcorreEm, numeroParcela } from '@/lib/recorrentes'

export const JANELA_ALERTA_DIAS = 7

export interface EventoProjetadoConta {
  data: string // ISO
  descricao: string
  valor: number // sempre positivo
  tipo: 'credito' | 'debito'
  origem: 'lancamento' | 'conta_fixa' | 'recorrente'
}

export interface ContaProjetada {
  conta: ContaBancaria
  saldoHoje: number
  saldoProjetado7Dias: number // menor saldo diário dentro da janela (pior caso)
  eventos: EventoProjetadoConta[]
}

export interface AlertaConta {
  conta: ContaBancaria
  nomeConta: string
  limite: number
  saldoHoje: number
  saldoProjetado: number // saldo no dia do cruzamento
  dataCruzamento: string // ISO do dia do cruzamento
  abaixoZero: boolean // cruza abaixo de zero (vermelho) ou só do limite (âmbar)
  evento: EventoProjetadoConta | null // o que causou o cruzamento
  jaAbaixo: boolean // o saldo de HOJE já está abaixo do limite
}

// Label da conta igual ao resto do sistema ("Banco · conta")
export function nomeConta(c: ContaBancaria): string {
  return c.conta ? `${c.banco} · ${c.conta}` : c.banco
}

function diaEfetivo(diaMes: number, ano: number, mes: number): number {
  const ultimoDia = new Date(ano, mes + 1, 0).getDate()
  return Math.min(diaMes, ultimoDia)
}

function dataISO(ano: number, mes: number, dia: number): string {
  return `${ano}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

/**
 * Projeção POR CONTA na janela (padrão 7 dias): saldo hoje + previstos + fixas
 * futuras não geradas + ocorrências de recorrentes. Mesma regra de
 * projetarSaldo30Dias (src/lib/projecao.ts), só que por conta_id.
 * Deriva dos estados que carregarDados atualiza — recalcula com a revalidação.
 */
export function projetarSaldosPorConta(
  contas: ContaBancaria[],
  lancamentos: Lancamento[],
  contasFixas: ContaFixa[],
  recorrentes: LancamentoRecorrente[],
  financeiroId: string, // 'todos' ou id específico
  janelaDias = JANELA_ALERTA_DIAS,
): ContaProjetada[] {
  const hoje = getTodayISODate()
  const fim = addDays(hoje, janelaDias)

  const alvo = contas.filter((c) => financeiroId === 'todos' || c.financeiro_id === financeiroId)

  return alvo.map((c) => {
    let saldo = Number(c.saldo_inicial)
    const eventos: EventoProjetadoConta[] = []

    // Saldo atual da conta + lançamentos previstos da própria conta na janela
    for (const l of lancamentos) {
      if (l.conta_id !== c.id) continue
      if (l.status === 'realizado') {
        saldo += l.tipo === 'credito' ? Number(l.valor) : -Number(l.valor)
      } else if (l.data >= hoje && l.data <= fim) {
        eventos.push({
          data: l.data,
          descricao: l.descricao,
          valor: Number(l.valor),
          tipo: l.tipo,
          origem: 'lancamento',
        })
      }
    }

    // Contas fixas ativas ainda não geradas, no ciclo mensal (mesma regra da projeção)
    for (const cf of contasFixas) {
      if (!cf.ativo || !filtrar(cf, c)) continue
      const dia = Math.min(Math.max(Number(cf.dia_vencimento) || 1, 1), 31)
      let anoCiclo = Number(hoje.slice(0, 4))
      let mesCiclo = Number(hoje.slice(5, 7)) - 1
      if (diaEfetivo(dia, anoCiclo, mesCiclo) < Number(hoje.slice(8, 10))) {
        mesCiclo++
        if (mesCiclo > 11) {
          mesCiclo = 0
          anoCiclo++
        }
      }
      const venc = dataISO(anoCiclo, mesCiclo, diaEfetivo(dia, anoCiclo, mesCiclo))
      if (venc < hoje || venc > fim) continue
      // Já existe lançamento equivalente neste ciclo? (mesmo dedupe da projeção)
      const ciclo = venc.slice(0, 7)
      const jaGerada = lancamentos.some(
        (l) =>
          l.financeiro_id === cf.financeiro_id &&
          l.descricao === cf.descricao &&
          l.data.startsWith(ciclo),
      )
      if (jaGerada) continue
      // Fixa vinculada a outra conta não afeta esta
      if (cf.conta_id && cf.conta_id !== c.id) continue
      eventos.push({
        data: venc,
        descricao: cf.descricao,
        valor: Number(cf.valor_estimado),
        tipo: cf.tipo === 'receita' ? 'credito' : 'debito',
        origem: 'conta_fixa',
      })
    }

    // Ocorrências de recorrentes ativos (mesma varredura dia a dia da projeção)
    for (const r of recorrentes) {
      if (!r.ativo || r.financeiro_id !== c.financeiro_id) continue
      if (r.conta_id && r.conta_id !== c.id) continue
      let cursor = hoje
      while (cursor <= fim) {
        if (recorrenteOcorreEm(cursor, r.dia_mes, r.data_inicial, r.total_parcelas)) {
          const duplicado = lancamentos.some(
            (l) => l.conta_id === c.id && l.descricao === r.descricao && l.data === cursor,
          )
          if (!duplicado) {
            const parcelado = !!r.total_parcelas && r.total_parcelas > 0
            eventos.push({
              data: cursor,
              descricao: parcelado
                ? `${r.descricao} (${numeroParcela(cursor, r.data_inicial)}/${r.total_parcelas})`
                : r.descricao,
              valor: Number(r.valor),
              tipo: r.tipo,
              origem: 'recorrente',
            })
          }
        }
        cursor = addDays(cursor, 1)
      }
    }

    eventos.sort((a, b) => a.data.localeCompare(b.data))

    // Menor saldo diário dentro da janela (pior caso)
    let corrente = saldo
    let menor = saldo
    for (const e of eventos) {
      corrente += e.tipo === 'credito' ? e.valor : -e.valor
      if (corrente < menor) menor = corrente
    }

    return { conta: c, saldoHoje: saldo, saldoProjetado7Dias: menor, eventos }
  })
}

function filtrar(cf: ContaFixa, c: ContaBancaria): boolean {
  return cf.financeiro_id === c.financeiro_id
}

/**
 * Alertas de saldo baixo: para cada conta COM limite_alerta, verifica se o saldo
 * hoje ou o projetado na janela cruza o limite (ou o zero). Opt-in: sem limite,
 * nenhum alerta.
 */
export function calcularAlertasSaldo(projecoes: ContaProjetada[]): AlertaConta[] {
  const hoje = getTodayISODate()
  const alertas: AlertaConta[] = []
  for (const p of projecoes) {
    const limite = p.conta.limite_alerta != null ? Number(p.conta.limite_alerta) : null
    if (limite === null || !Number.isFinite(limite)) continue

    // 1º cruzamento: saldo de hoje já abaixo, ou ao longo da janela
    if (p.saldoHoje < 0 || p.saldoHoje < limite) {
      alertas.push({
        conta: p.conta,
        nomeConta: nomeConta(p.conta),
        limite,
        saldoHoje: p.saldoHoje,
        saldoProjetado: p.saldoHoje,
        dataCruzamento: hoje,
        abaixoZero: p.saldoHoje < 0,
        evento: null,
        jaAbaixo: true,
      })
      continue
    }

    let corrente = p.saldoHoje
    let cruzou: {
      data: string
      saldo: number
      ev: EventoProjetadoConta | null
      zero: boolean
    } | null = null
    for (const e of p.eventos) {
      corrente += e.tipo === 'credito' ? e.valor : -e.valor
      if (corrente < 0) {
        cruzou = { data: e.data, saldo: corrente, ev: e, zero: true }
        break
      }
      if (corrente < limite) {
        cruzou = { data: e.data, saldo: corrente, ev: e, zero: false }
        break
      }
    }
    if (!cruzou) continue

    alertas.push({
      conta: p.conta,
      nomeConta: nomeConta(p.conta),
      limite,
      saldoHoje: p.saldoHoje,
      saldoProjetado: cruzou.saldo,
      dataCruzamento: cruzou.data,
      abaixoZero: cruzou.zero,
      evento: cruzou.ev,
      jaAbaixo: false,
    })
  }
  return alertas
}

// —— Textos (pt-BR) ——

export function textoEvento(e: EventoProjetadoConta): string {
  const sinal = e.tipo === 'credito' ? '+' : '-'
  return `${e.descricao} ${sinal} ${formatCurrency(e.valor)} em ${formatDateBR(e.data)}`
}

export function textoAlerta(a: AlertaConta): string {
  if (a.jaAbaixo) {
    return `Saldo atual de ${formatCurrency(a.saldoHoje)} já está abaixo do limite de ${formatCurrency(a.limite)}`
  }
  return `Saldo projetado de ${formatCurrency(a.saldoProjetado)} em ${formatDateBR(a.dataCruzamento)}${
    a.evento ? ` — ${textoEvento(a.evento)}` : ''
  }`
}
