# Database Schema (`backend/database/`)

Normalized, idempotent PostgreSQL / Supabase schema files that establish the full English Club database from scratch.

## Execution Order

Run the files sequentially (`01` through `08`) in the Supabase SQL Editor or via `psql`:

1. `01_enums_and_functions.sql` — Extensions (`pgcrypto`, `uuid-ossp`), all 8 custom `ENUM` types, and all 9 trigger / utility functions.
2. `02_core_tables.sql` — `roles`, `members`, `users` (including the circular `members.created_by -> users.user_id` foreign key), `settings`, and `audit_log` with indexes and triggers.
3. `03_events_and_registrations.sql` — `events`, `participating_teams`, `participants`, and `feedback` with triggers.
4. `04_recruitment.sql` — `candidates` (with partial unique CRN/URN indexes), `recruitment_questions`, `recruitment_history`, and `interview_feedback` with triggers.
5. `05_submissions.sql` — `submissions` with trigger.
6. `06_awards_voting.sql` — `award_participants`, `award_votes`, `award_settings`, `award_history`, and RLS policies.
7. `07_storage_and_realtime.sql` — Supabase Storage buckets (`profile_pictures`, `event_posters`, `event_pdfs`, `SubmissionImages`), bucket policies, and `supabase_realtime` publication membership.
8. `08_seed_defaults.sql` — Default system roles (`MASTER`, `ADMIN`, `MANAGER`, `INTERVIEWEE`), singleton `settings` / `award_settings` rows, and initial `recruitment_questions`.

> All scripts are safe to re-run (idempotent).
