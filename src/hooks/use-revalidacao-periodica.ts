import { useEffect, useRef } from 'react'

/**
 * Revalidação das telas de dados: foco/visibilidade + atualização periódica.
 *
 * Todas as telas de dados já revalidavam por foco/visibilidade, mas o evento de
 * foco nunca dispara se a janela nunca perde o foco — lançamentos criados por
 * outro usuário (ex.: membro da equipe) ficam fora da lista e o saldo fica velho
 * até um F5. Este hook concentra os DOIS gatilhos e chama o MESMO carregamento:
 *
 * - foco da janela e volta de aba (visibilitychange), como antes;
 * - setInterval de ~45s enquanto a aba estiver visível (pausa quando oculta);
 * - throttle antirrepetição de 15s, compartilhado entre os três gatilhos;
 * - bloqueio de 30s após alteração local do próprio usuário
 *   (marcarAlteracaoLocal atualiza `ultimaAlteracaoLocalRef`), quando informado;
 * - guardas da tela (saving/loading/em edição) decidem via `podeExecutar()`;
 * - limpa o interval e os listeners no unmount.
 *
 * Nota de implementação: os callbacks vivem em refs (o interval e os listeners
 * fecham sobre refs, nunca sobre valores da renderização), então os guardas
 * sempre enxergam o valor ATUAL de loading/saving — não o do primeiro render.
 * Antes, os effects com deps [] congelavam `loading` em true e a revalidação
 * por foco silenciosamente nunca rodava.
 */

const INTERVALO_REVALIDACAO_MS = 45000
const THROTTLE_CARGA_MS = 15000
const BLOQUEIO_POS_ALTERACAO_LOCAL_MS = 30000

export function useRevalidacaoPeriodica(
  executar: () => void,
  opcoes?: {
    /** Guardas da tela: false pula a revalidação (saving/loading/em edição). */
    podeExecutar?: () => boolean
    /** Ref de throttle compartilhada com o restante da tela (padrão: própria). */
    ultimaCargaRef?: { current: number }
    /** Ref marcada por marcarAlteracaoLocal — bloqeia revalidar por 30s. */
    ultimaAlteracaoLocalRef?: { current: number }
    /** false não instala nada (ex.: tela depende de user ainda ausente). */
    enabled?: boolean
  },
) {
  const {
    podeExecutar,
    ultimaCargaRef: ultimaCargaExterna,
    ultimaAlteracaoLocalRef,
    enabled = true,
  } = opcoes ?? {}

  // Throttle própria quando a tela não tem uma para compartilhar
  const ultimaCargaInternaRef = useRef(Date.now())
  const ultimaCargaRef = ultimaCargaExterna ?? ultimaCargaInternaRef

  // Refs dos callbacks: sempre frescos no tick, sem recriar interval/listeners
  const executarRef = useRef(executar)
  const podeExecutarRef = useRef(podeExecutar)
  useEffect(() => {
    executarRef.current = executar
    podeExecutarRef.current = podeExecutar
  })

  useEffect(() => {
    if (!enabled) return

    const tentar = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
      if (podeExecutarRef.current && !podeExecutarRef.current()) return
      const agora = Date.now()
      // Throttle antirrepetição (15s) — vale para foco, visibilidade e tick
      if (agora - ultimaCargaRef.current < THROTTLE_CARGA_MS) return
      // 30s após alteração local do próprio usuário: o estado local é mais novo
      // que o banco; recarregar pisaria em cima do que ele acabou de salvar.
      if (
        ultimaAlteracaoLocalRef &&
        agora - ultimaAlteracaoLocalRef.current < BLOQUEIO_POS_ALTERACAO_LOCAL_MS
      )
        return
      ultimaCargaRef.current = agora
      executarRef.current()
    }

    const intervalo = window.setInterval(tentar, INTERVALO_REVALIDACAO_MS)
    window.addEventListener('focus', tentar)
    document.addEventListener('visibilitychange', tentar)
    return () => {
      window.clearInterval(intervalo)
      window.removeEventListener('focus', tentar)
      document.removeEventListener('visibilitychange', tentar)
    }
    // ultimaCargaRef é estável (ref externa ou interna)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ultimaCargaRef, ultimaAlteracaoLocalRef])
}
