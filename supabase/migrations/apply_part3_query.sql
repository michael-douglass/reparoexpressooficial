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
