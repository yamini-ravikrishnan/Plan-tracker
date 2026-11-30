-- ============================================================================
-- Migration 003: Daily Accountability Check-ins for Psychology SkillTrack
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

-- 2. Create daily_checkins table (one check-in per user per calendar date)
CREATE TABLE IF NOT EXISTS public.daily_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  checkin_date DATE NOT NULL,
  week_number INTEGER CHECK (week_number IS NULL OR (week_number BETWEEN 1 AND 12)),
  learning_topic TEXT NOT NULL,
  tasks_worked TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duration_minutes >= 1 AND duration_minutes <= 1440),
  what_learned TEXT NOT NULL,
  challenges TEXT NOT NULL DEFAULT '',
  next_action TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, checkin_date)
);

-- 3. Attach automatic updated_at trigger
DROP TRIGGER IF EXISTS trg_daily_checkins_updated_at ON public.daily_checkins;
CREATE TRIGGER trg_daily_checkins_updated_at
  BEFORE UPDATE ON public.daily_checkins
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Enable Row Level Security (RLS) so authenticated users access only their own records
ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own daily checkins" ON public.daily_checkins;
CREATE POLICY "Users read own daily checkins" ON public.daily_checkins
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own daily checkins" ON public.daily_checkins;
CREATE POLICY "Users insert own daily checkins" ON public.daily_checkins
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own daily checkins" ON public.daily_checkins;
CREATE POLICY "Users update own daily checkins" ON public.daily_checkins
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own daily checkins" ON public.daily_checkins;
CREATE POLICY "Users delete own daily checkins" ON public.daily_checkins
  FOR DELETE USING (auth.uid() = user_id);
