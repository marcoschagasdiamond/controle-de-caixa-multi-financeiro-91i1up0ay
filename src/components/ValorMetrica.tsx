import { useLayoutEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

const TAMANHO_MAXIMO = 20 // px — equivale ao text-xl usado nos cards
const TAMANHO_MINIMO = 11 // px — abaixo disso o número deixa de ser legível

interface ValorMetricaProps {
  /** Valor já formatado para exibição (ex.: "R$ 1.234,56"). */
  texto: string
  /** Classes de cor e demais utilitários do valor. */
  className?: string
}

/**
 * Valor de um card de métrica que se ajusta ao espaço disponível:
 * reduz a fonte até o texto caber na largura do card e nunca vaza para fora dele.
 */
export function ValorMetrica({ texto, className }: ValorMetricaProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const wrap = wrapRef.current
    const text = textRef.current
    if (!wrap || !text) return

    const ajustar = () => {
      text.style.fontSize = ''
      let tamanho = parseFloat(getComputedStyle(text).fontSize) || TAMANHO_MAXIMO
      if (tamanho > TAMANHO_MAXIMO) tamanho = TAMANHO_MAXIMO
      while (wrap.scrollWidth > wrap.clientWidth && tamanho > TAMANHO_MINIMO) {
        tamanho -= 1
        text.style.fontSize = `${tamanho}px`
      }
    }

    ajustar()
    const observer = new ResizeObserver(ajustar)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [texto])

  return (
    <div ref={wrapRef} className="mt-1 min-w-0 w-full overflow-hidden">
      <span
        ref={textRef}
        className={cn('inline-block whitespace-nowrap text-xl font-bold font-mono', className)}
      >
        {texto}
      </span>
    </div>
  )
}
