-- =====================================================================
-- Patrimônio — etapa 1 (fundação): cadastro de bens.
-- Tabela patrimonio_bens: cada bem pertence a um financeiro (empresa dona
-- do bem) dentro do user_id dono; segregação patrimonial igual a mutuos.
-- Sem baixa/venda nesta etapa (status existe para uso futuro).
-- =====================================================================

-- Tipos de bem (enum próprio, extensível por migração futura)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'patrimonio_bem_tipo') THEN
    CREATE TYPE public.patrimonio_bem_tipo AS ENUM
      ('veiculo', 'imovel', 'equipamento', 'movel', 'outro');
  END IF;
END $$;

-- Status do bem: 'ativo' em uso no patrimônio; 'vendido' reservado para a
-- etapa futura de baixa/venda (nada grava 'vendido' nesta rodada).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'patrimonio_bem_status') THEN
    CREATE TYPE public.patrimonio_bem_status AS ENUM ('ativo', 'vendido');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.patrimonio_bens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organizacao_id uuid REFERENCES public.organizacoes(id) ON DELETE SET NULL,
  financeiro_id uuid NOT NULL REFERENCES public.financeiros(id) ON DELETE CASCADE,
  tipo public.patrimonio_bem_tipo NOT NULL DEFAULT 'outro',
  nome text NOT NULL,
  descricao text,
  marca text,
  modelo text,
  numero_serie text,
  placa text,
  renavam text,
  ano_fabricacao integer,
  endereco text,
  matricula_imovel text,
  documento text,
  valor_aquisicao numeric(14,2) NOT NULL DEFAULT 0.00,
  data_aquisicao date NOT NULL DEFAULT CURRENT_DATE,
  forma_pagamento text,
  conta_id uuid REFERENCES public.contas(id) ON DELETE SET NULL,
  valor_mercado numeric(14,2),
  taxa_depreciacao_anual numeric(5,2) NOT NULL DEFAULT 0.00,
  status public.patrimonio_bem_status NOT NULL DEFAULT 'ativo',
  observacao text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_patrimonio_bens_financeiro
  ON public.patrimonio_bens (financeiro_id);
CREATE INDEX IF NOT EXISTS idx_patrimonio_bens_user
  ON public.patrimonio_bens (user_id);
CREATE INDEX IF NOT EXISTS idx_patrimonio_bens_organizacao
  ON public.patrimonio_bens (organizacao_id);

-- updated_at automático (mesmo comportamento das demais tabelas)
CREATE OR REPLACE FUNCTION public.patrimonio_bens_touch_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_patrimonio_bens_updated_at ON public.patrimonio_bens;
CREATE TRIGGER trg_patrimonio_bens_updated_at
  BEFORE UPDATE ON public.patrimonio_bens
  FOR EACH ROW EXECUTE FUNCTION public.patrimonio_bens_touch_updated_at();

-- Segregação patrimonial: conta vinculada (quando informada) deve pertencer
-- ao MESMO financeiro do bem — espelha validar_segregacao_mutuo.
CREATE OR REPLACE FUNCTION public.validar_segregacao_patrimonio()
RETURNS trigger AS $$
BEGIN
  IF NEW.conta_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.contas c
      WHERE c.id = NEW.conta_id AND c.financeiro_id = NEW.financeiro_id
    ) THEN
      RAISE EXCEPTION 'SEGREGAÇÃO PATRIMONIAL: a conta informada não pertence ao financeiro dono do bem.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validar_segregacao_patrimonio ON public.patrimonio_bens;
CREATE TRIGGER trg_validar_segregacao_patrimonio
  BEFORE INSERT OR UPDATE ON public.patrimonio_bens
  FOR EACH ROW EXECUTE FUNCTION public.validar_segregacao_patrimonio();

-- =====================================================================
-- RLS — mesmo padrão de mutuos (auth_all_*): dono do registro OU acesso
-- ao financeiro via equipe/organização (usuario_pode_acessar_financeiro).
-- =====================================================================
ALTER TABLE public.patrimonio_bens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_all_patrimonio_bens" ON public.patrimonio_bens;
CREATE POLICY "auth_all_patrimonio_bens"
  ON public.patrimonio_bens
  FOR ALL TO authenticated
  USING (
    user_id = auth.uid()
    OR usuario_pode_acessar_financeiro(financeiro_id)
  )
  WITH CHECK (
    user_id = auth.uid()
    OR usuario_pode_acessar_financeiro(financeiro_id)
  );
