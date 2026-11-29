// Destaque dos termos casados da busca rápida: divide o texto nos trechos que
// casam alguma palavra da busca (sem acento/maiúscula) e os envolve em <mark>
// com o verde do sistema (#00D68F). Uso: <TextoComDestaque texto={x} busca={filtroBusca} />
import React from 'react'
import { normalizarBusca } from '@/lib/buscaTexto'

interface Props {
  texto: string
  busca: string
  className?: string
}

export default function TextoComDestaque({ texto, busca, className }: Props) {
  const palavras = normalizarBusca(busca).split(' ').filter(Boolean)
  if (palavras.length === 0) return <span className={className}>{texto}</span>

  // Um único regex com TODAS as palavras escapadas — cada trecho casado vira marcação
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${palavras.map(esc).join('|')})`, 'gi')

  // Compara SEM acento: achado bruto pode ter acento (ex. busca "placa" casa "Plaça")
  const partes = texto.split(regex)
  return (
    <span className={className}>
      {partes.map((p, i) => {
        const casa = i % 2 === 1 && palavras.some((w) => normalizarBusca(p).includes(w))
        return casa ? (
          <mark key={i} className="rounded-sm bg-[#00D68F]/25 text-[#7CF5CC] px-0.5">
            {p}
          </mark>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        )
      })}
    </span>
  )
}
