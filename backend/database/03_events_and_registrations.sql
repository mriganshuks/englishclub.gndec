-- =============================================================================
-- 03_events_and_registrations.sql
-- Tables: events, participating_teams, participants, feedback.
-- Depends on: 01_enums_and_functions.sql, 02_core_tables.sql
-- =============================================================================

-- -----------------------------------------------------------------------------
-- events
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
    event_id BIGSERIAL PRIMARY KEY,
    event_name VARCHAR NOT NULL,
    event_short_description VARCHAR NOT NULL,
    event_long_description TEXT,
    event_venue VARCHAR,
    event_date DATE,
    event_time TIME WITHOUT TIME ZONE,
    event_poster_key TEXT,
    event_rulebook_pdf_key TEXT,
    event_type public.event_type DEFAULT 'INDIVIDUAL'::public.event_type,
    min_team_size INTEGER,
    max_team_size INTEGER,
    whatsapp_group_link TEXT,
    form_questions JSONB DEFAULT '[]'::JSONB,
    is_registration_open BOOLEAN DEFAULT TRUE,
    created_by BIGINT REFERENCES public.users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DROP TRIGGER IF EXISTS update_events_updated_at ON public.events;
CREATE TRIGGER update_events_updated_at
    BEFORE UPDATE ON public.events
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- -----------------------------------------------------------------------------
-- participating_teams
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.participating_teams (
    team_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_name VARCHAR NOT NULL,
    event_id BIGINT REFERENCES public.events(event_id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DROP TRIGGER IF EXISTS update_participating_teams_updated_at ON public.participating_teams;
CREATE TRIGGER update_participating_teams_updated_at
    BEFORE UPDATE ON public.participating_teams
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- -----------------------------------------------------------------------------
-- participants
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.participants (
    participant_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_name VARCHAR NOT NULL,
    participant_class VARCHAR NOT NULL,
    participant_crn BIGINT,
    participant_urn BIGINT,
    participant_email TEXT NOT NULL,
    participant_phone_no VARCHAR,
    registered_event BIGINT NOT NULL REFERENCES public.events(event_id),
    team_id UUID REFERENCES public.participating_teams(team_id) ON DELETE SET NULL,
    custom_answers JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DROP TRIGGER IF EXISTS update_participants_updated_at ON public.participants;
CREATE TRIGGER update_participants_updated_at
    BEFORE UPDATE ON public.participants
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- -----------------------------------------------------------------------------
-- feedback
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.feedback (
    feedback_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id BIGINT NOT NULL REFERENCES public.events(event_id) ON DELETE CASCADE,
    overall_rating INTEGER NOT NULL CHECK (overall_rating >= 1 AND overall_rating <= 5),
    organization_rating INTEGER CHECK (organization_rating >= 1 AND organization_rating <= 5),
    content_quality_rating INTEGER CHECK (content_quality_rating >= 1 AND content_quality_rating <= 5),
    highlights TEXT,
    improvements TEXT,
    additional_comments TEXT,
    would_recommend BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DROP TRIGGER IF EXISTS update_feedback_updated_at ON public.feedback;
CREATE TRIGGER update_feedback_updated_at
    BEFORE UPDATE ON public.feedback
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();
