// =====================================================================
// Patrimônio — CRUD de bens (etapa 1: cadastro, sem baixa/venda).
// Segue o padrão dos demais serviços (FinanceiroService): auth.getUser e
// insert com user_id explícito. A tabela patrimonio_bens ainda não está
// nos tipos gerados do Supabase e o `from()` do client é sobrecarregado
// por relation, então as queries passam pelo cliente sem tipagem
// (`queryFrom`) — mesmo caminho usado para tabelas novas em rodadas
// anteriores.
// =====================================================================
import { supabase } from '@/lib/supabase/client'
import type { PatrimonioBem } from '@/types/financeiro'

export type BemInput = Omit<PatrimonioBem, 'id' | 'user_id' | 'created_at' | 'updated_at'>

// Client sem a união de relations tipada (a migração é mais nova que os
// types gerados); devolve o builder padrão do PostgREST.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const queryFrom = (supabase as any).from.bind(supabase) as (relation: string) => any

export const PatrimonioService = {
  async getBens(userId: string): Promise<PatrimonioBem[]> {
    const { data, error } = await queryFrom('patrimonio_bens')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data as PatrimonioBem[]) || []
  },

  async createBem(payload: BemInput): Promise<PatrimonioBem> {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error('Usuário não autenticado')
    const { data, error } = await queryFrom('patrimonio_bens')
      .insert({ ...payload, user_id: user.id })
      .select()
      .single()
    if (error) throw error
    return data as PatrimonioBem
  },

  async updateBem(id: string, payload: Partial<BemInput>): Promise<PatrimonioBem> {
    const { data, error } = await queryFrom('patrimonio_bens')
      .update(payload)
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data as PatrimonioBem
  },

  async deleteBem(id: string): Promise<void> {
    const { error } = await queryFrom('patrimonio_bens').delete().eq('id', id)
    if (error) throw error
  },
}
