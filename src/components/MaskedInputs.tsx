import React, { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import {
  mascararMoeda,
  mascararDataBR,
  mascararCpfCnpj,
  mascararCEP,
  mascararPlaca,
  mascararDigitos,
  mascararDecimalLivre,
  isoParaBR,
  brParaISO,
} from '@/lib/masks'

// =====================================================================
// Inputs com máscara de ENTRADA. O cursor não pula: a posição é
// recalculada contando quantos DÍGITOS existiam antes do caret na
// string digitada e reposicionando após o mesmo número de dígitos na
// string formatada (a formatação só insere símbolos entre dígitos).
// =====================================================================

function contarDigitosAte(s: string, fim: number): number {
  let n = 0
  const limite = Math.min(fim, s.length)
  for (let i = 0; i < limite; i++) {
    const c = s[i]
    if (c >= '0' && c <= '9') n++
  }
  return n
}

function caretAposDigitos(formatted: string, alvos: number): number {
  if (alvos <= 0) return 0
  let n = 0
  for (let i = 0; i < formatted.length; i++) {
    const c = formatted[i]
    if (c >= '0' && c <= '9') {
      n++
      if (n === alvos) return i + 1
    }
  }
  return formatted.length
}

type MaskFn = (s: string) => string

// O Input do shadcn aqui usa a assinatura nativa do <input>; o tipo não é
// exportado, então definimos localmente o MESMO tipo (React.ComponentProps<'input'>).
type InputProps = React.ComponentProps<'input'>

/** onChange com máscara + preservação de cursor */
function useOnChangeMascarado(
  onValueChange: (v: string) => void,
  mask: MaskFn,
  ref: React.RefObject<HTMLInputElement | null>,
) {
  const pendente = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (pendente.current != null && ref.current) {
      const p = pendente.current
      ref.current.setSelectionRange(p, p)
      pendente.current = null
    }
  })
  return (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = e.target
    const raw = el.value
    const caretDigitos = contarDigitosAte(raw, el.selectionStart ?? raw.length)
    const proximo = mask(raw)
    pendente.current = caretAposDigitos(proximo, caretDigitos)
    onValueChange(proximo)
  }
}

function useRefsProp<T>(prop: React.Ref<T>) {
  const local = useRef<HTMLInputElement>(null)
  const set = (el: HTMLInputElement | null) => {
    local.current = el
    if (typeof prop === 'function') (prop as (el: HTMLInputElement | null) => void)(el)
    else if (prop && typeof prop === 'object')
      (prop as React.MutableRefObject<HTMLInputElement | null>).current = el
  }
  return { local, set }
}

// ---------------------------------------------------------------------
// MOEDA — R$ 1.234,56 progressivo (digita 123456). Aceita colar
// "1.234,56", "1234.56", "R$ 1.234,56". O estado do pai continua sendo
// string formatada; converta com parseValorBR na hora de salvar.
// ---------------------------------------------------------------------
export type InputValorProps = Omit<InputProps, 'value' | 'onChange' | 'type'> & {
  value: string
  onValueChange: (v: string) => void
  /** exibe o prefixo "R$" dentro do campo (padrão true) */
  prefixo?: boolean
}

export const InputValor = forwardRef<HTMLInputElement, InputValorProps>(
  ({ value, onValueChange, prefixo = true, className, ...rest }, propRef) => {
    const { local, set } = useRefsProp(propRef)
    const handleChange = useOnChangeMascarado(onValueChange, mascararMoeda, local)
    return (
      <div className="relative">
        {prefixo && (
          <span
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono font-bold text-gray-400 pointer-events-none"
          >
            R$
          </span>
        )}
        <Input
          ref={set}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={handleChange}
          className={cn(prefixo && 'pl-10', 'font-mono', className)}
          {...rest}
        />
      </div>
    )
  },
)
InputValor.displayName = 'InputValor'

// ---------------------------------------------------------------------
// DATA — digita 251126 → 25/11/2026. O estado do pai continua ISO
// ("2026-11-25"); emite '' quando incompleta/inválida.
// ---------------------------------------------------------------------
export type InputDataProps = Omit<InputProps, 'value' | 'onChange' | 'type'> & {
  value: string
  onValueChange: (iso: string) => void
}

