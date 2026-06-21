-- MVP Reparo Expresso - Fresh schema
-- Drop existing public objects (preserve auth schema)

DO $$ DECLARE r RECORD;
BEGIN
  FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
    EXECUTE 'DROP TABLE IF EXISTS public.' || quote_ident(r.tablename) || ' CASCADE';
  END LOOP;
  FOR r IN (
    SELECT typname FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typtype = 'e'
      AND NOT EXISTS (
        SELECT 1 FROM pg_depend d
        JOIN pg_extension e ON e.oid = d.refobjid
        WHERE d.objid = t.oid AND d.deptype = 'e'
      )
  ) LOOP
    EXECUTE 'DROP TYPE IF EXISTS public.' || quote_ident(r.typname) || ' CASCADE';
  END LOOP;
END $$;

-- Enums
CREATE TYPE public.app_role AS ENUM ('admin', 'provider', 'client');
CREATE TYPE public.service_request_status AS ENUM (
  'aguardando', 'aceito', 'a_caminho', 'em_andamento', 'concluido', 'cancelado'
);

-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  role public.app_role NOT NULL DEFAULT 'client',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Service catalog
CREATE TABLE public.service_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  icon_key TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.professions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.service_groups(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  icon_key TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.sub_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profession_id UUID NOT NULL REFERENCES public.professions(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(profession_id, slug)
);

-- Providers & clients
CREATE TABLE public.providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  photo_url TEXT,
  bio TEXT,
  address TEXT,
  neighborhood TEXT,
  city TEXT,
  state TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  is_online BOOLEAN NOT NULL DEFAULT false,
  is_approved BOOLEAN NOT NULL DEFAULT false,
  is_blocked BOOLEAN NOT NULL DEFAULT false,
  rejection_reason TEXT,
  rating NUMERIC(3,2) NOT NULL DEFAULT 5.00,
  total_reviews INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.provider_professions (
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  profession_id UUID NOT NULL REFERENCES public.professions(id) ON DELETE CASCADE,
  PRIMARY KEY (provider_id, profession_id)
);

CREATE TABLE public.provider_sub_services (
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  sub_service_id UUID NOT NULL REFERENCES public.sub_services(id) ON DELETE CASCADE,
  PRIMARY KEY (provider_id, sub_service_id)
);

CREATE TABLE public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT,
  photo_url TEXT,
  addresses JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Geography
CREATE TABLE public.cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  state TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(name, state)
);

CREATE TABLE public.neighborhoods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id UUID NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(city_id, name)
);

-- Service requests & chat
CREATE TABLE public.service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  provider_id UUID REFERENCES public.providers(id) ON DELETE SET NULL,
  profession_id UUID NOT NULL REFERENCES public.professions(id),
  sub_service_id UUID REFERENCES public.sub_services(id),
  status public.service_request_status NOT NULL DEFAULT 'aguardando',
  description TEXT,
  address TEXT,
  neighborhood TEXT,
  city TEXT,
  state TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  decline_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_role public.app_role NOT NULL,
  sender_name TEXT,
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Helpers
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role public.app_role;
  meta_role TEXT;
