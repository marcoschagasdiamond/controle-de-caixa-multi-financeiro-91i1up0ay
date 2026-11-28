import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Financeiro, Lancamento } from '@/types/financeiro'
import { formatCurrency, formatDateBR, getTodayISODate } from '@/lib/formatters'
import { diasEntre } from '@/lib/vencimento'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CheckCircle2, Clock, FileText } from 'lucide-react'

interface ContasPendentesProps {
  lancamentos: Lancamento[]
  financeiros: Financeiro[]
  financeiroIdSelecionado: string
}

interface ItemConta {
  lancamento: Lancamento
  nomeFinanceiro: string
  vencimento: string
  /** dias até o vencimento; negativo = já venceu */
  faltam: number
}

/** Vencimento exibido: data_vencimento quando existir; senão a data do lançamento. */
export const vencimentoDe = (l: Lancamento) => l.data_vencimento || l.data

/**
 * Tabela "Contas a Pagar e a Receber" do Painel — SOMENTE LEITURA.
 * O status pago/recebido muda APENAS na página de Lançamentos (badge clicável);
 * aqui só se reflete o que muda lá (o Painel recarrega ao ganhar foco).
 * Previstos primeiro, ordenados por vencimento mais próximo, vencidos no topo
 * em vermelho; realizados recentes (últimos 60 dias) aparecem depois com o
 * badge verde de Pago/Recebido.
 */
