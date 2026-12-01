/**
 * progress.js — Pure Progress Calculation, Validation & State Helpers
 * Works in both the browser (SkillTrack.Progress) and Node.js tests.
 */
(function (global) {
  'use strict';

  const SkillTrack = (global.SkillTrack = global.SkillTrack || {});

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }

  const PSYCHOLOGY_FOCUS_SKILLS = [
    'Foundational Knowledge',
    'Research Literacy',
    'Biological & Cognitive Foundations',
    'Developmental & Personality Insights',
    'Social & Cultural Awareness',
    'Mental Health & Ethical Practice',
    'Communication & Helping Skills',
    'Statistics & Paper Analysis',
    'Professional & Portfolio Growth'
  ];

  const ROLES = {
    STUDENT: 'student',
    PROFESSOR: 'professor'
  };

  const SUBMISSION_STATUSES = [
    'Submitted',
    'Under Review',
    'Reviewed',
    'Needs Improvement'
  ];

  const SUBMISSION_TYPES = [
    'Practical Activity',
    'Case Analysis',
    'Research Summary',
    'Field Observation',
    'Capstone Project',
    'Other'
  ];

  function getSubmissionStatusMeta(status) {
    if (status === 'Reviewed') return { status: 'Reviewed', tone: 'success' };
    if (status === 'Under Review') return { status: 'Under Review', tone: 'info' };
    if (status === 'Needs Improvement') return { status: 'Needs Improvement', tone: 'warning' };
    return { status: 'Submitted', tone: 'neutral' };
  }

  function createDefaultState() {
    const now = new Date().toISOString();
    return {
      version: 1,
      profile: {
        displayName: 'Psychology Learner',
        learningGoal:
          'Build a strong 12-week foundation in psychological knowledge, research literacy, communication, and ethics.',
        currentWeek: 1,
        weeklyHoursTarget: '4–6 hours',
        role: ROLES.STUDENT
      },
      weeklyProgress: {},     // { "1": { completedTasks: ["w1-t1"], manualCompleted: false, updatedAt: iso } }
      weeklyCommitments: {},  // { "1": { weekNumber: 1, targetHours: 5, actualHours: 0, targetTasks: 5, focusSkill, weeklyObjective, createdAt, updatedAt } }
      weeklyReviews: {},      // { "1": { weekNumber: 1, achievedGoals, incompleteTasks, challenges, skillsDeveloped, improvements, nextWeekCommitment, createdAt, updatedAt } }
      dailyCheckins: [],      // [{ id, checkinDate: "YYYY-MM-DD", weekNumber, learningTopic, tasksWorked, durationMinutes, whatLearned, challenges, nextAction, createdAt, updatedAt }]
      reflections: [],        // [{ id, weekNumber, promptQuestion, content, moodTag, createdAt, updatedAt }]
      evidence: [],           // [{ id, weekNumber, title, url, category, notes, createdAt, updatedAt }]
      practicalSubmissions: [], // [{ id, dbId, weekNumber, taskId, title, submissionType, submissionUrl, summaryNotes, createdAt, updatedAt }]
      submissionReviews: {},    // { [submissionId]: { id, submissionDbId, status, professorFeedback, feedbackHistory, reviewedAt, updatedAt } }
      readingStatuses: {},    // { "book-psychology-2e": "reading" | "completed" | "want_to_read" }
      lastUpdated: now
    };
  }

  function isValidDateString(value) {
    if (typeof value !== 'string') return false;
    return /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
  }

  function getTodayDateString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function clampWeek(weekNum) {
    const n = Number(weekNum);
    if (!Number.isFinite(n)) return 1;
    return Math.min(12, Math.max(1, Math.round(n)));
  }

  function isValidHttpUrl(value) {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    if (!trimmed) return false;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (_err) {
      return false;
    }
  }

  /**
   * Computes stats for a single weekly module.
   */
  function calculateWeekStats(mod, weekEntry) {
    const validTaskIds = new Set((mod.tasks || []).map((t) => t.id));
    const rawCompleted = Array.isArray(weekEntry && weekEntry.completedTasks)
      ? weekEntry.completedTasks
      : [];

    // Deduplicate and only count task IDs that actually exist in this module
    const completedSet = new Set(rawCompleted.filter((id) => validTaskIds.has(id)));
    const totalTasks = validTaskIds.size;
    const completedCount = completedSet.size;
    const manualCompleted = Boolean(weekEntry && weekEntry.manualCompleted);

    let percentage = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;
    if (manualCompleted && percentage < 100) {
      percentage = 100;
    }

    const isCompleted = manualCompleted || (totalTasks > 0 && completedCount === totalTasks);

    let status = 'not_started';
    if (isCompleted) {
      status = 'completed';
    } else if (completedCount > 0) {
      status = 'in_progress';
    }

    return {
      week: mod.week,
      title: mod.title,
      totalTasks,
      completedCount,
      completedTaskIds: Array.from(completedSet),
      manualCompleted,
      percentage,
      isCompleted,
      status
    };
  }

  /**
   * Computes overall 12-week progress, completed tasks, active week, and upcoming activities.
   */
  function calculateOverallStats(state, modules) {
    const safeState = state || createDefaultState();
    const wp = safeState.weeklyProgress || {};
    const weekStats = (modules || []).map((mod) =>
      calculateWeekStats(mod, wp[String(mod.week)] || wp[mod.week])
    );

    const totalTasks = weekStats.reduce((sum, w) => sum + w.totalTasks, 0);
    const completedTasks = weekStats.reduce((sum, w) => sum + w.completedCount, 0);
    const overallPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const completedWeeks = weekStats.filter((w) => w.isCompleted).length;
    const inProgressWeeks = weekStats.filter((w) => w.status === 'in_progress').length;

    const preferredWeek = clampWeek(safeState.profile && safeState.profile.currentWeek);
    const firstIncomplete = weekStats.find((w) => !w.isCompleted);
    const activeWeek = preferredWeek || (firstIncomplete ? firstIncomplete.week : 12);

    // Gather upcoming uncompleted tasks starting from activeWeek (and next week if nearly done)
    const upcomingTasks = [];
    const activeMod = (modules || []).find((m) => m.week === activeWeek);
    const activeStats = weekStats.find((w) => w.week === activeWeek);

    if (activeMod && activeStats) {
      const doneSet = new Set(activeStats.completedTaskIds);
      for (const task of activeMod.tasks) {
        if (!doneSet.has(task.id)) {
          upcomingTasks.push({
            week: activeMod.week,
            weekTitle: activeMod.title,
            taskId: task.id,
            label: task.label,
            duration: task.duration
          });
        }
      }
    }

    if (upcomingTasks.length < 4 && activeWeek < 12) {
      const nextMod = (modules || []).find((m) => m.week === activeWeek + 1);
      const nextStats = weekStats.find((w) => w.week === activeWeek + 1);
      if (nextMod && nextStats) {
        const doneNext = new Set(nextStats.completedTaskIds);
        for (const task of nextMod.tasks) {
          if (!doneNext.has(task.id) && upcomingTasks.length < 5) {
            upcomingTasks.push({
              week: nextMod.week,
              weekTitle: nextMod.title,
              taskId: task.id,
              label: task.label,
              duration: task.duration
            });
          }
        }
      }
    }

    return {
      totalTasks,
      completedTasks,
      overallPercentage,
      completedWeeks,
      inProgressWeeks,
      activeWeek,
      upcomingTasks,
      weekStats
    };
  }

  /**
   * Normalises an imported or stored state object so missing fields never break the UI.
   */
  function normalizeState(raw, modules) {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object') return base;

    const profileRaw = raw.profile && typeof raw.profile === 'object' ? raw.profile : {};
    base.profile = {
      displayName:
        typeof profileRaw.displayName === 'string' && profileRaw.displayName.trim()
          ? profileRaw.displayName.trim().slice(0, 80)
          : base.profile.displayName,
      learningGoal:
        typeof profileRaw.learningGoal === 'string' && profileRaw.learningGoal.trim()
          ? profileRaw.learningGoal.trim().slice(0, 300)
          : base.profile.learningGoal,
      currentWeek: clampWeek(profileRaw.currentWeek),
      weeklyHoursTarget:
        typeof profileRaw.weeklyHoursTarget === 'string' && profileRaw.weeklyHoursTarget.trim()
          ? profileRaw.weeklyHoursTarget.trim().slice(0, 40)
          : '4–6 hours',
      role: profileRaw.role === ROLES.PROFESSOR ? ROLES.PROFESSOR : ROLES.STUDENT
    };

    const validTasksByWeek = new Map();
    (modules || []).forEach((m) => {
      validTasksByWeek.set(String(m.week), new Set((m.tasks || []).map((t) => t.id)));
    });

    if (raw.weeklyProgress && typeof raw.weeklyProgress === 'object') {
      for (const [weekKey, entry] of Object.entries(raw.weeklyProgress)) {
        const weekNum = clampWeek(weekKey);
        const key = String(weekNum);
        const validSet = validTasksByWeek.get(key);
        if (!entry || typeof entry !== 'object') continue;
        const completedTasks = Array.isArray(entry.completedTasks)
          ? Array.from(
              new Set(
                entry.completedTasks.filter(
                  (id) => typeof id === 'string' && (!validSet || validSet.has(id))
                )
              )
            )
          : [];
        base.weeklyProgress[key] = {
          completedTasks,
          manualCompleted: Boolean(entry.manualCompleted),
          updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : base.lastUpdated
        };
      }
    }

    if (Array.isArray(raw.reflections)) {
      base.reflections = raw.reflections
        .filter((r) => r && typeof r === 'object' && typeof r.content === 'string' && r.content.trim())
        .map((r) => ({
          id: typeof r.id === 'string' && r.id ? r.id : generateId('ref'),
          weekNumber:
            r.weekNumber === null || r.weekNumber === undefined || r.weekNumber === ''
              ? null
              : clampWeek(r.weekNumber),
          promptQuestion: typeof r.promptQuestion === 'string' ? r.promptQuestion : '',
          content: r.content.trim(),
          moodTag: typeof r.moodTag === 'string' && r.moodTag.trim() ? r.moodTag.trim() : 'Reflective',
          createdAt: typeof r.createdAt === 'string' ? r.createdAt : base.lastUpdated,
          updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : base.lastUpdated
        }));
    }

    if (Array.isArray(raw.evidence)) {
      base.evidence = raw.evidence
        .filter(
          (e) =>
            e &&
            typeof e === 'object' &&
            typeof e.title === 'string' &&
            e.title.trim() &&
            isValidHttpUrl(e.url)
        )
        .map((e) => ({
          id: typeof e.id === 'string' && e.id ? e.id : generateId('ev'),
          weekNumber: clampWeek(e.weekNumber),
          title: e.title.trim(),
          url: e.url.trim(),
          category: typeof e.category === 'string' && e.category.trim() ? e.category.trim() : 'Study Notes',
          notes: typeof e.notes === 'string' ? e.notes.trim() : '',
          createdAt: typeof e.createdAt === 'string' ? e.createdAt : base.lastUpdated,
          updatedAt: typeof e.updatedAt === 'string' ? e.updatedAt : base.lastUpdated
        }));
    }

    if (raw.readingStatuses && typeof raw.readingStatuses === 'object') {
      const allowed = new Set(['want_to_read', 'reading', 'completed']);
      for (const [bookId, status] of Object.entries(raw.readingStatuses)) {
        if (typeof bookId === 'string' && allowed.has(status)) {
          base.readingStatuses[bookId] = status;
        }
      }
    }

    if (raw.weeklyCommitments && typeof raw.weeklyCommitments === 'object') {
      for (const [weekKey, entry] of Object.entries(raw.weeklyCommitments)) {
        if (!entry || typeof entry !== 'object') continue;
        const weekNum = clampWeek(entry.weekNumber || weekKey);
        const key = String(weekNum);
        const rawTargetHours = Number(entry.targetHours);
        const rawActualHours = Number(entry.actualHours);
        const rawTargetTasks = Number(entry.targetTasks);
        base.weeklyCommitments[key] = {
          weekNumber: weekNum,
          targetHours:
            Number.isFinite(rawTargetHours) && rawTargetHours > 0
              ? Math.min(40, Math.round(rawTargetHours * 10) / 10)
              : 5,
          actualHours:
            Number.isFinite(rawActualHours) && rawActualHours >= 0
              ? Math.min(100, Math.round(rawActualHours * 10) / 10)
              : 0,
          targetTasks:
            Number.isFinite(rawTargetTasks) && rawTargetTasks >= 1
              ? Math.min(20, Math.round(rawTargetTasks))
              : 5,
          focusSkill:
            typeof entry.focusSkill === 'string' && entry.focusSkill.trim()
              ? entry.focusSkill.trim().slice(0, 100)
              : PSYCHOLOGY_FOCUS_SKILLS[0],
          weeklyObjective:
            typeof entry.weeklyObjective === 'string' ? entry.weeklyObjective.trim().slice(0, 400) : '',
          createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : base.lastUpdated,
          updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : base.lastUpdated
        };
      }
    }

    if (Array.isArray(raw.dailyCheckins)) {
      // Deduplicate by checkinDate (latest entry wins so same-date duplicates never accumulate)
      const byDate = new Map();
      for (const c of raw.dailyCheckins) {
        if (!c || typeof c !== 'object' || !isValidDateString(c.checkinDate)) continue;
        const topic = typeof c.learningTopic === 'string' ? c.learningTopic.trim() : '';
        const learned = typeof c.whatLearned === 'string' ? c.whatLearned.trim() : '';
        if (!topic || !learned) continue;
        const minsRaw = Number(c.durationMinutes);
        const durationMinutes =
          Number.isFinite(minsRaw) && minsRaw >= 1 ? Math.min(1440, Math.round(minsRaw)) : 30;
        const dateStr = c.checkinDate.trim();
        byDate.set(dateStr, {
          id: typeof c.id === 'string' && c.id ? c.id : generateId('chk'),
          checkinDate: dateStr,
          weekNumber:
            c.weekNumber === null || c.weekNumber === undefined || c.weekNumber === ''
              ? null
              : clampWeek(c.weekNumber),
          learningTopic: topic.slice(0, 180),
          tasksWorked: typeof c.tasksWorked === 'string' ? c.tasksWorked.trim().slice(0, 600) : '',
          durationMinutes,
          whatLearned: learned.slice(0, 1500),
          challenges: typeof c.challenges === 'string' ? c.challenges.trim().slice(0, 800) : '',
          nextAction: typeof c.nextAction === 'string' ? c.nextAction.trim().slice(0, 400) : '',
          createdAt: typeof c.createdAt === 'string' ? c.createdAt : base.lastUpdated,
          updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : base.lastUpdated
        });
      }
      base.dailyCheckins = Array.from(byDate.values()).sort((a, b) =>
        b.checkinDate.localeCompare(a.checkinDate)
      );
    }

    if (raw.weeklyReviews && typeof raw.weeklyReviews === 'object') {
      for (const [weekKey, entry] of Object.entries(raw.weeklyReviews)) {
        if (!entry || typeof entry !== 'object') continue;
        const weekNum = clampWeek(entry.weekNumber || weekKey);
        const key = String(weekNum);
        base.weeklyReviews[key] = {
          weekNumber: weekNum,
          achievedGoals: typeof entry.achievedGoals === 'string' ? entry.achievedGoals.trim().slice(0, 1500) : '',
          incompleteTasks: typeof entry.incompleteTasks === 'string' ? entry.incompleteTasks.trim().slice(0, 1500) : '',
          challenges: typeof entry.challenges === 'string' ? entry.challenges.trim().slice(0, 1500) : '',
          skillsDeveloped: typeof entry.skillsDeveloped === 'string' ? entry.skillsDeveloped.trim().slice(0, 1500) : '',
          improvements: typeof entry.improvements === 'string' ? entry.improvements.trim().slice(0, 1500) : '',
          nextWeekCommitment: typeof entry.nextWeekCommitment === 'string' ? entry.nextWeekCommitment.trim().slice(0, 1000) : '',
          createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : base.lastUpdated,
          updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : base.lastUpdated
        };
      }
    }

    if (Array.isArray(raw.practicalSubmissions)) {
      const seenSubIds = new Set();
      base.practicalSubmissions = raw.practicalSubmissions
        .filter(
          (s) =>
            s &&
            typeof s === 'object' &&
            typeof s.title === 'string' &&
            s.title.trim() &&
            typeof s.summaryNotes === 'string' &&
            s.summaryNotes.trim()
        )
        .map((s) => {
          const id = typeof s.id === 'string' && s.id ? s.id : generateId('sub');
          return {
            id,
            dbId: typeof s.dbId === 'string' && s.dbId ? s.dbId : null,
            weekNumber: clampWeek(s.weekNumber),
            taskId: typeof s.taskId === 'string' ? s.taskId.trim().slice(0, 60) : '',
            title: s.title.trim().slice(0, 180),
            submissionType:
              typeof s.submissionType === 'string' && s.submissionType.trim()
                ? s.submissionType.trim().slice(0, 60)
                : SUBMISSION_TYPES[0],
            submissionUrl: isValidHttpUrl(s.submissionUrl) ? s.submissionUrl.trim() : '',
            summaryNotes: s.summaryNotes.trim().slice(0, 3000),
            createdAt: typeof s.createdAt === 'string' ? s.createdAt : base.lastUpdated,
            updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : base.lastUpdated
          };
        })
        .filter((s) => {
          if (seenSubIds.has(s.id)) return false;
          seenSubIds.add(s.id);
          return true;
        });
    }

    if (raw.submissionReviews && typeof raw.submissionReviews === 'object') {
      const allowedStatuses = new Set(SUBMISSION_STATUSES);
      for (const [subKey, rev] of Object.entries(raw.submissionReviews)) {
        if (!rev || typeof rev !== 'object' || !subKey) continue;
        const status = allowedStatuses.has(rev.status) ? rev.status : 'Submitted';
        const history = Array.isArray(rev.feedbackHistory)
          ? rev.feedbackHistory
              .filter((h) => h && typeof h === 'object' && (h.feedback || h.status))
              .map((h) => ({
                status: allowedStatuses.has(h.status) ? h.status : status,
                feedback: typeof h.feedback === 'string' ? h.feedback.trim().slice(0, 2000) : '',
                reviewedAt: typeof h.reviewedAt === 'string' ? h.reviewedAt : base.lastUpdated
              }))
          : [];
        base.submissionReviews[subKey] = {
          id: typeof rev.id === 'string' && rev.id ? rev.id : null,
          submissionDbId: typeof rev.submissionDbId === 'string' && rev.submissionDbId ? rev.submissionDbId : null,
          status,
          professorFeedback:
            typeof rev.professorFeedback === 'string' ? rev.professorFeedback.trim().slice(0, 2000) : '',
          feedbackHistory: history,
          reviewedAt: typeof rev.reviewedAt === 'string' ? rev.reviewedAt : null,
          updatedAt: typeof rev.updatedAt === 'string' ? rev.updatedAt : base.lastUpdated
        };
      }
    }

    base.lastUpdated = typeof raw.lastUpdated === 'string' ? raw.lastUpdated : new Date().toISOString();
    return base;
  }

  /**
   * Validates a parsed JSON object before importing it.
   */
  function validateImportPayload(payload, modules) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { ok: false, error: 'Invalid backup file: expected a JSON object.' };
    }
    const hasRecognizedKey =
      'weeklyProgress' in payload ||
      'weeklyCommitments' in payload ||
      'weeklyReviews' in payload ||
      'dailyCheckins' in payload ||
      'practicalSubmissions' in payload ||
      'reflections' in payload ||
      'evidence' in payload ||
      'profile' in payload;
    if (!hasRecognizedKey) {
      return {
        ok: false,
        error: 'This JSON file does not look like a Psychology SkillTrack export.'
      };
    }
    const normalized = normalizeState(payload, modules);
    normalized.lastUpdated = new Date().toISOString();
    return { ok: true, state: normalized };
  }

  /**
   * Builds real-data dashboard insights: completed/pending/overdue tasks,
   * upcoming weekly milestones/deadlines, weekly goals, recent activity,
   * and progress-driven motivational guidance.
   */
  function calculateDashboardInsights(state, modules) {
    const safeState = state || createDefaultState();
    const safeModules = modules || [];
    const stats = calculateOverallStats(safeState, safeModules);

    const activeMod = safeModules.find((m) => m.week === stats.activeWeek) || safeModules[0];
    const activeWeekStats = stats.weekStats.find((w) => w.week === activeMod.week);

    const completedCount = stats.completedTasks;
    const pendingCount = Math.max(0, stats.totalTasks - stats.completedTasks);

    // Pending tasks in the current active week
    const activeDoneSet = new Set(activeWeekStats ? activeWeekStats.completedTaskIds : []);
    const activePendingTasks = (activeMod ? activeMod.tasks : [])
      .filter((t) => !activeDoneSet.has(t.id))
      .map((t) => ({
        week: activeMod.week,
        weekTitle: activeMod.title,
        taskId: t.id,
        label: t.label,
        duration: t.duration
      }));

    // Overdue tasks: uncompleted tasks from earlier weeks before the user's current week
    const overdueTasks = [];
    for (const mod of safeModules) {
      if (mod.week >= stats.activeWeek) continue;
      const wStat = stats.weekStats.find((w) => w.week === mod.week);
      const doneSet = new Set(wStat ? wStat.completedTaskIds : []);
      for (const task of mod.tasks || []) {
        if (!doneSet.has(task.id)) {
          overdueTasks.push({
            week: mod.week,
            weekTitle: mod.title,
            taskId: task.id,
            label: task.label,
            duration: task.duration
          });
        }
      }
    }

    // Upcoming deadlines / module milestones derived from real incomplete modules
    const upcomingDeadlines = [];
    for (const mod of safeModules) {
      if (mod.week < stats.activeWeek) continue;
      const wStat = stats.weekStats.find((w) => w.week === mod.week);
      if (!wStat || wStat.isCompleted) continue;
      const remaining = Math.max(0, wStat.totalTasks - wStat.completedCount);
      let badge = 'Upcoming Module';
      if (mod.week === stats.activeWeek) {
        badge = 'Current Week Target';
      } else if (mod.week === 12) {
        badge = 'Final Portfolio';
      } else if (mod.week === stats.activeWeek + 1) {
        badge = 'Next Week';
      }
      upcomingDeadlines.push({
        week: mod.week,
        title: mod.title,
        estimatedHours: mod.estimatedHours,
        remainingTasks: remaining,
        totalTasks: wStat.totalTasks,
        deliverables: mod.deliverables || [],
        badge
      });
      if (upcomingDeadlines.length >= 3) break;
    }

    // Recent learning activity timeline from actual saved timestamps
    const activity = [];
    const wp = safeState.weeklyProgress || {};
    for (const [weekKey, entry] of Object.entries(wp)) {
      if (!entry || !entry.updatedAt) continue;
      const weekNum = clampWeek(weekKey);
      const mod = safeModules.find((m) => m.week === weekNum);
      const wStat = stats.weekStats.find((w) => w.week === weekNum);
      if (!mod || !wStat) continue;
      if (wStat.completedCount === 0 && !wStat.manualCompleted) continue;
      activity.push({
        type: 'task',
        badge: wStat.isCompleted ? 'Week Completed' : 'Checklist Progress',
        title: `Week ${mod.week}: ${mod.title}`,
        detail: `${wStat.completedCount} of ${wStat.totalTasks} tasks completed`,
        timestamp: entry.updatedAt,
        nav: 'module',
        week: mod.week
      });
    }

    for (const r of safeState.reflections || []) {
      activity.push({
        type: 'reflection',
        badge: 'Reflection',
        title: r.promptQuestion || 'Personal Reflection',
        detail: r.weekNumber ? `Week ${r.weekNumber} · ${r.moodTag || 'Reflective'}` : `General · ${r.moodTag || 'Reflective'}`,
        timestamp: r.updatedAt || r.createdAt,
        nav: 'journal',
        week: r.weekNumber || null
      });
    }

    for (const e of safeState.evidence || []) {
      activity.push({
        type: 'evidence',
        badge: 'Evidence Added',
        title: e.title,
        detail: `Week ${e.weekNumber} · ${e.category || 'Study Notes'}`,
        timestamp: e.updatedAt || e.createdAt,
        nav: 'evidence',
        week: e.weekNumber
      });
    }

    for (const [weekKey, c] of Object.entries(safeState.weeklyCommitments || {})) {
      if (!c || !c.updatedAt) continue;
      const weekNum = clampWeek(c.weekNumber || weekKey);
      activity.push({
        type: 'commitment',
        badge: 'Weekly Commitment',
        title: `Week ${weekNum}: ${c.focusSkill || 'Learning Focus'}`,
        detail: `${c.actualHours || 0}/${c.targetHours || 5} hrs target`,
        timestamp: c.updatedAt,
        nav: 'commitments',
        week: weekNum
      });
    }

    for (const d of safeState.dailyCheckins || []) {
      activity.push({
        type: 'checkin',
        badge: 'Daily Check-in',
        title: d.learningTopic,
        detail: `${d.checkinDate} · ${d.durationMinutes} min`,
        timestamp: d.updatedAt || d.createdAt,
        nav: 'checkins',
        week: d.weekNumber || null
      });
    }

    for (const [weekKey, rev] of Object.entries(safeState.weeklyReviews || {})) {
      if (!rev || !rev.updatedAt) continue;
      const weekNum = clampWeek(rev.weekNumber || weekKey);
      const mod = safeModules.find((m) => m.week === weekNum);
      activity.push({
        type: 'review',
        badge: 'Weekly Review',
        title: `Week ${weekNum}${mod ? `: ${mod.title}` : ''}`,
        detail: rev.nextWeekCommitment ? `Next: ${rev.nextWeekCommitment.slice(0, 48)}` : 'End-of-week accountability review',
        timestamp: rev.updatedAt,
        nav: 'reviews',
        week: weekNum
      });
    }

    activity.sort((a, b) => {
      const ta = Date.parse(a.timestamp) || 0;
      const tb = Date.parse(b.timestamp) || 0;
      return tb - ta;
    });
    const recentActivity = activity.slice(0, 6);

    // Progress-based motivational message
    let motivation;
    if (completedCount === 0 && (safeState.reflections || []).length === 0) {
      motivation = {
        tag: 'begin gently',
        headline: 'Every psychologist begins with curiosity and a first page.',
        message: `Start with your first task in Week ${activeMod.week} (${activeMod.title}) — even 45 calm minutes builds lasting momentum.`
      };
    } else if (stats.overallPercentage >= 100) {
      motivation = {
        tag: 'programme complete',
        headline: 'You completed all 12 weeks of Psychology SkillTrack!',
        message: `You finished ${completedCount} study tasks and recorded ${(safeState.reflections || []).length} reflections. Review your portfolio and export a backup anytime.`
      };
    } else if (stats.overallPercentage >= 75) {
      motivation = {
        tag: 'final chapter ahead',
        headline: `Strong momentum — ${stats.overallPercentage}% of your journey is complete.`,
        message: `With ${stats.completedWeeks} of 12 modules done and only ${pendingCount} tasks remaining, your final psychology portfolio is well within reach.`
      };
    } else if (stats.overallPercentage >= 50) {
      motivation = {
        tag: 'halfway milestone',
        headline: `Past the halfway mark at ${stats.overallPercentage}% overall progress.`,
        message: `You have completed ${completedCount} tasks across ${stats.completedWeeks} finished modules. Keep pairing reading with reflection.`
      };
    } else if (stats.overallPercentage >= 25) {
      motivation = {
        tag: 'steady rhythm',
        headline: `Your foundations are taking root — ${stats.overallPercentage}% complete.`,
        message: `${completedCount} tasks completed so far. Staying consistent with 4–6 hours a week turns new concepts into real skill.`
      };
    } else {
      motivation = {
        tag: 'building momentum',
        headline: `Great start — ${completedCount} ${completedCount === 1 ? 'task' : 'tasks'} completed.`,
        message: `You are focusing on Week ${activeMod.week}: ${activeMod.title}. Small, focused study sessions compound week by week.`
      };
    }

    if (overdueTasks.length > 0 && stats.overallPercentage < 100) {
      motivation.extraNote = `You have ${overdueTasks.length} earlier-week ${overdueTasks.length === 1 ? 'task' : 'tasks'} still open — revisit them whenever you have a quiet study block.`;
    } else {
      motivation.extraNote = '';
    }

    return {
      stats,
      activeMod,
      activeWeekStats,
      completedCount,
      pendingCount,
      activePendingTasks,
      overdueTasks,
      upcomingDeadlines,
      recentActivity,
      motivation,
      weeklyGoals: {
        week: activeMod.week,
        weekTitle: activeMod.title,
        estimatedHours: activeMod.estimatedHours,
        objectives: activeMod.objectives || [],
        personalGoal: safeState.profile.learningGoal
      }
    };
  }

  /**
   * Computes target vs. actual commitment progress for a single week.
   * Integrates directly with real completed task counts from weekStats.
   */
  function calculateCommitmentStats(commitment, weekStats, activeWeek) {
    const completedTasks = weekStats ? weekStats.completedCount : 0;
    const totalModuleTasks = weekStats ? weekStats.totalTasks : 5;
    const weekNumber = weekStats ? weekStats.week : (commitment ? commitment.weekNumber : 1);

    if (!commitment) {
      return {
        hasCommitment: false,
        weekNumber,
        targetHours: 5,
        actualHours: 0,
        targetTasks: totalModuleTasks,
        completedTasks,
        focusSkill: PSYCHOLOGY_FOCUS_SKILLS[0],
        weeklyObjective: '',
        hoursPercentage: 0,
        tasksPercentage: totalModuleTasks > 0 ? Math.round((completedTasks / totalModuleTasks) * 100) : 0,
        achievementPercentage: 0,
        status: 'No Target Set',
        statusTone: 'neutral',
        updatedAt: null
      };
    }

    const targetHours = Number(commitment.targetHours) > 0 ? Number(commitment.targetHours) : 5;
    const actualHours = Number(commitment.actualHours) >= 0 ? Number(commitment.actualHours) : 0;
    const targetTasks = Number(commitment.targetTasks) >= 1 ? Number(commitment.targetTasks) : totalModuleTasks;

    const hoursRatio = Math.min(1, actualHours / targetHours);
    const tasksRatio = Math.min(1, completedTasks / targetTasks);

    const hoursPercentage = Math.round(hoursRatio * 100);
    const tasksPercentage = Math.round(tasksRatio * 100);
    const achievementPercentage = Math.round(((hoursRatio + tasksRatio) / 2) * 100);

    let status = 'Needs Attention';
    let statusTone = 'warning';

    if (completedTasks >= targetTasks && actualHours >= targetHours) {
      status = 'Goal Achieved';
      statusTone = 'success';
    } else if (weekNumber < clampWeek(activeWeek)) {
      status = 'Needs Attention';
      statusTone = 'warning';
    } else if (achievementPercentage >= 40) {
      status = 'On Track';
      statusTone = 'info';
    } else {
      status = 'Needs Attention';
      statusTone = 'warning';
    }

    return {
      hasCommitment: true,
      weekNumber,
      targetHours,
      actualHours,
      targetTasks,
      completedTasks,
      focusSkill: commitment.focusSkill || PSYCHOLOGY_FOCUS_SKILLS[0],
      weeklyObjective: commitment.weeklyObjective || '',
      hoursPercentage,
      tasksPercentage,
      achievementPercentage,
      status,
      statusTone,
      updatedAt: commitment.updatedAt || null
    };
  }

  function calculateAllCommitmentsSummary(state, modules) {
    const safeState = state || createDefaultState();
    const stats = calculateOverallStats(safeState, modules);
    const commitmentsMap = safeState.weeklyCommitments || {};

    const perWeek = (modules || []).map((mod) => {
      const wStat = stats.weekStats.find((w) => w.week === mod.week);
      const entry = commitmentsMap[String(mod.week)] || commitmentsMap[mod.week] || null;
      return {
        ...calculateCommitmentStats(entry, wStat, stats.activeWeek),
        weekTitle: mod.title,
        totalModuleTasks: mod.tasks.length
      };
    });

    const activeList = perWeek.filter((c) => c.hasCommitment);
    const achievedCount = activeList.filter((c) => c.status === 'Goal Achieved').length;
    const onTrackCount = activeList.filter((c) => c.status === 'On Track').length;
    const attentionCount = activeList.filter((c) => c.status === 'Needs Attention').length;

    return {
      perWeek,
      totalCommitments: activeList.length,
      achievedCount,
      onTrackCount,
      attentionCount,
      currentCommitment: perWeek.find((c) => c.weekNumber === stats.activeWeek) || perWeek[0]
    };
  }

  /**
   * Upserts a daily check-in by checkinDate so a user never gets duplicate entries for the same date.
   */
  function upsertDailyCheckinInList(existingList, entry) {
    const list = Array.isArray(existingList) ? existingList.slice() : [];
    const idx = list.findIndex((item) => item.checkinDate === entry.checkinDate);
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        ...entry,
        id: list[idx].id || entry.id,
        createdAt: list[idx].createdAt || entry.createdAt
      };
    } else {
      list.push(entry);
    }
    return list.sort((a, b) => b.checkinDate.localeCompare(a.checkinDate));
  }

  function calculateDailyCheckinsSummary(checkins) {
    const list = Array.isArray(checkins) ? checkins : [];
    const totalMinutes = list.reduce((sum, c) => sum + (Number(c.durationMinutes) || 0), 0);
    const today = getTodayDateString();
    const todayEntry = list.find((c) => c.checkinDate === today) || null;
    return {
      totalCheckins: list.length,
      totalMinutes,
      totalHours: Math.round((totalMinutes / 60) * 10) / 10,
      hasTodayCheckin: Boolean(todayEntry),
      todayEntry
    };
  }

  /**
   * Computes a comprehensive, zero-fake-data Accountability Scorecard
   * combining real task progress, weekly commitments, and daily check-ins.
   * Returns null for percentages/targets when underlying data is not set.
   */
  function calculateAccountabilityScorecard(state, modules) {
    const safeState = state || createDefaultState();
    const safeModules = modules || [];
    const insights = calculateDashboardInsights(safeState, safeModules);
    const commSummary = calculateAllCommitmentsSummary(safeState, safeModules);
    const checkins = Array.isArray(safeState.dailyCheckins) ? safeState.dailyCheckins : [];
    const checkinsSummary = calculateDailyCheckinsSummary(checkins);

    // Group daily check-ins by module week
    const checkinsByWeek = {};
    for (const c of checkins) {
      if (c.weekNumber === null || c.weekNumber === undefined) continue;
      const key = String(clampWeek(c.weekNumber));
      if (!checkinsByWeek[key]) {
        checkinsByWeek[key] = { count: 0, minutes: 0 };
      }
      checkinsByWeek[key].count += 1;
      checkinsByWeek[key].minutes += Number(c.durationMinutes) || 0;
    }

    const weeklySummaries = safeModules.map((mod) => {
      const wStat = insights.stats.weekStats.find((w) => w.week === mod.week);
      const comm = commSummary.perWeek.find((c) => c.weekNumber === mod.week);
      const chk = checkinsByWeek[String(mod.week)] || { count: 0, minutes: 0 };
      const checkinHours = Math.round((chk.minutes / 60) * 10) / 10;
      const hasCommitment = Boolean(comm && comm.hasCommitment);
      const commitmentHours = hasCommitment ? comm.actualHours : 0;
      // Avoid double-counting: use whichever recorded total is higher for that week
      const loggedHours = hasCommitment ? Math.max(commitmentHours, checkinHours) : checkinHours;

      return {
        week: mod.week,
        title: mod.title,
        completedTasks: wStat ? wStat.completedCount : 0,
        totalTasks: wStat ? wStat.totalTasks : mod.tasks.length,
        taskPercentage: wStat ? wStat.percentage : 0,
        moduleStatus: wStat ? wStat.status : 'not_started',
        hasCommitment,
        targetHours: hasCommitment ? comm.targetHours : null,
        commitmentHours: hasCommitment ? commitmentHours : null,
        checkinCount: chk.count,
        checkinMinutes: chk.minutes,
        checkinHours,
        loggedHours,
        targetTasks: hasCommitment ? comm.targetTasks : null,
        achievementPercentage: hasCommitment ? comm.achievementPercentage : null,
        commitmentStatus: comm ? comm.status : 'No Target Set',
        commitmentTone: comm ? comm.statusTone : 'neutral',
        isActiveWeek: mod.week === insights.activeMod.week
      };
    });

    const activeSummary =
      weeklySummaries.find((w) => w.week === insights.activeMod.week) || weeklySummaries[0];

    const withCommitments = weeklySummaries.filter((w) => w.hasCommitment);
    const commitmentCompletionRate =
      withCommitments.length > 0
        ? Math.round((commSummary.achievedCount / withCommitments.length) * 100)
        : null;
    const averageCommitmentAchievement =
      withCommitments.length > 0
        ? Math.round(
            withCommitments.reduce((sum, w) => sum + (w.achievementPercentage || 0), 0) /
              withCommitments.length
          )
        : null;

    const totalLoggedHours = Math.round(
      weeklySummaries.reduce((sum, w) => sum + w.loggedHours, 0) * 10
    ) / 10;

    return {
      activeWeek: insights.activeMod.week,
      activeWeekTitle: insights.activeMod.title,
      totalTasks: insights.stats.totalTasks,
      completedTasks: insights.completedCount,
      pendingTasks: insights.pendingCount,
      overdueTasks: insights.overdueTasks,
      overdueCount: insights.overdueTasks.length,
      overallTaskPercentage: insights.stats.overallPercentage,
      completedWeeks: insights.stats.completedWeeks,
      currentWeekHours: activeSummary ? activeSummary.loggedHours : 0,
      currentWeekTargetHours: activeSummary ? activeSummary.targetHours : null,
      currentWeekCommitmentStatus: activeSummary ? activeSummary.commitmentStatus : 'No Target Set',
      currentWeekCommitmentTone: activeSummary ? activeSummary.commitmentTone : 'neutral',
      commitmentsSet: withCommitments.length,
      commitmentsAchieved: commSummary.achievedCount,
      commitmentsOnTrack: commSummary.onTrackCount,
      commitmentsAttention: commSummary.attentionCount,
      commitmentCompletionRate,
      averageCommitmentAchievement,
      totalCheckins: checkinsSummary.totalCheckins,
      totalCheckinMinutes: checkinsSummary.totalMinutes,
      totalCheckinHours: checkinsSummary.totalHours,
      totalLoggedHours,
      hasTodayCheckin: checkinsSummary.hasTodayCheckin,
      weeklySummaries,
      recentCheckins: checkins.slice(0, 5),
      recentActivity: insights.recentActivity
    };
  }

  /**
   * Summarizes practical work submissions paired with Professor review status & feedback.
   */
  function calculatePracticalSubmissionsSummary(state, modules) {
    const safeState = state || createDefaultState();
    const safeModules = modules || [];
    const subs = Array.isArray(safeState.practicalSubmissions) ? safeState.practicalSubmissions : [];
    const reviewsMap = safeState.submissionReviews || {};

    const modByWeek = new Map(safeModules.map((m) => [m.week, m]));

    const items = subs
      .map((sub) => {
        const rev = reviewsMap[sub.id] || (sub.dbId ? reviewsMap[sub.dbId] : null) || null;
        const status = rev && rev.status ? rev.status : 'Submitted';
        const statusMeta = getSubmissionStatusMeta(status);
        const mod = modByWeek.get(sub.weekNumber) || null;
        const task = mod && sub.taskId ? (mod.tasks || []).find((t) => t.id === sub.taskId) : null;

        return {
          ...sub,
          weekTitle: mod ? mod.title : `Week ${sub.weekNumber}`,
          taskTitle: task ? (task.label || task.text || '') : '',
          status,
          statusTone: statusMeta.tone,
          professorFeedback: rev ? rev.professorFeedback || '' : '',
          feedbackHistory: rev && Array.isArray(rev.feedbackHistory) ? rev.feedbackHistory : [],
          reviewedAt: rev ? rev.reviewedAt || null : null,
          reviewUpdatedAt: rev ? rev.updatedAt || null : null
        };
      })
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

    const submittedCount = items.filter((i) => i.status === 'Submitted').length;
    const underReviewCount = items.filter((i) => i.status === 'Under Review').length;
    const reviewedCount = items.filter((i) => i.status === 'Reviewed').length;
    const needsImprovementCount = items.filter((i) => i.status === 'Needs Improvement').length;
    const pendingReviewCount = submittedCount + underReviewCount;

    const feedbackHistory = [];
    for (const item of items) {
      if (item.feedbackHistory && item.feedbackHistory.length > 0) {
        item.feedbackHistory.forEach((h) => {
          feedbackHistory.push({
            submissionId: item.id,
            submissionTitle: item.title,
            weekNumber: item.weekNumber,
            status: h.status || item.status,
            statusTone: getSubmissionStatusMeta(h.status || item.status).tone,
            feedback: h.feedback || '',
            reviewedAt: h.reviewedAt || item.reviewedAt || item.reviewUpdatedAt
          });
        });
      } else if (item.professorFeedback || item.reviewedAt) {
        feedbackHistory.push({
          submissionId: item.id,
          submissionTitle: item.title,
          weekNumber: item.weekNumber,
          status: item.status,
          statusTone: item.statusTone,
          feedback: item.professorFeedback,
          reviewedAt: item.reviewedAt || item.reviewUpdatedAt
        });
      }
    }
    feedbackHistory.sort((a, b) => String(b.reviewedAt || '').localeCompare(String(a.reviewedAt || '')));

    return {
      items,
      totalSubmissions: items.length,
      submittedCount,
      underReviewCount,
      reviewedCount,
      needsImprovementCount,
      pendingReviewCount,
      feedbackHistory
    };
  }

  /**
   * Builds the full Professor Accountability & Review summary strictly from Student data.
   */
  function calculateProfessorOverview(studentState, modules) {
    const safeStudent = normalizeState(studentState, modules);
    const scorecard = calculateAccountabilityScorecard(safeStudent, modules);
    const commitmentsSummary = calculateAllCommitmentsSummary(safeStudent, modules);
    const submissionsSummary = calculatePracticalSubmissionsSummary(safeStudent, modules);
    const overallStats = calculateOverallStats(safeStudent, modules);
    const insights = calculateDashboardInsights(safeStudent, modules);
    const checkins = Array.isArray(safeStudent.dailyCheckins) ? safeStudent.dailyCheckins : [];
    const reflections = Array.isArray(safeStudent.reflections)
      ? safeStudent.reflections.slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
      : [];
    const evidence = Array.isArray(safeStudent.evidence)
      ? safeStudent.evidence.slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
      : [];
    const weeklyReviewsList = Object.values(safeStudent.weeklyReviews || {})
      .sort((a, b) => b.weekNumber - a.weekNumber)
      .map((rev) => ({
        ...rev,
        summary: scorecard.weeklySummaries.find((w) => w.week === rev.weekNumber) || null
      }));

    return {
      studentProfile: safeStudent.profile,
      lastUpdated: safeStudent.lastUpdated,
      overallStats,
      insights,
      scorecard,
      commitmentsSummary,
      submissionsSummary,
      checkins,
      reflections,
      evidence,
      weeklyReviewsList
    };
  }

  function formatTimestamp(iso) {
    if (!iso) return 'Not updated yet';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Not updated yet';
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  SkillTrack.Progress = {
    PSYCHOLOGY_FOCUS_SKILLS,
    ROLES,
    SUBMISSION_STATUSES,
    SUBMISSION_TYPES,
    getSubmissionStatusMeta,
    generateId,
    createDefaultState,
    isValidDateString,
    getTodayDateString,
    clampWeek,
    isValidHttpUrl,
    calculateWeekStats,
    calculateOverallStats,
    calculateDashboardInsights,
    calculateCommitmentStats,
    calculateAllCommitmentsSummary,
    upsertDailyCheckinInList,
    calculateDailyCheckinsSummary,
    calculateAccountabilityScorecard,
    calculatePracticalSubmissionsSummary,
    calculateProfessorOverview,
    normalizeState,
    validateImportPayload,
    formatTimestamp
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SkillTrack.Progress;
  }
})(typeof window !== 'undefined' ? window : globalThis);
