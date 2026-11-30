import { useSearchParams } from 'react-router-dom'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import FluxoCaixaPage from '@/pages/FluxoCaixa'
import NecessidadeCaixaPage from '@/pages/NecessidadeCaixa'
import BudgetPage from '@/pages/Budget'
import PatrimonioPage from '@/pages/Patrimonio'
import ComparativoAnualPage from '@/pages/ComparativoAnual'
import DREPage from '@/pages/DRE'

// Abas internas do Painel Gerencial (deep links via ?tab=)
const ABAS = [
  { value: 'fluxo-caixa', label: 'Fluxo de Caixa', Componente: FluxoCaixaPage },
  { value: 'necessidade-caixa', label: 'Necessidade de Caixa', Componente: NecessidadeCaixaPage },
  { value: 'budget', label: 'Budget', Componente: BudgetPage },
  { value: 'patrimonio', label: 'Patrimônio', Componente: PatrimonioPage },
  { value: 'comparativo-anual', label: 'Comparativo Anual', Componente: ComparativoAnualPage },
  { value: 'dre', label: 'DRE', Componente: DREPage },
] as const

const ABA_PADRAO = 'fluxo-caixa'

export default function PainelGerencialPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab') ?? ABA_PADRAO
  const abaAtiva = ABAS.some((a) => a.value === tabParam) ? tabParam : ABA_PADRAO

  const trocarAba = (valor: string) => {
    setSearchParams({ tab: valor }, { replace: true })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Painel Gerencial</h1>
        <p className="text-sm text-gray-400">
          Fluxo, necessidade de caixa, orçamento, patrimônio, comparativo anual e DRE em um só lugar
        </p>
      </div>

      <Tabs value={abaAtiva} onValueChange={trocarAba} className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-[#141A22] border border-[#232B36] p-1">
          {ABAS.map((aba) => (
            <TabsTrigger
              key={aba.value}
              value={aba.value}
              className="text-gray-400 data-[state=active]:bg-[#00D68F] data-[state=active]:text-[#0B0F14] font-semibold text-xs px-3 py-1.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#00D68F]"
            >
              {aba.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {ABAS.map((aba) => (
          <TabsContent key={aba.value} value={aba.value} className="mt-6">
            <aba.Componente />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
