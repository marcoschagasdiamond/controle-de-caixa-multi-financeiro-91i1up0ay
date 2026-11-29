-- =====================================================================
-- Patrimônio — etapa 2: venda de bem com baixa automática.
-- 1) Colunas da venda em patrimonio_bens (histórico fica NO bem):
--    data_venda, valor_venda, resultado_venda (ganho > 0 / perda < 0) e
--    dados da entrada composta (recebido em dinheiro e em produto/troca).
-- 2) lancamentos.conta_id passa a aceitar NULL: o crédito da PARCELA EM
--    BEM (troca) é um recebimento sem conta bancária — a segregação
--    continua garantida quando a conta é informada.
-- =====================================================================

ALTER TABLE public.patrimonio_bens
  ADD COLUMN IF NOT EXISTS data_venda date,
  ADD COLUMN IF NOT EXISTS valor_venda numeric(14,2),
  ADD COLUMN IF NOT EXISTS resultado_venda numeric(14,2),
  ADD COLUMN IF NOT EXISTS valor_venda_dinheiro numeric(14,2),
  ADD COLUMN IF NOT EXISTS valor_venda_troca numeric(14,2),
  ADD COLUMN IF NOT EXISTS troca_descricao text,
  ADD COLUMN IF NOT EXISTS troca_valor_avaliado numeric(14,2),
  ADD COLUMN IF NOT EXISTS troca_cadastrada boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS troca_bem_id uuid REFERENCES public.patrimonio_bens(id) ON DELETE SET NULL;

-- Conta opcional no lançamento (parcela recebida em bem não tem conta)
ALTER TABLE public.lancamentos ALTER COLUMN conta_id DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.validar_segregacao_lancamento()
RETURNS trigger AS $function$
DECLARE
  conta_fin_id UUID;
BEGIN
  -- Segregação patrimonial garantida pela CONTA: quando informada,
  -- a conta precisa pertencer ao financeiro do lançamento.
  -- conta_id NULL = recebimento em bem (troca) — sem conta bancária.
  IF NEW.conta_id IS NOT NULL THEN
    SELECT financeiro_id INTO conta_fin_id FROM public.contas WHERE id = NEW.conta_id;
    IF conta_fin_id IS NULL OR conta_fin_id <> NEW.financeiro_id THEN
      RAISE EXCEPTION 'VIOLAÇÃO DE SEGREGAÇÃO PATRIMONIAL: A conta bancária informada não pertence ao financeiro selecionado.'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  -- Plano de contas é GLOBAL: qualquer categoria vale para qualquer financeiro.
  RETURN NEW;
END;
$function$ LANGUAGE plpgsql;

-- Índice para o filtro de vendidos
CREATE INDEX IF NOT EXISTS idx_patrimonio_bens_status
  ON public.patrimonio_bens (status);
