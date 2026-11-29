-- Limite de alerta de saldo baixo por conta bancária (opt-in: NULL = sem alerta).
alter table public.contas add column if not exists limite_alerta numeric(14, 2);

comment on column public.contas.limite_alerta is
  'Limite de saldo baixo (opcional). NULL = sem alerta. Quando o saldo projetado (atual + previstos + fixas + recorrentes) cruzar este valor em ate 7 dias, o Painel e Lancamentos exibem alerta.';

-- RLS: a coluna herda as políticas existentes da tabela contas (dono/equipe/organização
-- via usuario_pode_acessar_financeiro) — nenhuma política nova é necessária.