export function ContasPendentes({
  lancamentos,
  financeiros,
  financeiroIdSelecionado,
}: ContasPendentesProps) {
  const navigate = useNavigate()
  const hoje = getTodayISODate()

  const nomeFinanceiros = useMemo(
    () => new Map(financeiros.map((f) => [f.id, f.nome])),
    [financeiros],
  )

  const itens = useMemo<ItemConta[]>(() => {
    // Defesa extra além do RLS: só financeiros que o usuário pode acessar
    const visiveis = lancamentos
      .filter((l) => nomeFinanceiros.has(l.financeiro_id))
      .filter(
        (l) => financeiroIdSelecionado === 'todos' || l.financeiro_id === financeiroIdSelecionado,
      )

    const previstos = visiveis
      .filter((l) => l.status === 'previsto')
      .map((l) => ({
        lancamento: l,
        nomeFinanceiro: nomeFinanceiros.get(l.financeiro_id) || '',
        vencimento: vencimentoDe(l),
        faltam: diasEntre(hoje, vencimentoDe(l)),
      }))
    // Vencidos primeiro (mais antigos no topo), depois os futuros pelo mais próximo
    previstos.sort((a, b) => a.vencimento.localeCompare(b.vencimento))

    // Realizados recentes (data de pagamento nos últimos 60 dias), mais recentes primeiro
    const limite = new Date(hoje)
    limite.setDate(limite.getDate() - 60)
    const limiteISO = `${limite.getFullYear()}-${String(limite.getMonth() + 1).padStart(2, '0')}-${String(limite.getDate()).padStart(2, '0')}`
    const realizados = visiveis
      .filter((l) => l.status === 'realizado' && l.data >= limiteISO)
      .map((l) => ({
        lancamento: l,
        nomeFinanceiro: nomeFinanceiros.get(l.financeiro_id) || '',
        vencimento: vencimentoDe(l),
        faltam: diasEntre(hoje, vencimentoDe(l)),
      }))
    realizados.sort((a, b) => b.lancamento.data.localeCompare(a.lancamento.data))

    return [...previstos, ...realizados]
  }, [lancamentos, nomeFinanceiros, financeiroIdSelecionado, hoje])

  const totalPagar = itens
    .filter((i) => i.lancamento.tipo === 'debito' && i.lancamento.status === 'previsto')
    .reduce((acc, i) => acc + Number(i.lancamento.valor), 0)
  const totalReceber = itens
    .filter((i) => i.lancamento.tipo === 'credito' && i.lancamento.status === 'previsto')
    .reduce((acc, i) => acc + Number(i.lancamento.valor), 0)

  const abrirLancamento = (l: Lancamento) =>
    navigate('/lancamentos', { state: { editarLancamentoId: l.id } })

  return (
    <Card className="bg-[#141A22] border-[#232B36] text-white shadow-xl">
      <CardHeader className="pb-3 border-b border-[#232B36] flex flex-row items-center justify-between">
        <CardTitle className="text-base font-bold text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-[#00D68F]" />
          Contas a Pagar e a Receber
        </CardTitle>
        <span className="text-xs text-gray-400 font-mono text-right">
          A pagar <span className="text-[#FF5C5C] font-bold">{formatCurrency(totalPagar)}</span>
          {' · '}
          A receber <span className="text-[#00D68F] font-bold">{formatCurrency(totalReceber)}</span>
        </span>
      </CardHeader>
      <CardContent className="p-0">
        {itens.length === 0 ? (
          <p className="p-8 text-center text-xs text-gray-500">Nenhuma conta prevista pendente.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <caption className="sr-only">
                Lançamentos a pagar e a receber, ordenados por vencimento — somente leitura; o
                status muda na página de Lançamentos
              </caption>
              <thead>
                <tr className="border-b border-[#232B36] text-left text-[10px] uppercase text-gray-500">
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Vencimento
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Descrição
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Valor
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {itens.map(({ lancamento: l, nomeFinanceiro, vencimento, faltam }) => {
                  const vencido = faltam < 0 && l.status === 'previsto'
                  const realizado = l.status === 'realizado'
                  return (
                    <tr
                      key={l.id}
                      className={`border-b border-[#232B36]/60 ${
                        vencido ? 'bg-[#FF5C5C]/10 text-[#FF5C5C]' : 'text-gray-300'
                      }`}
                    >
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className={vencido ? 'text-[#FF5C5C] font-semibold' : ''}>
                          {formatDateBR(vencimento)}
                        </span>
                        <span
                          className={`block text-[10px] ${
                            vencido ? 'text-[#FF5C5C]' : 'text-gray-500'
                          }`}
                        >
                          {realizado
                            ? `realizado em ${formatDateBR(l.data)}`
                            : vencido
                              ? faltam === -1
                                ? 'venceu há 1 dia'
                                : `venceu há ${-faltam} dias`
                              : faltam === 0
                                ? 'vence hoje'
                                : `vence em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}`}
                        </span>
                      </td>
                      <td className="px-3 py-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => abrirLancamento(l)}
                          aria-label={`Abrir lançamento ${l.descricao || 'sem descrição'}`}
                          className="text-left font-semibold text-white hover:text-[#00D68F] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D68F] rounded-sm max-w-full truncate block cursor-pointer"
                        >
                          {l.descricao || 'Sem descrição'}
                        </button>
                        {financeiroIdSelecionado === 'todos' && nomeFinanceiro && (
                          <span className="block text-[10px] text-gray-500 truncate">
                            {nomeFinanceiro}
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-3 py-2 whitespace-nowrap font-mono font-bold ${
                          l.tipo === 'credito' ? 'text-[#00D68F]' : 'text-white'
                        }`}
                      >
                        {l.tipo === 'credito' ? '+' : '-'} {formatCurrency(Number(l.valor))}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {realizado ? (
                          <Badge
                            aria-label={l.tipo === 'credito' ? 'Recebido' : 'Pago'}
                            className="inline-flex items-center gap-1 bg-[#00D68F]/10 text-[#00D68F] border border-[#00D68F]/20 text-[10px] font-semibold"
                          >
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {l.tipo === 'credito' ? 'Recebido' : 'Pago'}
                          </Badge>
                        ) : (
                          <Badge
                            aria-label={l.tipo === 'credito' ? 'Não recebido' : 'Não pago'}
                            className="inline-flex items-center gap-1 bg-amber-400/10 text-amber-400 border border-amber-400/20 text-[10px] font-semibold"
                          >
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {l.tipo === 'credito' ? 'Não recebido' : 'Não pago'}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
