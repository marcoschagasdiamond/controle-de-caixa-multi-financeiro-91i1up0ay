// Utilitários de período do Painel (datas ISO YYYY-MM-DD, sempre no fuso local).
// Usados pelo filtro de período customizado e pela comparação entre meses.

export interface PeriodoISO {
  ini: string
  fim: string
}

export type PresetPeriodo = 'este-mes' | 'mes-passado' | 'este-ano' | 'ultimos-90'

const pad = (n: number) => String(n).padStart(2, '0')

/** Formata uma Date local como YYYY-MM-DD (sem passar por UTC). */
export function dataISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Período inteiro de um mês (YYYY-MM). */
export function periodoDoMes(mesAno: string): PeriodoISO {
  const [ano, mes] = mesAno.split('-').map(Number)
  const ultimo = new Date(ano, mes, 0).getDate()
  return { ini: `${mesAno}-01`, fim: `${mesAno}-${pad(ultimo)}` }
}

/** Dia anterior a uma data ISO. */
export function diaAnterior(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number)
  return dataISO(new Date(a, m - 1, d - 1))
}

/** Lista de meses (YYYY-MM) que o período toca, em ordem. */
export function mesesDoPeriodo(p: PeriodoISO): string[] {
  const meses: string[] = []
  const [ai, mi] = p.ini.split('-').map(Number)
  const [af, mf] = p.fim.split('-').map(Number)
  let a = ai
  let m = mi
  while (a < af || (a === af && m <= mf)) {
    meses.push(`${a}-${pad(m)}`)
    m++
    if (m > 12) {
      m = 1
      a++
    }
  }
  return meses
}

/** Interseção de dois períodos (o do bloco com o período ativo). */
export function recortarPeriodo(a: PeriodoISO, b: PeriodoISO): PeriodoISO {
  return {
    ini: a.ini > b.ini ? a.ini : b.ini,
    fim: a.fim < b.fim ? a.fim : b.fim,
  }
}

/** Presets rápidos do filtro de período. */
export function presetPeriodo(id: PresetPeriodo, hoje: Date): PeriodoISO {
  const ano = hoje.getFullYear()
  const mes = hoje.getMonth()
  switch (id) {
    case 'este-mes':
      return periodoDoMes(`${ano}-${pad(mes + 1)}`)
    case 'mes-passado': {
      const prev = new Date(ano, mes - 1, 1)
      return periodoDoMes(`${prev.getFullYear()}-${pad(prev.getMonth() + 1)}`)
    }
    case 'este-ano':
      return { ini: `${ano}-01-01`, fim: `${ano}-12-31` }
    case 'ultimos-90': {
      const inicio = new Date(ano, mes, hoje.getDate() - 89)
      return { ini: dataISO(inicio), fim: dataISO(hoje) }
    }
  }
}

/** Soma de entradas (crédito) e saídas (débito) realizadas dentro do período. */
export function somarRealizados<
  L extends { data: string; tipo: string; status: string; valor: number | string },
>(lancamentos: L[], p: PeriodoISO): { entradas: number; saidas: number } {
  let entradas = 0
  let saidas = 0
  for (const l of lancamentos) {
    if (l.status !== 'realizado') continue
    if (l.data < p.ini || l.data > p.fim) continue
    const v = Number(l.valor)
    if (l.tipo === 'credito') entradas += v
    else if (l.tipo === 'debito') saidas += v
  }
  return { entradas, saidas }
}
