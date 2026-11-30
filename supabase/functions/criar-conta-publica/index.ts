import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

/**
 * criar-conta-publica — cadastro público da camada de comercialização (etapa 1).
 * Body: { nome: string, email: string, senha: string, nomeEmpresa: string }
 * Cria (via Admin API, service_role):
 *  1. usuário de autenticação (já confirmado — sem trava de e-mail no fluxo);
 *  2. a organização com o nome da empresa informado;
 *  3. o vínculo organizacao_usuarios com papel admin;
 *  4. o primeiro financeiro com o nome da empresa.
 * A criação de organização/financeiro usa o client autenticado do próprio
 * usuário (respeita o RLS existente — nada de bypass além do auth.admin).
 */
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { nome, email, senha, nomeEmpresa } = await req.json()
    const nomeLimpo = String(nome ?? '').trim()
    const emailLimpo = String(email ?? '')
      .trim()
      .toLowerCase()
    const empresaLimpa = String(nomeEmpresa ?? '').trim()

    if (!nomeLimpo || !emailLimpo || !empresaLimpa) {
      return new Response(JSON.stringify({ error: 'Informe nome, e-mail e nome da empresa.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      })
    }
    if (!senha || String(senha).length < 8) {
      return new Response(JSON.stringify({ error: 'A senha deve ter no mínimo 8 caracteres.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      })
    }

    const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!SERVICE_ROLE) {
      return new Response(
        JSON.stringify({ error: 'Chave de serviço não configurada no backend.' }),
        { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } },
      )
    }
    const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL') ?? '', SERVICE_ROLE, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // 1. Usuário de autenticação (Admin API: nasce já confirmado).
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: emailLimpo,
      password: String(senha),
      email_confirm: true,
      user_metadata: { name: nomeLimpo, origem: 'cadastro_publico' },
    })
    if (createErr) {
      const msg = createErr.message ?? 'Erro ao criar o usuário.'
      const amigavel = /already.*registered|already.*exists|duplicate/i.test(msg)
        ? 'Este e-mail já está cadastrado. Faça login ou use outro e-mail.'
        : msg
      return new Response(JSON.stringify({ error: amigavel }), {
        status: createErr.status && createErr.status >= 400 ? createErr.status : 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      })
    }
    const userId = created.user?.id
    if (!userId) {
      return new Response(JSON.stringify({ error: 'Falha ao criar o usuário.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      })
    }

    // 2. Organização + 3. Vínculo admin (o trigger handle_nova_organizacao
    //    já cria o vínculo; o upsert aqui é garantia extra, sem custo).
    const { data: org, error: orgErr } = await supabaseAdmin
      .from('organizacoes')
      .insert({ nome: empresaLimpa, criada_por: userId })
      .select()
      .single()
    if (orgErr || !org) {
      // Rollback: não deixa usuário órfão sem organização.
      await supabaseAdmin.auth.admin.deleteUser(userId)
      return new Response(
        JSON.stringify({ error: orgErr?.message ?? 'Erro ao criar a organização.' }),
        { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } },
      )
    }

    const { error: vincErr } = await supabaseAdmin
      .from('organizacao_usuarios')
      .upsert(
        { organizacao_id: org.id, user_id: userId, papel: 'admin' },
        { onConflict: 'organizacao_id,user_id' },
      )
    if (vincErr) {
      await supabaseAdmin.auth.admin.deleteUser(userId)
      await supabaseAdmin.from('organizacoes').delete().eq('id', org.id)
      return new Response(JSON.stringify({ error: vincErr.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      })
    }

    // 4. Primeiro financeiro com o nome da empresa.
    const { error: finErr } = await supabaseAdmin.from('financeiros').insert({
      user_id: userId,
      nome: empresaLimpa,
      tipo: 'PJ',
      organizacao_id: org.id,
      classificacao: 'propria',
    })
    if (finErr) {
      await supabaseAdmin.auth.admin.deleteUser(userId)
      await supabaseAdmin.from('organizacoes').delete().eq('id', org.id)
      return new Response(
        JSON.stringify({ error: 'Usuário criado, mas falhou ao criar a empresa inicial.' }),
        { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } },
      )
    }

    return new Response(
      JSON.stringify({ ok: true, user: { id: userId, email: emailLimpo }, organizacao: org.id }),
      { headers: { 'Content-Type': 'application/json', ...corsHeaders } },
    )
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message ?? 'Erro inesperado.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    })
  }
})
