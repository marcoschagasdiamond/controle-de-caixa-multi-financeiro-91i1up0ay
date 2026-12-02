// =====================================================================
// Máscaras de ENTRADA (só entrada — exibição em listas continua usando
// formatCurrency/formatDateBR de formatters.ts). Toda máscara trabalha
// sobre "dígitos", o que resolve de uma vez: digitar 123456, colar
// "1.234,56" ou colar "1234.56" (Excel/banco) produzem o mesmo resultado.
// O valor interno persistido continua numérico/textual ISO — nada muda
// no banco.
// =====================================================================

/** Só os dígitos de uma string (ignora R$, pontos, vírgulas, barras…) */
export function digitosDe(s: string): string {
  return (s || '').replace(/\D/g, '')
}

/** Dígitos + letras (placa) */
function alnumDe(s: string): string {
  return (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/**
 * Máscara de MOEDA por deslocamento de centavos: cada dígito empurra os
 * centavos. "123456" → "1.234,56"; "1" → "0,01"; "" → "". Aceita colar
 * valores já formatados ("1.234,56", "1234.56", "R$ 1.234,56") porque
 * tudo que não é dígito é descartado.
 */
export function mascararMoeda(entrada: string): string {
  // Sinal NEGATIVO permitido: "-1.500,00" → "-1.500,00" (saldo devedor /
  // cheque especial). "-" digitado antes de qualquer dígito fixa o sinal;
  // só dígitos participam do deslocamento de centavos.
  const negativo = /(^|\s)-\s*[\d]/.test(entrada || '')
  const d = (entrada || '').replace(/\D/g, '')
  if (!d) return ''
  const centavos = parseInt(d, 10)
  const reais = Math.floor(centavos / 100)
  const cents = String(centavos % 100).padStart(2, '0')
  const reaisFmt = reais.toLocaleString('pt-BR')
  return `${negativo ? '-' : ''}${reaisFmt},${cents}`
}

/**
 * Máscara DECIMAL LIVRE (percentuais tipo taxa de depreciação 20,5%):
 * mantém dígitos e no máximo uma vírgula; ponto digitado vira vírgula.
 */
export function mascararDecimalLivre(entrada: string): string {
  const limpo = (entrada || '').replace(/[^\d.,]/g, '').replace(/\./g, ',')
  const partes = limpo.split(',')
  const int = partes.shift() || ''
  const dec = partes.join('').slice(0, 3)
  return dec ? `${int},${dec}` : int
}

/**
 * Converte QUALQUER representação digitada/colada em número:
 * "1.234,56" → 1234.56 | "1234.56" → 1234.56 | "123456" → 123456 |
 * "R$ 1.234,56" → 1234.56 | "" → NaN (o chamador decide o fallback).
 * Regra do ponto: um único ponto com até 2 dígitos no fim e ≤4 dígitos
 * antes é decimal ("1234.56"); caso contrário é separador de milhar.
 */
export function parseValorBR(s: string | number | null | undefined): number {
  if (typeof s === 'number') return s
  if (s == null) return NaN
  let t = String(s).replace(/r\$/i, '').replace(/\s/g, '')
  if (t === '') return NaN
  if (t.includes(',')) {
    t = t.replace(/\./g, '').replace(',', '.')
  } else if (/\./.test(t)) {
    const ehDecimal = /^-?\d{1,4}\.\d{1,2}$/.test(t)
    if (!ehDecimal) t = t.replace(/\./g, '')
  }
  return parseFloat(t)
}

/** Número → string no formato do input de moeda ("1234.56" → "1.234,56"; negativo → "-1.234,56") */
export function numeroParaMoedaInput(n: number | null | undefined): string {
  if (n == null || isNaN(Number(n))) return ''
  const centavos = Math.round(Number(n) * 100)
  const m = mascararMoeda(String(Math.abs(centavos)))
  return centavos < 0 && m ? `-${m}` : m
}

/** Máscara de dígitos puros (parcelas, dia de vencimento, RENAVAM, ano) */
export function mascararDigitos(entrada: string): string {
  return digitosDe(entrada)
}

// ---------------------- Datas (dd/mm/aaaa ↔ ISO) ----------------------

/** ISO "2026-11-25" → "25/11/2026" (cai fora com string inválida) */
export function isoParaBR(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return ''
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

/**
 * Máscara de data enquanto digita: "251126" → "25/11/2026" (ano com 2
 * dígitos vira 20xx), "25112026" → "25/11/2026". Aceita colar já
 * formatado ("25/11/2026") ou ISO ("2026-11-25").
 */
export function mascararDataBR(entrada: string): string {
  if (!entrada) return ''
  // Colou ISO? converte direto
  if (/^\d{4}-\d{2}-\d{2}/.test(entrada)) return isoParaBR(entrada.slice(0, 10))
  let d = digitosDe(entrada).slice(0, 8)
  // Ano com 2 dígitos (6 dígitos totais): expande para 20xx
  if (d.length > 4 && d.length <= 6) d = `${d.slice(0, 4)}20${d.slice(4)}`
  d = d.slice(0, 8)
  const partes: string[] = [d.slice(0, 2)]
  if (d.length >= 3) partes.push(d.slice(2, 4))
  if (d.length >= 5) partes.push(d.slice(4, 8))
  return partes.filter(Boolean).join('/')
}

/**
 * "25/11/2026" (ou "25/11/26") → ISO "2026-11-25"; retorna null se
 * incompleta ou inválida (dia/mês reais, não 32/13).
 */
export function brParaISO(entrada: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{2,4})$/.exec((entrada || '').trim())
  if (!m) return null
  const dia = Number(m[1])
  const mes = Number(m[2])
  let ano = Number(m[3])
  if (m[3].length <= 2) ano += 2000
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null
  const data = new Date(ano, mes - 1, dia)
  if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia)
    return null
  const p = (n: number) => String(n).padStart(2, '0')
  return `${ano}-${p(mes)}-${p(dia)}`
}

// ------------------- Documentos (CNPJ/CPF), CEP e placa -------------------

/** Máscara progressiva de CPF/CNPJ: pontua enquanto digita, aceita colado */
export function mascararCpfCnpj(entrada: string): string {
  const d = digitosDe(entrada).slice(0, 14)
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
  }
  return d
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2')
}