export const InputData = forwardRef<HTMLInputElement, InputDataProps>(
  ({ value, onValueChange, className, ...rest }, propRef) => {
    const { local, set } = useRefsProp(propRef)
    const [draft, setDraft] = useState(() => isoParaBR(value))
    const lastEmit = useRef(value)
    const pendente = useRef<number | null>(null)

    // Mudança EXTERNA (reset de formulário, edição de registro, filtro
    // limpo) redesenha o rascunho; o eco da nossa própria emissão não.
    useEffect(() => {
      if (value !== lastEmit.current) {
        lastEmit.current = value
        setDraft(isoParaBR(value))
      }
    }, [value])

    useLayoutEffect(() => {
      if (pendente.current != null && local.current) {
        const p = pendente.current
        local.current.setSelectionRange(p, p)
        pendente.current = null
      }
    })

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const el = e.target
      const raw = el.value
      const caretDigitos = contarDigitosAte(raw, el.selectionStart ?? raw.length)
      const proximo = mascararDataBR(raw)
      pendente.current = caretAposDigitos(proximo, caretDigitos)
      setDraft(proximo)
      const iso = brParaISO(proximo) ?? ''
      lastEmit.current = iso
      onValueChange(iso)
    }

    return (
      <Input
        ref={set}
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/aaaa"
        maxLength={10}
        value={draft}
        onChange={handleChange}
        className={cn('font-mono', className)}
        {...rest}
      />
    )
  },
)
InputData.displayName = 'InputData'

// ---------------------------------------------------------------------
// DÍGITOS PUROS — parcelas, dia de vencimento, ano, RENAVAM…
// ---------------------------------------------------------------------
export type InputDigitosProps = Omit<InputProps, 'value' | 'onChange' | 'type'> & {
  value: string
  onValueChange: (v: string) => void
}

export const InputDigitos = forwardRef<HTMLInputElement, InputDigitosProps>(
  ({ value, onValueChange, className, ...rest }, propRef) => {
    const { local, set } = useRefsProp(propRef)
    const handleChange = useOnChangeMascarado(onValueChange, mascararDigitos, local)
    return (
      <Input
        ref={set}
        type="text"
        inputMode="numeric"
        value={value}
        onChange={handleChange}
        className={cn('font-mono', className)}
        {...rest}
      />
    )
  },
)
InputDigitos.displayName = 'InputDigitos'

// ---------------------------------------------------------------------
// DECIMAL LIVRE — percentuais e valores onde o deslocamento de
// centavos não é desejado (20,5). Ponto digitado/colado vira vírgula.
// ---------------------------------------------------------------------
export const InputDecimal = forwardRef<HTMLInputElement, InputDigitosProps>(
  ({ value, onValueChange, className, ...rest }, propRef) => {
    const { local, set } = useRefsProp(propRef)
    const handleChange = useOnChangeMascarado(onValueChange, mascararDecimalLivre, local)
    return (
      <Input
        ref={set}
        type="text"
        inputMode="decimal"
        value={value}
        onChange={handleChange}
        className={cn('font-mono', className)}
        {...rest}
      />
    )
  },
)
InputDecimal.displayName = 'InputDecimal'

// ---------------------------------------------------------------------
// DOCUMENTO — CPF/CNPJ pontuando; o pai valida com documentoValido()
// ---------------------------------------------------------------------
export const InputDocumento = forwardRef<HTMLInputElement, InputDigitosProps>(
  ({ value, onValueChange, className, ...rest }, propRef) => {
    const { local, set } = useRefsProp(propRef)
    const handleChange = useOnChangeMascarado(onValueChange, mascararCpfCnpj, local)
    return (
      <Input
        ref={set}
        type="text"
        inputMode="numeric"
        value={value}
        onChange={handleChange}
        className={cn('font-mono', className)}
        {...rest}
      />
    )
  },
)
InputDocumento.displayName = 'InputDocumento'

// ---------------------------------------------------------------------
// CEP — 12345-678
// ---------------------------------------------------------------------
export const InputCEP = forwardRef<HTMLInputElement, InputDigitosProps>(
  ({ value, onValueChange, className, ...rest }, propRef) => {
    const { local, set } = useRefsProp(propRef)
    const handleChange = useOnChangeMascarado(onValueChange, mascararCEP, local)
    return (
      <Input
        ref={set}
        type="text"
        inputMode="numeric"
        value={value}
        onChange={handleChange}
        className={cn('font-mono', className)}
        {...rest}
      />
    )
  },
)
InputCEP.displayName = 'InputCEP'

// ---------------------------------------------------------------------
// PLACA — ABC-1234 (ou ABC1D23 Mercosul); sempre maiúsculas
// ---------------------------------------------------------------------
export const InputPlaca = forwardRef<HTMLInputElement, InputDigitosProps>(
  ({ value, onValueChange, className, ...rest }, propRef) => {
    const { local, set } = useRefsProp(propRef)
    const handleChange = useOnChangeMascarado(onValueChange, mascararPlaca, local)
    return (
      <Input
        ref={set}
        type="text"
        value={value}
        onChange={handleChange}
        maxLength={8}
        className={cn('font-mono uppercase', className)}
        {...rest}
      />
    )
  },
)
InputPlaca.displayName = 'InputPlaca'
