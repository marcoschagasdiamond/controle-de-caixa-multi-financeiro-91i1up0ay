-- =====================================================================
-- Patrimônio — etapa 3: anexos de documentos dos bens (PDF, imagens).
-- Tabela de metadados patrimonio_bens_anexos + bucket PRIVADO
-- "patrimonio-anexos" no Storage. Acesso segue o MESMO modelo dos bens:
-- quem pode acessar o financeiro do bem (dono, membro liberado, master)
-- pode ver/gerenciar os anexos (usuario_pode_acessar_financeiro).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Tabela de metadados
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.patrimonio_bens_anexos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bem_id uuid NOT NULL REFERENCES public.patrimonio_bens(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL,               -- nome de exibição (nome do arquivo)
  storage_path text NOT NULL,       -- caminho dentro do bucket
  tamanho bigint,                   -- bytes
  mime_type text,                   -- application/pdf, image/png, …
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_patrimonio_bens_anexos_bem
  ON public.patrimonio_bens_anexos (bem_id, created_at);
CREATE INDEX IF NOT EXISTS idx_patrimonio_bens_anexos_user
  ON public.patrimonio_bens_anexos (user_id);

-- ---------------------------------------------------------------------
-- 2) RLS da tabela — espelha a policy auth_all_patrimonio_bens, resolvendo
--    o financeiro via join com o bem (SECURITY DEFINER function pública).
-- ---------------------------------------------------------------------
ALTER TABLE public.patrimonio_bens_anexos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_all_patrimonio_bens_anexos" ON public.patrimonio_bens_anexos;
CREATE POLICY "auth_all_patrimonio_bens_anexos"
  ON public.patrimonio_bens_anexos
  FOR ALL TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.patrimonio_bens b
      WHERE b.id = bem_id
        AND (b.user_id = auth.uid() OR usuario_pode_acessar_financeiro(b.financeiro_id))
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.patrimonio_bens b
      WHERE b.id = bem_id
        AND (b.user_id = auth.uid() OR usuario_pode_acessar_financeiro(b.financeiro_id))
    )
  );

-- ---------------------------------------------------------------------
-- 3) Bucket privado "patrimonio-anexos"
-- ---------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('patrimonio-anexos', 'patrimonio-anexos', false)
ON CONFLICT (id) DO NOTHING;

-- Policies do Storage: o caminho é "<bem_id>/<uuid>-<arquivo>", então a
-- permissão é derivada do primeiro segmento (bem_id) via join com os bens.
DROP POLICY IF EXISTS "patrimonio_anexos_select" ON storage.objects;
CREATE POLICY "patrimonio_anexos_select"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'patrimonio-anexos'
    AND EXISTS (
      SELECT 1 FROM public.patrimonio_bens b
      WHERE b.id::text = (storage.foldername(name))[1]
        AND (b.user_id = auth.uid() OR usuario_pode_acessar_financeiro(b.financeiro_id))
    )
  );

DROP POLICY IF EXISTS "patrimonio_anexos_insert" ON storage.objects;
CREATE POLICY "patrimonio_anexos_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'patrimonio-anexos'
    AND EXISTS (
      SELECT 1 FROM public.patrimonio_bens b
      WHERE b.id::text = (storage.foldername(name))[1]
        AND (b.user_id = auth.uid() OR usuario_pode_acessar_financeiro(b.financeiro_id))
    )
  );

DROP POLICY IF EXISTS "patrimonio_anexos_update" ON storage.objects;
CREATE POLICY "patrimonio_anexos_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'patrimonio-anexos'
    AND EXISTS (
      SELECT 1 FROM public.patrimonio_bens b
      WHERE b.id::text = (storage.foldername(name))[1]
        AND (b.user_id = auth.uid() OR usuario_pode_acessar_financeiro(b.financeiro_id))
    )
  );

DROP POLICY IF EXISTS "patrimonio_anexos_delete" ON storage.objects;
CREATE POLICY "patrimonio_anexos_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'patrimonio-anexos'
    AND EXISTS (
      SELECT 1 FROM public.patrimonio_bens b
      WHERE b.id::text = (storage.foldername(name))[1]
        AND (b.user_id = auth.uid() OR usuario_pode_acessar_financeiro(b.financeiro_id))
    )
  );