BEGIN
  meta_role := NEW.raw_user_meta_data->>'role';
  IF meta_role = 'provider' THEN
    user_role := 'provider';
  ELSIF meta_role = 'admin' THEN
    user_role := 'admin';
  ELSE
    user_role := 'client';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', ''), user_role);

  IF user_role = 'client' THEN
    INSERT INTO public.clients (user_id, name)
    VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', 'Cliente'));
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.find_nearby_providers(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_profession_id UUID,
  p_sub_service_id UUID DEFAULT NULL,
  p_radius_km DOUBLE PRECISION DEFAULT 15
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  photo_url TEXT,
  rating NUMERIC,
  total_reviews INT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  distance_km DOUBLE PRECISION,
  is_online BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    p.name,
    p.photo_url,
    p.rating,
    p.total_reviews,
    p.latitude,
    p.longitude,
    (
      6371 * acos(
        LEAST(1.0, GREATEST(-1.0,
          cos(radians(p_lat)) * cos(radians(p.latitude)) *
          cos(radians(p.longitude) - radians(p_lng)) +
          sin(radians(p_lat)) * sin(radians(p.latitude))
        ))
      )
    ) AS distance_km,
    p.is_online
  FROM public.providers p
  INNER JOIN public.provider_professions pp ON pp.provider_id = p.id
  WHERE p.is_approved = true
    AND p.is_blocked = false
    AND p.is_online = true
    AND p.latitude IS NOT NULL
    AND p.longitude IS NOT NULL
    AND pp.profession_id = p_profession_id
    AND (
      p_sub_service_id IS NULL OR EXISTS (
        SELECT 1 FROM public.provider_sub_services pss
        WHERE pss.provider_id = p.id AND pss.sub_service_id = p_sub_service_id
      )
    )
    AND (
      6371 * acos(
        LEAST(1.0, GREATEST(-1.0,
          cos(radians(p_lat)) * cos(radians(p.latitude)) *
          cos(radians(p.longitude) - radians(p_lng)) +
          sin(radians(p_lat)) * sin(radians(p.latitude))
        ))
      )
    ) <= p_radius_km
  ORDER BY distance_km ASC;
$$;

-- Triggers
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER providers_updated_at BEFORE UPDATE ON public.providers
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER clients_updated_at BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER service_requests_updated_at BEFORE UPDATE ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sub_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_professions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_sub_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.neighborhoods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY profiles_select ON public.profiles FOR SELECT TO authenticated
  USING (true);
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY profiles_admin_all ON public.profiles FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Catalog: public read, admin write
CREATE POLICY service_groups_read ON public.service_groups FOR SELECT TO authenticated, anon USING (is_active = true);
CREATE POLICY service_groups_admin ON public.service_groups FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY professions_read ON public.professions FOR SELECT TO authenticated, anon USING (is_active = true);
CREATE POLICY professions_admin ON public.professions FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY sub_services_read ON public.sub_services FOR SELECT TO authenticated, anon USING (is_active = true);
CREATE POLICY sub_services_admin ON public.sub_services FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Providers
CREATE POLICY providers_public_read ON public.providers FOR SELECT TO authenticated
  USING (is_approved = true AND is_blocked = false);
CREATE POLICY providers_own_read ON public.providers FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY providers_own_insert ON public.providers FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY providers_own_update ON public.providers FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());
CREATE POLICY providers_admin ON public.providers FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY provider_professions_read ON public.provider_professions FOR SELECT TO authenticated USING (true);
CREATE POLICY provider_professions_write ON public.provider_professions FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.providers p WHERE p.id = provider_id AND (p.user_id = auth.uid() OR public.is_admin()))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.providers p WHERE p.id = provider_id AND (p.user_id = auth.uid() OR public.is_admin()))
  );

CREATE POLICY provider_sub_services_read ON public.provider_sub_services FOR SELECT TO authenticated USING (true);
CREATE POLICY provider_sub_services_write ON public.provider_sub_services FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.providers p WHERE p.id = provider_id AND (p.user_id = auth.uid() OR public.is_admin()))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.providers p WHERE p.id = provider_id AND (p.user_id = auth.uid() OR public.is_admin()))
  );

-- Clients
CREATE POLICY clients_own ON public.clients FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());
CREATE POLICY clients_select ON public.clients FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- Cities & neighborhoods
CREATE POLICY cities_read ON public.cities FOR SELECT TO authenticated, anon USING (is_active = true);
CREATE POLICY cities_admin ON public.cities FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY neighborhoods_read ON public.neighborhoods FOR SELECT TO authenticated, anon USING (is_active = true);
CREATE POLICY neighborhoods_admin ON public.neighborhoods FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Service requests
CREATE POLICY service_requests_client ON public.service_requests FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid())
    OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.providers p WHERE p.id = provider_id AND p.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid())
    OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.providers p WHERE p.id = provider_id AND p.user_id = auth.uid())
  );

-- Chat
CREATE POLICY chat_read ON public.chat_messages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      JOIN public.clients c ON c.id = sr.client_id
      LEFT JOIN public.providers p ON p.id = sr.provider_id
      WHERE sr.id = request_id AND (c.user_id = auth.uid() OR p.user_id = auth.uid() OR public.is_admin())
    )
  );
CREATE POLICY chat_insert ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid() AND EXISTS (
      SELECT 1 FROM public.service_requests sr
      JOIN public.clients c ON c.id = sr.client_id
      LEFT JOIN public.providers p ON p.id = sr.provider_id
      WHERE sr.id = request_id AND (c.user_id = auth.uid() OR p.user_id = auth.uid())
    )
  );

