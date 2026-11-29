// TENDÊNCIA DO SALDO vs. MÊS ANTERIOR — linha pequena nos cartões de saldo
// (Painel e cartões de empresa em Lançamentos): verde/vermelho pela direção,
// neutra quando não há base comparável (mês anterior zerado).

import { TrendingDown, TrendingUp } from 'lucide-react'
import { formatCurrency } from '@/lib/formatters'
import { cn } from '@/lib/utils'

interface TendenciaSaldoProps {
  saldoAtual: number
  saldoMesAnterior: number
  /** Label do mês anterior em minúsculas (ex.: "outubro") */
  nomeMesAnterior: string
  className?: string
}

export function TendenciaSaldo({
  saldoAtual,
  saldoMesAnterior,
  nomeMesAnterior,
  className,
}: TendenciaSaldoProps) {
  const delta = saldoAtual - saldoMesAnterior
  const sobe = delta >= 0
  const semBase = saldoMesAnterior === 0 && saldoAtual === 0

  if (semBase) return null

  return (
    <p
      className={cn(
        'text-[10px] mt-1 flex items-center gap-1 font-medium',
        sobe ? 'text-[#00D68F]' : 'text-[#FF5C5C]',
        className,
      )}
    >
      {sobe ? (
        <TrendingUp className="w-3 h-3" aria-hidden="true" />
      ) : (
        <TrendingDown className="w-3 h-3" aria-hidden="true" />
      )}
      <span>
        {sobe ? '↑' : '↓'} {formatCurrency(Math.abs(delta))} vs. {nomeMesAnterior}
      </span>
    </p>
  )
}
