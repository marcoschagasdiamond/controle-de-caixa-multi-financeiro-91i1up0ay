// Linha de comparação exibida abaixo do valor de um card do Painel ("vs. outubro: ↑ R$ 2.300").
// Mesma linguagem visual do DeltaPct: seta + cor de tendência, sem mudar o card.

import { formatCurrency } from '@/lib/formatters'

interface ComparacaoValorProps {
  /** Diferença: atual − comparado */
  delta: number
  /** Nome do mês/período comparado */
  rotulo: string
  corBoa: string
  corRuim: string
  /** Quando true, aumento é ruim (ex.: saídas) */
  inverteCor?: boolean
}

export function ComparacaoValor({
  delta,
  rotulo,
  corBoa,
  corRuim,
  inverteCor = false,
}: ComparacaoValorProps) {
  const seta = delta > 0 ? '↑' : delta < 0 ? '↓' : '='
  const positivoBom = inverteCor ? delta <= 0 : delta >= 0
  const cor = delta === 0 ? 'text-gray-400' : positivoBom ? corBoa : corRuim
  const absoluto = formatCurrency(Math.abs(delta))

  return (
    <p className={`text-[10px] font-semibold mt-1 ${cor}`}>
      vs. {rotulo}: {seta} {absoluto}
    </p>
  )
}