/** Validação REAL de CPF (dígitos verificadores) */
export function validarCPF(valor: string): boolean {
  const cpf = digitosDe(valor)
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false
  const calc = (base: string, pesoInicial: number) => {
    let soma = 0
    let peso = pesoInicial
    for (const ch of base) soma += Number(ch) * peso--
    const r = (soma * 10) % 11
    return r === 10 ? 0 : r
  }
  const dv1 = calc(cpf.slice(0, 9), 10)
  const dv2 = calc(cpf.slice(0, 10), 11)
  return dv1 === Number(cpf[9]) && dv2 === Number(cpf[10])
}

/** Validação REAL de CNPJ (dígitos verificadores) */
export function validarCNPJ(valor: string): boolean {
  const cnpj = digitosDe(valor)
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false
  const calc = (base: string, pesos: number[]) => {
    let soma = 0
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * pesos[i]
    const r = soma % 11
    return r < 2 ? 0 : 11 - r
  }
  const dv1 = calc(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  const dv2 = calc(cnpj.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  return dv1 === Number(cnpj[12]) && dv2 === Number(cnpj[13])
}

/** CPF ou CNPJ completo e válido (documento vazio = não validado aqui) */
export function documentoValido(valor: string): boolean {
  const d = digitosDe(valor)
  if (d.length === 11) return validarCPF(valor)
  if (d.length === 14) return validarCNPJ(valor)
  return false
}

/** "12345678" → "12345-678" (progressivo); aceita colar pontuado */
export function mascararCEP(entrada: string): string {
  const d = digitosDe(entrada).slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

/**
 * Placa: "ABC1234" → "ABC-1234" (formato antigo); Mercosul "ABC1D23"
 * também cabe (3 letras + 4 alfanuméricos). Sempre maiúsculas.
 */
export function mascararPlaca(entrada: string): string {
  const a = alnumDe(entrada).slice(0, 7)
  return a.length > 3 ? `${a.slice(0, 3)}-${a.slice(3)}` : a
}

/** Placa plausível: 7 alfanuméricos (antiga ABC-1234 ou Mercosul ABC1D23) */
export function validarPlaca(entrada: string): boolean {
  return /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(alnumDe(entrada))
}
