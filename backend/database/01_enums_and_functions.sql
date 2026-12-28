-- =============================================================================
-- 01_enums_and_functions.sql
-- Extensions, custom ENUM types, and shared trigger / utility functions.
-- Safe to run multiple times (idempotent).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -----------------------------------------------------------------------------
-- Custom ENUM Types
-- -----------------------------------------------------------------------------

DO $$ BEGIN
    CREATE TYPE public.audit_event_name AS ENUM (
        'MEMBER_UPDATED',
        'MEMBER_DELETED',
        'CANDIDATE_UPDATED',
        'CANDIDATE_STATUS_UPDATED',
        'CANDIDATE_DELETED',
        'CANDIDATES_ARCHIVED',
        'USER_UPDATED',
        'USER_DELETED',
        'EVENT_UPDATED',
        'EVENT_DELETED',
        'SETTINGS_UPDATED'
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.candidate_status AS ENUM (
        'PENDING',
        'SELECTED',
        'REJECTED',
        'IN_REVIEW',
        'PRESENT'
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.department_type AS ENUM (
        'IT',
        'CSE',
        'RAI',
        'ECE',
        'CE',
        'EE',
        'ME',
        'BBA',
        'BCA'
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.event_type AS ENUM (
        'INDIVIDUAL',
        'TEAM'
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.interested_department AS ENUM (
        'TECHNICAL',
        'CREATIVE',
        'EVENT_MANAGEMENT',
        'FINANCE_&_MARKET_RELATIONS',
        'CREATIVE_&_PHOTOGRAPHY',
        'PROMOTION',
        'ANCHORING'
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.member_position AS ENUM (
        'CONVENOR',
        'CO-CONVENOR',
        'TECHNICAL_HEAD',
        'CO-TECHNICAL_HEAD',
        'FINANCE_&_AI_HEAD',
        'CO-FINANCE_&_AI_HEAD',
        'DISCIPLINE_HEAD',
        'CO-DISCIPLINE_HEAD',
        'DOCUMENTATION_HEAD',
        'CO-DOCUMENTATION_HEAD',
        'EVENT_MANAGEMENT_HEAD',
        'CO-EVENT_MANAGEMENT_HEAD',
        'CREATIVE_HEAD',
        'CO-CREATIVE_HEAD',
        'PROMOTION_HEAD',
        'CO-PROMOTION_HEAD',
        'SOCIAL_MEDIA_HEAD',
        'CO-SOCIAL_MEDIA_HEAD',
        'ANCHORING_HEAD',
        'CO-ANCHORING_HEAD',
        'PHOTOGRAPHY_&_VIDEOGRAPHY_HEAD',
        'CO-PHOTOGRAPHY_&_VIDEOGRAPHY_HEAD',
        'EXECUTIVE_MEMBER',
        'ACTIVE_MEMBER'
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.question_type AS ENUM (
        'SHORT_TEXT',
        'LONG_TEXT',
        'DROPDOWN',
        'MULTIPLE_CHOICE',
        'CHECKBOX'
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.submission_status AS ENUM (
        'PENDING',
        'APPROVED',
        'REJECTED',
        'DELETED',
        'REQUESTED_CHANGE'
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- -----------------------------------------------------------------------------
-- Shared Trigger & Utility Functions
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_candidates_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_interview_feedback_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_recruitment_questions_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_roles_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_submissions_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_users_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_member_semesters()
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE public.members
    SET member_semester = CASE
        WHEN member_semester >= 8 THEN 0
        ELSE member_semester + 1
    END
    WHERE member_semester > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_event_poster_on_event_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF OLD.event_poster_key IS NOT NULL THEN
        DELETE FROM storage.objects
        WHERE bucket_id = 'event_posters' AND name = OLD.event_poster_key;
    END IF;
    RETURN OLD;
END;
$$;
