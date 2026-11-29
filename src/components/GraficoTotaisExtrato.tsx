// Gráfico de barras "Créditos vs. Débitos" dos TOTAIS DO EXTRATO FILTRADO.
// Sem biblioteca nova: barras horizontais puramente CSS (a página não tem
// recharts instalado; manter dependências como estão). Cores do sistema:
// verde #00D68F para créditos, vermelho #FF5C5C para débitos, fundo #0B0F14.
// Os valores exibidos são EXATAMENTE totaisExtrato (saldos iniciais + créditos
// realizados e débitos realizados já respeitando todos os filtros + busca).
import { formatCurrency } from '@/lib/formatters'
import { TrendingUp, TrendingDown } from 'lucide-react'

interface Props {
  creditos: number
  debitos: number
  /** rótulo curto do contexto do filtro (nome do financeiro ou "Todas as empresas") */
  contexto: string
}

export default function GraficoTotaisExtrato({ creditos, debitos, contexto }: Props) {
  const maior = Math.max(creditos, debitos, 1) // evita divisão por zero com tudo zerado
  const larguraCred = Math.max(creditos > 0 ? 6 : 0, (creditos / maior) * 100)
  const larguraDeb = Math.max(debitos > 0 ? 6 : 0, (debitos / maior) * 100)

  return (
    <div
      className="rounded-xl border border-[#232B36] bg-[#0B0F14] p-4"
      role="img"
      aria-label={`Gráfico de barras dos totais do extrato filtrado: créditos de ${formatCurrency(
        creditos,
      )} e débitos de ${formatCurrency(debitos)} — ${contexto}`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <h4 className="text-[11px] uppercase tracking-wider font-bold text-gray-300 flex items-center gap-1.5">
          <TrendingUp className="w-3.5 h-3.5 text-[#00D68F]" aria-hidden="true" />
          Créditos <span aria-hidden="true">vs.</span> Débitos
          <span className="text-gray-500 font-normal normal-case">— {contexto}</span>
        </h4>
      </div>

      {/* Barra de créditos */}
      <div className="space-y-2.5">
        <div>
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="inline-flex items-center gap-1 text-[#00D68F] font-semibold">
              <TrendingUp className="w-3 h-3" aria-hidden="true" />
              Créditos
            </span>
            <span className="font-mono font-bold text-[#00D68F]">+ {formatCurrency(creditos)}</span>
          </div>
          <div
            className="h-3 rounded-full bg-[#141A22] border border-[#232B36] overflow-hidden"
            role="presentation"
          >
            <div
              className="h-full rounded-full bg-[#00D68F] transition-all duration-500 motion-reduce:transition-none"
              style={{ width: `${larguraCred}%` }}
            />
          </div>
        </div>

        {/* Barra de débitos */}
        <div>
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="inline-flex items-center gap-1 text-[#FF5C5C] font-semibold">
              <TrendingDown className="w-3 h-3" aria-hidden="true" />
              Débitos
            </span>
            <span className="font-mono font-bold text-[#FF5C5C]">− {formatCurrency(debitos)}</span>
          </div>
          <div
            className="h-3 rounded-full bg-[#141A22] border border-[#232B36] overflow-hidden"
            role="presentation"
          >
            <div
              className="h-full rounded-full bg-[#FF5C5C] transition-all duration-500 motion-reduce:transition-none"
              style={{ width: `${larguraDeb}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
