-- ============================================================================
-- Migration 002: Weekly Commitment System for Plan Tracker (Psychology SkillTrack)
-- Safe, additive migration: preserves all existing tables and user data.
-- Run this script once in Supabase Project -> SQL Editor -> New query.
-- ============================================================================

-- 1. Ensure updated_at trigger helper exists (matches schema.sql)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 2. Create weekly_commitments table (one commitment per user per week 1..12)
CREATE TABLE IF NOT EXISTS public.weekly_commitments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL CHECK (week_number BETWEEN 1 AND 12),
  target_hours NUMERIC(4,1) NOT NULL DEFAULT 5.0 CHECK (target_hours > 0 AND target_hours <= 40),
  actual_hours NUMERIC(4,1) NOT NULL DEFAULT 0.0 CHECK (actual_hours >= 0 AND actual_hours <= 100),
  target_tasks INTEGER NOT NULL DEFAULT 5 CHECK (target_tasks >= 1 AND target_tasks <= 20),
  focus_skill TEXT NOT NULL DEFAULT 'Foundational Knowledge',
  weekly_objective TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, week_number)
);

-- 3. Attach automatic updated_at trigger
DROP TRIGGER IF EXISTS trg_weekly_commitments_updated_at ON public.weekly_commitments;
CREATE TRIGGER trg_weekly_commitments_updated_at
  BEFORE UPDATE ON public.weekly_commitments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Enable Row Level Security (RLS) so users can only access their own records
ALTER TABLE public.weekly_commitments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own weekly commitments" ON public.weekly_commitments;
CREATE POLICY "Users read own weekly commitments" ON public.weekly_commitments
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own weekly commitments" ON public.weekly_commitments;
CREATE POLICY "Users insert own weekly commitments" ON public.weekly_commitments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own weekly commitments" ON public.weekly_commitments;
CREATE POLICY "Users update own weekly commitments" ON public.weekly_commitments
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own weekly commitments" ON public.weekly_commitments;
CREATE POLICY "Users delete own weekly commitments" ON public.weekly_commitments
  FOR DELETE USING (auth.uid() = user_id);
