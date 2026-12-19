-- Partnership membership types, used by the next migration. Kept in its own file because
-- Postgres cannot use a new enum value in the same transaction that adds it.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'individual';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'cbt';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'company';
