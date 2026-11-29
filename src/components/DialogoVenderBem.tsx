// =====================================================================
// Patrimônio — diálogo "Vender bem" (fluxo de baixa automática).
// Entrada composta: dinheiro (com conta bancária de destino, mesma
// empresa do bem — trava do serviço) + produto de menor valor (troca,
// opcionalmente cadastrado como novo bem). A soma dinheiro + troca tem
// que bater com o valor total da venda. Mostra o resultado (ganho/perda)
// calculado sobre o valor contábil na data da venda, antes de confirmar.
// Máscaras do projeto (InputValor/InputData) e gravação com parseValorBR.
// =====================================================================
import { useEffect, useMemo, useState } from 'react'
import { toast } from '@/hooks/use-toast'

import {
  PatrimonioService,
  venderBem,
  garantirCategoriasVenda,
  type CategoriasVenda,
} from '@/services/patrimonio'
import { FinanceiroService } from '@/services/financeiro'
import { depreciacaoDoBem, vendaDoBem, rotuloTipoBem, TIPOS_BEM } from '@/lib/patrimonio'
import type { PatrimonioBem, Financeiro, ContaBancaria, PlanoConta } from '@/types/financeiro'
import { formatCurrency, formatDateBR, getTodayISODate } from '@/lib/formatters'
import { parseValorBR, numeroParaMoedaInput } from '@/lib/masks'
import { InputValor, InputData } from '@/components/MaskedInputs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2, Banknote, Package, ArrowLeftRight } from 'lucide-react'

interface Props {
  bem: PatrimonioBem
  open: boolean
  onOpenChange: (o: boolean) => void
  financeiros: Financeiro[]
  contas: ContaBancaria[]
  onVendido: (bemAtualizado: PatrimonioBem, trocaBem: PatrimonioBem | null) => void
}

