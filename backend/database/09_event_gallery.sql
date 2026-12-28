-- =============================================================================
-- 09_event_gallery.sql
-- Dynamic Event-Wise Image Gallery tables, Storage bucket, RLS policies,
-- Realtime publication, and initial seed for "The Courtroom".
-- Safe to re-run (idempotent).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- gallery_events
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gallery_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    event_name TEXT NOT NULL,
    event_date DATE NOT NULL,
    short_description TEXT DEFAULT '',
    cover_image_url TEXT NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- gallery_photos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gallery_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gallery_event_id UUID NOT NULL REFERENCES public.gallery_events(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    caption TEXT DEFAULT '',
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gallery_photos_event_id
    ON public.gallery_photos(gallery_event_id, display_order);

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
ALTER TABLE public.gallery_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public access to gallery_events" ON public.gallery_events;
CREATE POLICY "Allow public access to gallery_events"
    ON public.gallery_events FOR ALL
    USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public access to gallery_photos" ON public.gallery_photos;
CREATE POLICY "Allow public access to gallery_photos"
    ON public.gallery_photos FOR ALL
    USING (true) WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- Storage Bucket (gallery_photos)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, allowed_mime_types)
VALUES (
    'gallery_photos',
    'gallery_photos',
    true,
    ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
    public = EXCLUDED.public,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Allow public select for gallery_photos" ON storage.objects;
CREATE POLICY "Allow public select for gallery_photos"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'gallery_photos');

DROP POLICY IF EXISTS "Allow public insert for gallery_photos" ON storage.objects;
CREATE POLICY "Allow public insert for gallery_photos"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'gallery_photos');

DROP POLICY IF EXISTS "Allow public delete for gallery_photos" ON storage.objects;
CREATE POLICY "Allow public delete for gallery_photos"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'gallery_photos');

-- -----------------------------------------------------------------------------
-- Supabase Realtime Publication
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['gallery_events', 'gallery_photos'] LOOP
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

-- -----------------------------------------------------------------------------
-- Initial Seed: The Courtroom (idempotent)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    courtroom_id UUID;
BEGIN
    INSERT INTO public.gallery_events (
        slug,
        event_name,
        event_date,
        short_description,
        cover_image_url,
        display_order
    ) VALUES (
        'the-courtroom',
        'The Courtroom',
        '2026-09-09',
        'A flagship moot-court and parliamentary debate showcase testing advocacy, quick wit, and courtroom persuasion at GNDEC.',
        '/gallery/the-courtroom/03-closing-argument.webp',
        1
    )
    ON CONFLICT (slug) DO NOTHING;

    SELECT id INTO courtroom_id FROM public.gallery_events WHERE slug = 'the-courtroom';

    IF courtroom_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.gallery_photos WHERE gallery_event_id = courtroom_id LIMIT 1
    ) THEN
        INSERT INTO public.gallery_photos (gallery_event_id, image_url, caption, display_order)
        VALUES
            (courtroom_id, '/gallery/the-courtroom/01-stage-overview.webp', 'The Courtroom stage proceedings at the auditorium', 1),
            (courtroom_id, '/gallery/the-courtroom/02-trophies.webp', 'Award trophies: The Quick Wit Advocate, The Legal Eagle, and The Master of Arguments', 2),
            (courtroom_id, '/gallery/the-courtroom/03-closing-argument.webp', 'Closing argument delivered before the bench', 3),
            (courtroom_id, '/gallery/the-courtroom/04-counsel-address.webp', 'Counsel presenting case arguments on stage', 4),
            (courtroom_id, '/gallery/the-courtroom/05-podium-speech.webp', 'Address from the GNDEC podium', 5),
            (courtroom_id, '/gallery/the-courtroom/06-advocate-panel.webp', 'Advocates reviewing briefs at the counsel table', 6),
            (courtroom_id, '/gallery/the-courtroom/07-bench-deliberation.webp', 'Judges taking notes and evaluating arguments', 7),
            (courtroom_id, '/gallery/the-courtroom/08-opening-statement.webp', 'Opening statement during live session', 8),
            (courtroom_id, '/gallery/the-courtroom/09-case-presentation.webp', 'Speaker presenting case evidence', 9),
            (courtroom_id, '/gallery/the-courtroom/10-panel-applause.webp', 'Participants applauding during courtroom rounds', 10),
            (courtroom_id, '/gallery/the-courtroom/11-audience-discussion.webp', 'Audience and coordinators discussing proceedings', 11),
            (courtroom_id, '/gallery/the-courtroom/12-faculty-guests.webp', 'Faculty mentors and guests observing the session', 12),
            (courtroom_id, '/gallery/the-courtroom/13-courtroom-emblem.webp', 'Courtroom emblem on the bench', 13);
    END IF;
END $$;
