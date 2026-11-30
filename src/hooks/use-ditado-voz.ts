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

/** Tempo sem nenhum resultado (nem parcial) até a escuta ser abortada sozinha. */
const TEMPO_SEM_RESULTADO_MS = 8000
const MENSAGEM_SEM_FALA = 'Não consegui ouvir. Tente novamente.'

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
  const watchdogRef = useRef<number | null>(null)
  const baseRef = useRef('')
  const onTranscricaoRef = useRef(onTranscricao)

  useEffect(() => {
    onTranscricaoRef.current = onTranscricao
  }, [onTranscricao])

  const limparWatchdog = useCallback(() => {
    if (watchdogRef.current !== null) {
      window.clearTimeout(watchdogRef.current)
      watchdogRef.current = null
    }
  }, [])

  /**
   * Mata a sessão de reconhecimento de verdade (abort) e limpa o estado.
   * Os handlers são soltos antes, para que eventos tardios de uma sessão
   * já encerrada não mexam na UI.
   */
  const encerrar = useCallback(() => {
    const rec = reconhecimentoRef.current
    reconhecimentoRef.current = null
    limparWatchdog()
    if (rec) {
      rec.onresult = null
      rec.onerror = null
      rec.onend = null
      try {
        rec.abort()
      } catch {
        // Sessão já inexistente: nada a fazer.
      }
    }
    setOuvindo(false)
  }, [limparWatchdog])

  // Encerra a escuta ao desmontar.
  useEffect(() => {
    return () => {
      limparWatchdog()
      const rec = reconhecimentoRef.current
      reconhecimentoRef.current = null
      if (rec) {
        rec.onresult = null
        rec.onerror = null
        rec.onend = null
        try {
          rec.abort()
        } catch {
          // ignorado
        }
      }
    }
  }, [limparWatchdog])

  /** Para a escuta na hora (usado pelo clique de alternância e ao fechar/enviar). */
  const parar = useCallback(() => {
    encerrar()
  }, [encerrar])

  /** Descarta a escuta sem aproveitar resultados pendentes (usado ao enviar). */
  const abortar = useCallback(() => {
    encerrar()
  }, [encerrar])

  const alternar = useCallback(
    (textoAtual: string) => {
      if (ouvindo) {
        encerrar()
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
      let recebeuResultado = false

      const armarWatchdog = () => {
        limparWatchdog()
        watchdogRef.current = window.setTimeout(() => {
          watchdogRef.current = null
          if (reconhecimentoRef.current !== rec) return
          encerrar()
          setErro(MENSAGEM_SEM_FALA)
        }, TEMPO_SEM_RESULTADO_MS)
      }

      rec.onresult = (e) => {
        recebeuResultado = true
        armarWatchdog()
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
        if (reconhecimentoRef.current !== rec) return
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          setErro('Permissão de microfone negada pelo navegador.')
        } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
          setErro('Não foi possível reconhecer a fala. Tente de novo.')
        }
      }
      rec.onend = () => {
        if (reconhecimentoRef.current !== rec) return
        reconhecimentoRef.current = null
        limparWatchdog()
        setOuvindo(false)
        if (!recebeuResultado) setErro(MENSAGEM_SEM_FALA)
      }
      reconhecimentoRef.current = rec
      try {
        rec.start()
        setOuvindo(true)
        armarWatchdog()
      } catch {
        reconhecimentoRef.current = null
        limparWatchdog()
        setErro('Não foi possível iniciar o microfone. Tente de novo.')
      }
    },
    [ouvindo, encerrar, limparWatchdog],
  )

  return { suportado, ouvindo, erro, alternar, parar, abortar }
}
