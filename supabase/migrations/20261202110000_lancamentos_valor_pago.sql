-- Pagamento parcial em lançamentos de despesa:
-- valor_pago guarda o efetivamente pago quando menor que o valor devido
-- (ex.: pensão de R$ 2.262,00 com R$ 1.500,00 pagos → saldo devedor R$ 762,00).
-- NULL = pagamento integral (comportamento padrão de todos os lançamentos).
-- A obrigação continua contando inteira pelo valor do lançamento (Fluxo de
-- Caixa, Necessidade de Caixa, extrato etc.) — valor_pago é só registro e
-- controle de saldo devedor.
ALTER TABLE public.lancamentos
  ADD COLUMN IF NOT EXISTS valor_pago numeric;

-- Comentário para documentação no banco
COMMENT ON COLUMN public.lancamentos.valor_pago IS
  'Valor efetivamente pago em pagamento parcial (NULL = quitado/integral). Saldo devedor = valor - valor_pago quando valor_pago < valor.';
