// Normalização de texto para BUSCA: sem acento, minúscula, espaços colapsados.
// Usada pela busca multi-palavra dos Lançamentos (o texto dos lançamentos é
// comparado campo a campo já normalizado).
export const normalizarBusca = (s: string): string =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

// Busca multi-palavra: TODAS as palavras do termo devem aparecer em pelo menos
// um dos campos (não precisam estar no mesmo campo). Ex.: "hb20 pastilha" acha
// o lançamento do carro com a peça mesmo estando a peça na observação.
export const textoCasaBusca = (campos: (string | null | undefined)[], termo: string): boolean => {
  const palavras = normalizarBusca(termo).split(' ').filter(Boolean)
  if (palavras.length === 0) return true
  const textos = campos.map((c) => normalizarBusca(c || ''))
  return palavras.every((p) => textos.some((t) => t.includes(p)))
}
