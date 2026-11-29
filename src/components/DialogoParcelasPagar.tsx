import { useEffect, useState } from 'react'
import { useToast } from '@/hooks/use-toast'
import { FinanceiroService } from '@/services/financeiro'
import { RecebivelOcorrencia, RecebivelSemData } from '@/types/financeiro'
import { formatCurrency, formatDateBR } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { infoParcelasPagar } from '@/lib/parcelasPagar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Loader2, ListChecks, CheckCircle2, Circle, Ban } from 'lucide-react'

interface Props {
  contrato: RecebivelSemData | null
  ocorrencias: RecebivelOcorrencia[]
  onClose: () => void
  onAtualizado: () => void
}

// Diálogo de parcelas de um CONTRATO A PAGAR: lista as parcelas do acordo e
// permite marcar/desmarcar como pagas (contador parcelas_pagas). Ocorrências
// mensais já convertidas aparecem como pagas e não podem ser desmarcadas aqui.
export function DialogoParcelasPagar({ contrato, ocorrencias, onClose, onAtualizado }: Props) {
  const { toast } = useToast()
  const [salvandoNumero, setSalvandoNumero] = useState<number | null>(null)

  useEffect(() => {
    setSalvandoNumero(null)
  }, [contrato?.id])

  if (!contrato) return null
  const r = contrato
  const info = infoParcelasPagar(r, ocorrencias)
  const encerrado = r.status === 'encerrado_por_acordo'

  // Converte o nº da parcela (1-based) em data: a própria data_prevista do
  // registro para a 1ª, e a ocorrência mensal correspondente para as seguintes.
  const dataDaParcela = (n: number): string | null => {
    if (n === 1) return r.data_prevista || null
    const oc = ocorrencias.find((o) => o.recebivel_pai_id === r.id && o.numero === n)
    return oc?.data_prevista || null
  }

  const marcarParcela = async (numeroAte: number, pagar: boolean) => {
    const novoTotal = pagar ? numeroAte : Math.max(0, numeroAte - 1)
    try {
      setSalvandoNumero(numeroAte)
      await FinanceiroService.updateRecebivelSemData(r.id, { parcelas_pagas: novoTotal })
      toast({
        title: pagar
          ? `Parcela ${numeroAte} marcada como paga`
          : `Parcela ${numeroAte} voltou para pendente`,
        description: `${info.pagas + (pagar ? 1 : -1)}/${info.total} pagas do contrato ${r.descricao}.`,
      })
      onAtualizado()
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao atualizar parcela',
        description: err.message,
      })
    } finally {
      setSalvandoNumero(null)
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-[#141A22] border-[#232B36] text-white max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2 text-base">
            <ListChecks className="w-5 h-5 text-[#FFB020]" aria-hidden="true" />
            Parcelas do contrato a pagar
          </DialogTitle>
          <DialogDescription className="text-gray-400 text-xs">
            {r.descricao}
            {r.contratante ? ` — ${r.contratante}` : ''} · {formatCurrency(Number(r.valor_total))}
            {r.condicao_extincao ? ` · Condição de extinção: ${r.condicao_extincao}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 flex-wrap">
          <Badge
            variant="outline"
            className="text-[10px] font-mono font-bold border-[#FF5C5C]/60 bg-[#FF5C5C]/10 text-[#FF5C5C]"
          >
            {info.pagas}/{info.total} pagas
          </Badge>
          <span className="text-[11px] text-gray-400">
            Pago {formatCurrency(info.valorPago)} de {formatCurrency(Number(r.valor_total))}
            {info.valorPendente > 0 && <> · pendente {formatCurrency(info.valorPendente)}</>}
          </span>
          {encerrado && (
            <Badge
              variant="outline"
              className="text-[10px] font-bold uppercase border-[#FFB020]/60 bg-[#FFB020]/10 text-[#FFB020]"
            >
              <Ban className="w-2.5 h-2.5 mr-1" aria-hidden="true" />
              Encerrado por acordo
            </Badge>
          )}
        </div>

        <div className="max-h-[45dvh] overflow-y-auto divide-y divide-[#232B36] rounded-md border border-[#232B36]">
          {Array.from({ length: info.total }, (_, i) => i + 1).map((n) => {
            const paga = n <= info.pagas
            const viaOcorrencia = ocorrencias.some(
              (o) => o.recebivel_pai_id === r.id && o.numero === n && o.status === 'convertido',
            )
            const data = dataDaParcela(n)
            const travada = paga && (viaOcorrencia || encerrado)
            return (
              <div
                key={n}
                className="px-3 py-2 flex items-center justify-between gap-2 bg-[#0B0F14]/40"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {paga ? (
                    <CheckCircle2
                      className="w-4 h-4 text-[#00D68F] flex-shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle className="w-4 h-4 text-gray-600 flex-shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-gray-200 flex items-center gap-1.5">
                      Parcela {n} de {info.total}
                      {viaOcorrencia && (
                        <Badge
                          variant="outline"
                          className="text-[8px] py-0 px-1 font-mono border-[#2A3441] text-gray-400"
                        >
                          lançada
                        </Badge>
                      )}
                    </div>
                    {data && (
                      <div className="text-[10px] text-gray-500">
                        Prevista: {formatDateBR(data)}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="font-mono text-xs text-gray-300">
                    {formatCurrency(info.valorParcela)}
                  </span>
                  {!travada && (
                    <Button
                      type="button"
                      size="sm"
                      variant={paga ? 'outline' : 'default'}
                      disabled={salvandoNumero !== null}
                      aria-label={
                        paga ? `Desmarcar parcela ${n} como paga` : `Marcar parcela ${n} como paga`
                      }
                      onClick={() => marcarParcela(n, !paga)}
                      className={cn(
                        'text-[11px] font-bold cursor-pointer h-7 px-2.5',
                        paga
                          ? 'border-[#232B36] text-gray-400 hover:text-white hover:bg-[#1E2633]'
                          : 'bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14]',
                      )}
                    >
                      {salvandoNumero === n ? (
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" aria-hidden="true" />
                      ) : paga ? (
                        <Circle className="w-3 h-3 mr-1" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3 mr-1" aria-hidden="true" />
                      )}
                      {paga ? 'Desmarcar' : 'Marcar paga'}
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <p className="text-[10px] text-gray-500">
          Marcar a parcela N grava o contador “pagas até N” no contrato — não lança nada no caixa.
          Para lançar uma parcela com data, use a conversão de ocorrências na lista.
        </p>

        <div className="flex justify-end">
          <Label className="sr-only" htmlFor="fechar-parcelas">
            Fechar
          </Label>
          <Button
            id="fechar-parcelas"
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
          >
            Fechar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
