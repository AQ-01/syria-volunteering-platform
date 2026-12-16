-- Syria Volunteering Platform — initial PostgreSQL migration (spec §5) + RLS (§6.2/§7).
-- Apply with: psql "$DATABASE_URL" -f drizzle/0000_init.sql   (or via your migration runner)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role AS ENUM ('volunteer','org_admin','platform_admin');
CREATE TYPE org_verification_status AS ENUM ('pending','approved','suspended');
CREATE TYPE opportunity_status AS ENUM ('draft','open','filled','closed','archived');
CREATE TYPE application_status AS ENUM ('pending','accepted','waitlisted','rejected','withdrawn');
CREATE TYPE attendance_status AS ENUM ('completed','no_show');
CREATE TYPE ledger_reason AS ENUM ('shift_completed','reward_redeemed','admin_adjustment');
CREATE TYPE redemption_status AS ENUM ('pending','fulfilled','cancelled');
CREATE TYPE member_role AS ENUM ('owner','coordinator');
CREATE TYPE report_status AS ENUM ('open','reviewed','dismissed');

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL UNIQUE,
  password_hash text NOT NULL, role user_role NOT NULL, is_verified boolean NOT NULL DEFAULT false,
  mfa_enabled boolean NOT NULL DEFAULT false, failed_login_attempts int NOT NULL DEFAULT 0,
  locked_until timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE volunteer_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id), full_name text NOT NULL, governorate text NOT NULL,
  bio text DEFAULT '', skills text[] NOT NULL DEFAULT '{}', passport_slug text NOT NULL UNIQUE,
  is_public boolean NOT NULL DEFAULT false, total_verified_hours double precision NOT NULL DEFAULT 0);
CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name_ar text NOT NULL, name_en text NOT NULL,
  governorate text NOT NULL, registration_doc_url text DEFAULT '', verification_status org_verification_status NOT NULL DEFAULT 'pending',
  contact_channels jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE organization_members (
  org_id uuid NOT NULL REFERENCES organizations(id), user_id uuid NOT NULL REFERENCES users(id),
  member_role member_role NOT NULL, PRIMARY KEY (org_id, user_id));
CREATE TABLE opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), org_id uuid NOT NULL REFERENCES organizations(id),
  title_ar text NOT NULL, title_en text NOT NULL, description_ar text NOT NULL, description_en text NOT NULL,
  location_detail text DEFAULT '', governorate text NOT NULL, is_remote boolean NOT NULL DEFAULT false,
  category text NOT NULL, commitment text NOT NULL, required_skills text[] NOT NULL DEFAULT '{}',
  capacity int NOT NULL CHECK (capacity > 0), starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
  CHECK (ends_at > starts_at), status opportunity_status NOT NULL DEFAULT 'draft',
  contact_reveal_policy text NOT NULL DEFAULT 'authenticated' CHECK (contact_reveal_policy IN ('authenticated','accepted')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX opportunities_status_idx ON opportunities(status, governorate, category);
CREATE TABLE applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), opportunity_id uuid NOT NULL REFERENCES opportunities(id),
  volunteer_id uuid NOT NULL REFERENCES users(id), status application_status NOT NULL DEFAULT 'pending',
  note text DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (opportunity_id, volunteer_id));
CREATE TABLE attendance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), application_id uuid NOT NULL REFERENCES applications(id),
  verified_by uuid NOT NULL REFERENCES users(id), verified_hours double precision NOT NULL CHECK (verified_hours >= 0),
  status attendance_status NOT NULL, verified_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX one_completed_attendance_per_application ON attendance_logs(application_id) WHERE status = 'completed';
CREATE TABLE points_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
  delta int NOT NULL, reason ledger_reason NOT NULL, reference_id uuid, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX points_ledger_user_idx ON points_ledger(user_id, created_at);
CREATE TABLE rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title_ar text NOT NULL, title_en text NOT NULL,
  description_ar text DEFAULT '', description_en text DEFAULT '',
  cost_points int NOT NULL CHECK (cost_points > 0), stock int NOT NULL DEFAULT 0 CHECK (stock >= 0), is_active boolean NOT NULL DEFAULT true);
CREATE TABLE reward_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
  reward_id uuid NOT NULL REFERENCES rewards(id), status redemption_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), opportunity_id uuid NOT NULL REFERENCES opportunities(id),
  sender_id uuid NOT NULL REFERENCES users(id), recipient_org_id uuid NOT NULL REFERENCES organizations(id),
  volunteer_id uuid NOT NULL REFERENCES users(id), body text NOT NULL, is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), reporter_id uuid NOT NULL REFERENCES users(id),
  target_type text NOT NULL, target_id uuid NOT NULL, reason text NOT NULL,
  status report_status NOT NULL DEFAULT 'open', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid, action text NOT NULL,
  target_table text NOT NULL, target_id uuid, metadata jsonb NOT NULL DEFAULT '{}',
  ip_hash text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE sessions (
  id text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now());

