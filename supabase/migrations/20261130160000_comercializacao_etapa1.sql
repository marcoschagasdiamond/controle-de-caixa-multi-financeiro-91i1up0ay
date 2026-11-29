-- Comercialização — etapa 1
-- 1) Campo status na organização: todas nascem 'ativa'; pronto para
--    bloqueio por inadimplência/planos nas etapas seguintes (sem mexer no RLS).
alter table public.organizacoes
  add column if not exists status text not null default 'ativa';

comment on column public.organizacoes.status is
  'Status comercial da organização: ativa | suspensa | cancelada (etapas 2/3).';

-- 2) Painel do dono: lista TODAS as organizações com dono, nº de usuários e
--    nº de financeiros. Dono do sistema = primeiro admin da organização mais
--    antiga (a organização original do dono). Quem não é o dono recebe vazio.
--    SECURITY DEFINER só para a leitura agregada — não altera nenhuma policy.
create or replace function public.comercial_listar_organizacoes()
returns table (
  organizacao_id uuid,
  nome text,
  tipo text,
  status text,
  criada_em timestamptz,
  admin_nome text,
  admin_email text,
  total_usuarios bigint,
  total_financeiros bigint
)
language sql
stable
security definer
set search_path = 'public'
as $$
  with dono as (
    select ou.user_id
    from public.organizacao_usuarios ou
    join public.organizacoes o on o.id = ou.organizacao_id
    where ou.papel = 'admin'
    order by o.created_at asc, ou.created_at asc
    limit 1
  )
  select
    o.id,
    o.nome,
    o.tipo,
    o.status,
    o.created_at,
    coalesce(u.raw_user_meta_data->>'name', '') as admin_nome,
    u.email as admin_email,
    (select count(*) from public.organizacao_usuarios x where x.organizacao_id = o.id) as total_usuarios,
    (select count(*) from public.financeiros f where f.organizacao_id = o.id) as total_financeiros
  from public.organizacoes o
  left join lateral (
    select ou2.user_id
    from public.organizacao_usuarios ou2
    where ou2.organizacao_id = o.id and ou2.papel = 'admin'
    order by ou2.created_at asc
    limit 1
  ) a on true
  left join auth.users u on u.id = a.user_id
  where exists (select 1 from dono where dono.user_id = auth.uid())
  order by o.created_at asc
$$;
