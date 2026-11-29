-- Contratos sem Data: a planilha de recebíveis passa a ter dois tipos.
-- 'receber'  = comportamento original (contratos a receber, intacto);
-- 'pagar'    = acordos a PAGAR sem data definida, parcelados, com condição
--              de extinção (ex.: "se vender outro carro, cessa o depósito").
-- Campos novos (só usados pelo tipo 'pagar'; receber ignora):
--   valor_parcela      — valor de cada parcela (cálculo mútuo com o total)
--   parcelas_pagas     — contador de parcelas pagas (1..total_parcelas)
--   condicao_extincao  — texto livre da condição de extinção do acordo
--   encerrado_em / encerrado_motivo — quando status = 'encerrado_por_acordo'
-- RLS intocado: a policy FOR ALL existente (user_id ou
-- usuario_pode_acessar_financeiro) continua regendo a tabela.

ALTER TABLE public.recebiveis_sem_data
  ADD COLUMN IF NOT EXISTS tipo TEXT NOT NULL DEFAULT 'receber';

ALTER TABLE public.recebiveis_sem_data
  ADD COLUMN IF NOT EXISTS condicao_extincao TEXT;

ALTER TABLE public.recebiveis_sem_data
  ADD COLUMN IF NOT EXISTS valor_parcela NUMERIC(14, 2);

ALTER TABLE public.recebiveis_sem_data
  ADD COLUMN IF NOT EXISTS parcelas_pagas INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.recebiveis_sem_data
  ADD COLUMN IF NOT EXISTS encerrado_em TIMESTAMPTZ;

ALTER TABLE public.recebiveis_sem_data
  ADD COLUMN IF NOT EXISTS encerrado_motivo TEXT;

-- tipo: receber | pagar
ALTER TABLE public.recebiveis_sem_data
  DROP CONSTRAINT IF EXISTS recebiveis_sem_data_tipo_check;
ALTER TABLE public.recebiveis_sem_data
  ADD CONSTRAINT recebiveis_sem_data_tipo_check
  CHECK (tipo IN ('receber', 'pagar'));

-- status ganha 'encerrado_por_acordo' (encerra sem lançar todas as parcelas)
ALTER TABLE public.recebiveis_sem_data
  DROP CONSTRAINT IF EXISTS recebiveis_sem_data_status_check;
ALTER TABLE public.recebiveis_sem_data
  ADD CONSTRAINT recebiveis_sem_data_status_check
  CHECK (status IN ('pendente', 'convertido', 'encerrado_por_acordo'));

-- Contratos a pagar: parcelas pagas não pode passar do total (quando definido)
ALTER TABLE public.recebiveis_sem_data
  DROP CONSTRAINT IF EXISTS recebiveis_sem_data_parcelas_pagas_check;
ALTER TABLE public.recebiveis_sem_data
  ADD CONSTRAINT recebiveis_sem_data_parcelas_pagas_check
  CHECK (parcelas_pagas >= 0 AND (total_parcelas IS NULL OR parcelas_pagas <= total_parcelas));
