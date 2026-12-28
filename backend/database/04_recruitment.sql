-- =============================================================================
-- 04_recruitment.sql
-- Tables: candidates, recruitment_questions, recruitment_history,
--         interview_feedback.
-- Depends on: 01_enums_and_functions.sql, 02_core_tables.sql
-- =============================================================================

-- -----------------------------------------------------------------------------
-- candidates
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.candidates (
    candidate_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    candidate_name VARCHAR NOT NULL,
    candidate_class VARCHAR NOT NULL,
    candidate_crn BIGINT,
    candidate_urn BIGINT,
    candidate_email TEXT NOT NULL,
    candidate_mobile_no VARCHAR,
    interested_department public.interested_department NOT NULL,
    candidate_status public.candidate_status NOT NULL DEFAULT 'PENDING'::public.candidate_status,
    candidate_description TEXT NOT NULL DEFAULT ''::TEXT,
    candidate_why_eligible TEXT NOT NULL DEFAULT ''::TEXT,
    candidate_comment VARCHAR,
    custom_answers JSONB DEFAULT '{}'::JSONB,
    status_updated_by BIGINT REFERENCES public.users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

COMMENT ON COLUMN public.candidates.candidate_crn IS 'Candidate CRN (Nullable)';
COMMENT ON COLUMN public.candidates.candidate_urn IS 'Candidate URN (Nullable)';

CREATE UNIQUE INDEX IF NOT EXISTS candidates_unique_crn_except_placeholders
    ON public.candidates (candidate_crn)
    WHERE candidate_crn IS NOT NULL AND candidate_crn <> ALL (ARRAY[0::BIGINT, 123::BIGINT]);

CREATE UNIQUE INDEX IF NOT EXISTS candidates_unique_urn_except_placeholders
    ON public.candidates (candidate_urn)
    WHERE candidate_urn IS NOT NULL AND candidate_urn <> ALL (ARRAY[0::BIGINT, 123::BIGINT]);

DROP TRIGGER IF EXISTS update_candidates_updated_at ON public.candidates;
CREATE TRIGGER update_candidates_updated_at
    BEFORE UPDATE ON public.candidates
    FOR EACH ROW
    EXECUTE FUNCTION public.update_candidates_updated_at_column();

-- -----------------------------------------------------------------------------
-- recruitment_questions
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recruitment_questions (
    question_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_label TEXT NOT NULL,
    question_type public.question_type NOT NULL,
    options JSONB DEFAULT '[]'::JSONB,
    placeholder TEXT,
    is_required BOOLEAN DEFAULT TRUE,
    order_index INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_recruitment_questions_updated_at ON public.recruitment_questions;
CREATE TRIGGER update_recruitment_questions_updated_at
    BEFORE UPDATE ON public.recruitment_questions
    FOR EACH ROW
    EXECUTE FUNCTION public.update_recruitment_questions_updated_at_column();

-- -----------------------------------------------------------------------------
-- recruitment_history
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recruitment_history (
    recruitment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recruitment_date DATE NOT NULL,
    recruitment_participants_history JSONB NOT NULL
);

-- -----------------------------------------------------------------------------
-- interview_feedback
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.interview_feedback (
    feedback_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    candidate_name TEXT NOT NULL,
    branch_section TEXT NOT NULL,
    crn TEXT,
    phone_number TEXT NOT NULL,
    email_id TEXT NOT NULL,
    overall_experience TEXT,
    issues_faced TEXT,
    rating_process INTEGER CHECK (rating_process >= 1 AND rating_process <= 5),
    comfortable_organized TEXT,
    liked_aspects TEXT,
    suggestions TEXT,
    excitement_level INTEGER CHECK (excitement_level >= 1 AND excitement_level <= 5),
    understanding_gained TEXT,
    additional_thoughts TEXT,
    future_interest TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DROP TRIGGER IF EXISTS update_interview_feedback_updated_at ON public.interview_feedback;
CREATE TRIGGER update_interview_feedback_updated_at
    BEFORE UPDATE ON public.interview_feedback
    FOR EACH ROW
    EXECUTE FUNCTION public.update_interview_feedback_updated_at_column();
