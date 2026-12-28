-- =============================================================================
-- 07_storage_and_realtime.sql
-- Supabase Storage buckets, Storage RLS policies, and Realtime publication.
-- Depends on: 02_core_tables.sql, 03_events_and_registrations.sql,
--             04_recruitment.sql, 06_awards_voting.sql
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Storage Buckets
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, allowed_mime_types)
VALUES
    ('profile_pictures', 'profile_pictures', true, ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp']),
    ('event_posters', 'event_posters', true, ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp']),
    ('event_pdfs', 'event_pdfs', true, ARRAY['application/pdf']),
    ('SubmissionImages', 'SubmissionImages', true, ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET
    public = EXCLUDED.public,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- -----------------------------------------------------------------------------
-- Storage Policies (public read & upload matching current app behavior)
-- -----------------------------------------------------------------------------
-- profile_pictures
DROP POLICY IF EXISTS "Allow public select for profile_pictures" ON storage.objects;
CREATE POLICY "Allow public select for profile_pictures"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'profile_pictures');

DROP POLICY IF EXISTS "Allow public insert for profile_pictures" ON storage.objects;
CREATE POLICY "Allow public insert for profile_pictures"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'profile_pictures');

-- event_posters
DROP POLICY IF EXISTS "Allow public select for event_posters" ON storage.objects;
CREATE POLICY "Allow public select for event_posters"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'event_posters');

DROP POLICY IF EXISTS "Allow public insert for event_posters" ON storage.objects;
CREATE POLICY "Allow public insert for event_posters"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'event_posters');

-- event_pdfs
DROP POLICY IF EXISTS "Allow public select for event_pdfs" ON storage.objects;
CREATE POLICY "Allow public select for event_pdfs"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'event_pdfs');

DROP POLICY IF EXISTS "Allow public insert for event_pdfs" ON storage.objects;
CREATE POLICY "Allow public insert for event_pdfs"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'event_pdfs');

-- SubmissionImages
DROP POLICY IF EXISTS "Allow public select for SubmissionImages" ON storage.objects;
CREATE POLICY "Allow public select for SubmissionImages"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'SubmissionImages');

DROP POLICY IF EXISTS "Allow public insert for SubmissionImages" ON storage.objects;
CREATE POLICY "Allow public insert for SubmissionImages"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'SubmissionImages');

-- -----------------------------------------------------------------------------
-- Supabase Realtime Publication (idempotent)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'award_votes',
        'award_settings',
        'award_participants',
        'candidates',
        'interview_feedback'
    ] LOOP
        IF NOT EXISTS (
            SELECT 1
            FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = tbl
        ) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
        END IF;
    END LOOP;
END $$;