-- ---------- Row-Level Security (defense-in-depth) ----------
-- The app runs as a non-superuser role and, per request transaction, sets:
--   SELECT set_config('app.user_id', '<uuid>', true); SELECT set_config('app.role', '<role>', true);
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_self ON users USING (id = current_setting('app.user_id', true)::uuid OR current_setting('app.role', true) = 'platform_admin');
CREATE POLICY profiles_public_or_self ON volunteer_profiles USING (is_public OR user_id = current_setting('app.user_id', true)::uuid OR current_setting('app.role', true) = 'platform_admin');
CREATE POLICY orgs_public_read ON organizations FOR SELECT USING (verification_status = 'approved' OR current_setting('app.role', true) = 'platform_admin'
  OR EXISTS (SELECT 1 FROM organization_members m WHERE m.org_id = organizations.id AND m.user_id = current_setting('app.user_id', true)::uuid));
CREATE POLICY opps_public_read ON opportunities FOR SELECT USING (status <> 'draft' OR current_setting('app.role', true) = 'platform_admin'
  OR EXISTS (SELECT 1 FROM organization_members m WHERE m.org_id = opportunities.org_id AND m.user_id = current_setting('app.user_id', true)::uuid));
CREATE POLICY opps_org_write ON opportunities FOR ALL USING (current_setting('app.role', true) = 'platform_admin'
  OR EXISTS (SELECT 1 FROM organization_members m WHERE m.org_id = opportunities.org_id AND m.user_id = current_setting('app.user_id', true)::uuid)) WITH CHECK (true);
CREATE POLICY apps_volunteer_or_org ON applications USING (volunteer_id = current_setting('app.user_id', true)::uuid OR current_setting('app.role', true) = 'platform_admin'
  OR EXISTS (SELECT 1 FROM opportunities o JOIN organization_members m ON m.org_id = o.org_id WHERE o.id = applications.opportunity_id AND m.user_id = current_setting('app.user_id', true)::uuid));
CREATE POLICY attendance_org_members ON attendance_logs USING (current_setting('app.role', true) = 'platform_admin'
  OR EXISTS (SELECT 1 FROM applications a JOIN opportunities o ON o.id = a.opportunity_id JOIN organization_members m ON m.org_id = o.org_id
             WHERE a.id = attendance_logs.application_id AND (m.user_id = current_setting('app.user_id', true)::uuid OR a.volunteer_id = current_setting('app.user_id', true)::uuid)));
CREATE POLICY ledger_own_read ON points_ledger FOR SELECT USING (user_id = current_setting('app.user_id', true)::uuid OR current_setting('app.role', true) = 'platform_admin');
CREATE POLICY rewards_public_read ON rewards FOR SELECT USING (is_active OR current_setting('app.role', true) = 'platform_admin');
CREATE POLICY rewards_admin_write ON rewards FOR ALL USING (current_setting('app.role', true) = 'platform_admin') WITH CHECK (current_setting('app.role', true) = 'platform_admin');
CREATE POLICY redemptions_own ON reward_redemptions USING (user_id = current_setting('app.user_id', true)::uuid OR current_setting('app.role', true) = 'platform_admin');
CREATE POLICY messages_thread_parties ON messages USING (current_setting('app.role', true) = 'platform_admin' OR volunteer_id = current_setting('app.user_id', true)::uuid OR sender_id = current_setting('app.user_id', true)::uuid
  OR EXISTS (SELECT 1 FROM organization_members m WHERE m.org_id = messages.recipient_org_id AND m.user_id = current_setting('app.user_id', true)::uuid));
CREATE POLICY reports_admin_or_reporter ON reports USING (current_setting('app.role', true) = 'platform_admin' OR reporter_id = current_setting('app.user_id', true)::uuid);
CREATE POLICY audit_admin_read ON audit_logs FOR SELECT USING (current_setting('app.role', true) = 'platform_admin');
CREATE POLICY audit_insert_only ON audit_logs FOR INSERT WITH CHECK (true);
CREATE POLICY sessions_own ON sessions USING (user_id = current_setting('app.user_id', true)::uuid OR current_setting('app.role', true) = 'platform_admin');
-- Note: points_ledger & attendance_logs have NO client INSERT policy for volunteers;
-- rows are created only inside server transactions (attendance verification / redemption, SELECT ... FOR UPDATE on rewards).