export default function DialogoVenderBem({
  bem,
  open,
  onOpenChange,
  financeiros,
  contas,
  onVendido,
}: Props) {
  const [valorTotal, setValorTotal] = useState('')
  const [dataVenda, setDataVenda] = useState(getTodayISODate())
  const [dinheiro, setDinheiro] = useState('')
  const [contaId, setContaId] = useState<string>('')
  const [trocaValor, setTrocaValor] = useState('')
  const [trocaDescricao, setTrocaDescricao] = useState('')
  const [trocaCadastrar, setTrocaCadastrar] = useState(false)
  const [trocaTipo, setTrocaTipo] = useState<PatrimonioBem['tipo']>('outro')
  const [comprador, setComprador] = useState('')
  const [categorias, setCategorias] = useState<CategoriasVenda | null>(null)
  // Plano de contas completo (GLOBAL) para os selects de categoria do diálogo.
  const [plano, setPlano] = useState<PlanoConta[]>([])
  const [salvando, setSalvando] = useState(false)

  const dep = useMemo(() => depreciacaoDoBem(bem, dataVenda || undefined), [bem, dataVenda])
  const resumo = useMemo(
    () => vendaDoBem(bem, dataVenda, parseValorBR(valorTotal)),
    [bem, dataVenda, valorTotal],
  )

  // Reset do formulário a cada abertura
  useEffect(() => {
    if (!open) return
    setValorTotal('')
    setDataVenda(getTodayISODate())
    setDinheiro('')
    setContaId('')
    setTrocaValor('')
    setTrocaDescricao('')
    setTrocaCadastrar(false)
    setTrocaTipo('outro')
    setComprador('')
  }, [open, bem.id])

  // Categorias padrão (procura/cria globais "Venda de bens", "Ganho/Perda…")
  // + plano de contas para os selects (categorias selecionáveis pelo usuário).
  useEffect(() => {
    if (!open || categorias) return
    let vivo = true
    garantirCategoriasVenda()
      .then((c) => {
        if (!vivo) return
        setCategorias(c)
        return FinanceiroService.getPlanoContas()
      })
      .then((p) => {
        if (vivo && p) setPlano(p)
      })
      .catch(() => vivo && setCategorias({ recebimento: null, ganho: null, perda: null }))
    return () => {
      vivo = false
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const contasDoFinanceiro = contas.filter((c) => c.financeiro_id === bem.financeiro_id && c.ativo)

  const nTotal = parseValorBR(valorTotal)
  const nDinheiro = parseValorBR(dinheiro)
  const nTroca = parseValorBR(trocaValor)
  const somaEntrada =
    (Number.isFinite(nDinheiro) ? nDinheiro : 0) + (Number.isFinite(nTroca) ? nTroca : 0)
  const diferenca = somaEntrada - (Number.isFinite(nTotal) ? nTotal : 0)
  const somaBate = Math.abs(diferenca) < 0.009

  const podeSalvar =
    Number.isFinite(nTotal) && nTotal > 0 && somaBate && (nDinheiro <= 0 || !!contaId) && !salvando

  const confirmar = async () => {
    try {
      setSalvando(true)
      const r = await venderBem({
        bem,
        dataVenda,
        valorTotal: nTotal,
        valorDinheiro: nDinheiro || 0,
        contaId: contaId || null,
        valorTroca: nTroca || 0,
        trocaDescricao,
        trocaCadastrar: trocaCadastrar && nTroca > 0,
        trocaTipo,
        comprador,
        categorias: categorias || undefined,
      })
      onVendido(r.bem, r.trocaBem)
      toast({
        title:
          r.resultado > 0
            ? `Venda registrada — ganho de ${formatCurrency(r.resultado)}`
            : r.resultado < 0
              ? `Venda registrada — perda de ${formatCurrency(Math.abs(r.resultado))}`
              : 'Venda registrada — sem ganho/perda',
        description: `${r.lancamentos.length} lançamento(s) criado(s) em ${formatDateBR(dataVenda)}.`,
      })
      onOpenChange(false)
    } catch (e) {
      toast({
        title: 'Erro ao vender bem',
        description: String(e?.message || e),
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#141A22] border-[#2A3441] text-white max-w-xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-[#00D68F]" /> Vender bem — {bem.nome}
          </DialogTitle>
          <DialogDescription className="text-gray-400">
            Entrada composta: dinheiro + produto de menor valor (troca). A soma precisa bater com o
            valor total. Os lançamentos de recebimento e o ganho/perda são gerados automaticamente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Valor contábil na data */}
          <div className="rounded-lg border border-[#232B36] bg-[#0B0F14] p-3 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-gray-400">Valor de aquisição</span>
              <span className="text-gray-200 font-mono">
                {formatCurrency(Number(bem.valor_aquisicao) || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Depreciação até {formatDateBR(dataVenda)}</span>
              <span className="text-[#FF5C5C] font-mono">
                −{formatCurrency(dep.depreciaoAcumulada)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#232B36] pt-1">
              <span className="text-gray-300 font-medium">Valor contábil na data da venda</span>
              <span className="text-[#00D68F] font-mono font-semibold">
                {formatCurrency(resumo.contabilNaData)}
              </span>
            </div>
          </div>

          {/* Valor total + data */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="venda-total" className="text-xs text-gray-400">
                Valor total da venda (R$) <span className="text-[#FF5C5C]">*</span>
              </Label>
              <InputValor
                id="venda-total"
                value={valorTotal}
                onValueChange={setValorTotal}
                placeholder="0,00"
                className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="venda-data" className="text-xs text-gray-400">
                Data da venda <span className="text-[#FF5C5C]">*</span>
              </Label>
              <InputData
                id="venda-data"
                value={dataVenda}
                onValueChange={setDataVenda}
                className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
              />
            </div>
          </div>

          {/* Forma de recebimento composta */}
          <div className="rounded-lg border border-[#232B36] bg-[#0B0F14] p-3 space-y-3">
            <p className="text-xs font-semibold text-gray-300 uppercase tracking-wider">
              Forma de recebimento (composta)
            </p>

            {/* Dinheiro */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label
                  htmlFor="venda-dinheiro"
                  className="text-xs text-gray-400 flex items-center gap-1.5"
                >
                  <Banknote className="w-3.5 h-3.5 text-[#00D68F]" /> Recebido em dinheiro (R$)
                </Label>
                <InputValor
                  id="venda-dinheiro"
                  value={dinheiro}
                  onValueChange={setDinheiro}
                  placeholder="0,00"
                  className="bg-[#141A22] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="venda-conta" className="text-xs text-gray-400">
                  Conta de destino {nDinheiro > 0 ? <span className="text-[#FF5C5C]">*</span> : ''}
                </Label>
                <Select value={contaId} onValueChange={setContaId}>
                  <SelectTrigger
                    id="venda-conta"
                    className="bg-[#141A22] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                  >
                    <SelectValue
                      placeholder={
                        contasDoFinanceiro.length === 0 ? 'Nenhuma conta da empresa' : 'Selecione'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141A22] border-[#2A3441]">
                    <SelectItem value="sem-conta">Sem conta (não conciliar)</SelectItem>
                    {contasDoFinanceiro.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.banco} · {c.conta}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Troca */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label
                  htmlFor="venda-troca"
                  className="text-xs text-gray-400 flex items-center gap-1.5"
                >
                  <Package className="w-3.5 h-3.5 text-gray-400" /> Recebido em produto/troca (R$)
                </Label>
                <InputValor
                  id="venda-troca"
                  value={trocaValor}
                  onValueChange={setTrocaValor}
                  placeholder="0,00"
                  className="bg-[#141A22] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="venda-troca-desc" className="text-xs text-gray-400">
                  Descrição da troca
                </Label>
                <Input
                  id="venda-troca-desc"
                  value={trocaDescricao}
                  onChange={(e) => setTrocaDescricao(e.target.value)}
                  placeholder="Ex.: Moto Honda Biz 2019"
                  autoComplete="off"
                  className="bg-[#141A22] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
                />
              </div>
            </div>

            {/* Cadastrar troca como novo bem */}
            {nTroca > 0 && (
              <div className="rounded-lg border border-[#2A3441] p-3 space-y-3 bg-[#141A22]">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="venda-troca-cad" className="text-xs text-gray-300 cursor-pointer">
                    Cadastrar a troca como novo bem no patrimônio
                  </Label>
                  <Switch
                    id="venda-troca-cad"
                    checked={trocaCadastrar}
                    onCheckedChange={setTrocaCadastrar}
                  />
                </div>
                {trocaCadastrar && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs text-gray-400">Tipo do novo bem</Label>
                      <Select
                        value={trocaTipo}
                        onValueChange={(v) => setTrocaTipo(v as PatrimonioBem['tipo'])}
                      >
                        <SelectTrigger className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#141A22] border-[#2A3441]">
                          {TIPOS_BEM.map((t) => (
                            <SelectItem key={t} value={t}>
                              {rotuloTipoBem(t)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-end pb-1 text-xs text-gray-500">
                      Valor de aquisição = valor avaliado da troca ({formatCurrency(nTroca)})
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Validação da soma */}
            {Number.isFinite(nTotal) && nTotal > 0 && !somaBate && (
              <p className="text-xs text-[#FF5C5C]">
                Dinheiro + troca = {formatCurrency(somaEntrada)} — falta(m){' '}
                {formatCurrency(Math.abs(diferenca))} para bater com o total.
              </p>
            )}
          </div>

          {/* Comprador + resultado previsto */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="venda-comprador" className="text-xs text-gray-400">
                Comprador / recebedor (contraparte)
              </Label>
              <Input
                id="venda-comprador"
                value={comprador}
                onChange={(e) => setComprador(e.target.value)}
                placeholder={`Padrão: ${bem.nome}`}
                autoComplete="off"
                className="bg-[#0B0F14] border-[#2A3441] text-white focus-visible:ring-[#00D68F]/25"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-gray-400">Resultado previsto</Label>
              <div className="flex items-center gap-2">
                {resumo.ganho > 0 ? (
                  <Badge className="bg-[#00D68F]/15 text-[#00D68F] border border-[#00D68F]/30">
                    GANHO {formatCurrency(resumo.ganho)}
                  </Badge>
                ) : resumo.ganho < 0 ? (
                  <Badge className="bg-[#FF5C5C]/15 text-[#FF5C5C] border border-[#FF5C5C]/30">
                    PERDA {formatCurrency(Math.abs(resumo.ganho))}
                  </Badge>
                ) : (
                  <Badge className="bg-gray-500/15 text-gray-400 border border-gray-500/30">
                    SEM GANHO/PERDA
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Categorias (selecionáveis; padrão criado automaticamente) */}
          {categorias && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-gray-400">Cat. recebimento</Label>
                <Select
                  value={categorias.recebimento?.id || ''}
                  onValueChange={(v) =>
                    setCategorias((c) => (c ? { ...c, recebimento: categoriaPorId(plano, v) } : c))
                  }
                >
                  <SelectTrigger className="bg-[#0B0F14] border-[#2A3441] text-white text-xs focus-visible:ring-[#00D68F]/25">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141A22] border-[#2A3441]">
                    <SelectItem value="sem-recebimento" className="text-gray-400">
                      Nenhuma
                    </SelectItem>
                    {plano
                      .filter((p) => p.tipo === 'receita')
                      .map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.codigo ? `${p.codigo} · ` : ''}
                          {p.descricao}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-gray-400">Cat. ganho</Label>
                <Select
                  value={categorias.ganho?.id || ''}
                  onValueChange={(v) =>
                    setCategorias((c) => (c ? { ...c, ganho: categoriaPorId(plano, v) } : c))
                  }
                >
                  <SelectTrigger className="bg-[#0B0F14] border-[#2A3441] text-white text-xs focus-visible:ring-[#00D68F]/25">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141A22] border-[#2A3441]">
                    <SelectItem value="sem-ganho" className="text-gray-400">
                      Nenhuma
                    </SelectItem>
                    {plano
                      .filter((p) => p.tipo === 'receita')
                      .map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.codigo ? `${p.codigo} · ` : ''}
                          {p.descricao}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-gray-400">Cat. perda</Label>
                <Select
                  value={categorias.perda?.id || ''}
                  onValueChange={(v) =>
                    setCategorias((c) => (c ? { ...c, perda: categoriaPorId(plano, v) } : c))
                  }
                >
                  <SelectTrigger className="bg-[#0B0F14] border-[#2A3441] text-white text-xs focus-visible:ring-[#00D68F]/25">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141A22] border-[#2A3441]">
                    <SelectItem value="sem-perda" className="text-gray-400">
                      Nenhuma
                    </SelectItem>
                    {plano
                      .filter((p) => p.tipo === 'despesa')
                      .map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.codigo ? `${p.codigo} · ` : ''}
                          {p.descricao}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-[#2A3441] text-gray-300 hover:text-white cursor-pointer"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={!podeSalvar}
            onClick={confirmar}
            className="bg-[#00D68F] hover:bg-[#00C080] text-[#0B0F14] font-semibold cursor-pointer"
          >
            {salvando ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
            Vender e gerar lançamentos
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Procura uma categoria do plano pelo id (seleção nos selects do diálogo).
function categoriaPorId(plano: PlanoConta[], id: string): PlanoConta | null {
  return plano.find((p) => p.id === id) || null
}
