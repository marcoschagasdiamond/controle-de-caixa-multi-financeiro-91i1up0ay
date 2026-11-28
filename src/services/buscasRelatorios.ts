import { supabase } from '@/lib/supabase/client'
import { BuscaSalva, PastaRelatorio, RelatorioSalvo, RelatorioSnapshot } from '@/types/financeiro'

// Serviço das tabelas novas de busca/relatórios salvos. Todo acesso via RLS:
// busca_salva é por usuário; pastas/relatórios usam a mesma regra de acesso de
// financeiros do resto do sistema (dono + membros liberados).
export const BuscasRelatoriosService = {
  // ===== BUSCAS SALVAS (chips) =====

  async listarBuscas(): Promise<BuscaSalva[]> {
    const { data, error } = await (supabase.from('busca_salva') as any)
      .select('*')
      .order('created_at', { ascending: true })
    if (error) throw error
    return (data as BuscaSalva[]) || []
  },

  async criarBusca(payload: {
    nome: string
    termo: string
    filtro_financeiro_id?: string | null
    filtro_tipo: 'todos' | 'credito' | 'debito'
    filtro_status: 'todos' | 'previsto' | 'realizado'
    filtro_conta_id?: string | null
    filtro_data_inicio?: string | null
    filtro_data_fim?: string | null
  }): Promise<BuscaSalva> {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error('Usuário não autenticado')
    const { data, error } = await (supabase.from('busca_salva') as any)
      .insert({ ...payload, user_id: user.id })
      .select()
      .single()
    if (error) throw error
    return data as BuscaSalva
  },

  async renomearBusca(id: string, nome: string): Promise<void> {
    const { error } = await (supabase.from('busca_salva') as any).update({ nome }).eq('id', id)
    if (error) throw error
  },

  async excluirBusca(id: string): Promise<void> {
    const { error } = await (supabase.from('busca_salva') as any).delete().eq('id', id)
    if (error) throw error
  },

  // ===== PASTAS DE RELATÓRIOS =====

  async listarPastas(): Promise<PastaRelatorio[]> {
    const { data, error } = await (supabase.from('relatorio_pastas') as any)
      .select('*')
      .order('nome', { ascending: true })
    if (error) throw error
    return (data as PastaRelatorio[]) || []
  },

  async criarPasta(nome: string): Promise<PastaRelatorio> {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error('Usuário não autenticado')
    const { data, error } = await (supabase.from('relatorio_pastas') as any)
      .insert({ nome, user_id: user.id })
      .select()
      .single()
    if (error) throw error
    return data as PastaRelatorio
  },

  async renomearPasta(id: string, nome: string): Promise<void> {
    const { error } = await (supabase.from('relatorio_pastas') as any).update({ nome }).eq('id', id)
    if (error) throw error
  },

  async excluirPasta(id: string): Promise<void> {
    const { error } = await (supabase.from('relatorio_pastas') as any).delete().eq('id', id)
    if (error) throw error
  },

  // ===== RELATÓRIOS SALVOS =====

  async listarRelatorios(): Promise<RelatorioSalvo[]> {
    const { data, error } = await (supabase.from('relatorios_salvos') as any)
      .select('*')
      .order('created_at', { ascending: true })
    if (error) throw error
    return (data as RelatorioSalvo[]) || []
  },

  async criarRelatorio(payload: {
    pasta_id?: string | null
    nome: string
    modo: 'vivo' | 'congelado'
    financeiro_id?: string | null
    termo: string
    filtro_tipo: 'todos' | 'credito' | 'debito'
    filtro_status: 'todos' | 'previsto' | 'realizado'
    filtro_conta_id?: string | null
    filtro_data_inicio?: string | null
    filtro_data_fim?: string | null
    filtros_texto?: string | null
    total_creditos?: number | null
    total_debitos?: number | null
    total_saldo?: number | null
    snapshot?: RelatorioSnapshot | null
  }): Promise<RelatorioSalvo> {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error('Usuário não autenticado')
    const { data, error } = await (supabase.from('relatorios_salvos') as any)
      .insert({ ...payload, user_id: user.id })
      .select()
      .single()
    if (error) throw error
    return data as RelatorioSalvo
  },

  async renomearRelatorio(id: string, nome: string): Promise<void> {
    const { error } = await (supabase.from('relatorios_salvos') as any)
      .update({ nome })
      .eq('id', id)
    if (error) throw error
  },

  async excluirRelatorio(id: string): Promise<void> {
    const { error } = await (supabase.from('relatorios_salvos') as any).delete().eq('id', id)
    if (error) throw error
  },
}
