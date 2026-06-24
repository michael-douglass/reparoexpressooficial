-- Rascunho de alterações do prestador (aplicado somente após aprovação do admin)

ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS pending_profile_data JSONB;

COMMENT ON COLUMN public.providers.pending_profile_data IS
  'Alterações propostas pelo prestador aguardando aprovação do admin';
