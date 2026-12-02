// AVOID UPDATING THIS FILE DIRECTLY. It is automatically generated.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      budgets: {
        Row: {
          created_at: string
          financeiro_id: string
          id: string
          mes_ano: string
          plano_conta_id: string
          updated_at: string
          user_id: string
          valor_orcado: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          financeiro_id: string
          id?: string
          mes_ano: string
          plano_conta_id: string
          updated_at?: string
          user_id: string
          valor_orcado?: number
        }
        Update: {
          created_at?: string
          financeiro_id?: string
          id?: string
          mes_ano?: string
          plano_conta_id?: string
          updated_at?: string
          user_id?: string
          valor_orcado?: number
        }
        Relationships: [
          {
            foreignKeyName: "budgets_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "budgets_plano_conta_id_fkey"
            columns: ["plano_conta_id"]
            isOneToOne: false
            referencedRelation: "plano_contas"
            referencedColumns: ["id"]
          },
        ]
      }
      buscas_salvas: {
        Row: {
          created_at: string
          filtro_conta: string
          filtro_data_fim: string | null
          filtro_data_inicio: string | null
          filtro_status: string
          filtro_tipo: string
          financeiro_id: string | null
          id: string
          nome: string
          termo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filtro_conta?: string
          filtro_data_fim?: string | null
          filtro_data_inicio?: string | null
          filtro_status?: string
          filtro_tipo?: string
          financeiro_id?: string | null
          id?: string
          nome: string
          termo?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          filtro_conta?: string
          filtro_data_fim?: string | null
          filtro_data_inicio?: string | null
          filtro_status?: string
          filtro_tipo?: string
          financeiro_id?: string | null
          id?: string
          nome?: string
          termo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buscas_salvas_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buscas_salvas_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
        ]
      }
      contas: {
        Row: {
          agencia: string | null
          ativo: boolean
          banco: string
          conta: string
          created_at: string
          financeiro_id: string
          id: string
          limite_alerta: number | null
          pix: string | null
          saldo_inicial: number
          tipo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agencia?: string | null
          ativo?: boolean
          banco: string
          conta: string
          created_at?: string
          financeiro_id: string
          id?: string
          limite_alerta?: number | null
          pix?: string | null
          saldo_inicial?: number
          tipo?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          agencia?: string | null
          ativo?: boolean
          banco?: string
          conta?: string
          created_at?: string
          financeiro_id?: string
          id?: string
          limite_alerta?: number | null
          pix?: string | null
          saldo_inicial?: number
          tipo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contas_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
        ]
      }
      contas_fixas: {
        Row: {
          ativo: boolean
          conta_id: string | null
          created_at: string
          descricao: string
          dia_vencimento: number
          financeiro_id: string
          id: string
          plano_conta_id: string | null
          tipo: string
          user_id: string
          valor_estimado: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          conta_id?: string | null
          created_at?: string
          descricao: string
          dia_vencimento: number
          financeiro_id: string
          id?: string
          plano_conta_id?: string | null
          tipo?: string
          user_id: string
          valor_estimado?: number
        }
        Update: {
          ativo?: boolean
          conta_id?: string | null
          created_at?: string
          descricao?: string
          dia_vencimento?: number
          financeiro_id?: string
          id?: string
          plano_conta_id?: string | null
          tipo?: string
          user_id?: string
          valor_estimado?: number
        }
        Relationships: [
          {
            foreignKeyName: "contas_fixas_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_fixas_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_fixas_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "contas_fixas_plano_conta_id_fkey"
            columns: ["plano_conta_id"]
            isOneToOne: false
            referencedRelation: "plano_contas"
            referencedColumns: ["id"]
          },
        ]
      }
      equipe_membros: {
        Row: {
          created_at: string
          financeiro_id: string
          id: string
          member_user_id: string
          owner_user_id: string
          papel: string
          pode_criar_empresas: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          financeiro_id: string
          id?: string
          member_user_id: string
          owner_user_id: string
          papel?: string
          pode_criar_empresas?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          financeiro_id?: string
          id?: string
          member_user_id?: string
          owner_user_id?: string
          papel?: string
          pode_criar_empresas?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipe_membros_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipe_membros_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
        ]
      }
      extrato_itens: {
        Row: {
          conciliacao_automatica: boolean
          conta_id: string
          created_at: string
          data: string
          descricao: string
          documento: string | null
          financeiro_id: string
          id: string
          importacao_id: string
          lancamento_id: string | null
          status: string
          tipo: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          conciliacao_automatica?: boolean
          conta_id: string
          created_at?: string
          data: string
          descricao: string
          documento?: string | null
          financeiro_id: string
          id?: string
          importacao_id: string
          lancamento_id?: string | null
          status?: string
          tipo: string
          user_id: string
          valor: number
        }
        Update: {
          conciliacao_automatica?: boolean
          conta_id?: string
          created_at?: string
          data?: string
          descricao?: string
          documento?: string | null
          financeiro_id?: string
          id?: string
          importacao_id?: string
          lancamento_id?: string | null
          status?: string
          tipo?: string
          user_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "extrato_itens_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extrato_itens_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extrato_itens_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "extrato_itens_importacao_id_fkey"
            columns: ["importacao_id"]
            isOneToOne: false
            referencedRelation: "importacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extrato_itens_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      financeiros: {
        Row: {
          classificacao: string | null
          cor: string
          cpf_cnpj: string | null
          created_at: string
          id: string
          nome: string
          organizacao_id: string | null
          regime_tributario: string | null
          socios: string | null
          tipo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          classificacao?: string | null
          cor?: string
          cpf_cnpj?: string | null
          created_at?: string
          id?: string
          nome: string
          organizacao_id?: string | null
          regime_tributario?: string | null
          socios?: string | null
          tipo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          classificacao?: string | null
          cor?: string
          cpf_cnpj?: string | null
          created_at?: string
          id?: string
          nome?: string
          organizacao_id?: string | null
          regime_tributario?: string | null
          socios?: string | null
          tipo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "financeiros_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      grupos_plano_contas: {
        Row: {
          created_at: string
          id: string
          nome: string
          ordem: number
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          ordem?: number
          tipo: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      importacoes: {
        Row: {
          conta_id: string
          created_at: string
          financeiro_id: string
          id: string
          nome_arquivo: string
          total_linhas: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conta_id: string
          created_at?: string
          financeiro_id: string
          id?: string
          nome_arquivo: string
          total_linhas?: number
          user_id: string
        }
        Update: {
          conta_id?: string
          created_at?: string
          financeiro_id?: string
          id?: string
          nome_arquivo?: string
          total_linhas?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "importacoes_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "importacoes_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "importacoes_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
        ]
      }
      lancamentos: {
        Row: {
          conciliado: boolean
          conta_id: string | null
          contraparte: string | null
          created_at: string
          data: string
          data_vencimento: string | null
          descricao: string
          documento: string | null
          extrato_item_id: string | null
          financeiro_id: string
          id: string
          lancamento_origem_id: string | null
          observacao: string | null
          plano_conta_id: string
          status: string
          tipo: string
          updated_at: string
          user_id: string
          valor: number
          valor_pago: number | null
        }
        ComputedFields: never
        Insert: {
          conciliado?: boolean
          conta_id?: string | null
          contraparte?: string | null
          created_at?: string
          data?: string
          data_vencimento?: string | null
          descricao: string
          documento?: string | null
          extrato_item_id?: string | null
          financeiro_id: string
          id?: string
          lancamento_origem_id?: string | null
          observacao?: string | null
          plano_conta_id: string
          status?: string
          tipo: string
          updated_at?: string
          user_id: string
          valor: number
          valor_pago?: number | null
        }
        Update: {
          conciliado?: boolean
          conta_id?: string | null
          contraparte?: string | null
          created_at?: string
          data?: string
          data_vencimento?: string | null
          descricao?: string
          documento?: string | null
          extrato_item_id?: string | null
          financeiro_id?: string
          id?: string
          lancamento_origem_id?: string | null
          observacao?: string | null
          plano_conta_id?: string
          status?: string
          tipo?: string
          updated_at?: string
          user_id?: string
          valor?: number
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "lancamentos_lancamento_origem_id_fkey"
            columns: ["lancamento_origem_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_plano_conta_id_fkey"
            columns: ["plano_conta_id"]
            isOneToOne: false
            referencedRelation: "plano_contas"
            referencedColumns: ["id"]
          },
        ]
      }
      lancamentos_recorrentes: {
        Row: {
          ativo: boolean
          conta_id: string
          created_at: string
          data_inicial: string
          descricao: string
          dia_mes: number
          financeiro_id: string
          id: string
          observacao: string | null
          plano_conta_id: string
          status: string
          tipo: string
          total_parcelas: number | null
          updated_at: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          conta_id: string
          created_at?: string
          data_inicial: string
          descricao: string
          dia_mes: number
          financeiro_id: string
          id?: string
          observacao?: string | null
          plano_conta_id: string
          status?: string
          tipo: string
          total_parcelas?: number | null
          updated_at?: string
          user_id: string
          valor: number
        }
        Update: {
          ativo?: boolean
          conta_id?: string
          created_at?: string
          data_inicial?: string
          descricao?: string
          dia_mes?: number
          financeiro_id?: string
          id?: string
          observacao?: string | null
          plano_conta_id?: string
          status?: string
          tipo?: string
          total_parcelas?: number | null
          updated_at?: string
          user_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_recorrentes_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_recorrentes_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_recorrentes_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "lancamentos_recorrentes_plano_conta_id_fkey"
            columns: ["plano_conta_id"]
            isOneToOne: false
            referencedRelation: "plano_contas"
            referencedColumns: ["id"]
          },
        ]
      }
      mutuos: {
        Row: {
          created_at: string
          data: string
          destino_conta_id: string
          destino_financeiro_id: string
          documento: string | null
          id: string
          observacao: string | null
          origem_conta_id: string
          origem_financeiro_id: string
          status: string
          taxa_juros: number
          tipo: string
          updated_at: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: string
          destino_conta_id: string
          destino_financeiro_id: string
          documento?: string | null
          id?: string
          observacao?: string | null
          origem_conta_id: string
          origem_financeiro_id: string
          status?: string
          taxa_juros?: number
          tipo?: string
          updated_at?: string
          user_id: string
          valor: number
        }
        Update: {
          created_at?: string
          data?: string
          destino_conta_id?: string
          destino_financeiro_id?: string
          documento?: string | null
          id?: string
          observacao?: string | null
          origem_conta_id?: string
          origem_financeiro_id?: string
          status?: string
          taxa_juros?: number
          tipo?: string
          updated_at?: string
          user_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "mutuos_destino_conta_id_fkey"
            columns: ["destino_conta_id"]
            isOneToOne: false
            referencedRelation: "contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mutuos_destino_financeiro_id_fkey"
            columns: ["destino_financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mutuos_destino_financeiro_id_fkey"
            columns: ["destino_financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "mutuos_origem_conta_id_fkey"
            columns: ["origem_conta_id"]
            isOneToOne: false
            referencedRelation: "contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mutuos_origem_financeiro_id_fkey"
            columns: ["origem_financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mutuos_origem_financeiro_id_fkey"
            columns: ["origem_financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
        ]
      }
      organizacao_usuarios: {
        Row: {
          created_at: string
          id: string
          organizacao_id: string
          papel: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organizacao_id: string
          papel?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organizacao_id?: string
          papel?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizacao_usuarios_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacoes: {
        Row: {
          created_at: string
          criada_por: string
          id: string
          nome: string
          status: string
          tipo: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criada_por: string
          id?: string
          nome: string
          status?: string
          tipo?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          criada_por?: string
          id?: string
          nome?: string
          status?: string
          tipo?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      patrimonio_bens: {
        Row: {
          ano_fabricacao: number | null
          conta_id: string | null
          created_at: string
          data_aquisicao: string
          data_venda: string | null
          descricao: string | null
          documento: string | null
          endereco: string | null
          financeiro_id: string
          forma_pagamento: string | null
          id: string
          marca: string | null
          matricula_imovel: string | null
          modelo: string | null
          nome: string
          numero_serie: string | null
          observacao: string | null
          organizacao_id: string | null
          placa: string | null
          renavam: string | null
          resultado_venda: number | null
          status: Database["public"]["Enums"]["patrimonio_bem_status"]
          taxa_depreciacao_anual: number
          tipo: Database["public"]["Enums"]["patrimonio_bem_tipo"]
          troca_bem_id: string | null
          troca_cadastrada: boolean
          troca_descricao: string | null
          troca_valor_avaliado: number | null
          updated_at: string
          user_id: string
          valor_aquisicao: number
          valor_mercado: number | null
          valor_venda: number | null
          valor_venda_dinheiro: number | null
          valor_venda_troca: number | null
        }
        ComputedFields: never
        Insert: {
          ano_fabricacao?: number | null
          conta_id?: string | null
          created_at?: string
          data_aquisicao?: string
          data_venda?: string | null
          descricao?: string | null
          documento?: string | null
          endereco?: string | null
          financeiro_id: string
          forma_pagamento?: string | null
          id?: string
          marca?: string | null
          matricula_imovel?: string | null
          modelo?: string | null
          nome: string
          numero_serie?: string | null
          observacao?: string | null
          organizacao_id?: string | null
          placa?: string | null
          renavam?: string | null
          resultado_venda?: number | null
          status?: Database["public"]["Enums"]["patrimonio_bem_status"]
          taxa_depreciacao_anual?: number
          tipo?: Database["public"]["Enums"]["patrimonio_bem_tipo"]
          troca_bem_id?: string | null
          troca_cadastrada?: boolean
          troca_descricao?: string | null
          troca_valor_avaliado?: number | null
          updated_at?: string
          user_id: string
          valor_aquisicao?: number
          valor_mercado?: number | null
          valor_venda?: number | null
          valor_venda_dinheiro?: number | null
          valor_venda_troca?: number | null
        }
        Update: {
          ano_fabricacao?: number | null
          conta_id?: string | null
          created_at?: string
          data_aquisicao?: string
          data_venda?: string | null
          descricao?: string | null
          documento?: string | null
          endereco?: string | null
          financeiro_id?: string
          forma_pagamento?: string | null
          id?: string
          marca?: string | null
          matricula_imovel?: string | null
          modelo?: string | null
          nome?: string
          numero_serie?: string | null
          observacao?: string | null
          organizacao_id?: string | null
          placa?: string | null
          renavam?: string | null
          resultado_venda?: number | null
          status?: Database["public"]["Enums"]["patrimonio_bem_status"]
          taxa_depreciacao_anual?: number
          tipo?: Database["public"]["Enums"]["patrimonio_bem_tipo"]
          troca_bem_id?: string | null
          troca_cadastrada?: boolean
          troca_descricao?: string | null
          troca_valor_avaliado?: number | null
          updated_at?: string
          user_id?: string
          valor_aquisicao?: number
          valor_mercado?: number | null
          valor_venda?: number | null
          valor_venda_dinheiro?: number | null
          valor_venda_troca?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "patrimonio_bens_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patrimonio_bens_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patrimonio_bens_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "patrimonio_bens_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patrimonio_bens_troca_bem_id_fkey"
            columns: ["troca_bem_id"]
            isOneToOne: false
            referencedRelation: "patrimonio_bens"
            referencedColumns: ["id"]
          },
        ]
      }
      patrimonio_bens_anexos: {
        Row: {
          bem_id: string
          created_at: string
          id: string
          mime_type: string | null
          nome: string
          storage_path: string
          tamanho: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bem_id: string
          created_at?: string
          id?: string
          mime_type?: string | null
          nome: string
          storage_path: string
          tamanho?: number | null
          user_id: string
        }
        Update: {
          bem_id?: string
          created_at?: string
          id?: string
          mime_type?: string | null
          nome?: string
          storage_path?: string
          tamanho?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patrimonio_bens_anexos_bem_id_fkey"
            columns: ["bem_id"]
            isOneToOne: false
            referencedRelation: "patrimonio_bens"
            referencedColumns: ["id"]
          },
        ]
      }
      plano_contas: {
        Row: {
          ativo: boolean
          codigo: string
          created_at: string
          descricao: string
          descricao_complementar: string | null
          financeiro_id: string | null
          grupo_id: string
          id: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          codigo: string
          created_at?: string
          descricao: string
          descricao_complementar?: string | null
          financeiro_id?: string | null
          grupo_id: string
          id?: string
          tipo: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          codigo?: string
          created_at?: string
          descricao?: string
          descricao_complementar?: string | null
          financeiro_id?: string | null
          grupo_id?: string
          id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plano_contas_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plano_contas_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "plano_contas_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "grupos_plano_contas"
            referencedColumns: ["id"]
          },
        ]
      }
      recebiveis_ocorrencias: {
        Row: {
          created_at: string
          data_prevista: string | null
          financeiro_id: string
          id: string
          lancamento_id: string | null
          numero: number
          recebivel_pai_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_prevista?: string | null
          financeiro_id: string
          id?: string
          lancamento_id?: string | null
          numero: number
          recebivel_pai_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data_prevista?: string | null
          financeiro_id?: string
          id?: string
          lancamento_id?: string | null
          numero?: number
          recebivel_pai_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recebiveis_ocorrencias_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recebiveis_ocorrencias_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "recebiveis_ocorrencias_recebivel_pai_id_fkey"
            columns: ["recebivel_pai_id"]
            isOneToOne: false
            referencedRelation: "recebiveis_sem_data"
            referencedColumns: ["id"]
          },
        ]
      }
      recebiveis_sem_data: {
        Row: {
          condicao_extincao: string | null
          contratante: string | null
          created_at: string
          data_prevista: string | null
          descricao: string
          encerrado_em: string | null
          encerrado_motivo: string | null
          financeiro_id: string
          gatilho_outro: string | null
          id: string
          lancamento_id: string | null
          observacao: string | null
          parcelas_pagas: number
          plano_conta_id: string | null
          status: string
          status_gatilho: string
          tipo: string
          total_parcelas: number | null
          updated_at: string
          user_id: string
          valor_parcela: number | null
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          condicao_extincao?: string | null
          contratante?: string | null
          created_at?: string
          data_prevista?: string | null
          descricao: string
          encerrado_em?: string | null
          encerrado_motivo?: string | null
          financeiro_id: string
          gatilho_outro?: string | null
          id?: string
          lancamento_id?: string | null
          observacao?: string | null
          parcelas_pagas?: number
          plano_conta_id?: string | null
          status?: string
          status_gatilho?: string
          tipo?: string
          total_parcelas?: number | null
          updated_at?: string
          user_id: string
          valor_parcela?: number | null
          valor_total: number
        }
        Update: {
          condicao_extincao?: string | null
          contratante?: string | null
          created_at?: string
          data_prevista?: string | null
          descricao?: string
          encerrado_em?: string | null
          encerrado_motivo?: string | null
          financeiro_id?: string
          gatilho_outro?: string | null
          id?: string
          lancamento_id?: string | null
          observacao?: string | null
          parcelas_pagas?: number
          plano_conta_id?: string | null
          status?: string
          status_gatilho?: string
          tipo?: string
          total_parcelas?: number | null
          updated_at?: string
          user_id?: string
          valor_parcela?: number | null
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "recebiveis_sem_data_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recebiveis_sem_data_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "recebiveis_sem_data_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recebiveis_sem_data_plano_conta_id_fkey"
            columns: ["plano_conta_id"]
            isOneToOne: false
            referencedRelation: "plano_contas"
            referencedColumns: ["id"]
          },
        ]
      }
      regras_conciliacao: {
        Row: {
          created_at: string
          financeiro_id: string
          id: string
          padrao_texto: string
          plano_conta_id: string | null
          tipo: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          financeiro_id: string
          id?: string
          padrao_texto: string
          plano_conta_id?: string | null
          tipo?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          financeiro_id?: string
          id?: string
          padrao_texto?: string
          plano_conta_id?: string | null
          tipo?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "regras_conciliacao_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regras_conciliacao_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "regras_conciliacao_plano_conta_id_fkey"
            columns: ["plano_conta_id"]
            isOneToOne: false
            referencedRelation: "plano_contas"
            referencedColumns: ["id"]
          },
        ]
      }
      relatorios_pastas: {
        Row: {
          created_at: string
          id: string
          nome: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      relatorios_salvos: {
        Row: {
          created_at: string
          filtro_conta: string
          filtro_data_fim: string | null
          filtro_data_inicio: string | null
          filtro_status: string
          filtro_tipo: string
          financeiro_id: string | null
          id: string
          modo: string
          nome: string
          pasta_id: string
          snapshot: Json | null
          termo: string
          total_creditos: number | null
          total_debitos: number | null
          total_saldo: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filtro_conta?: string
          filtro_data_fim?: string | null
          filtro_data_inicio?: string | null
          filtro_status?: string
          filtro_tipo?: string
          financeiro_id?: string | null
          id?: string
          modo?: string
          nome: string
          pasta_id: string
          snapshot?: Json | null
          termo?: string
          total_creditos?: number | null
          total_debitos?: number | null
          total_saldo?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          filtro_conta?: string
          filtro_data_fim?: string | null
          filtro_data_inicio?: string | null
          filtro_status?: string
          filtro_tipo?: string
          financeiro_id?: string | null
          id?: string
          modo?: string
          nome?: string
          pasta_id?: string
          snapshot?: Json | null
          termo?: string
          total_creditos?: number | null
          total_debitos?: number | null
          total_saldo?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "relatorios_salvos_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relatorios_salvos_financeiro_id_fkey"
            columns: ["financeiro_id"]
            isOneToOne: false
            referencedRelation: "vw_fechamento_financeiro"
            referencedColumns: ["financeiro_id"]
          },
          {
            foreignKeyName: "relatorios_salvos_pasta_id_fkey"
            columns: ["pasta_id"]
            isOneToOne: false
            referencedRelation: "relatorios_pastas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      vw_fechamento_financeiro: {
        Row: {
          a_pagar_previsto: number | null
          a_receber_previsto: number | null
          financeiro_id: string | null
          financeiro_nome: string | null
          financeiro_tipo: string | null
          resultado_realizado: number | null
          saldo_atual: number | null
          saldo_inicial_total: number | null
          total_entradas_realizadas: number | null
          total_saidas_realizadas: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      comercial_listar_organizacoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          admin_email: string
          admin_nome: string
          criada_em: string
          nome: string
          organizacao_id: string
          status: string
          tipo: string
          total_financeiros: number
          total_usuarios: number
        }[]
      }
      e_admin_organizacao: {
        Args: { p_organizacao_id: string }
        Returns: boolean
      }
      equipe_buscar_usuario_por_email: {
        Args: { p_email: string }
        Returns: string
      }
      equipe_listar_membros: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          financeiro_ids: string[]
          member_user_id: string
          nome: string
          pode_criar_empresas: boolean
        }[]
      }
      mover_categoria_para_grupo: {
        Args: { p_grupo_id: string; p_plano_conta_id: string }
        Returns: undefined
      }
      mover_categorias_para_grupo: {
        Args: { p_grupo_id: string; p_plano_conta_ids: string[] }
        Returns: number
      }
      organizacao_listar_usuarios: {
        Args: { p_organizacao_id: string }
        Returns: {
          created_at: string
          email: string
          nome: string
          papel: string
          user_id: string
        }[]
      }
      pertence_organizacao: {
        Args: { p_organizacao_id: string }
        Returns: boolean
      }
      usuario_pode_acessar_financeiro: {
        Args: { p_financeiro_id: string }
        Returns: boolean
      }
    }
    Enums: {
      patrimonio_bem_status: "ativo" | "vendido"
      patrimonio_bem_tipo:
        | "veiculo"
        | "imovel"
        | "equipamento"
        | "movel"
        | "outro"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      patrimonio_bem_status: ["ativo", "vendido"],
      patrimonio_bem_tipo: [
        "veiculo",
        "imovel",
        "equipamento",
        "movel",
        "outro",
      ],
    },
  },
} as const

