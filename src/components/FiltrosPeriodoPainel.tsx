// FILTROS DO PAINEL — período customizado (atalhos + datas) e mês de comparação.
// Controles discretos no padrão dos selects do topo (fundo #141A22, borda #232B36).

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { PeriodoISO, PresetPeriodo, presetPeriodo } from '@/lib/periodoPainel'

const PRESETS: Array<{ id: PresetPeriodo; label: string }> = [
  { id: 'este-mes', label: 'Este mês' },
  { id: 'mes-passado', label: 'Mês passado' },
  { id: 'este-ano', label: 'Este ano' },
  { id: 'ultimos-90', label: 'Últimos 90 dias' },
]

const CAMPO =
  'h-9 px-2 rounded-md bg-[#141A22] border border-[#232B36] text-white text-xs font-semibold [color-scheme:dark]'
const ROTULO = 'text-[9px] font-semibold uppercase text-gray-500'

interface FiltrosPeriodoPainelProps {
  periodoCustom: PeriodoISO | null
  onPeriodoCustom: (p: PeriodoISO | null) => void
  compararMes: string | null
  onCompararMes: (mesAno: string | null) => void
}

export function FiltrosPeriodoPainel({
  periodoCustom,
  onPeriodoCustom,
  compararMes,
  onCompararMes,
}: FiltrosPeriodoPainelProps) {
  const [ini, setIni] = useState(periodoCustom?.ini ?? '')
  const [fim, setFim] = useState(periodoCustom?.fim ?? '')

  // Mantém os campos alinhados ao período aplicado (atalhos, limpeza, mês/ano)
  useEffect(() => {
    setIni(periodoCustom?.ini ?? '')
    setFim(periodoCustom?.fim ?? '')
  }, [periodoCustom])

  const invertido = ini !== '' && fim !== '' && ini > fim
  const incompleto = (ini !== '' || fim !== '') && (ini === '' || fim === '')

  const alterarDatas = (novoIni: string, novoFim: string) => {
    setIni(novoIni)
    setFim(novoFim)
    if (novoIni && novoFim && novoIni <= novoFim) {
      onPeriodoCustom({ ini: novoIni, fim: novoFim })
    }
  }

  const aplicarPreset = (id: PresetPeriodo) => {
    const p = presetPeriodo(id, new Date())
    setIni(p.ini)
    setFim(p.fim)
    onPeriodoCustom(p)
  }

  const limpar = () => {
    onPeriodoCustom(null)
    onCompararMes(null)
  }

  return (
    <section
      aria-label="Filtros de período do painel"
      className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end"
    >
      <div role="group" aria-label="Atalhos de período" className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <Button
            key={p.id}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => aplicarPreset(p.id)}
            className="h-8 text-xs border-[#232B36] bg-[#141A22] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
          >
            {p.label}
          </Button>
        ))}
      </div>

      <div className="flex items-end gap-2" role="group" aria-label="Período personalizado">
        <div className="flex flex-col gap-0.5">
          <label htmlFor="periodo-ini-painel" className={ROTULO}>
            De
          </label>
          <input
            id="periodo-ini-painel"
            type="date"
            value={ini}
            autoComplete="off"
            onChange={(e) => alterarDatas(e.target.value, fim)}
            className={CAMPO}
          />
        </div>
        <div className="flex flex-col gap-0.5">
          <label htmlFor="periodo-fim-painel" className={ROTULO}>
            Até
          </label>
          <input
            id="periodo-fim-painel"
            type="date"
            value={fim}
            autoComplete="off"
            onChange={(e) => alterarDatas(ini, e.target.value)}
            className={CAMPO}
          />
        </div>
      </div>

      <div className="flex flex-col gap-0.5">
        <label htmlFor="comparar-mes-painel" className={ROTULO}>
          Comparar com
        </label>
        <input
          id="comparar-mes-painel"
          type="month"
          value={compararMes ?? ''}
          autoComplete="off"
          onChange={(e) => onCompararMes(e.target.value || null)}
          className={CAMPO}
        />
      </div>

      {(periodoCustom || compararMes) && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={limpar}
          className="text-[10px] text-gray-400 hover:text-white h-7 cursor-pointer"
        >
          Limpar filtros
        </Button>
      )}

      {invertido && (
        <p role="alert" className="text-[11px] text-[#FF5C5C]">
          A data inicial deve ser anterior ou igual à final.
        </p>
      )}
      {incompleto && !invertido && (
        <p className="text-[10px] text-gray-500">Preencha as duas datas para aplicar o período.</p>
      )}
    </section>
  )
}
