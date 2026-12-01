-- ============================================================================
-- Migration 005: Two-Role System (Student & Professor), Practical Submissions,
-- Professor Feedback & Read-Only Supervision RLS
-- ============================================================================
-- Safe, additive migration:
-- - Preserves all existing tables and user records.
-- - Defaults every existing user to 'student'.
-- - Prevents self-promotion to 'professor' via signup metadata or profile UPDATE.
-- - Grants the linked Professor strict READ-ONLY (SELECT) access to the Student's
--   learning tables, and WRITE access ONLY to submission_reviews (status + feedback).
-- ============================================================================

-- 1. Add role column to public.profiles safely (existing accounts default to 'student')
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_role_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_role_check CHECK (role IN ('student', 'professor'));
  END IF;
END;
$$;

-- 2. Harden handle_new_user() so signups ALWAYS initialize as 'student'
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, role)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'display_name'), ''), split_part(NEW.email, '@', 1), 'Psychology Learner'),
    'student'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- 3. Prevent authenticated API callers from changing profiles.role themselves
--    (Allows changes only from Supabase SQL Editor / Dashboard / service_role)
CREATE OR REPLACE FUNCTION public.prevent_self_role_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.uid() IS NOT NULL THEN
      RAISE EXCEPTION 'Role changes must be performed by a database administrator in Supabase.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_prevent_self_role_change ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_self_role_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_self_role_change();

-- 4. Supervision link table (exclusively pairs the Professor with the Student)
CREATE TABLE IF NOT EXISTS public.supervisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  professor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT supervisions_distinct_users CHECK (professor_id <> student_id),
  CONSTRAINT supervisions_unique_pair UNIQUE (professor_id, student_id),
  CONSTRAINT supervisions_single_student UNIQUE (student_id)
);

CREATE INDEX IF NOT EXISTS idx_supervisions_professor_id ON public.supervisions(professor_id);
CREATE INDEX IF NOT EXISTS idx_supervisions_student_id ON public.supervisions(student_id);

ALTER TABLE public.supervisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view own supervision link" ON public.supervisions;
CREATE POLICY "Participants can view own supervision link"
  ON public.supervisions FOR SELECT
  USING (auth.uid() = professor_id OR auth.uid() = student_id);

-- 5. SECURITY DEFINER helper to check assigned Professor without RLS recursion
CREATE OR REPLACE FUNCTION public.is_assigned_professor(target_student_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.supervisions s
    JOIN public.profiles p ON p.id = s.professor_id
    WHERE s.professor_id = auth.uid()
      AND s.student_id = target_student_id
      AND p.role = 'professor'
  );
$$;