-- Storage bucket for avatars
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS avatars_public_read ON storage.objects;
DROP POLICY IF EXISTS avatars_upload ON storage.objects;
DROP POLICY IF EXISTS avatars_update ON storage.objects;
DROP POLICY IF EXISTS avatars_delete ON storage.objects;

CREATE POLICY avatars_public_read ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'avatars');
CREATE POLICY avatars_upload ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY avatars_update ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY avatars_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Realtime
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.service_requests;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Seed catalog
INSERT INTO public.service_groups (slug, label, icon_key, sort_order) VALUES
  ('casa', 'Casa e Reforma', 'home', 0),
  ('veiculo', 'Veículo e Auto socorro', 'car', 1),
  ('outros', 'Outros', 'wrench', 2);

-- Casa professions
WITH g AS (SELECT id FROM public.service_groups WHERE slug = 'casa')
INSERT INTO public.professions (group_id, slug, name, description, icon_key, sort_order)
SELECT g.id, v.slug, v.name, v.description, v.icon_key, v.sort_order
FROM g, (VALUES
  ('encanador', 'Encanador / Hidráulica', 'Reparos de vazamentos, torneiras, encanamentos e caixa d''água', 'droplets', 0),
  ('eletricista', 'Eletricista', 'Instalações elétricas, chuveiro, lâmpadas e quadro de luz', 'zap', 1),
  ('pedreiro', 'Pedreiro / Alvenaria', 'Reboco, pisos, pequenos reparos e muros', 'hammer', 2),
  ('pintor', 'Pintor', 'Pintura interna, externa e textura', 'paintbrush', 3),
  ('marceneiro', 'Marceneiro', 'Móveis planejados, consertos e portas', 'axe', 4),
  ('serralheiro', 'Serralheiro', 'Portões, grades e fechaduras', 'shield', 5),
  ('ar_condicionado', 'Ar Condicionado', 'Instalação, limpeza e recarga de gás', 'wind', 6),
  ('limpeza', 'Limpeza / Faxina', 'Limpeza residencial, pós-obra e caixa d''água', 'sparkles', 7),
  ('reparo_geral', 'Reparo Geral', 'Pequenos consertos diversos', 'wrench', 8)
) AS v(slug, name, description, icon_key, sort_order);

-- Veiculo professions
WITH g AS (SELECT id FROM public.service_groups WHERE slug = 'veiculo')
INSERT INTO public.professions (group_id, slug, name, description, icon_key, sort_order)
SELECT g.id, v.slug, v.name, v.description, v.icon_key, v.sort_order
FROM g, (VALUES
  ('borracheiro', 'Borracheiro', 'Troca, conserto e calibragem de pneus', 'circle', 0),
  ('guincho', 'Guincho / Reboque', 'Pane seca, reboque e socorro na via', 'truck', 1),
  ('mecanico_leve', 'Mecânico Leve', 'Bateria, partida auxiliar e diagnóstico', 'settings', 2),
  ('chaveiro_auto', 'Chaveiro Automotivo', 'Abertura de veículo e chave codificada', 'key', 3)
) AS v(slug, name, description, icon_key, sort_order);

-- Outros professions
WITH g AS (SELECT id FROM public.service_groups WHERE slug = 'outros')
INSERT INTO public.professions (group_id, slug, name, description, icon_key, sort_order)
SELECT g.id, v.slug, v.name, v.description, v.icon_key, v.sort_order
FROM g, (VALUES
  ('chaveiro_res', 'Chaveiro Residencial', 'Fechaduras, cópias de chave e troca de segredo', 'key-round', 0),
  ('montador', 'Montador', 'TV, móveis e eletrodomésticos', 'package', 1),
  ('jardineiro', 'Jardineiro', 'Corte de grama, poda e paisagismo básico', 'tree-pine', 2)
) AS v(slug, name, description, icon_key, sort_order);

