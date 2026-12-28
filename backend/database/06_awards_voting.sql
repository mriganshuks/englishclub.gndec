-- =============================================================================
-- 06_awards_voting.sql
-- Tables: award_participants, award_votes, award_settings, award_history,
--         plus RLS configuration for People's Choice voting.
-- Depends on: 01_enums_and_functions.sql
-- =============================================================================

-- -----------------------------------------------------------------------------
-- award_participants
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.award_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- award_votes
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.award_votes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id UUID REFERENCES public.award_participants(id) ON DELETE CASCADE,
    voter_name TEXT NOT NULL,
    device_id TEXT NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- award_settings (singleton row id = 1)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.award_settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    start_time TIMESTAMP WITH TIME ZONE,
    end_time TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT FALSE,
    CONSTRAINT one_row CHECK (id = 1)
);

-- -----------------------------------------------------------------------------
-- award_history
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.award_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- -----------------------------------------------------------------------------
-- Row Level Security (People's Choice voting tables)
-- Note: Policies below match current frontend direct-Supabase voting behavior.
-- -----------------------------------------------------------------------------
ALTER TABLE public.award_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.award_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.award_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.award_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public access to participants" ON public.award_participants;
CREATE POLICY "Allow public access to participants"
    ON public.award_participants FOR ALL
    USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public access to votes" ON public.award_votes;
CREATE POLICY "Allow public access to votes"
    ON public.award_votes FOR ALL
    USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public access to settings" ON public.award_settings;
CREATE POLICY "Allow public access to settings"
    ON public.award_settings FOR ALL
    USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public access to history" ON public.award_history;
CREATE POLICY "Allow public access to history"
    ON public.award_history FOR ALL
    USING (true) WITH CHECK (true);
