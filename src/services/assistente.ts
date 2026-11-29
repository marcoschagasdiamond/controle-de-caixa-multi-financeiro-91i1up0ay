import { supabase } from '@/lib/supabase/client'

export type PapelMensagem = 'user' | 'assistant'

export interface MensagemAssistente {
  id: string
  papel: PapelMensagem
  texto: string
  provedor?: 'openai' | 'gemini'
  erro?: boolean
}

export interface RespostaAssistente {
  resposta?: string
  provedor?: 'openai' | 'gemini'
  erro?: string
  indisponivel?: boolean
}

const MSG_FALHA = 'Não foi possível consultar o assistente agora. Tente novamente.'

/** Envia a pergunta à edge function assistente-ia (somente leitura). */
export async function perguntarAssistente(
  pergunta: string,
  historico: { papel: PapelMensagem; texto: string }[],
): Promise<RespostaAssistente> {
  const { data, error } = await supabase.functions.invoke('assistente-ia', {
    body: { pergunta, historico },
  })

  if (error) {
    // Respostas não-2xx trazem a mensagem amigável no corpo da resposta.
    let corpo: RespostaAssistente | null = null
    try {
      corpo = (await (error as any).context?.json?.()) ?? null
    } catch {
      corpo = null
    }
    return { erro: corpo?.erro ?? MSG_FALHA }
  }

  const r = (data ?? {}) as RespostaAssistente
  if (r.erro) return { erro: r.erro, indisponivel: r.indisponivel }
  return { resposta: r.resposta ?? '', provedor: r.provedor }
}
