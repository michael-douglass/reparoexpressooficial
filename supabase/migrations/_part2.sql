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