-- Helper to check that the current user is a student (cannot be professor)
CREATE OR REPLACE FUNCTION public.is_student_owner(owner_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() = owner_id
    AND COALESCE((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()), 'student') = 'student';
$$;

-- 6. Practical Work Submissions table (Student-owned learning records)
CREATE TABLE IF NOT EXISTS public.practical_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL,
  week_number INTEGER NOT NULL CHECK (week_number BETWEEN 1 AND 12),
  task_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL CHECK (char_length(TRIM(title)) > 0),
  submission_type TEXT NOT NULL DEFAULT 'Practical Activity',
  submission_url TEXT NOT NULL DEFAULT '',
  summary_notes TEXT NOT NULL CHECK (char_length(TRIM(summary_notes)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, client_id)
);

CREATE INDEX IF NOT EXISTS idx_practical_submissions_user_week
  ON public.practical_submissions(user_id, week_number, updated_at DESC);

DROP TRIGGER IF EXISTS trg_practical_submissions_updated_at ON public.practical_submissions;
CREATE TRIGGER trg_practical_submissions_updated_at
  BEFORE UPDATE ON public.practical_submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.practical_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students manage own practical submissions" ON public.practical_submissions;
CREATE POLICY "Students manage own practical submissions"
  ON public.practical_submissions FOR ALL
  USING (public.is_student_owner(user_id))
  WITH CHECK (public.is_student_owner(user_id));

DROP POLICY IF EXISTS "Assigned professor can view student practical submissions" ON public.practical_submissions;
CREATE POLICY "Assigned professor can view student practical submissions"
  ON public.practical_submissions FOR SELECT
  USING (public.is_assigned_professor(user_id));

-- 7. Separate Submission Reviews table (Professor-only status & feedback updates)
--    Isolating review fields into submission_reviews guarantees at the DB layer
--    that the Professor CANNOT alter any student submission title, notes, or URLs,
--    and the Student CANNOT forge a professor review or 'Reviewed' status.
CREATE TABLE IF NOT EXISTS public.submission_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL UNIQUE REFERENCES public.practical_submissions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'Submitted'
    CHECK (status IN ('Submitted', 'Under Review', 'Reviewed', 'Needs Improvement')),
  professor_feedback TEXT NOT NULL DEFAULT '',
  feedback_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_submission_reviews_student_status
  ON public.submission_reviews(student_id, status, updated_at DESC);

DROP TRIGGER IF EXISTS trg_submission_reviews_updated_at ON public.submission_reviews;
CREATE TRIGGER trg_submission_reviews_updated_at
  BEFORE UPDATE ON public.submission_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.submission_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students can view reviews on own submissions" ON public.submission_reviews;
CREATE POLICY "Students can view reviews on own submissions"
  ON public.submission_reviews FOR SELECT
  USING (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students can initialize Submitted review status" ON public.submission_reviews;
CREATE POLICY "Students can initialize Submitted review status"
  ON public.submission_reviews FOR INSERT
  WITH CHECK (
    public.is_student_owner(student_id)
    AND status = 'Submitted'
    AND reviewer_id IS NULL
    AND professor_feedback = ''
  );

DROP POLICY IF EXISTS "Assigned professor can view submission reviews" ON public.submission_reviews;
CREATE POLICY "Assigned professor can view submission reviews"
  ON public.submission_reviews FOR SELECT
  USING (public.is_assigned_professor(student_id));

DROP POLICY IF EXISTS "Assigned professor can create submission reviews" ON public.submission_reviews;
CREATE POLICY "Assigned professor can create submission reviews"
  ON public.submission_reviews FOR INSERT
  WITH CHECK (
    public.is_assigned_professor(student_id)
    AND reviewer_id = auth.uid()
  );

DROP POLICY IF EXISTS "Assigned professor can update review status and feedback" ON public.submission_reviews;
CREATE POLICY "Assigned professor can update review status and feedback"
  ON public.submission_reviews FOR UPDATE
  USING (public.is_assigned_professor(student_id))
  WITH CHECK (
    public.is_assigned_professor(student_id)
    AND reviewer_id = auth.uid()
  );

-- Safe RPC so the student can mark a revised submission back to 'Submitted'
-- without being allowed to alter status to 'Reviewed' or edit professor_feedback.
CREATE OR REPLACE FUNCTION public.resubmit_practical_work(p_submission_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner UUID;
BEGIN
  SELECT user_id INTO v_owner
  FROM public.practical_submissions
  WHERE id = p_submission_id;

  IF v_owner IS NULL OR NOT public.is_student_owner(v_owner) THEN
    RAISE EXCEPTION 'Only the owning student can resubmit this practical work.';
  END IF;

  INSERT INTO public.submission_reviews (submission_id, student_id, status)
  VALUES (p_submission_id, v_owner, 'Submitted')
  ON CONFLICT (submission_id) DO UPDATE
    SET status = 'Submitted',
        updated_at = NOW();
END;
$$;

-- 8. Grant Assigned Professor STRICT READ-ONLY (SELECT) access to Student tables
DROP POLICY IF EXISTS "Assigned professor can view student profile" ON public.profiles;
CREATE POLICY "Assigned professor can view student profile"
  ON public.profiles FOR SELECT
  USING (public.is_assigned_professor(id));

DROP POLICY IF EXISTS "Assigned professor can view student weekly progress" ON public.weekly_progress;
CREATE POLICY "Assigned professor can view student weekly progress"
  ON public.weekly_progress FOR SELECT
  USING (public.is_assigned_professor(user_id));

DROP POLICY IF EXISTS "Assigned professor can view student reflections" ON public.reflections;
CREATE POLICY "Assigned professor can view student reflections"
  ON public.reflections FOR SELECT
  USING (public.is_assigned_professor(user_id));

DROP POLICY IF EXISTS "Assigned professor can view student evidence" ON public.evidence_items;
CREATE POLICY "Assigned professor can view student evidence"
  ON public.evidence_items FOR SELECT
  USING (public.is_assigned_professor(user_id));

DROP POLICY IF EXISTS "Assigned professor can view student commitments" ON public.weekly_commitments;
CREATE POLICY "Assigned professor can view student commitments"
  ON public.weekly_commitments FOR SELECT
  USING (public.is_assigned_professor(user_id));

DROP POLICY IF EXISTS "Assigned professor can view student checkins" ON public.daily_checkins;
CREATE POLICY "Assigned professor can view student checkins"
  ON public.daily_checkins FOR SELECT
  USING (public.is_assigned_professor(user_id));

DROP POLICY IF EXISTS "Assigned professor can view student weekly reviews" ON public.weekly_reviews;
CREATE POLICY "Assigned professor can view student weekly reviews"
  ON public.weekly_reviews FOR SELECT
  USING (public.is_assigned_professor(user_id));

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
