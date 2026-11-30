-- ============================================================================
-- Migration 004: Weekly Accountability Reviews for Psychology SkillTrack
-- Safe, additive migration: preserves reflections and all existing tables.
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

-- 2. Create weekly_reviews table (one structured end-of-week review per user per week)
CREATE TABLE IF NOT EXISTS public.weekly_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL CHECK (week_number BETWEEN 1 AND 12),
  achieved_goals TEXT NOT NULL DEFAULT '',
  incomplete_tasks TEXT NOT NULL DEFAULT '',
  challenges TEXT NOT NULL DEFAULT '',
  skills_developed TEXT NOT NULL DEFAULT '',
  improvements TEXT NOT NULL DEFAULT '',
  next_week_commitment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, week_number)
);

-- 3. Attach automatic updated_at trigger
DROP TRIGGER IF EXISTS trg_weekly_reviews_updated_at ON public.weekly_reviews;
CREATE TRIGGER trg_weekly_reviews_updated_at
  BEFORE UPDATE ON public.weekly_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Enable Row Level Security (RLS) so authenticated users access only their own reviews
ALTER TABLE public.weekly_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own weekly reviews" ON public.weekly_reviews;
CREATE POLICY "Users read own weekly reviews" ON public.weekly_reviews
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own weekly reviews" ON public.weekly_reviews;
CREATE POLICY "Users insert own weekly reviews" ON public.weekly_reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own weekly reviews" ON public.weekly_reviews;
CREATE POLICY "Users update own weekly reviews" ON public.weekly_reviews
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own weekly reviews" ON public.weekly_reviews;
CREATE POLICY "Users delete own weekly reviews" ON public.weekly_reviews
  FOR DELETE USING (auth.uid() = user_id);
