import { useCallback, useEffect, useRef, useState } from 'react'

/** Tipos mínimos da Web Speech API (nem todo lib.dom os declara). */
interface ResultadoReconhecimento {
  readonly isFinal: boolean
  readonly 0: { readonly transcript: string }
  readonly length: number
}
interface EventoResultado {
  readonly resultIndex: number
  readonly results: ArrayLike<ResultadoReconhecimento>
}
interface ReconhecimentoVoz {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: EventoResultado) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type ConstrutorReconhecimento = new () => ReconhecimentoVoz

interface OpcoesDitadoVoz {
  /** Recebe o texto completo do campo (base + transcrição) a cada atualização. */
  onTranscricao: (texto: string) => void
}

function obterConstrutor(): ConstrutorReconhecimento | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: ConstrutorReconhecimento
    webkitSpeechRecognition?: ConstrutorReconhecimento
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/**
 * Ditado por voz com a Web Speech API nativa do navegador (sem custo extra,
 * sem serviço externo). A transcrição só alimenta o campo; o envio é manual.
 */
export function useDitadoVoz({ onTranscricao }: OpcoesDitadoVoz) {
  const [suportado] = useState(() => obterConstrutor() !== null)
  const [ouvindo, setOuvindo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const reconhecimentoRef = useRef<ReconhecimentoVoz | null>(null)
  const baseRef = useRef('')
  const onTranscricaoRef = useRef(onTranscricao)

  useEffect(() => {
    onTranscricaoRef.current = onTranscricao
  }, [onTranscricao])

  // Encerra a escuta ao desmontar.
  useEffect(() => {
    return () => {
      reconhecimentoRef.current?.abort()
      reconhecimentoRef.current = null
    }
  }, [])

  const parar = useCallback(() => {
    reconhecimentoRef.current?.stop()
  }, [])

  /** Descarta a escuta sem aproveitar resultados pendentes (usado ao enviar). */
  const abortar = useCallback(() => {
    reconhecimentoRef.current?.abort()
    reconhecimentoRef.current = null
    setOuvindo(false)
  }, [])

  const alternar = useCallback(
    (textoAtual: string) => {
      if (ouvindo) {
        parar()
        return
      }
      const Construtor = obterConstrutor()
      if (!Construtor) return
      setErro(null)
      baseRef.current = textoAtual.trimEnd()
      const rec = new Construtor()
      rec.lang = 'pt-BR'
      rec.continuous = true
      rec.interimResults = true
      rec.onresult = (e) => {
        let transcricao = ''
        for (let i = 0; i < e.results.length; i++) {
          transcricao += e.results[i][0].transcript
        }
        transcricao = transcricao.trim()
        const base = baseRef.current
        onTranscricaoRef.current(
          base && transcricao ? `${base} ${transcricao}` : base || transcricao,
        )
      }
      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          setErro('Permissão de microfone negada pelo navegador.')
        } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
          setErro('Não foi possível reconhecer a fala. Tente de novo.')
        }
      }
      rec.onend = () => {
        if (reconhecimentoRef.current === rec) reconhecimentoRef.current = null
        setOuvindo(false)
      }
      reconhecimentoRef.current = rec
      try {
        rec.start()
        setOuvindo(true)
      } catch {
        reconhecimentoRef.current = null
        setErro('Não foi possível iniciar o microfone. Tente de novo.')
      }
    },
    [ouvindo, parar],
  )

  return { suportado, ouvindo, erro, alternar, parar, abortar }
}
