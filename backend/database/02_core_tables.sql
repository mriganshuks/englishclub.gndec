-- =============================================================================
-- 02_core_tables.sql
-- Core tables: roles, members, users (with circular FK), settings, audit_log.
-- Depends on: 01_enums_and_functions.sql
-- =============================================================================

-- -----------------------------------------------------------------------------
-- roles
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roles (
    role_id SERIAL PRIMARY KEY,
    role_name VARCHAR UNIQUE NOT NULL,
    description TEXT,
    permissions TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
    is_system BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_roles_updated_at ON public.roles;
CREATE TRIGGER update_roles_updated_at
    BEFORE UPDATE ON public.roles
    FOR EACH ROW
    EXECUTE FUNCTION public.update_roles_updated_at_column();

-- -----------------------------------------------------------------------------
-- members
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.members (
    member_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_name VARCHAR NOT NULL,
    member_postion public.member_position NOT NULL,
    member_profile_picture_key VARCHAR,
    member_crn BIGINT,
    member_urn BIGINT NOT NULL,
    member_email TEXT NOT NULL,
    member_department public.department_type NOT NULL,
    member_semester INTEGER NOT NULL CHECK (member_semester >= 0 AND member_semester <= 8),
    member_club_department VARCHAR,
    created_by BIGINT,
    socials JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_members_updated_at ON public.members;
CREATE TRIGGER update_members_updated_at
    BEFORE UPDATE ON public.members
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- -----------------------------------------------------------------------------
-- users
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
    user_id BIGSERIAL PRIMARY KEY,
    user_name VARCHAR NOT NULL,
    user_password TEXT NOT NULL,
    user_role VARCHAR DEFAULT 'MANAGER'::VARCHAR,
    member_id UUID NOT NULL UNIQUE REFERENCES public.members(member_id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_users_updated_at ON public.users;
CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON public.users
    FOR EACH ROW
    EXECUTE FUNCTION public.update_users_updated_at_column();

-- Circular foreign key: members.created_by -> users.user_id
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'members_created_by_fkey'
    ) THEN
        ALTER TABLE public.members
            ADD CONSTRAINT members_created_by_fkey
            FOREIGN KEY (created_by) REFERENCES public.users(user_id) ON DELETE SET NULL;
    END IF;
END $$;

-- -----------------------------------------------------------------------------
-- settings (singleton row id = 1)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    recruitments_active BOOLEAN NOT NULL DEFAULT FALSE,
    results_active BOOLEAN NOT NULL DEFAULT FALSE,
    recruitment_started BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT single_row CHECK (id = 1)
);

-- -----------------------------------------------------------------------------
-- audit_log
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_log (
    event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_name VARCHAR NOT NULL,
    table_name VARCHAR NOT NULL,
    table_primary_key_id TEXT,
    event_name public.audit_event_name NOT NULL,
    performed_by TEXT,
    old_value JSONB NOT NULL,
    new_value JSONB,
    event_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_event_name ON public.audit_log (event_name);
CREATE INDEX IF NOT EXISTS idx_audit_log_event_time ON public.audit_log (event_time DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_performed_by ON public.audit_log (performed_by);
CREATE INDEX IF NOT EXISTS idx_audit_log_table_name ON public.audit_log (table_name);
