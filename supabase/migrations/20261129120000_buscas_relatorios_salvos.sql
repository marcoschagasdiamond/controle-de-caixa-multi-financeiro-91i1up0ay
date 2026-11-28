-- Buscas salvas (chips) + Relatórios (pastas e relatórios vivos/congelados).
-- Regra de acesso no padrão do projeto: o DONO (user_id) sempre vê os seus;
-- membros da equipe acessam os registros cujo financeiro lhes foi liberado
-- (usuario_pode_acessar_financeiro). Financeiro é opcional: quando o chip/
-- relatório não fixa empresa, só o dono vê (fallback user_id).

CREATE TABLE IF NOT EXISTS public.buscas_salvas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  financeiro_id uuid REFERENCES public.financeiros(id) ON DELETE CASCADE,
  nome text NOT NULL,
  termo text NOT NULL DEFAULT '',
  filtro_conta text NOT NULL DEFAULT 'todas',
  filtro_tipo text NOT NULL DEFAULT 'todos',
  filtro_status text NOT NULL DEFAULT 'todos',
  filtro_data_inicio date,
  filtro_data_fim date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.buscas_salvas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS buscas_salvas_select ON public.buscas_salvas;
CREATE POLICY buscas_salvas_select ON public.buscas_salvas
  FOR SELECT USING (
    user_id = auth.uid()
    OR (financeiro_id IS NOT NULL AND public.usuario_pode_acessar_financeiro(financeiro_id))
  );
DROP POLICY IF EXISTS buscas_salvas_insert ON public.buscas_salvas;
CREATE POLICY buscas_salvas_insert ON public.buscas_salvas
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND (financeiro_id IS NULL OR public.usuario_pode_acessar_financeiro(financeiro_id))
  );
DROP POLICY IF EXISTS buscas_salvas_update ON public.buscas_salvas;
CREATE POLICY buscas_salvas_update ON public.buscas_salvas
  FOR UPDATE USING (
    user_id = auth.uid()
    OR (financeiro_id IS NOT NULL AND public.usuario_pode_acessar_financeiro(financeiro_id))
  );
DROP POLICY IF EXISTS buscas_salvas_delete ON public.buscas_salvas;
CREATE POLICY buscas_salvas_delete ON public.buscas_salvas
  FOR DELETE USING (
    user_id = auth.uid()
    OR (financeiro_id IS NOT NULL AND public.usuario_pode_acessar_financeiro(financeiro_id))
  );

CREATE INDEX IF NOT EXISTS idx_buscas_salvas_user ON public.buscas_salvas(user_id);

CREATE TABLE IF NOT EXISTS public.relatorios_pastas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.relatorios_pastas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS relatorios_pastas_select ON public.relatorios_pastas;
CREATE POLICY relatorios_pastas_select ON public.relatorios_pastas
  FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS relatorios_pastas_insert ON public.relatorios_pastas;
CREATE POLICY relatorios_pastas_insert ON public.relatorios_pastas
  FOR INSERT WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS relatorios_pastas_update ON public.relatorios_pastas;
CREATE POLICY relatorios_pastas_update ON public.relatorios_pastas
  FOR UPDATE USING (user_id = auth.uid());
DROP POLICY IF EXISTS relatorios_pastas_delete ON public.relatorios_pastas;
CREATE POLICY relatorios_pastas_delete ON public.relatorios_pastas
  FOR DELETE USING (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS idx_relatorios_pastas_user ON public.relatorios_pastas(user_id);

CREATE TABLE IF NOT EXISTS public.relatorios_salvos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pasta_id uuid NOT NULL REFERENCES public.relatorios_pastas(id) ON DELETE CASCADE,
  financeiro_id uuid REFERENCES public.financeiros(id) ON DELETE CASCADE,
  nome text NOT NULL,
  -- 'vivo': guarda só os filtros (refaz a busca ao abrir); 'congelado': guarda
  -- o snapshot do dia (linhas + totais) e nunca muda.
  modo text NOT NULL DEFAULT 'vivo' CHECK (modo IN ('vivo','congelado')),
  -- Filtros (usados pelo vivo e exibidos no cabeçalho do congelado)
  termo text NOT NULL DEFAULT '',
  filtro_conta text NOT NULL DEFAULT 'todas',
  filtro_tipo text NOT NULL DEFAULT 'todos',
  filtro_status text NOT NULL DEFAULT 'todos',
  filtro_data_inicio date,
  filtro_data_fim date,
  -- Snapshot (congelado)
  snapshot jsonb,
  total_creditos numeric,
  total_debitos numeric,
  total_saldo numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.relatorios_salvos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS relatorios_salvos_select ON public.relatorios_salvos;
CREATE POLICY relatorios_salvos_select ON public.relatorios_salvos
  FOR SELECT USING (
    user_id = auth.uid()
    OR (financeiro_id IS NOT NULL AND public.usuario_pode_acessar_financeiro(financeiro_id))
  );
DROP POLICY IF EXISTS relatorios_salvos_insert ON public.relatorios_salvos;
CREATE POLICY relatorios_salvos_insert ON public.relatorios_salvos
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND (financeiro_id IS NULL OR public.usuario_pode_acessar_financeiro(financeiro_id))
  );
DROP POLICY IF EXISTS relatorios_salvos_update ON public.relatorios_salvos;
CREATE POLICY relatorios_salvos_update ON public.relatorios_salvos
  FOR UPDATE USING (
    user_id = auth.uid()
    OR (financeiro_id IS NOT NULL AND public.usuario_pode_acessar_financeiro(financeiro_id))
  );
DROP POLICY IF EXISTS relatorios_salvos_delete ON public.relatorios_salvos;
CREATE POLICY relatorios_salvos_delete ON public.relatorios_salvos
  FOR DELETE USING (
    user_id = auth.uid()
    OR (financeiro_id IS NOT NULL AND public.usuario_pode_acessar_financeiro(financeiro_id))
  );

CREATE INDEX IF NOT EXISTS idx_relatorios_salvos_pasta ON public.relatorios_salvos(pasta_id);
CREATE INDEX IF NOT EXISTS idx_relatorios_salvos_user ON public.relatorios_salvos(user_id);
