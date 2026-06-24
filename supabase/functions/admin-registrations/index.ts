import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type AppRole = 'admin' | 'provider' | 'client';

interface AdminRequest {
  action: 'create' | 'update_role' | 'delete' | 'reset_password';
  userId?: string;
  email?: string;
  password?: string;
  fullName?: string;
  role?: AppRole;
}

async function assertAdmin(req: Request) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    throw new Error('Não autenticado');
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser();

  if (userError || !user) {
    throw new Error('Não autenticado');
  }

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profileError || profile?.role !== 'admin') {
    throw new Error('Acesso negado');
  }

  return { adminClient, currentUserId: user.id };
}

async function ensureRegistrationRecords(
  adminClient: ReturnType<typeof createClient>,
  userId: string,
  role: AppRole,
  fullName: string | null,
  email: string | null,
) {
  await adminClient.from('profiles').upsert(
    {
      id: userId,
      email,
      full_name: fullName,
      role,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );

  if (role === 'client') {
    await adminClient.from('clients').upsert(
      {
        user_id: userId,
        name: fullName ?? 'Cliente',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
  }

  if (role === 'provider') {
    const { data: existing } = await adminClient
      .from('providers')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (!existing) {
      await adminClient.from('providers').insert({
        user_id: userId,
        name: fullName ?? 'Prestador',
        email,
        is_approved: false,
        is_online: false,
      });
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { adminClient, currentUserId } = await assertAdmin(req);
    const body = (await req.json()) as AdminRequest;

    if (body.action === 'create') {
      if (!body.email || !body.password || !body.fullName || !body.role) {
        throw new Error('Dados incompletos');
      }
      if (body.password.length < 6) {
        throw new Error('Senha deve ter no mínimo 6 caracteres');
      }

      const { data, error } = await adminClient.auth.admin.createUser({
        email: body.email.trim().toLowerCase(),
        password: body.password,
        email_confirm: true,
        user_metadata: { full_name: body.fullName.trim(), role: body.role },
      });

      if (error) throw error;
      if (!data.user) throw new Error('Falha ao criar usuário');

      await ensureRegistrationRecords(
        adminClient,
        data.user.id,
        body.role,
        body.fullName.trim(),
        body.email.trim().toLowerCase(),
      );

      return new Response(JSON.stringify({ userId: data.user.id }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'update_role') {
      if (!body.userId || !body.role) {
        throw new Error('Dados incompletos');
      }
      if (body.userId === currentUserId && body.role !== 'admin') {
        throw new Error('Você não pode remover seu próprio acesso de administrador');
      }

      const { data: target } = await adminClient
        .from('profiles')
        .select('role, full_name, email')
        .eq('id', body.userId)
        .single();

      if (!target) throw new Error('Cadastro não encontrado');

      if (target.role === 'admin' && body.role !== 'admin') {
        const { count } = await adminClient
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('role', 'admin');
        if ((count ?? 0) <= 1) {
          throw new Error('Não é possível alterar o último administrador');
        }
      }

      await adminClient.from('profiles').update({ role: body.role }).eq('id', body.userId);
      await adminClient.auth.admin.updateUserById(body.userId, {
        user_metadata: { role: body.role },
      });
      await ensureRegistrationRecords(
        adminClient,
        body.userId,
        body.role,
        target.full_name,
        target.email,
      );

      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'delete') {
      if (!body.userId) throw new Error('Usuário não informado');
      if (body.userId === currentUserId) {
        throw new Error('Você não pode excluir sua própria conta');
      }

      const { data: target } = await adminClient
        .from('profiles')
        .select('role')
        .eq('id', body.userId)
        .single();

      if (!target) throw new Error('Cadastro não encontrado');

      if (target.role === 'admin') {
        const { count } = await adminClient
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('role', 'admin');
        if ((count ?? 0) <= 1) {
          throw new Error('Não é possível excluir o último administrador');
        }
      }

      const { error } = await adminClient.auth.admin.deleteUser(body.userId);
      if (error) throw error;

      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'reset_password') {
      if (!body.password || body.password.length < 6) {
        throw new Error('Senha deve ter no mínimo 6 caracteres');
      }

      let userId = body.userId ?? null;
      const email = body.email?.trim().toLowerCase() ?? null;
      const fullName = body.fullName?.trim() ?? null;
      const role = body.role ?? 'client';

      if (userId) {
        const { data: existingUser, error: getError } = await adminClient.auth.admin.getUserById(userId);
        if (getError || !existingUser.user) {
          userId = null;
        }
      }

      if (!userId && email) {
        const { data: listData } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const found = listData.users.find((item) => item.email?.toLowerCase() === email);
        userId = found?.id ?? null;
      }

      if (userId) {
        const { error } = await adminClient.auth.admin.updateUserById(userId, {
          password: body.password,
        });
        if (error) throw error;

        const { data: profile } = await adminClient
          .from('profiles')
          .select('full_name, email, role')
          .eq('id', userId)
          .maybeSingle();

        await ensureRegistrationRecords(
          adminClient,
          userId,
          (profile?.role as AppRole) ?? role,
          profile?.full_name ?? fullName,
          profile?.email ?? email,
        );

        return new Response(JSON.stringify({ userId }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (!email || !fullName) {
        throw new Error('Usuário não encontrado');
      }

      const { data, error } = await adminClient.auth.admin.createUser({
        email,
        password: body.password,
        email_confirm: true,
        user_metadata: { full_name: fullName, role },
      });

      if (error) throw error;
      if (!data.user) throw new Error('Falha ao criar usuário');

      await ensureRegistrationRecords(adminClient, data.user.id, role, fullName, email);

      return new Response(JSON.stringify({ userId: data.user.id }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    throw new Error('Ação inválida');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro inesperado';
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
