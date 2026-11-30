import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { corsHeaders } from '../_shared/cors.ts'

/**
 * diagnostico-ia — testa as chaves gravadas nos segredos contra os provedores.
 * NUNCA devolve o valor das chaves: só status HTTP e texto de erro curto.
 * Sem corpo esperado: testa OPENAI (GET /v1/models) e Gemini (GET /v1beta/models).
 * Com { "provedor": "openai", "pergunta": "..." }: chat real de teste (mesmo modelo da função principal).
 */

const OPENAI_MODEL = 'gpt-4o-mini'
const GEMINI_MODEL = 'gemini-2.0-flash'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const corpo = await req.json().catch(() => ({}) as any)
  const chaveOpenAI = (Deno.env.get('OPENAI_API_KEY') ?? '').trim()
  const chaveGemini = (Deno.env.get('GEMINI_API_KEY') ?? '').trim()

  const resultado: Record<string, unknown> = {
    probe: (Deno.env.get('PROBE_DIA') ?? '').length > 0,
    openai_presente: chaveOpenAI.length > 0,
    gemini_presente: chaveGemini.length > 0,
    openai_prefixo: chaveOpenAI.slice(0, 8),
    gemini_prefixo: chaveGemini.slice(0, 6),
  }

  if (corpo?.provedor && corpo?.pergunta) {
    const chat = async (): Promise<unknown> => {
      if (corpo.provedor === 'openai') {
        if (!chaveOpenAI) return { erro: 'segredo ausente' }
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${chaveOpenAI}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: OPENAI_MODEL,
            max_tokens: 20,
            messages: [{ role: 'user', content: String(corpo.pergunta).slice(0, 100) }],
          }),
          signal: AbortSignal.timeout(20000),
        })
        const j = await res.json().catch(() => ({}))
        const texto = j?.choices?.[0]?.message?.content
        return {
          http: res.status,
          ok: res.ok,
          texto: res.ok ? String(texto) : String(j?.error?.message ?? '').slice(0, 200),
        }
      }
      if (corpo.provedor === 'gemini') {
        if (!chaveGemini) return { erro: 'segredo ausente' }
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
          {
            method: 'POST',
            headers: { 'x-goog-api-key': chaveGemini, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: String(corpo.pergunta).slice(0, 100) }] }],
            }),
            signal: AbortSignal.timeout(20000),
          },
        )
        const j = await res.json().catch(() => ({}))
        const texto = j?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('')
        return {
          http: res.status,
          ok: res.ok,
          texto: res.ok ? String(texto) : String(j?.error?.message ?? '').slice(0, 200),
        }
      }
      return { erro: 'provedor desconhecido' }
    }
    try {
      return json({ ...resultado, chat: await chat() })
    } catch (e) {
      return json({ ...resultado, chat: { erro: (e as Error).message.slice(0, 200) } })
    }
  }

  const testa = async (url: string, cabecalhos: Record<string, string>) => {
    if (!cabecalhos.Authorization && !cabecalhos['x-goog-api-key'])
      return { erro: 'segredo ausente' }
    try {
      const res = await fetch(url, { headers: cabecalhos, signal: AbortSignal.timeout(20000) })
      return { http: res.status, ok: res.ok }
    } catch (e) {
      return { erro: (e as Error).message.slice(0, 200) }
    }
  }

  const [openai, gemini] = await Promise.all([
    testa('https://api.openai.com/v1/models?limit=1', { Authorization: `Bearer ${chaveOpenAI}` }),
    testa('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
      'x-goog-api-key': chaveGemini,
    }),
  ])
  return json({ ...resultado, openai, gemini })
})
