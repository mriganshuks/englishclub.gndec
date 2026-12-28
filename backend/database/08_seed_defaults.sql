-- =============================================================================
-- 08_seed_defaults.sql
-- Idempotent initial seed data: system roles, singleton settings rows, and
-- default recruitment questions (inserted only when the table is empty).
-- Depends on: 02_core_tables.sql, 04_recruitment.sql, 06_awards_voting.sql
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Default System Roles
-- -----------------------------------------------------------------------------
INSERT INTO public.roles (role_name, description, permissions, is_system)
VALUES
    (
        'MASTER',
        'Full system administrative access to all panels, user accounts, and roles.',
        ARRAY[
            'READ_MEMBERS', 'WRITE_MEMBERS', 'UPDATE_MEMBERS', 'DELETE_MEMBERS',
            'READ_EVENTS', 'WRITE_EVENTS', 'UPDATE_EVENTS', 'DELETE_EVENTS',
            'READ_REGISTRATIONS', 'WRITE_REGISTRATIONS', 'UPDATE_REGISTRATIONS', 'DELETE_REGISTRATIONS',
            'READ_RECRUITMENTS', 'WRITE_RECRUITMENTS', 'UPDATE_RECRUITMENTS', 'DELETE_RECRUITMENTS',
            'READ_SUBMISSIONS', 'WRITE_SUBMISSIONS', 'UPDATE_SUBMISSIONS', 'DELETE_SUBMISSIONS'
        ],
        TRUE
    ),
    (
        'ADMIN',
        'Administrative access to manage club data, users, and roles.',
        ARRAY[
            'READ_MEMBERS', 'WRITE_MEMBERS', 'UPDATE_MEMBERS', 'DELETE_MEMBERS',
            'READ_EVENTS', 'WRITE_EVENTS', 'UPDATE_EVENTS', 'DELETE_EVENTS',
            'READ_REGISTRATIONS', 'WRITE_REGISTRATIONS', 'UPDATE_REGISTRATIONS', 'DELETE_REGISTRATIONS',
            'READ_RECRUITMENTS', 'WRITE_RECRUITMENTS', 'UPDATE_RECRUITMENTS', 'DELETE_RECRUITMENTS',
            'READ_SUBMISSIONS', 'WRITE_SUBMISSIONS', 'UPDATE_SUBMISSIONS', 'DELETE_SUBMISSIONS'
        ],
        TRUE
    ),
    (
        'MANAGER',
        'Operational management across all feature panels with no access to user accounts.',
        ARRAY[
            'READ_MEMBERS', 'WRITE_MEMBERS', 'UPDATE_MEMBERS', 'DELETE_MEMBERS',
            'READ_EVENTS', 'WRITE_EVENTS', 'UPDATE_EVENTS', 'DELETE_EVENTS',
            'READ_REGISTRATIONS', 'WRITE_REGISTRATIONS', 'UPDATE_REGISTRATIONS', 'DELETE_REGISTRATIONS',
            'READ_RECRUITMENTS', 'WRITE_RECRUITMENTS', 'UPDATE_RECRUITMENTS', 'DELETE_RECRUITMENTS',
            'READ_SUBMISSIONS', 'WRITE_SUBMISSIONS', 'UPDATE_SUBMISSIONS', 'DELETE_SUBMISSIONS'
        ],
        TRUE
    ),
    (
        'INTERVIEWEE',
        'Restricted interviewer access for candidate evaluations and settings.',
        ARRAY['READ_RECRUITMENTS', 'UPDATE_RECRUITMENTS'],
        TRUE
    )
ON CONFLICT (role_name) DO UPDATE
SET
    permissions = EXCLUDED.permissions,
    description = EXCLUDED.description,
    is_system = EXCLUDED.is_system;

-- -----------------------------------------------------------------------------
-- Singleton Settings Rows
-- -----------------------------------------------------------------------------
INSERT INTO public.settings (id, recruitments_active, results_active, recruitment_started)
VALUES (1, FALSE, FALSE, FALSE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.award_settings (id, is_active, start_time, end_time)
VALUES (1, FALSE, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- Default Recruitment Questions (seeded only if table is empty)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.recruitment_questions LIMIT 1) THEN
        INSERT INTO public.recruitment_questions (
            question_label, question_type, options, placeholder, is_required, order_index, is_active
        ) VALUES
            ('Why do you want to join the English Club?', 'LONG_TEXT', '[]'::JSONB, 'Share your motivation for joining...', TRUE, 0, TRUE),
            ('What do you hope to learn or improve by joining the club?', 'LONG_TEXT', '[]'::JSONB, 'Tell us what skills or knowledge you want to gain...', TRUE, 1, TRUE),
            ('If you could organize one English Club event, what would it be and why?', 'LONG_TEXT', '[]'::JSONB, 'Describe your event idea and reasons...', TRUE, 2, TRUE),
            ('Have you worked on any projects or created something related to the skills you selected?', 'DROPDOWN', '["Yes", "No"]'::JSONB, 'Select an option...', TRUE, 3, TRUE),
            ('If yes, please share a Google Drive link to your work (portfolio, designs, videos, articles, event photos, certificates, etc.).', 'SHORT_TEXT', '[]'::JSONB, 'https://drive.google.com/...', FALSE, 4, TRUE),
            ('Are you comfortable committing 2–3 hours per week for club activities and meetings?', 'DROPDOWN', '["Yes", "No", "Depends on my schedule"]'::JSONB, 'Select commitment level...', TRUE, 5, TRUE),
            ('Do you have any previous experience in clubs, event management, public speaking, writing, debating, hosting, or volunteering?', 'LONG_TEXT', '[]'::JSONB, 'Mention any relevant past experiences...', FALSE, 6, TRUE),
            ('Do you have any hidden talents that could benefit the English Club?', 'LONG_TEXT', '[]'::JSONB, 'Share your special talents...', FALSE, 7, TRUE),
            ('Would you rather watch your friends join English Club without you and regret or join English Club and have fun?', 'DROPDOWN', '["😅 Watch my friends and regret.", "🎉 Join the English Club and have fun."]'::JSONB, 'Make your choice...', TRUE, 8, TRUE);
    END IF;
END $$;
