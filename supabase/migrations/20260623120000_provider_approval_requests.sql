-- Solicitações de aprovação de cadastro / alteração de perfil do prestador

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'provider_approval_request_type') THEN
    CREATE TYPE public.provider_approval_request_type AS ENUM ('initial', 'update');
  END IF;
END $$;

ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS approval_request_type public.provider_approval_request_type,
  ADD COLUMN IF NOT EXISTS approval_requested_at TIMESTAMPTZ;

UPDATE public.providers
SET
  approval_request_type = 'initial',
  approval_requested_at = COALESCE(updated_at, created_at)
WHERE is_approved = false
  AND approval_request_type IS NULL;

COMMENT ON COLUMN public.providers.approval_request_type IS 'Solicitação pendente: cadastro inicial ou alteração de perfil';
COMMENT ON COLUMN public.providers.approval_requested_at IS 'Data/hora em que o prestador solicitou revisão';
