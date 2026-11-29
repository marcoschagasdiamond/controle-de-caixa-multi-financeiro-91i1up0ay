// =====================================================================
// Patrimônio — Balanço Patrimonial (aba da tela de Patrimônio).
// Por financeiro selecionável (ou consolidado): Ativo por TIPO de bem
// (Veículos, Imóveis, Equipamentos, Móveis, Outros), cada grupo com
// aquisição / depreciação acumulada / valor contábil, linha de totais e
// Ativo Líquido consolidado. Recorte opcional por data de aquisição.
// Exporta CSV e Imprimir/PDF (fundo branco) no padrão dos relatórios.
// =====================================================================
import { useMemo, useState } from 'react'
import { formatCurrency, formatDateBR, getTodayISODate } from '@/lib/formatters'
import { baixarCSV, valorCSV } from '@/lib/csv'
import { depreciacaoDoBem, rotuloTipoBem, TIPOS_BEM } from '@/lib/patrimonio'
import type { PatrimonioBem, Financeiro } from '@/types/financeiro'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Landmark, Printer, Download } from 'lucide-react'

export interface FiltroBalanco {
  financeiroId: string // '' = todos (consolidado)
  dataCorte: string // '' = sem recorte; bens adquiridos até a data
  incluirVendidos: boolean // false (padrão): somente bens ativos
}

interface GrupoBalanco {
  tipo: (typeof TIPOS_BEM)[number]
  aquisicao: number
  depreciacao: number
  contabil: number
  qtd: number
  qtdVendidos: number
}

const agrupar = (
  bens: PatrimonioBem[],
  dataCorte: string,
  incluirVendidos: boolean,
): GrupoBalanco[] => {
  let escopo = incluirVendidos ? bens : bens.filter((b) => b.status === 'ativo')
  if (dataCorte) escopo = escopo.filter((b) => b.data_aquisicao <= dataCorte)
  return TIPOS_BEM.map((tipo) => {
    const doTipo = escopo.filter((b) => b.tipo === tipo)
    let aquisicao = 0
    let depreciacao = 0
    let contabil = 0
    let qtdVendidos = 0
    for (const b of doTipo) {
      // Vendidos depreciam apenas ATÉ a data da venda (não até hoje).
      const dep = depreciacaoDoBem(
        b,
        b.status === 'vendido' ? b.data_venda || dataCorte || undefined : dataCorte || undefined,
      )
      aquisicao += Number(b.valor_aquisicao) || 0
      depreciacao += dep.depreciaoAcumulada
      contabil += dep.valorContabil
      if (b.status === 'vendido') qtdVendidos += 1
    }
    return { tipo, aquisicao, depreciacao, contabil, qtd: doTipo.length, qtdVendidos }
  }).filter((g) => g.qtd > 0)
}

