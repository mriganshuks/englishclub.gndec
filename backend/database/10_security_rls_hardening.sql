-- =============================================================================
-- 10_security_rls_hardening.sql
-- Least-privilege Row Level Security (RLS) & Storage file-size hardening.
--
-- The backend Express API connects with the Supabase service_role key
-- (which bypasses RLS), while the browser frontend uses the publishable anon key.
-- This script ensures sensitive tables are NEVER directly readable/writable by
-- the public browser anon key, while keeping required public reads intact.
--
-- Safe to re-run (idempotent). Run in Supabase SQL Editor.
-- =============================================================================

-- 1. Sensitive backend-only tables: enable RLS with NO anon policies (service_role only)
ALTER TABLE IF EXISTS public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.recruitment_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.interview_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.submissions ENABLE ROW LEVEL SECURITY;

-- Remove overly permissive anon policies if any exist on sensitive tables
REVOKE ALL ON public.users FROM anon, authenticated;
REVOKE ALL ON public.roles FROM anon, authenticated;
REVOKE ALL ON public.audit_log FROM anon, authenticated;
REVOKE ALL ON public.candidates FROM anon, authenticated;
REVOKE ALL ON public.recruitment_history FROM anon, authenticated;
REVOKE ALL ON public.interview_feedback FROM anon, authenticated;
REVOKE ALL ON public.feedback FROM anon, authenticated;
REVOKE ALL ON public.submissions FROM anon, authenticated;

-- 2. Public read-only tables queried by the frontend realtime/count hooks
ALTER TABLE IF EXISTS public.events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read events" ON public.events;
CREATE POLICY "Public read events"
    ON public.events FOR SELECT
    TO anon, authenticated
    USING (true);

ALTER TABLE IF EXISTS public.settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read settings" ON public.settings;
CREATE POLICY "Public read settings"
    ON public.settings FOR SELECT
    TO anon, authenticated
    USING (true);

-- 3. Enforce strict file size limits & MIME allowlists on Supabase Storage buckets
UPDATE storage.buckets
SET
    file_size_limit = 5242880, -- 5 MB
    allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp']
WHERE id IN ('profile_pictures', 'event_posters', 'gallery_photos');

UPDATE storage.buckets
SET
    file_size_limit = 5242880, -- 5 MB
    allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']
WHERE id = 'SubmissionImages';

UPDATE storage.buckets
SET
    file_size_limit = 10485760, -- 10 MB
    allowed_mime_types = ARRAY['application/pdf']
WHERE id = 'event_pdfs';
