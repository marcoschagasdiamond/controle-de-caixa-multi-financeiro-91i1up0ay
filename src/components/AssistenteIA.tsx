import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Bot, Loader2, Mic, MessageCircle, Send, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { perguntarAssistente, type MensagemAssistente } from '@/services/assistente'
import { useDitadoVoz } from '@/hooks/use-ditado-voz'

const ROTULO_PROVEDOR = { openai: 'OpenAI', gemini: 'Gemini' } as const

const SUGESTOES = [
  'Quanto entrei e saí este mês?',
  'Qual é o saldo das minhas contas?',
  'Quais contratos sem data estão pendentes?',
]

/** Destaca valores em R$ (texto puro, sem HTML). */
function TextoResposta({ texto }: { texto: string }) {
  const partes = texto.split(/(R\$\s?-?[\d.]+(?:,\d{1,2})?)/g)
  return (
    <p className="whitespace-pre-wrap break-words">
      {partes.map((parte, i) =>
        /^R\$/.test(parte) ? (
          <strong key={i} className="font-semibold text-[#00D68F] tabular-nums">
            {parte}
          </strong>
        ) : (
          <span key={i}>{parte}</span>
        ),
      )}
    </p>
  )
}

export function AssistenteIA() {
  const [aberto, setAberto] = useState(false)
  const [pergunta, setPergunta] = useState('')
  const [mensagens, setMensagens] = useState<MensagemAssistente[]>([])
  const [pensando, setPensando] = useState(false)
  const [indisponivel, setIndisponivel] = useState(false)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)
  const primeiraAbertura = useRef(true)
  const ditado = useDitadoVoz({ onTranscricao: setPergunta })

  // Foco entra no painel ao abrir e volta para a bolha ao fechar.
  useEffect(() => {
    if (aberto) {
      inputRef.current?.focus()
    } else if (!primeiraAbertura.current) {
      botaoRef.current?.focus()
    }
    primeiraAbertura.current = false
  }, [aberto])

  // Ao fechar o painel, encerra a escuta sem enviar nada.
  const { abortar } = ditado
  useEffect(() => {
    if (!aberto) abortar()
  }, [aberto, abortar])

  useEffect(() => {
    const el = listaRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [mensagens, pensando])

  useEffect(() => {
    if (!aberto) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [aberto])

  async function enviar(texto: string) {
    const limpa = texto.trim()
    if (!limpa || pensando) return
    abortar()
    const historico = mensagens
      .filter((m) => !m.erro)
      .slice(-6)
      .map((m) => ({ papel: m.papel, texto: m.texto }))
    const usuario: MensagemAssistente = { id: crypto.randomUUID(), papel: 'user', texto: limpa }
    setMensagens((prev) => [...prev, usuario])
    setPergunta('')
    setPensando(true)
    try {
      const r = await perguntarAssistente(limpa, historico)
      if (r.indisponivel) setIndisponivel(true)
      setMensagens((prev) => [
        ...prev,
        r.erro
          ? { id: crypto.randomUUID(), papel: 'assistant', texto: r.erro, erro: true }
          : {
              id: crypto.randomUUID(),
              papel: 'assistant',
              texto: r.resposta ?? '',
              provedor: r.provedor,
            },
      ])
    } finally {
      setPensando(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void enviar(pergunta)
  }

  return (
    <>
      {aberto && (
        <section
          role="dialog"
          aria-modal="false"
          aria-labelledby="assistente-titulo"
          className="fixed bottom-20 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col max-h-[70dvh] rounded-2xl border border-[#232B36] bg-[#141A22] shadow-2xl text-[#F1F5F9]"
        >
          <header className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#232B36]">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 shrink-0 rounded-lg bg-[#00D68F]/10 border border-[#00D68F]/30 flex items-center justify-center">
                <Bot className="w-4 h-4 text-[#00D68F]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="assistente-titulo"
                  className="text-sm font-semibold text-white leading-none"
                >
                  Assistente
                </h2>
                <p className="text-[10px] text-gray-400 mt-1">
                  Somente consulta · não altera dados
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Fechar assistente"
              onClick={() => setAberto(false)}
              className="h-8 w-8 text-gray-400 hover:text-white hover:bg-[#1E2633] focus-visible:ring-2 focus-visible:ring-[#00D68F]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </Button>
          </header>

          <div
            ref={listaRef}
            className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-sm min-h-40"
            aria-live="polite"
          >
            {mensagens.length === 0 && !pensando && (
              <div className="space-y-2">
                <p className="text-gray-400 text-xs">Pergunte sobre o seu financeiro. Exemplos:</p>
                {SUGESTOES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void enviar(s)}
                    className="block w-full text-left text-xs px-3 py-2 rounded-lg border border-[#232B36] bg-[#0E131A] text-gray-200 hover:border-[#00D68F]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D68F]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {mensagens.map((m) =>
              m.papel === 'user' ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#00D68F]/15 border border-[#00D68F]/30 px-3 py-2 text-white">
                    <p className="whitespace-pre-wrap break-words">{m.texto}</p>
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex justify-start">
                  <div
                    className={`max-w-[90%] rounded-2xl rounded-bl-sm px-3 py-2 bg-[#0E131A] border ${
                      m.erro
                        ? 'border-[#FF5C5C]/40 text-[#FF5C5C]'
                        : 'border-[#232B36] text-gray-100'
                    }`}
                  >
                    <TextoResposta texto={m.texto} />
                    {m.provedor && (
                      <span className="mt-2 inline-block text-[10px] uppercase tracking-wide text-gray-400">
                        Respondido por {ROTULO_PROVEDOR[m.provedor]}
                      </span>
                    )}
                  </div>
                </div>
              ),
            )}

            {pensando && (
              <div className="flex items-center gap-2 text-xs text-gray-400" role="status">
                <Loader2
                  className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                <span>Pensando…</span>
              </div>
            )}
          </div>

          <form
            onSubmit={onSubmit}
            className="flex items-center gap-2 p-3 border-t border-[#232B36]"
          >
            <label htmlFor="assistente-pergunta" className="sr-only">
              Sua pergunta
            </label>
            <div className="relative flex-1 min-w-0">
              <Input
                id="assistente-pergunta"
                ref={inputRef}
                value={pergunta}
                onChange={(e) => setPergunta(e.target.value)}
                placeholder={
                  indisponivel
                    ? 'Assistente indisponível'
                    : ditado.ouvindo
                      ? 'Ouvindo…'
                      : 'Pergunte sobre suas finanças'
                }
                disabled={indisponivel}
                maxLength={800}
                autoComplete="off"
                aria-describedby={!ditado.suportado ? 'assistente-voz-aviso' : undefined}
                className="bg-[#0E131A] border-[#232B36] text-white placeholder:text-gray-500 pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={ditado.ouvindo ? 'Parar de ouvir' : 'Perguntar por voz'}
                aria-pressed={ditado.ouvindo}
                title={
                  ditado.suportado
                    ? ditado.ouvindo
                      ? 'Parar de ouvir'
                      : 'Perguntar por voz'
                    : 'Seu navegador não suporta ditado por voz'
                }
                disabled={!ditado.suportado || indisponivel}
                onClick={() => ditado.alternar(pergunta)}
                className={`absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 p-0 ${
                  ditado.ouvindo
                    ? 'bg-[#00D68F] text-[#0B0F14] hover:bg-[#00B97A] animate-pulse motion-reduce:animate-none'
                    : 'text-gray-400 hover:text-white hover:bg-[#1E2633]'
                } focus-visible:ring-2 focus-visible:ring-[#00D68F]`}
              >
                <Mic className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
            <Button
              type="submit"
              size="icon"
              aria-label="Enviar pergunta"
              disabled={indisponivel || pensando || !pergunta.trim()}
              className="shrink-0 bg-[#00D68F] text-[#0B0F14] hover:bg-[#00B97A] focus-visible:ring-2 focus-visible:ring-[#00D68F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#141A22]"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </Button>
          </form>
          {(!ditado.suportado || ditado.erro) && (
            <p
              id="assistente-voz-aviso"
              role="status"
              className="px-3 pb-3 -mt-1 text-[10px] text-gray-400"
            >
              {ditado.erro ??
                'Ditado por voz indisponível: seu navegador não suporta reconhecimento de voz.'}
            </p>
          )}
        </section>
      )}

      <Button
        ref={botaoRef}
        type="button"
        aria-label={aberto ? 'Fechar assistente' : 'Abrir assistente de IA'}
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
        className="fixed bottom-4 right-4 z-50 h-14 w-14 rounded-full p-0 bg-[#00D68F] text-[#0B0F14] shadow-lg shadow-[#00D68F]/20 hover:bg-[#00B97A] motion-safe:transition-transform motion-safe:hover:scale-105 focus-visible:ring-2 focus-visible:ring-[#00D68F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0F14]"
      >
        {aberto ? (
          <X className="w-6 h-6" aria-hidden="true" />
        ) : (
          <MessageCircle className="w-6 h-6" aria-hidden="true" />
        )}
      </Button>
    </>
  )
}

export default AssistenteIA