-- Sub-services helper via inserts
INSERT INTO public.sub_services (profession_id, slug, name, sort_order)
SELECT p.id, s.slug, s.name, s.sort_order
FROM public.professions p
JOIN (VALUES
  ('encanador', 'vazamento', 'Vazamento', 0),
  ('encanador', 'torneira', 'Troca de torneira', 1),
  ('encanador', 'desentupimento', 'Desentupimento', 2),
  ('encanador', 'caixa_dagua', 'Caixa d''água', 3),
  ('encanador', 'chuveiro', 'Chuveiro', 4),
  ('eletricista', 'lampada', 'Lâmpada', 0),
  ('eletricista', 'chuveiro_eletrico', 'Chuveiro elétrico', 1),
  ('eletricista', 'tomada', 'Tomada/interruptor', 2),
  ('eletricista', 'quadro_luz', 'Quadro de luz', 3),
  ('eletricista', 'instalacao_predial', 'Instalação predial', 4),
  ('pedreiro', 'reboco', 'Reboco', 0),
  ('pedreiro', 'piso', 'Assentamento de piso', 1),
  ('pedreiro', 'reparos', 'Pequenos reparos', 2),
  ('pedreiro', 'muro', 'Muro/mureta', 3),
  ('pintor', 'interna', 'Pintura interna', 0),
  ('pintor', 'externa', 'Pintura externa', 1),
  ('pintor', 'textura', 'Textura', 2),
  ('marceneiro', 'planejado', 'Móvel planejado', 0),
  ('marceneiro', 'conserto', 'Conserto de móvel', 1),
  ('marceneiro', 'portas', 'Portas', 2),
  ('serralheiro', 'portao', 'Portão', 0),
  ('serralheiro', 'grade', 'Grade', 1),
  ('serralheiro', 'fechadura', 'Fechadura/cadeado', 2),
  ('ar_condicionado', 'instalacao', 'Instalação', 0),
  ('ar_condicionado', 'limpeza', 'Limpeza', 1),
  ('ar_condicionado', 'recarga', 'Recarga de gás', 2),
  ('limpeza', 'residencial', 'Residencial', 0),
  ('limpeza', 'pos_obra', 'Pós-obra', 1),
  ('limpeza', 'caixa_dagua', 'Caixa d''água', 2),
  ('reparo_geral', 'diversos', 'Consertos diversos', 0),
  ('borracheiro', 'troca_pneu', 'Troca de pneu', 0),
  ('borracheiro', 'conserto_pneu', 'Conserto de pneu', 1),
  ('borracheiro', 'calibragem', 'Calibragem', 2),
  ('guincho', 'pane_seca', 'Pane seca', 0),
  ('guincho', 'reboque_curto', 'Reboque curto', 1),
  ('guincho', 'reboque_longo', 'Reboque longo', 2),
  ('guincho', 'socorro_via', 'Socorro na via', 3),
  ('mecanico_leve', 'bateria', 'Bateria', 0),
  ('mecanico_leve', 'partida', 'Partida auxiliar', 1),
  ('mecanico_leve', 'diagnostico', 'Diagnóstico inicial', 2),
  ('chaveiro_auto', 'abertura', 'Abertura de veículo', 0),
  ('chaveiro_auto', 'codificada', 'Chave codificada', 1),
  ('chaveiro_res', 'fechadura', 'Fechadura', 0),
  ('chaveiro_res', 'copia', 'Cópia de chave', 1),
  ('chaveiro_res', 'segredo', 'Troca de segredo', 2),
  ('montador', 'tv', 'TV', 0),
  ('montador', 'moveis', 'Móveis', 1),
  ('montador', 'eletro', 'Eletrodomésticos', 2),
  ('jardineiro', 'grama', 'Corte de grama', 0),
  ('jardineiro', 'poda', 'Poda', 1),
  ('jardineiro', 'paisagismo', 'Paisagismo básico', 2)
) AS s(prof_slug, slug, name, sort_order) ON p.slug = s.prof_slug;

-- Restore admin role for existing admin user
INSERT INTO public.profiles (id, email, full_name, role)
SELECT u.id, u.email, COALESCE(u.raw_user_meta_data->>'full_name', ''),
  CASE WHEN lower(u.email) = 'selvomichael@gmail.com' THEN 'admin'::public.app_role
       WHEN lower(u.email) LIKE '%prestador%' THEN 'provider'::public.app_role
       ELSE 'client'::public.app_role END
FROM auth.users u
ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, role = EXCLUDED.role, full_name = EXCLUDED.full_name;

INSERT INTO public.clients (user_id, name)
SELECT p.id, COALESCE(p.full_name, 'Cliente') FROM public.profiles p
WHERE p.role = 'client'
ON CONFLICT (user_id) DO NOTHING;

UPDATE public.profiles SET role = 'admin', full_name = 'Michael'
WHERE lower(email) = 'selvomichael@gmail.com';

-- Seed sample city
INSERT INTO public.cities (name, state) VALUES ('São Paulo', 'SP'), ('Rio de Janeiro', 'RJ')
ON CONFLICT (name, state) DO NOTHING;
