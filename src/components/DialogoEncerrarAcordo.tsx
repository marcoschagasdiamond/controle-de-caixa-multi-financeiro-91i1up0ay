import { useEffect, useState } from 'react'
import { useToast } from '@/hooks/use-toast'
import { FinanceiroService } from '@/services/financeiro'
import { RecebivelSemData } from '@/types/financeiro'
import { formatCurrency } from '@/lib/formatters'
import { infoParcelasPagar } from '@/lib/parcelasPagar'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Ban, Loader2 } from 'lucide-react'

interface Props {
  contrato: RecebivelSemData | null
  onClose: () => void
  onEncerrado: () => void
}

// "Encerrar por acordo" de um CONTRATO A PAGAR: marca o contrato com
// status = 'encerrado_por_acordo' SEM lançar todas as parcelas — o restante
// das parcelas deixa de ser devido (ex.: condição de extinção cumprida ou
// acordo entre as partes). O histórico e o que já foi pago permanecem.
export function DialogoEncerrarAcordo({ contrato, onClose, onEncerrado }: Props) {
  const { toast } = useToast()
  const [motivo, setMotivo] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    setMotivo('')
    setSalvando(false)
  }, [contrato?.id])

  if (!contrato) return null
  const r = contrato
  const info = infoParcelasPagar(r)

  const handleConfirmar = async () => {
    try {
      setSalvando(true)
      await FinanceiroService.updateRecebivelSemData(r.id, {
        status: 'encerrado_por_acordo',
        encerrado_em: new Date().toISOString(),
        encerrado_motivo: motivo.trim() || null,
      })
      toast({
        title: 'Contrato encerrado por acordo',
        description: `${r.descricao} — ${info.pendentes} parcela(s) deixaram de ser devidas; ${info.pagas}/${info.total} já pagas permanecem no histórico.`,
      })
      onEncerrado()
      onClose()
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao encerrar contrato',
        description: err.message,
      })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-[#141A22] border-[#232B36] text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2 text-base">
            <Ban className="w-5 h-5 text-[#FFB020]" aria-hidden="true" />
            Encerrar por acordo
          </DialogTitle>
          <DialogDescription className="text-gray-400 text-xs">
            {r.descricao}
            {r.contratante ? ` — ${r.contratante}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-md border border-[#FFB020]/40 bg-[#FFB020]/10 p-3 text-xs text-gray-200 space-y-1">
            <p>
              Contrato de <b className="text-white">{formatCurrency(Number(r.valor_total))}</b> em{' '}
              {info.total} {info.total > 1 ? 'parcelas' : 'pagamento único'} — {info.pagas}/
              {info.total} pagas.
            </p>
            <p className="text-[#FFB020] font-semibold">
              Ao encerrar, as {info.pendentes} parcela(s) pendente(s) deixam de ser devidas, sem
              lançar todas as parcelas. O que já foi pago permanece no histórico.
            </p>
            {r.condicao_extincao && (
              <p className="text-gray-400">
                Condição de extinção registrada: “{r.condicao_extincao}”
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="enc-motivo" className="text-xs text-gray-300 font-semibold">
              Motivo do encerramento (opcional)
            </Label>
            <Textarea
              id="enc-motivo"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex.: Acordo entre as partes — serviço encerrado antecipadamente."
              className="bg-[#0B0F14] border-[#232B36] text-white"
              rows={2}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={salvando}
            className="border-[#232B36] text-gray-300 hover:text-white hover:bg-[#1E2633] cursor-pointer"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleConfirmar}
            disabled={salvando}
            className="bg-[#FFB020] hover:bg-[#E5A000] text-[#0B0F14] font-bold cursor-pointer"
          >
            {salvando ? (
              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden="true" />
            ) : (
              <Ban className="w-4 h-4 mr-1.5" aria-hidden="true" />
            )}
            {salvando ? 'Encerrando…' : 'Encerrar contrato'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
