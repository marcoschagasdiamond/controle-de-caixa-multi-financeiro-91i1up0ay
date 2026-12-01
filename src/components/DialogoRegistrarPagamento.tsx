// Diálogo simples de registro de pagamento parcial sobre um lançamento
// PREVISTO (saldo devedor). Não abre o formulário de edição completo: pede
// apenas valor pago e data, grava o pago (realizado) e reduz o previsto.

import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { InputValor, InputData } from '@/components/MaskedInputs'
import { parseValorBR, numeroParaMoedaInput } from '@/lib/masks'
import { registrarPagamentoParcial, pagamentosDaObrigacao } from '@/lib/pagamentoParcial'
import { formatCurrency, formatDateBR, getTodayISODate } from '@/lib/formatters'
import { toast } from '@/hooks/use-toast'
import { Lancamento } from '@/types/financeiro'

interface Props {
  aberto: boolean
  onOpenChange: (aberto: boolean) => void
  previsto: Lancamento | null
  todosLancamentos: Lancamento[]
  onSucesso: () => void
}

export function DialogoRegistrarPagamento({
  aberto,
  onOpenChange,
  previsto,
  todosLancamentos,
  onSucesso,
}: Props) {
  const [valor, setValor] = useState('')
  const [data, setData] = useState(getTodayISODate())
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (aberto && previsto) {
      // InputValor espera moeda BR mascarada (ex.: "760,00")
      setValor(numeroParaMoedaInput(Number(previsto.valor)))
      setData(getTodayISODate())
    }
  }, [aberto, previsto])

  const pagamentos = previsto ? pagamentosDaObrigacao(previsto, todosLancamentos) : []
  const valorPrevisto = previsto ? Number(previsto.valor) : 0
  const valorInformado = valor ? (parseValorBR(valor) ?? 0) : 0
  const quita = valorInformado >= valorPrevisto - 0.005
  const invalido = !previsto || valorInformado <= 0 || valorInformado > valorPrevisto + 0.005

  async function handleSalvar() {
    if (!previsto || invalido || salvando) return
    setSalvando(true)
    try {
      const res = await registrarPagamentoParcial(previsto, valorInformado, data, todosLancamentos)
      toast({
        title: quita ? 'Dívida quitada!' : 'Pagamento registrado',
        description: quita
          ? `${formatCurrency(valorInformado)} pagos em ${formatDateBR(data)}. O saldo previsto saiu das pendências.`
          : `${formatCurrency(valorInformado)} pagos em ${formatDateBR(data)}. Saldo restante: ${formatCurrency(
              res.previsto ? Number(res.previsto.valor) : 0,
            )}.`,
      })
      onOpenChange(false)
      onSucesso()
    } catch (e) {
      toast({
        title: 'Erro ao registrar pagamento',
        description: e instanceof Error ? e.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#141A22] border-[#232B36] text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white">Registrar pagamento</DialogTitle>
          <DialogDescription className="text-gray-400">
            {previsto?.descricao} — saldo previsto de{' '}
            <span className="font-mono text-[#FFB020]">{formatCurrency(valorPrevisto)}</span>
          </DialogDescription>
        </DialogHeader>

        {pagamentos.length > 0 && (
          <div className="rounded-lg border border-[#232B36] bg-[#0B0F14] p-2.5 text-xs text-gray-300">
            <span className="block font-semibold text-gray-400 mb-1">Pagamentos anteriores</span>
            {pagamentos.map((p) => (
              <span key={p.id} className="block font-mono text-[11px]">
                {formatDateBR(p.data)} — {formatCurrency(p.valor)}
              </span>
            ))}
          </div>
        )}

        <div className="grid gap-4 py-1">
          <div className="grid gap-2">
            <Label htmlFor="pag-valor">Valor pago (R$)</Label>
            <InputValor
              id="pag-valor"
              value={valor}
              onValueChange={setValor}
              placeholder="0,00"
              autoFocus
            />
            {valorInformado > 0 && (
              <span className="text-xs text-gray-400">
                {quita ? (
                  <span className="text-[#00D68F]">
                    Quita o saldo — o previsto sai das pendências.
                  </span>
                ) : (
                  <>
                    Restará previsto:{' '}
                    <span className="font-mono text-[#FFB020]">
                      {formatCurrency(valorPrevisto - valorInformado)}
                    </span>
                  </>
                )}
              </span>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pag-data">Data do pagamento</Label>
            <InputData id="pag-data" value={data} onValueChange={setData} />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633]"
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSalvar}
            disabled={salvando || invalido}
            className="bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-bold"
          >
            {salvando ? 'Salvando…' : 'Registrar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
