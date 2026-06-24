-- Maps: live provider location, service areas, and proximity RPCs

-- 1. Live location columns on providers
ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS current_latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS current_longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS location_updated_at TIMESTAMPTZ;

-- 2. Service areas table
CREATE TABLE IF NOT EXISTS public.service_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  shape_type TEXT NOT NULL CHECK (shape_type IN ('circle', 'polygon', 'marker')),
  center_lat DOUBLE PRECISION,
  center_lng DOUBLE PRECISION,
  radius_m INT,
  coordinates JSONB,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS service_areas_updated_at ON public.service_areas;
CREATE TRIGGER service_areas_updated_at
  BEFORE UPDATE ON public.service_areas
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS service_areas_read ON public.service_areas;
CREATE POLICY service_areas_read ON public.service_areas
  FOR SELECT TO authenticated, anon
  USING (is_active = true);

DROP POLICY IF EXISTS service_areas_admin ON public.service_areas;
CREATE POLICY service_areas_admin ON public.service_areas
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. Helper: haversine distance in km
CREATE OR REPLACE FUNCTION public.haversine_km(
  lat1 DOUBLE PRECISION,
  lng1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION,
  lng2 DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    6371 * acos(
      LEAST(1.0, GREATEST(-1.0,
        cos(radians(lat1)) * cos(radians(lat2)) *
        cos(radians(lng2) - radians(lng1)) +
        sin(radians(lat1)) * sin(radians(lat2))
      ))
    );
$$;

-- 4. Helper: point inside active service area (circle or polygon bbox + precise check)
CREATE OR REPLACE FUNCTION public.point_in_service_area(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  area RECORD;
  inside BOOLEAN;
  i INT;
  j INT;
  poly JSONB;
  xi DOUBLE PRECISION;
  yi DOUBLE PRECISION;
  xj DOUBLE PRECISION;
  yj DOUBLE PRECISION;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.service_areas WHERE is_active = true) THEN
    RETURN true;
  END IF;

  FOR area IN SELECT * FROM public.service_areas WHERE is_active = true LOOP
    IF area.shape_type = 'circle' AND area.center_lat IS NOT NULL AND area.center_lng IS NOT NULL AND area.radius_m IS NOT NULL THEN
      IF public.haversine_km(p_lat, p_lng, area.center_lat, area.center_lng) * 1000 <= area.radius_m THEN
        RETURN true;
      END IF;
    ELSIF area.shape_type = 'marker' AND area.center_lat IS NOT NULL AND area.center_lng IS NOT NULL THEN
      IF public.haversine_km(p_lat, p_lng, area.center_lat, area.center_lng) * 1000 <= 500 THEN
        RETURN true;
      END IF;
    ELSIF area.shape_type = 'polygon' AND area.coordinates IS NOT NULL AND jsonb_array_length(area.coordinates) >= 3 THEN
      inside := false;
      poly := area.coordinates;
      j := jsonb_array_length(poly) - 1;
      FOR i IN 0..jsonb_array_length(poly) - 1 LOOP
        xi := (poly->i->>0)::DOUBLE PRECISION;
        yi := (poly->i->>1)::DOUBLE PRECISION;
        xj := (poly->j->>0)::DOUBLE PRECISION;
        yj := (poly->j->>1)::DOUBLE PRECISION;
        IF ((yi > p_lng) <> (yj > p_lng)) AND
           (p_lat < (xj - xi) * (p_lng - yi) / NULLIF(yj - yi, 0) + xi) THEN
          inside := NOT inside;
        END IF;
        j := i;
      END LOOP;
      IF inside THEN
        RETURN true;
      END IF;
    END IF;
  END LOOP;

  RETURN false;
END;
$$;

-- 5. Update find_nearby_providers to use live GPS when online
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
    COALESCE(p.current_latitude, p.latitude) AS latitude,
    COALESCE(p.current_longitude, p.longitude) AS longitude,
    public.haversine_km(
      p_lat, p_lng,
      COALESCE(p.current_latitude, p.latitude),
      COALESCE(p.current_longitude, p.longitude)
    ) AS distance_km,
    p.is_online
  FROM public.providers p
  INNER JOIN public.provider_professions pp ON pp.provider_id = p.id
  WHERE p.is_approved = true
    AND p.is_blocked = false
    AND p.is_online = true
    AND COALESCE(p.current_latitude, p.latitude) IS NOT NULL
    AND COALESCE(p.current_longitude, p.longitude) IS NOT NULL
    AND pp.profession_id = p_profession_id
    AND (
      p_sub_service_id IS NULL OR EXISTS (
        SELECT 1 FROM public.provider_sub_services pss
        WHERE pss.provider_id = p.id AND pss.sub_service_id = p_sub_service_id
      )
    )
    AND public.haversine_km(
      p_lat, p_lng,
      COALESCE(p.current_latitude, p.latitude),
      COALESCE(p.current_longitude, p.longitude)
    ) <= p_radius_km
    AND public.point_in_service_area(
      COALESCE(p.current_latitude, p.latitude),
      COALESCE(p.current_longitude, p.longitude)
    )
  ORDER BY distance_km ASC;
$$;

-- 6. Nearest provider (any profession) for client home map
CREATE OR REPLACE FUNCTION public.find_nearest_provider(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_profession_id UUID DEFAULT NULL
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
    COALESCE(p.current_latitude, p.latitude) AS latitude,
    COALESCE(p.current_longitude, p.longitude) AS longitude,
    public.haversine_km(
      p_lat, p_lng,
      COALESCE(p.current_latitude, p.latitude),
      COALESCE(p.current_longitude, p.longitude)
    ) AS distance_km,
    p.is_online
  FROM public.providers p
  WHERE p.is_approved = true
    AND p.is_blocked = false
    AND p.is_online = true
    AND COALESCE(p.current_latitude, p.latitude) IS NOT NULL
    AND COALESCE(p.current_longitude, p.longitude) IS NOT NULL
    AND (
      p_profession_id IS NULL OR EXISTS (
        SELECT 1 FROM public.provider_professions pp
        WHERE pp.provider_id = p.id AND pp.profession_id = p_profession_id
      )
    )
    AND public.point_in_service_area(p_lat, p_lng)
  ORDER BY distance_km ASC
  LIMIT 1;
$$;

-- 7. Nearby open requests for provider map
CREATE OR REPLACE FUNCTION public.find_nearby_open_requests(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_km DOUBLE PRECISION DEFAULT 15,
  p_profession_ids UUID[] DEFAULT '{}'
)
RETURNS TABLE (
  id UUID,
  description TEXT,
  neighborhood TEXT,
  city TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  distance_km DOUBLE PRECISION,
  profession_name TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    sr.id,
    sr.description,
    sr.neighborhood,
    sr.city,
    sr.latitude,
    sr.longitude,
    public.haversine_km(p_lat, p_lng, sr.latitude, sr.longitude) AS distance_km,
    pr.name AS profession_name,
    sr.created_at
  FROM public.service_requests sr
  INNER JOIN public.professions pr ON pr.id = sr.profession_id
  WHERE sr.status = 'aguardando'
    AND sr.latitude IS NOT NULL
    AND sr.longitude IS NOT NULL
    AND (
      cardinality(p_profession_ids) = 0
      OR sr.profession_id = ANY(p_profession_ids)
    )
    AND public.haversine_km(p_lat, p_lng, sr.latitude, sr.longitude) <= p_radius_km
    AND public.point_in_service_area(sr.latitude, sr.longitude)
  ORDER BY distance_km ASC;
$$;

-- 8. View for public provider locations (only when online)
CREATE OR REPLACE VIEW public.providers_online_locations AS
SELECT
  id,
  name,
  photo_url,
  rating,
  total_reviews,
  current_latitude AS latitude,
  current_longitude AS longitude,
  is_online,
  location_updated_at
FROM public.providers
WHERE is_online = true
  AND is_approved = true
  AND is_blocked = false
  AND current_latitude IS NOT NULL
  AND current_longitude IS NOT NULL;

GRANT SELECT ON public.providers_online_locations TO authenticated;

-- 9. Policy: providers can update their live location
-- (existing providers_own_update already covers this)

-- 10. Allow providers to read open requests in their area (for map)
DROP POLICY IF EXISTS service_requests_provider_open_read ON public.service_requests;
CREATE POLICY service_requests_provider_open_read ON public.service_requests
  FOR SELECT TO authenticated
  USING (
    status = 'aguardando'
    AND EXISTS (
      SELECT 1 FROM public.providers p
      WHERE p.user_id = auth.uid()
        AND p.is_approved = true
        AND p.is_online = true
    )
  );

-- 11. Realtime for providers location updates
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.providers;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.service_areas;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
