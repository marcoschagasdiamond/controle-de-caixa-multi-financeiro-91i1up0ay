// ALERTA DE SALDO BAIXO — badge de conta que cruza o limite configurado
// (Configurações → Contas → "Limite de Alerta de Saldo") na janela de 7 dias,
// incluindo contas fixas e recorrentes futuras (regra de src/lib/alertasSaldo.ts).
//
// Deriva dos MESMOS estados que a revalidação periódica atualiza (foco + 45s),
// então o alerta acompanha a revalidação sem carregamento paralelo.

import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertTriangle } from 'lucide-react'
import { ContaBancaria, Lancamento, ContaFixa, LancamentoRecorrente } from '@/types/financeiro'
import {
  JANELA_ALERTA_DIAS,
  projetarSaldosPorConta,
  calcularAlertasSaldo,
  textoAlerta,
  AlertaConta,
} from '@/lib/alertasSaldo'

interface AlertaSaldoBaixoProps {
  contas: ContaBancaria[]
  lancamentos: Lancamento[]
  contasFixas: ContaFixa[]
  recorrentes: LancamentoRecorrente[]
  financeiroId: string // 'todos' ou id do financeiro selecionado
  titulo?: string
  /** Para onde navegar ao clicar (padrão: Lançamentos) */
  destino?: string
}

export function AlertaSaldoBaixo({
  contas,
  lancamentos,
  contasFixas,
  recorrentes,
  financeiroId,
  titulo = 'Alerta de saldo baixo',
  destino = '/lancamentos',
}: AlertaSaldoBaixoProps) {
  const navigate = useNavigate()

  const alertas = useMemo(
    () =>
      calcularAlertasSaldo(
        projetarSaldosPorConta(
          contas,
          lancamentos,
          contasFixas,
          recorrentes,
          financeiroId,
          JANELA_ALERTA_DIAS,
        ),
      ),
    [contas, lancamentos, contasFixas, recorrentes, financeiroId],
  )

  if (alertas.length === 0) return null

  const configurar = () => navigate('/configuracoes?tab=financeiros')

  return (
    <Alert role="alert" className="bg-[#141A22] border-[#FF5C5C]/40 text-white">
      <AlertTriangle className="w-4 h-4 text-[#FF5C5C]" aria-hidden="true" />
      <AlertTitle className="text-sm font-bold text-[#FF5C5C]">
        {titulo} — {alertas.length} conta(s) na janela de {JANELA_ALERTA_DIAS} dias
      </AlertTitle>
      <AlertDescription className="text-xs text-gray-300 mt-1 space-y-1.5">
        {alertas.map((a) => (
          <ItemAlerta key={a.conta.id} alerta={a} destino={destino} configurar={configurar} />
        ))}
        <button
          type="button"
          onClick={configurar}
          className="text-[11px] text-gray-400 hover:text-white underline cursor-pointer block"
        >
          Configurar limites de alerta por conta
        </button>
      </AlertDescription>
    </Alert>
  )
}

function ItemAlerta({
  alerta,
  destino,
  configurar,
}: {
  alerta: AlertaConta
  destino: string
  configurar: () => void
}) {
  const navigate = useNavigate()
  const clicavel = !!alerta.evento // só há "onde clicar" quando há evento específico

  const acao = () => {
    if (clicavel) {
      navigate(destino, {
        state: {
          editarLancamentoId: alerta.evento!.origem === 'lancamento' ? undefined : undefined,
        },
      })
    }
  }

  return (
    <div className="flex items-start gap-2">
      <span
        className={`mt-0.5 w-2 h-2 rounded-full shrink-0 ${
          alerta.abaixoZero ? 'bg-[#FF5C5C]' : 'bg-amber-400'
        }`}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className="text-xs font-semibold text-white">
          {alerta.nomeConta}
          {alerta.abaixoZero ? ' — saldo NEGATIVO previsto' : ' — abaixo do limite'}
        </p>
        <p className="text-[11px] text-gray-400">{textoAlerta(alerta)}</p>
      </div>
      {clicavel && (
        <button
          type="button"
          onClick={acao}
          className="ml-auto shrink-0 text-[11px] text-[#00D68F] hover:underline cursor-pointer"
          aria-label={`Abrir o evento de ${alerta.nomeConta} em Lançamentos`}
        >
          Ver evento
        </button>
      )}
    </div>
  )
}
