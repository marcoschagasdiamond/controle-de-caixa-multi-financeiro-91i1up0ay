-- Pagamento parcial REAL: vínculo entre o previsto (saldo restante) e a origem.
-- O lançamento PREVISTO guarda lancamento_origem_id → id do lançamento pago (ou
-- do previsto anterior, encadeando pagamentos múltiplos até quitar).
ALTER TABLE public.lancamentos
  ADD COLUMN IF NOT EXISTS lancamento_origem_id uuid REFERENCES public.lancamentos(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_lancamentos_origem
  ON public.lancamentos (lancamento_origem_id)
  WHERE lancamento_origem_id IS NOT NULL;
