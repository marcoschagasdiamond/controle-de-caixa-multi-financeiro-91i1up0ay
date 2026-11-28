-- Conciliação automática ao realizar um lançamento.
-- Flag que distingue conciliação feita pela AUTOMAÇÃO (ao virar realizado)
-- da conciliação MANUAL feita pelo usuário na tela de Conciliação:
-- a automação só desfaz o que ela própria fez (flag true nunca veio do manual).
ALTER TABLE public.extrato_itens
  ADD COLUMN IF NOT EXISTS conciliacao_automatica boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_extrato_itens_pendentes_conta
  ON public.extrato_itens (conta_id, status)
  WHERE status = 'pendente';
