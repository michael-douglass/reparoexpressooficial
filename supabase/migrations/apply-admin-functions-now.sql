-- Admin: criar, excluir e alterar função de cadastros

CREATE OR REPLACE FUNCTION public.admin_create_registration(
  p_email text,
  p_password text,
  p_full_name text,
  p_role public.app_role DEFAULT 'client'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_user_id uuid := gen_random_uuid();
  v_email text := lower(trim(p_email));
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF v_email IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'E-mail obrigatório';
  END IF;

  IF length(p_password) < 6 THEN
    RAISE EXCEPTION 'Senha deve ter no mínimo 6 caracteres';
  END IF;

  IF p_full_name IS NULL OR length(trim(p_full_name)) < 2 THEN
    RAISE EXCEPTION 'Nome deve ter no mínimo 2 caracteres';
  END IF;

  IF EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = v_email) THEN
    RAISE EXCEPTION 'E-mail já cadastrado';
  END IF;

  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_sent_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    is_super_admin
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    now(),
    jsonb_build_object('provider', 'email', 'providers', ARRAY['email']),
    jsonb_build_object('full_name', trim(p_full_name), 'role', p_role::text),
    now(),
    now(),
    false
  );

  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    v_user_id,
    v_user_id,
    jsonb_build_object(
      'sub', v_user_id::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    v_user_id::text,
    now(),
    now(),
    now()
  );

  RETURN v_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_registration_role(
  p_user_id uuid,
  p_role public.app_role
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Cadastro não encontrado';
  END IF;

  IF p_user_id = auth.uid() AND p_role <> 'admin' THEN
    RAISE EXCEPTION 'Você não pode remover seu próprio acesso de administrador';
  END IF;

  IF (SELECT role FROM public.profiles WHERE id = p_user_id) = 'admin'
     AND p_role <> 'admin'
     AND (SELECT count(*) FROM public.profiles WHERE role = 'admin') <= 1 THEN
    RAISE EXCEPTION 'Não é possível alterar o último administrador';
  END IF;

  UPDATE public.profiles
  SET role = p_role, updated_at = now()
  WHERE id = p_user_id;

  UPDATE auth.users
  SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb)
      || jsonb_build_object('role', p_role::text),
      updated_at = now()
  WHERE id = p_user_id;

  IF p_role = 'client' THEN
    INSERT INTO public.clients (user_id, name)
    SELECT p_user_id, COALESCE(p.full_name, 'Cliente')
    FROM public.profiles p
    WHERE p.id = p_user_id
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_registration(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Você não pode excluir sua própria conta';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Cadastro não encontrado';
  END IF;

  IF (SELECT role FROM public.profiles WHERE id = p_user_id) = 'admin'
     AND (SELECT count(*) FROM public.profiles WHERE role = 'admin') <= 1 THEN
    RAISE EXCEPTION 'Não é possível excluir o último administrador';
  END IF;

  DELETE FROM auth.users WHERE id = p_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_create_registration(text, text, text, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_registration_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_registration(uuid) TO authenticated;


-- Garante perfil e registros complementares (cliente/prestador)

CREATE OR REPLACE FUNCTION public.admin_ensure_registration_records(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_role public.app_role;
  v_full_name text;
  v_email text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Usuário de autenticação não encontrado';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, role)
  SELECT
    u.id,
    u.email,
    COALESCE(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1), 'Usuário'),
    CASE
      WHEN lower(u.email) = 'selvomichael@gmail.com' THEN 'admin'::public.app_role
      WHEN COALESCE(u.raw_user_meta_data->>'role', '') = 'admin' THEN 'admin'::public.app_role
      WHEN COALESCE(u.raw_user_meta_data->>'role', '') = 'provider' THEN 'provider'::public.app_role
      WHEN lower(u.email) LIKE '%prestador%' THEN 'provider'::public.app_role
      ELSE 'client'::public.app_role
    END
  FROM auth.users u
  WHERE u.id = p_user_id
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name),
    updated_at = now();

  SELECT role, full_name, email
  INTO v_role, v_full_name, v_email
  FROM public.profiles
  WHERE id = p_user_id;

  IF v_role = 'client' THEN
    INSERT INTO public.clients (user_id, name)
    VALUES (p_user_id, COALESCE(v_full_name, 'Cliente'))
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  IF v_role = 'provider' THEN
    INSERT INTO public.providers (user_id, name, email, is_approved, is_online)
    VALUES (
      p_user_id,
      COALESCE(v_full_name, 'Prestador'),
      v_email,
      false,
      false
    )
    ON CONFLICT (user_id) DO UPDATE SET
      name = COALESCE(EXCLUDED.name, public.providers.name),
      email = COALESCE(EXCLUDED.email, public.providers.email),
      updated_at = now();
  END IF;
END;
$$;

-- Redefine senha e cria cadastro ausente quando necessário

CREATE OR REPLACE FUNCTION public.admin_reset_registration_password(
  p_user_id uuid,
  p_password text,
  p_email text DEFAULT NULL,
  p_full_name text DEFAULT NULL,
  p_role public.app_role DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_user_id uuid := p_user_id;
  v_email text := lower(trim(p_email));
  v_full_name text := NULLIF(trim(p_full_name), '');
  v_role public.app_role := COALESCE(p_role, 'client');
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF p_password IS NULL OR length(p_password) < 6 THEN
    RAISE EXCEPTION 'Senha deve ter no mínimo 6 caracteres';
  END IF;

  IF v_user_id IS NOT NULL AND EXISTS (SELECT 1 FROM auth.users WHERE id = v_user_id) THEN
    UPDATE auth.users
    SET
      encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
      updated_at = now()
    WHERE id = v_user_id;

    PERFORM public.admin_ensure_registration_records(v_user_id);
    RETURN v_user_id;
  END IF;

  IF v_email IS NOT NULL AND EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = v_email) THEN
    SELECT id INTO v_user_id FROM auth.users WHERE lower(email) = v_email;

    UPDATE auth.users
    SET
      encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
      updated_at = now()
    WHERE id = v_user_id;

    PERFORM public.admin_ensure_registration_records(v_user_id);
    RETURN v_user_id;
  END IF;

  IF v_email IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Usuário não encontrado';
  END IF;

  IF v_full_name IS NULL OR length(v_full_name) < 2 THEN
    RAISE EXCEPTION 'Nome deve ter no mínimo 2 caracteres';
  END IF;

  v_user_id := public.admin_create_registration(v_email, p_password, v_full_name, v_role);
  PERFORM public.admin_ensure_registration_records(v_user_id);
  RETURN v_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_ensure_registration_records(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reset_registration_password(uuid, text, text, text, public.app_role) TO authenticated;
