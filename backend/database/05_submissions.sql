-- =============================================================================
-- 05_submissions.sql
-- Table: submissions (student blog / article submissions).
-- Depends on: 01_enums_and_functions.sql, 02_core_tables.sql
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.submissions (
    submission_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_name VARCHAR NOT NULL,
    student_class VARCHAR NOT NULL,
    student_urn BIGINT NOT NULL,
    student_crn BIGINT,
    student_email VARCHAR NOT NULL,
    title VARCHAR NOT NULL,
    description TEXT NOT NULL,
    body TEXT NOT NULL,
    image_url VARCHAR,
    status public.submission_status NOT NULL DEFAULT 'PENDING'::public.submission_status,
    rejection_reason TEXT,
    edit_token UUID NOT NULL DEFAULT gen_random_uuid(),
    tags VARCHAR[] DEFAULT '{}'::VARCHAR[],
    reviewed_by BIGINT REFERENCES public.users(user_id) ON DELETE SET NULL,
    submitted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_submissions_updated_at ON public.submissions;
CREATE TRIGGER update_submissions_updated_at
    BEFORE UPDATE ON public.submissions
    FOR EACH ROW
    EXECUTE FUNCTION public.update_submissions_updated_at_column();
