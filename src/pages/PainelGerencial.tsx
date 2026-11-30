import { useEffect, useMemo, useState, type ComponentType } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Building2, Calendar } from 'lucide-react'
import FluxoCaixaPage from '@/pages/FluxoCaixa'
import NecessidadeCaixaPage from '@/pages/NecessidadeCaixa'
import BudgetPage from '@/pages/Budget'
import PatrimonioPage from '@/pages/Patrimonio'
import ComparativoAnualPage from '@/pages/ComparativoAnual'
import DREPage from '@/pages/DRE'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { useAcessoFinanceiros } from '@/hooks/use-acesso-financeiros'
import { FinanceiroService } from '@/services/financeiro'
import type { Lancamento, LancamentoRecorrente } from '@/types/financeiro'

// Props de seleção compartilhada: o seletor de financeiro e o de ano ficam no
// TOPO do Painel Gerencial e valem para todas as abas — trocar de aba preserva
// a seleção porque o estado vive aqui no pai. Telas sem um dos conceitos
// (ex.: Necessidade de Caixa não tem seletor de financeiro) simplesmente
// ignoram a prop que não usam.
interface PropsSelecao {
  finSelecionado?: string
  setFinSelecionado?: (v: string) => void
  anoSelecionado?: number
  setAnoSelecionado?: (v: number) => void
}

// Abas internas do Painel Gerencial (deep links via ?tab=)
const ABAS: Array<{ value: string; label: string; Componente: ComponentType<PropsSelecao> }> = [
  { value: 'fluxo-caixa', label: 'Fluxo de Caixa', Componente: FluxoCaixaPage },
  { value: 'necessidade-caixa', label: 'Necessidade de Caixa', Componente: NecessidadeCaixaPage },
  { value: 'budget', label: 'Budget', Componente: BudgetPage },
  { value: 'patrimonio', label: 'Patrimônio', Componente: PatrimonioPage },
  { value: 'comparativo-anual', label: 'Comparativo Anual', Componente: ComparativoAnualPage },
  { value: 'dre', label: 'DRE', Componente: DREPage },
]

const ABA_PADRAO = 'fluxo-caixa'

export default function PainelGerencialPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab') ?? ABA_PADRAO
  const abaAtiva = ABAS.some((a) => a.value === tabParam) ? tabParam : ABA_PADRAO

  // SELEÇÃO COMPARTILHADA (topo, vale para as seis abas)
  // Financeiro: mesma fonte de permissões das telas (master vê todos; membro
  // só os liberados). Ano: base atual ±5, estendida por lançamentos e pelas
  // parcelas de recorrentes (mesma regra do DRE, src/lib/recorrentes.ts).
  const { financeiros } = useAcessoFinanceiros()
  const [finId, setFinId] = useState('')
  const [ano, setAno] = useState(new Date().getFullYear())

  // Default do financeiro: o primeiro acessível; se o selecionado deixar de
  // estar acessível, volta para o primeiro.
  useEffect(() => {
    if (financeiros.length > 0 && !financeiros.some((f) => f.id === finId)) {
      setFinId(financeiros[0].id)
    }
  }, [financeiros, finId])

  // Lançamentos e recorrentes servem apenas para ESTENDER a lista de anos
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([])
  const [recorrentes, setRecorrentes] = useState<LancamentoRecorrente[]>([])
  useEffect(() => {
    let ativo = true
    Promise.all([FinanceiroService.getLancamentos(), FinanceiroService.getLancamentosRecorrentes()])
      .then(([lcs, rcs]) => {
        if (ativo) {
          setLancamentos(lcs)
          setRecorrentes(rcs)
        }
      })
      .catch(() => {})
    return () => {
      ativo = false
    }
  }, [])

  const anosDisponiveis = useMemo(() => {
    const anoAtual = new Date().getFullYear()
    let min = anoAtual - 5
    let max = anoAtual + 5
    const expandir = (a: number) => {
      if (Number.isFinite(a) && a > 1900) {
        if (a < min) min = a
        if (a > max) max = a
      }
    }
    for (const l of lancamentos) {
      expandir(Number(l.data?.slice(0, 4)))
    }
    // Anos com ocorrência de recorrentes/parcelas (um parcelamento pode
    // terminar em ano sem lançamentos)
    for (const r of recorrentes) {
      expandir(Number(r.data_inicial?.slice(0, 4)))
      if (r.total_parcelas && r.total_parcelas > 0) {
        const aIni = Number(r.data_inicial?.slice(0, 4))
        if (Number.isFinite(aIni) && aIni > 1900) {
          expandir(aIni + Math.floor((r.total_parcelas - 1) / 12))
        }
      }
    }
    const arr: number[] = []
    for (let a = min; a <= max; a++) arr.push(a)
    return arr
  }, [lancamentos, recorrentes])

  const trocarAba = (valor: string) => {
    setSearchParams({ tab: valor }, { replace: true })
  }

  // Enquanto os financeiros carregam, não passa finSelecionado (undefined):
  // cada tela usa o próprio default até a seleção compartilhada existir.
  const selecao: PropsSelecao = {
    finSelecionado: finId || undefined,
    setFinSelecionado: setFinId,
    anoSelecionado: ano,
    setAnoSelecionado: setAno,
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Painel Gerencial</h1>
          <p className="text-sm text-gray-400">
            Fluxo, necessidade de caixa, orçamento, patrimônio, comparativo anual e DRE em um só
            lugar
          </p>
        </div>

        {/* Seletores compartilhados — acima das abas, valem para todas */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#00D68F]" aria-hidden="true" />
            <select
              aria-label="Financeiro do Painel Gerencial"
              value={finId}
              onChange={(e) => setFinId(e.target.value)}
              className="h-9 px-3 rounded-md bg-[#141A22] border border-[#232B36] text-white text-xs font-semibold cursor-pointer"
            >
              {financeiros.map((f) => (
                <option key={f.id} value={f.id} className="bg-[#0B0F14] text-white">
                  {f.nome} ({f.tipo})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#00D68F]" aria-hidden="true" />
            <select
              aria-label="Ano do Painel Gerencial"
              value={ano}
              onChange={(e) => setAno(Number(e.target.value))}
              className="h-9 px-3 rounded-md bg-[#141A22] border border-[#232B36] text-white text-xs font-semibold cursor-pointer"
            >
              {anosDisponiveis.map((a) => (
                <option key={a} value={a} className="bg-[#0B0F14] text-white">
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>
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
            <aba.Componente {...selecao} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
