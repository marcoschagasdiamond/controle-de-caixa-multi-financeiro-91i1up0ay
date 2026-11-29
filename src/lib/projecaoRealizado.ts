// Classificação "projetado vs. realizado" de um lançamento recorrente, mês a mês.
// NÃO existe tabela de parcelas: cada ocorrência é CALCULADA (recorrenteOcorreEm,
// em src/lib/recorrentes.ts) e cruzada com os lançamentos gravados do mesmo
// financeiro, mesmo tipo e valor aproximado, no mesmo mês.
// Regras:
//  ✅ realizada     — existe lançamento REALIZADO do recorrente naquele mês
//  🟡 prevista      — ocorrência prevista para o mês (futuro ou com previsto gravado)
//  🔴 não realizada — o mês já passou e nenhum lançamento foi gerado
import { Lancamento, LancamentoRecorrente } from '@/types/financeiro'
import { recorrenteOcorreEm } from '@/lib/recorrentes'

export type StatusOcorrenciaMes = 'realizada' | 'prevista' | 'nao_realizada'

export const rotuloStatusOcorrencia = (s: StatusOcorrenciaMes): string =>
  s === 'realizada'
    ? 'Realizada — lançamento gravado neste mês'
    : s === 'prevista'
      ? 'Prevista — aguardando lançamento'
      : 'Não realizada — o mês passou sem lançamento'

export const iconeStatusOcorrencia = (s: StatusOcorrenciaMes): string =>
  s === 'realizada' ? '✅' : s === 'prevista' ? '🟡' : '🔴'

// Tolerância de valor: pequenos ajustes/edições de centavos não quebram o vínculo
// entre o lançamento gravado e a ocorrência calculada.
const valorCasado = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.05, Math.abs(b) * 0.05)

// Para cada mês do ano (0..11), o status da ocorrência do recorrente — ou null
// quando o recorrente não tem ocorrência naquele mês (antes do início, pausado
// permanece classificado mas a linha é exibida fora dos totais pela Projeção).
export function classificarMesesRecorrente(
  r: LancamentoRecorrente,
  lancamentos: Lancamento[],
  ano: number,
): (StatusOcorrenciaMes | null)[] {
  const status = Array.from({ length: 12 }, (): StatusOcorrenciaMes | null => null)
  const hojeChave = new Date().toISOString().slice(0, 7)
  const candidatos = lancamentos.filter(
    (l) => l.financeiro_id === r.financeiro_id && l.tipo === r.tipo,
  )
  for (let m = 0; m < 12; m++) {
    const ultimoDia = new Date(ano, m + 1, 0).getDate()
    const dia = Math.min(Math.max(Number(r.dia_mes) || 1, 1), ultimoDia)
    const dataISO = `${ano}-${String(m + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
    if (!recorrenteOcorreEm(dataISO, r.dia_mes, r.data_inicial, r.total_parcelas)) continue
    const mesChave = `${ano}-${String(m + 1).padStart(2, '0')}`
    const doMes = candidatos.filter(
      (l) =>
        l.data.slice(0, 7) === mesChave && valorCasado(Number(l.valor), Math.abs(Number(r.valor))),
    )
    if (doMes.some((l) => l.status === 'realizado')) status[m] = 'realizada'
    else if (doMes.length > 0) status[m] = 'prevista'
    else status[m] = mesChave < hojeChave ? 'nao_realizada' : 'prevista'
  }
  return status
}