export default function PatrimonioBalanco({
  bens,
  financeiros,
}: {
  bens: PatrimonioBem[]
  financeiros: Financeiro[]
}) {
  const [financeiroId, setFinanceiroId] = useState<string>('todos')
  const [dataCorte, setDataCorte] = useState<string>('')
  const [incluirVendidos, setIncluirVendidos] = useState<boolean>(false)

  const nomeFinanceiro = (id: string) => financeiros.find((f) => f.id === id)?.nome || '-'

  const escopo = useMemo(
    () => (financeiroId === 'todos' ? bens : bens.filter((b) => b.financeiro_id === financeiroId)),
    [bens, financeiroId],
  )

  const grupos = useMemo(
    () => agrupar(escopo, dataCorte, incluirVendidos),
    [escopo, dataCorte, incluirVendidos],
  )

  const totais = useMemo(
    () =>
      grupos.reduce(
        (acc, g) => ({
          aquisicao: acc.aquisicao + g.aquisicao,
          depreciacao: acc.depreciacao + g.depreciacao,
          contabil: acc.contabil + g.contabil,
          qtd: acc.qtd + g.qtd,
        }),
        { aquisicao: 0, depreciacao: 0, contabil: 0, qtd: 0 },
      ),
    [grupos],
  )

  const handleCSV = () => {
    const linhas: unknown[][] = grupos.map((g) => [
      rotuloTipoBem(g.tipo),
      g.qtd,
      valorCSV(g.aquisicao),
      valorCSV(g.depreciacao),
      valorCSV(g.contabil),
    ])
    linhas.push([
      'TOTAL',
      totais.qtd,
      valorCSV(totais.aquisicao),
      valorCSV(totais.depreciacao),
      valorCSV(totais.contabil),
    ])
    linhas.push(['Ativo Líquido Consolidado', '', '', '', valorCSV(totais.contabil)])
    baixarCSV(
      `balanco-patrimonial-${getTodayISODate()}.csv`,
      [
        'Grupo (Tipo de Bem)',
        'Qtd. Bens',
        'Valor de Aquisição (R$)',
        'Depreciação Acumulada (R$)',
        'Valor Contábil (R$)',
      ],
      linhas,
    )
  }

  const handleImprimir = () => {
    const escopoTxt =
      financeiroId === 'todos' ? 'Consolidado — todas as empresas' : nomeFinanceiro(financeiroId)
    const recorteTxt = dataCorte
      ? `Bens adquiridos até ${formatDateBR(dataCorte)}`
      : 'Sem recorte de período'
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const linhasHtml = grupos
      .map(
        (g) => `<tr>
        <td>${esc(rotuloTipoBem(g.tipo))}</td>
        <td class="num">${g.qtd}</td>
        <td class="num">${formatCurrency(g.aquisicao)}</td>
        <td class="num neg">${formatCurrency(g.depreciacao)}</td>
        <td class="num">${formatCurrency(g.contabil)}</td>
      </tr>`,
      )
      .join('')
    const win = window.open('', '_blank', 'width=1100,height=800')
    if (!win) {
      alert('Bloqueador de pop-up: permita pop-ups para imprimir o balanço.')
      return
    }
    win.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Balanço Patrimonial — ${esc(escopoTxt)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
    color: #1a1a1a; background: #ffffff; margin: 24px; font-size: 12px; }
  h1 { font-size: 18px; margin: 0 0 2px; }
  .filtros { color: #555; font-size: 11px; margin-bottom: 14px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #d8d8d8; padding: 5px 7px; text-align: left;
    vertical-align: top; }
  th { background: #f2f2f2; font-size: 10px; text-transform: uppercase;
    letter-spacing: 0.4px; }
  .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .neg { color: #b3261e; }
  tfoot td { font-weight: 600; background: #f8f8f8; }
  .ativo-liquido td { background: #eef7f2; font-weight: 700; }
  @media print { body { margin: 8mm; } .acoes { display: none; } }
</style>
</head>
<body>
  <h1>Balanço Patrimonial — ${esc(escopoTxt)}</h1>
  <div class="filtros">${esc(recorteTxt)} · Gerado em ${esc(formatDateBR(new Date()))}</div>
  <table>
    <thead>
      <tr>
        <th>Grupo (Tipo de Bem)</th><th class="num">Qtd.</th>
        <th class="num">Aquisição (R$)</th><th class="num">Depreciação Acumulada (R$)</th>
        <th class="num">Valor Contábil (R$)</th>
      </tr>
    </thead>
    <tbody>${linhasHtml || '<tr><td colspan="5">Nenhum bem.</td></tr>'}</tbody>
    <tfoot>
      <tr><td>TOTAL</td><td class="num">${totais.qtd}</td>
        <td class="num">${formatCurrency(totais.aquisicao)}</td>
        <td class="num neg">${formatCurrency(totais.depreciacao)}</td>
        <td class="num">${formatCurrency(totais.contabil)}</td></tr>
      <tr class="ativo-liquido"><td colspan="4">ATIVO LÍQUIDO CONSOLIDADO</td>
        <td class="num">${formatCurrency(totais.contabil)}</td></tr>
    </tfoot>
  </table>
  <p class="acoes" style="margin-top:18px">
    <button onclick="window.print()">Imprimir / Salvar PDF</button>
  </p>
  <script>window.onload = function () { window.print() }</script>
</body>
</html>`)
    win.document.close()
  }

  return (
    <div className="space-y-4">
      <Card className="bg-[#141A22] border-[#232B36] p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-gray-400">Financeiro</Label>
            <Select value={financeiroId} onValueChange={setFinanceiroId}>
              <SelectTrigger className="w-[220px] bg-[#0B0F14] border-[#2A3441] text-white">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent className="bg-[#141A22] border-[#2A3441]">
                <SelectItem value="todos">Consolidado (todas as empresas)</SelectItem>
                {financeiros.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="balanco-corte" className="text-xs text-gray-400">
              Bens adquiridos até (opcional)
            </Label>
            <Input
              id="balanco-corte"
              type="date"
              value={dataCorte}
              onChange={(e) => setDataCorte(e.target.value)}
              className="bg-[#0B0F14] border-[#2A3441] text-white w-[190px] focus-visible:ring-[#00D68F]/25"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="balanco-vendidos" className="text-xs text-gray-400 cursor-pointer">
              Incluir vendidos
            </Label>
            <div className="flex items-center gap-2 h-[38px]">
              <Switch
                id="balanco-vendidos"
                checked={incluirVendidos}
                onCheckedChange={setIncluirVendidos}
              />
              {incluirVendidos && (
                <Badge className="bg-[#FFD166]/15 text-[#FFD166] border border-[#FFD166]/30 text-xs">
                  inclui vendidos
                </Badge>
              )}
            </div>
          </div>
          <div className="flex gap-2 ml-auto">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCSV}
              className="border-[#2A3441] text-gray-300 hover:text-white cursor-pointer"
            >
              <Download className="w-4 h-4 mr-1.5" /> CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleImprimir}
              className="border-[#2A3441] text-gray-300 hover:text-white cursor-pointer"
            >
              <Printer className="w-4 h-4 mr-1.5" /> Imprimir / PDF
            </Button>
          </div>
        </div>
      </Card>

      <Card className="bg-[#141A22] border-[#232B36] overflow-hidden">
        <div className="p-4 flex items-center gap-2 border-b border-[#232B36]">
          <Landmark className="w-5 h-5 text-[#00D68F]" />
          <h2 className="font-semibold text-white">Balanço Patrimonial</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#232B36] text-left text-[11px] uppercase tracking-wider text-gray-400">
                <th className="px-4 py-2.5 font-medium">Grupo (Tipo de Bem)</th>
                <th className="px-4 py-2.5 font-medium text-right">Qtd.</th>
                <th className="px-4 py-2.5 font-medium text-right">Aquisição (R$)</th>
                <th className="px-4 py-2.5 font-medium text-right">Depreciação Acumulada (R$)</th>
                <th className="px-4 py-2.5 font-medium text-right">Valor Contábil (R$)</th>
              </tr>
            </thead>
            <tbody>
              {grupos.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                    Nenhum bem no escopo selecionado.
                  </td>
                </tr>
              )}
              {grupos.map((g) => (
                <tr key={g.tipo} className="border-b border-[#232B36]/60 hover:bg-[#1A222D]/40">
                  <td className="px-4 py-2.5 text-white font-medium">
                    {rotuloTipoBem(g.tipo)}
                    {g.qtdVendidos > 0 && (
                      <span className="ml-2 text-[11px] font-normal text-[#FFD166]">
                        ({g.qtdVendidos} vendido{g.qtdVendidos > 1 ? 's' : ''})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right text-gray-300">{g.qtd}</td>
                  <td className="px-4 py-2.5 text-right text-gray-200">
                    {formatCurrency(g.aquisicao)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-[#FF5C5C]">
                    {formatCurrency(g.depreciacao)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-[#00D68F] font-mono">
                    {formatCurrency(g.contabil)}
                  </td>
                </tr>
              ))}
            </tbody>
            {grupos.length > 0 && (
              <tfoot>
                <tr className="border-t border-[#2A3441] bg-[#0E131A] font-semibold">
                  <td className="px-4 py-3 text-white">TOTAL</td>
                  <td className="px-4 py-3 text-right text-gray-200">{totais.qtd}</td>
                  <td className="px-4 py-3 text-right text-gray-200">
                    {formatCurrency(totais.aquisicao)}
                  </td>
                  <td className="px-4 py-3 text-right text-[#FF5C5C]">
                    {formatCurrency(totais.depreciacao)}
                  </td>
                  <td className="px-4 py-3 text-right text-[#00D68F] font-mono">
                    {formatCurrency(totais.contabil)}
                  </td>
                </tr>
                <tr className="bg-[#00D68F]/10 border-t border-[#00D68F]/30">
                  <td colSpan={4} className="px-4 py-3 text-white font-bold">
                    ATIVO LÍQUIDO CONSOLIDADO
                  </td>
                  <td className="px-4 py-3 text-right text-[#00D68F] font-mono font-bold text-base">
                    {formatCurrency(totais.contabil)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>
    </div>
  )
}
