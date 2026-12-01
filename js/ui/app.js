/**
 * app.js — Main Application Controller, Router & Event Orchestration
 */
(function (global) {
  'use strict';

  const SkillTrack = (global.SkillTrack = global.SkillTrack || {});
  const Modules = SkillTrack.Curriculum.MODULES;
  const Books = SkillTrack.Library.BOOKS;
  const Progress = SkillTrack.Progress;
  const Auth = SkillTrack.Auth;
  const Storage = SkillTrack.Storage;
  const Renderers = SkillTrack.Renderers;

  const VIEW_TITLES = {
    dashboard: 'Learning Dashboard',
    curriculum: '12-Week Psychology Plan',
    module: 'Weekly Learning Module',
    commitments: 'Weekly Commitments & Targets',
    accountability: 'Accountability Scorecard',
    submissions: 'Practical Work & Feedback',
    checkins: 'Daily Accountability Check-in',
    reviews: 'Weekly Accountability Reviews',
    journal: 'Personal Reflection Journal',
    library: 'Psychology Reading Library',
    evidence: 'Evidence & Assignments Vault',
    settings: 'Account, Cloud Sync & Backup',
    'prof-overview': 'Supervisor Reviewer Dashboard',
    'prof-submissions': 'Practical Work Review Queue',
    'prof-accountability': 'Student Accountability Reports',
    'prof-activity': 'Student Check-ins & Reflections'
  };

  const STUDENT_VIEWS = new Set([
    'dashboard',
    'curriculum',
    'module',
    'commitments',
    'accountability',
    'submissions',
    'checkins',
    'reviews',
    'journal',
    'library',
    'evidence',
    'settings'
  ]);

  const PROFESSOR_VIEWS = new Set([
    'prof-overview',
    'prof-submissions',
    'prof-accountability',
    'prof-activity',
    'settings'
  ]);

  const appState = {
    activeView: 'dashboard',
    selectedWeek: 1,
    user: null,
    role: Progress.ROLES.STUDENT,
    authMode: 'signin',
    data: Progress.createDefaultState(),
    studentData: null,
    supervision: null,
    migrationPending: false,
    filters: {
      curriculumQuery: '',
      curriculumStatus: 'all',
      commitmentWeek: 1,
      commitmentStatus: 'all',
      submissionQuery: '',
      submissionWeek: 'all',
      submissionStatus: 'all',
      submissionFormWeek: 1,
      editingSubmissionId: null,
      checkinDate: Progress.getTodayDateString(),
      checkinQuery: '',
      checkinWeek: 'all',
      checkinFormWeek: 1,
      reviewWeek: 1,
      reviewHistoryWeek: 'all',
      journalQuery: '',
      journalWeek: 'all',
      journalFormWeek: 1,
      editingReflectionId: null,
      libraryQuery: '',
      libraryWeek: 'all',
      libraryAccess: 'all',
      evidenceQuery: '',
      evidenceWeek: 'all',
      editingEvidenceId: null,
      profSubQuery: '',
      profSubWeek: 'all',
      profSubStatus: 'all',
      profSelectedSubmissionId: null,
      profActivityWeek: 'all'
    }
  };

  // DOM References
  let els = {};
  let lastFocusedBeforeModal = null;

  function showToast(message, type) {
    if (!els.toastRegion) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type ? `is-${type}` : ''}`;
    toast.setAttribute('role', 'status');
    toast.innerHTML = `
      <span>${Renderers.escapeHtml(message)}</span>
      <button type="button" class="toast-close" aria-label="Dismiss notification">✕</button>
    `;
    const timer = setTimeout(() => {
      toast.remove();
    }, 3800);
    toast.querySelector('.toast-close').addEventListener('click', () => {
      clearTimeout(timer);
      toast.remove();
    });
    els.toastRegion.appendChild(toast);
  }

  function setAuthFeedback(message, kind) {
    if (!els.authFeedback) return;
    els.authFeedback.className = 'auth-feedback';
    if (!message) {
      els.authFeedback.innerHTML = '';
      return;
    }
    els.authFeedback.classList.add('is-visible');
    if (kind === 'error') els.authFeedback.classList.add('is-error');
    if (kind === 'success') els.authFeedback.classList.add('is-success');
    if (kind === 'loading') {
      els.authFeedback.classList.add('is-loading');
      els.authFeedback.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${Renderers.escapeHtml(message)}</span>`;
      return;
    }
    els.authFeedback.textContent = message;
  }

  function setSyncIndicator(statusText, mode) {
    if (els.sidebarSyncDot) {
      els.sidebarSyncDot.className = 'status-dot';
      if (mode === 'local') els.sidebarSyncDot.classList.add('is-local');
      if (mode === 'syncing') els.sidebarSyncDot.classList.add('is-syncing');
    }
    if (els.sidebarSyncLabel) els.sidebarSyncLabel.textContent = statusText;
  }

  function updateChrome() {
    const isProfessor = appState.role === Progress.ROLES.PROFESSOR;
    const stats = Progress.calculateOverallStats(appState.data, Modules);
    const subSummary = Progress.calculatePracticalSubmissionsSummary(appState.data, Modules);

    if (els.studentNavContainer) {
      els.studentNavContainer.style.display = isProfessor ? 'none' : 'block';
    }
    if (els.professorNavContainer) {
      els.professorNavContainer.style.display = isProfessor ? 'block' : 'none';
    }
    if (els.mobileNavStudent) {
      els.mobileNavStudent.hidden = isProfessor;
    }
    if (els.mobileNavProfessor) {
      els.mobileNavProfessor.hidden = !isProfessor;
    }
    if (els.roleBadgeChip) {
      els.roleBadgeChip.textContent = isProfessor ? 'Professor Reviewer' : 'Student';
      els.roleBadgeChip.className = `role-badge-chip ${isProfessor ? 'is-professor' : 'is-student'}`;
    }

    if (els.navOverallPill) els.navOverallPill.textContent = `${stats.overallPercentage}%`;
    if (els.navWeeksPill) els.navWeeksPill.textContent = `${stats.completedWeeks}/12`;
    if (els.navCurrentWeekPill) els.navCurrentWeekPill.textContent = `W${stats.activeWeek}`;
    if (els.navCommitmentsPill) {
      els.navCommitmentsPill.textContent = `${Object.keys(appState.data.weeklyCommitments || {}).length}/12`;
    }
    if (els.navScorecardPill) {
      els.navScorecardPill.textContent = `${stats.overallPercentage}%`;
    }
    if (els.navSubmissionsPill) {
      els.navSubmissionsPill.textContent = String(subSummary.totalSubmissions);
    }
    if (els.navCheckinsPill) {
      els.navCheckinsPill.textContent = String((appState.data.dailyCheckins || []).length);
    }
    if (els.navReviewsPill) {
      els.navReviewsPill.textContent = `${Object.keys(appState.data.weeklyReviews || {}).length}/12`;
    }
    if (els.navJournalPill) els.navJournalPill.textContent = String(appState.data.reflections.length);
    if (els.navEvidencePill) els.navEvidencePill.textContent = String(appState.data.evidence.length);

    if (isProfessor) {
      const stuState = appState.studentData;
      const profOverview = stuState ? Progress.calculateProfessorOverview(stuState, Modules) : null;
      if (els.profNavProgressPill) {
        els.profNavProgressPill.textContent = profOverview ? `${profOverview.overallStats.overallPercentage}%` : '—';
      }
      if (els.profNavPendingPill) {
        els.profNavPendingPill.textContent = profOverview ? String(profOverview.submissionsSummary.pendingReviewCount) : '0';
      }
      if (els.profNavCommitmentsPill) {
        els.profNavCommitmentsPill.textContent = profOverview
          ? `${profOverview.commitmentsSummary.totalCommitments}/12`
          : '0/12';
      }
      if (els.profNavCheckinsPill) {
        els.profNavCheckinsPill.textContent = profOverview ? String(profOverview.checkins.length) : '0';
      }
    }

    const activeTimestamp =
      isProfessor && appState.studentData
        ? appState.studentData.lastUpdated
        : appState.data.lastUpdated;
    if (els.topbarLastUpdated) {
      els.topbarLastUpdated.textContent = Progress.formatTimestamp(activeTimestamp);
    }

    if (appState.user) {
      setSyncIndicator(isProfessor ? 'Reviewer Connected (Supabase)' : 'Cloud Synced (Supabase)', 'cloud');
      if (els.sidebarUserEmail) els.sidebarUserEmail.textContent = appState.user.email || 'Signed in';
      if (els.sidebarAuthBtn) els.sidebarAuthBtn.textContent = isProfessor ? 'Reviewer Account' : 'Account & Sync';
      if (els.topbarAuthBtn) els.topbarAuthBtn.textContent = appState.data.profile.displayName;
    } else {
      const cfg = Auth.getConfigSummary();
      setSyncIndicator(cfg.configured ? 'Local Mode (Not Signed In)' : 'Local Fallback Mode', 'local');
      if (els.sidebarUserEmail) {
        els.sidebarUserEmail.textContent = cfg.configured
          ? 'Sign in to sync across devices'
          : 'Saved in browser · Connect Supabase anytime';
      }
      if (els.sidebarAuthBtn) els.sidebarAuthBtn.textContent = 'Sign In / Sync Account';
      if (els.topbarAuthBtn) els.topbarAuthBtn.textContent = 'Sign In';
    }
  }

  function renderActiveView(options) {
    const opts = options || {};
    const stats = Progress.calculateOverallStats(appState.data, Modules);
    const ctx = {
      state: appState.data,
      studentState: appState.studentData,
      role: appState.role,
      supervision: appState.supervision,
      migrationPending: appState.migrationPending,
      stats,
      modules: Modules,
      books: Books,
      selectedWeek: appState.selectedWeek,
      filters: appState.filters,
      user: appState.user,
      authConfig: Auth.getConfigSummary()
    };

    // Preserve active input focus & cursor position during live search filtering
    const activeEl = document.activeElement;
    const preserveId = opts.preserveFocus && activeEl && activeEl.id ? activeEl.id : null;
    const selStart = preserveId && typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null;
    const selEnd = preserveId && typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : null;

    const panel = document.getElementById(`view-${appState.activeView}`);
    if (panel) {
      if (appState.activeView === 'dashboard') panel.innerHTML = Renderers.renderDashboard(ctx);
      if (appState.activeView === 'curriculum') panel.innerHTML = Renderers.renderCurriculum(ctx);
      if (appState.activeView === 'module') panel.innerHTML = Renderers.renderModuleDetail(ctx);
      if (appState.activeView === 'commitments') panel.innerHTML = Renderers.renderCommitments(ctx);
      if (appState.activeView === 'accountability') panel.innerHTML = Renderers.renderAccountability(ctx);
      if (appState.activeView === 'submissions') panel.innerHTML = Renderers.renderSubmissions(ctx);
      if (appState.activeView === 'checkins') panel.innerHTML = Renderers.renderCheckins(ctx);
      if (appState.activeView === 'reviews') panel.innerHTML = Renderers.renderReviews(ctx);
      if (appState.activeView === 'journal') panel.innerHTML = Renderers.renderJournal(ctx);
      if (appState.activeView === 'library') panel.innerHTML = Renderers.renderLibrary(ctx);
      if (appState.activeView === 'evidence') panel.innerHTML = Renderers.renderEvidence(ctx);
      if (appState.activeView === 'settings') panel.innerHTML = Renderers.renderSettings(ctx);
      if (appState.activeView === 'prof-overview') panel.innerHTML = Renderers.renderProfOverview(ctx);
      if (appState.activeView === 'prof-submissions') panel.innerHTML = Renderers.renderProfSubmissions(ctx);
      if (appState.activeView === 'prof-accountability') panel.innerHTML = Renderers.renderProfAccountability(ctx);
      if (appState.activeView === 'prof-activity') panel.innerHTML = Renderers.renderProfActivity(ctx);
    }

    updateChrome();

    if (preserveId) {
      const restored = document.getElementById(preserveId);
      if (restored) {
        restored.focus();
        if (selStart !== null && typeof restored.setSelectionRange === 'function') {
          restored.setSelectionRange(selStart, selEnd);
        }
      }
    }
  }

  function navigateTo(viewName, options) {
    const opts = options || {};
    const isProfessor = appState.role === Progress.ROLES.PROFESSOR;
    const allowedSet = isProfessor ? PROFESSOR_VIEWS : STUDENT_VIEWS;
    let targetView = viewName;
    if (!allowedSet.has(targetView)) {
      targetView = isProfessor ? 'prof-overview' : 'dashboard';
    }
    if (!VIEW_TITLES[targetView]) return;
    appState.activeView = targetView;

    if (opts.week) {
      appState.selectedWeek = Progress.clampWeek(opts.week);
    }

    document.querySelectorAll('.view-panel').forEach((p) => {
      p.classList.toggle('is-active', p.id === `view-${targetView}`);
    });

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      const isActive = btn.getAttribute('data-nav') === targetView;
      btn.classList.toggle('is-active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    if (els.topbarTitle) {
      els.topbarTitle.textContent =
        targetView === 'module'
          ? `Week ${appState.selectedWeek}: ${(Modules.find((m) => m.week === appState.selectedWeek) || {}).title || ''}`
          : VIEW_TITLES[targetView];
    }

    closeMobileDrawer();
    renderActiveView();
    if (!opts.skipScroll) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function openMobileDrawer() {
    els.sidebar.classList.add('is-open');
    els.sidebarBackdrop.classList.add('is-open');
    if (els.mobileMenuBtn) els.mobileMenuBtn.setAttribute('aria-expanded', 'true');
  }

  function closeMobileDrawer() {
    els.sidebar.classList.remove('is-open');
    els.sidebarBackdrop.classList.remove('is-open');
    if (els.mobileMenuBtn) els.mobileMenuBtn.setAttribute('aria-expanded', 'false');
  }

  /* ========================================================================
     DATA MUTATIONS (Optimistic UI + Cloud/Local Persistence)
     ======================================================================== */

  async function toggleTask(weekNumber, taskId, isChecked) {
    const key = String(Progress.clampWeek(weekNumber));
    const current = appState.data.weeklyProgress[key] || {
      completedTasks: [],
      manualCompleted: false,
      updatedAt: new Date().toISOString()
    };

    const nextSet = new Set(current.completedTasks || []);
    if (isChecked) {
      nextSet.add(taskId);
    } else {
      nextSet.delete(taskId);
    }

    const mod = Modules.find((m) => String(m.week) === key);
    const allTasksDone = mod ? mod.tasks.every((t) => nextSet.has(t.id)) : false;

    const updatedEntry = {
      completedTasks: Array.from(nextSet),
      manualCompleted: allTasksDone ? current.manualCompleted : false,
      updatedAt: new Date().toISOString()
    };

    appState.data.weeklyProgress[key] = updatedEntry;
    renderActiveView();

    try {
      setSyncIndicator('Saving...', 'syncing');
      await Storage.saveWeekProgress(appState.user, key, updatedEntry, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Could not sync task to cloud: ${err.message}`, 'error');
      updateChrome();
    }
  }

  async function toggleWeekManualComplete(weekNumber) {
    const key = String(Progress.clampWeek(weekNumber));
    const mod = Modules.find((m) => String(m.week) === key);
    if (!mod) return;

    const current = appState.data.weeklyProgress[key] || {
      completedTasks: [],
      manualCompleted: false
    };
    const wStat = Progress.calculateWeekStats(mod, current);
    const nextComplete = !wStat.isCompleted;

    const updatedEntry = {
      completedTasks: nextComplete ? mod.tasks.map((t) => t.id) : [],
      manualCompleted: nextComplete,
      updatedAt: new Date().toISOString()
    };

    appState.data.weeklyProgress[key] = updatedEntry;
    renderActiveView();
    showToast(
      nextComplete ? `Week ${weekNumber} marked complete!` : `Week ${weekNumber} reopened.`,
      'success'
    );

    try {
      await Storage.saveWeekProgress(appState.user, key, updatedEntry, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Cloud save error: ${err.message}`, 'error');
    }
  }

  async function setCurrentActiveWeek(weekNumber) {
    const w = Progress.clampWeek(weekNumber);
    appState.data.profile.currentWeek = w;
    appState.selectedWeek = w;
    renderActiveView();
    showToast(`Active learning week set to Week ${w}.`, 'success');
    try {
      await Storage.saveProfileAndMeta(appState.user, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Cloud save error: ${err.message}`, 'error');
    }
  }

  async function saveReflectionEntry(payload) {
    const now = new Date().toISOString();
    const existingIdx = payload.id
      ? appState.data.reflections.findIndex((r) => r.id === payload.id)
      : -1;

    let entry;
    if (existingIdx >= 0) {
      entry = {
        ...appState.data.reflections[existingIdx],
        weekNumber: payload.weekNumber,
        promptQuestion: payload.promptQuestion,
        content: payload.content,
        moodTag: payload.moodTag || 'Reflective',
        updatedAt: now
      };
      appState.data.reflections[existingIdx] = entry;
    } else {
      entry = {
        id: Progress.generateId('ref'),
        weekNumber: payload.weekNumber,
        promptQuestion: payload.promptQuestion,
        content: payload.content,
        moodTag: payload.moodTag || 'Reflective',
        createdAt: now,
        updatedAt: now
      };
      appState.data.reflections.unshift(entry);
    }

    appState.filters.editingReflectionId = null;
    renderActiveView();
    showToast('Reflection saved to your journal.', 'success');

    try {
      await Storage.upsertReflection(appState.user, entry, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Cloud save error: ${err.message}`, 'error');
    }
  }

  async function removeReflectionEntry(id) {
    appState.data.reflections = appState.data.reflections.filter((r) => r.id !== id);
    if (appState.filters.editingReflectionId === id) {
      appState.filters.editingReflectionId = null;
    }
    renderActiveView();
    showToast('Reflection deleted.');

    try {
      await Storage.deleteReflection(appState.user, id, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Cloud delete error: ${err.message}`, 'error');
    }
  }

  async function saveEvidenceItem(payload) {
    if (!Progress.isValidHttpUrl(payload.url)) {
      showToast('Please enter a valid URL starting with https:// or http://', 'error');
      return false;
    }

    const now = new Date().toISOString();
    const existingIdx = payload.id
      ? appState.data.evidence.findIndex((e) => e.id === payload.id)
      : -1;

    let item;
    if (existingIdx >= 0) {
      item = {
        ...appState.data.evidence[existingIdx],
        weekNumber: Progress.clampWeek(payload.weekNumber),
        title: payload.title.trim(),
        url: payload.url.trim(),
        category: payload.category || 'Study Notes',
        notes: (payload.notes || '').trim(),
        updatedAt: now
      };
      appState.data.evidence[existingIdx] = item;
    } else {
      item = {
        id: Progress.generateId('ev'),
        weekNumber: Progress.clampWeek(payload.weekNumber),
        title: payload.title.trim(),
        url: payload.url.trim(),
        category: payload.category || 'Study Notes',
        notes: (payload.notes || '').trim(),
        createdAt: now,
        updatedAt: now
      };
      appState.data.evidence.unshift(item);
    }

    appState.filters.editingEvidenceId = null;
    renderActiveView();
    showToast('Evidence link saved.', 'success');

    try {
      await Storage.upsertEvidence(appState.user, item, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Cloud save error: ${err.message}`, 'error');
    }
    return true;
  }

  async function removeEvidenceItem(id) {
    appState.data.evidence = appState.data.evidence.filter((e) => e.id !== id);
    if (appState.filters.editingEvidenceId === id) {
      appState.filters.editingEvidenceId = null;
    }
    renderActiveView();
    showToast('Evidence link removed.');

    try {
      await Storage.deleteEvidence(appState.user, id, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Cloud delete error: ${err.message}`, 'error');
    }
  }

  async function updateBookReadingStatus(bookId, status) {
    appState.data.readingStatuses[bookId] = status;
    updateChrome();
    showToast('Reading status updated.', 'success');
    try {
      await Storage.saveProfileAndMeta(appState.user, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Cloud save error: ${err.message}`, 'error');
    }
  }

  async function saveWeeklyCommitment(payload) {
    const weekNum = Progress.clampWeek(payload.weekNumber);
    const key = String(weekNum);
    const now = new Date().toISOString();
    const existing = (appState.data.weeklyCommitments || {})[key];

    const entry = {
      weekNumber: weekNum,
      targetHours: Math.min(40, Math.max(0.5, Math.round(Number(payload.targetHours) * 10) / 10)),
      actualHours: Math.min(100, Math.max(0, Math.round(Number(payload.actualHours) * 10) / 10)),
      targetTasks: Math.min(20, Math.max(1, Math.round(Number(payload.targetTasks)))),
      focusSkill: payload.focusSkill || Progress.PSYCHOLOGY_FOCUS_SKILLS[0],
      weeklyObjective: (payload.weeklyObjective || '').trim(),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now
    };

    appState.data.weeklyCommitments = appState.data.weeklyCommitments || {};
    appState.data.weeklyCommitments[key] = entry;
    appState.filters.commitmentWeek = weekNum;
    renderActiveView();
    showToast(`Week ${weekNum} commitment saved.`, 'success');

    try {
      const res = await Storage.upsertCommitment(appState.user, entry, appState.data);
      if (res && res.migrationPending) {
        showToast('Saved locally. Run SQL migration 002 in Supabase to sync commitments.', 'error');
      }
      updateChrome();
    } catch (err) {
      showToast(`Cloud save error: ${err.message}`, 'error');
    }
  }

  async function addStudyHoursToCommitment(weekNumber, hoursDelta) {
    const weekNum = Progress.clampWeek(weekNumber);
    const key = String(weekNum);
    const existing = (appState.data.weeklyCommitments || {})[key];
    if (!existing) return;

    const nextHours = Math.min(100, Math.round((Number(existing.actualHours || 0) + Number(hoursDelta)) * 10) / 10);
    await saveWeeklyCommitment({
      ...existing,
      weekNumber: weekNum,
      actualHours: nextHours
    });
  }

  async function removeWeeklyCommitment(weekNumber) {
    const weekNum = Progress.clampWeek(weekNumber);
    const key = String(weekNum);
    if (appState.data.weeklyCommitments) {
      delete appState.data.weeklyCommitments[key];
    }
    renderActiveView();
    showToast(`Week ${weekNum} commitment removed.`);

    try {
      await Storage.deleteCommitment(appState.user, weekNum, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Cloud delete error: ${err.message}`, 'error');
    }
  }

  async function saveDailyCheckin(payload) {
    if (!Progress.isValidDateString(payload.checkinDate)) {
      showToast('Please choose a valid check-in date.', 'error');
      return;
    }
    const now = new Date().toISOString();
    const existing = (appState.data.dailyCheckins || []).find(
      (c) => c.checkinDate === payload.checkinDate
    );
    const entry = {
      id: existing ? existing.id : Progress.generateId('chk'),
      checkinDate: payload.checkinDate,
      weekNumber: payload.weekNumber ? Progress.clampWeek(payload.weekNumber) : null,
      learningTopic: payload.learningTopic.trim(),
      tasksWorked: (payload.tasksWorked || '').trim(),
      durationMinutes: Math.min(1440, Math.max(1, Math.round(Number(payload.durationMinutes) || 30))),
      whatLearned: payload.whatLearned.trim(),
      challenges: (payload.challenges || '').trim(),
      nextAction: (payload.nextAction || '').trim(),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now
    };

    appState.data.dailyCheckins = Progress.upsertDailyCheckinInList(appState.data.dailyCheckins, entry);
    appState.filters.checkinDate = entry.checkinDate;
    renderActiveView();
    showToast(
      existing
        ? `Check-in for ${entry.checkinDate} updated!`
        : `Daily check-in for ${entry.checkinDate} saved!`,
      'success'
    );

    try {
      const res = await Storage.upsertDailyCheckin(appState.user, entry, appState.data);
      if (res && res.migrationPending) {
        showToast('Saved locally. Run SQL migration 003 in Supabase to sync check-ins.', 'error');
      }
      updateChrome();
    } catch (err) {
      showToast(`Cloud save error: ${err.message}`, 'error');
    }
  }

  async function removeDailyCheckin(checkinDate) {
    appState.data.dailyCheckins = (appState.data.dailyCheckins || []).filter(
      (c) => c.checkinDate !== checkinDate
    );
    renderActiveView();
    showToast(`Check-in for ${checkinDate} deleted.`);

    try {
      await Storage.deleteDailyCheckin(appState.user, checkinDate, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Cloud delete error: ${err.message}`, 'error');
    }
  }

  async function saveWeeklyReview(payload) {
    const weekNum = Progress.clampWeek(payload.weekNumber);
    const key = String(weekNum);
    const now = new Date().toISOString();
    const existing = (appState.data.weeklyReviews || {})[key];

    const entry = {
      weekNumber: weekNum,
      achievedGoals: (payload.achievedGoals || '').trim(),
      incompleteTasks: (payload.incompleteTasks || '').trim(),
      challenges: (payload.challenges || '').trim(),
      skillsDeveloped: (payload.skillsDeveloped || '').trim(),
      improvements: (payload.improvements || '').trim(),
      nextWeekCommitment: (payload.nextWeekCommitment || '').trim(),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now
    };

    appState.data.weeklyReviews = appState.data.weeklyReviews || {};
    appState.data.weeklyReviews[key] = entry;
    appState.filters.reviewWeek = weekNum;
    renderActiveView();
    showToast(existing ? `Week ${weekNum} review updated!` : `Week ${weekNum} review saved!`, 'success');

    try {
      const res = await Storage.upsertWeeklyReview(appState.user, entry, appState.data);
      if (res && res.migrationPending) {
        showToast('Saved locally. Run SQL migration 004 in Supabase to sync weekly reviews.', 'error');
      }
      updateChrome();
    } catch (err) {
      showToast(`Cloud save error: ${err.message}`, 'error');
    }
  }

  async function removeWeeklyReview(weekNumber) {
    const weekNum = Progress.clampWeek(weekNumber);
    const key = String(weekNum);
    if (appState.data.weeklyReviews) {
      delete appState.data.weeklyReviews[key];
    }
    renderActiveView();
    showToast(`Week ${weekNum} review deleted.`);

    try {
      await Storage.deleteWeeklyReview(appState.user, weekNum, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Cloud delete error: ${err.message}`, 'error');
    }
  }

  async function savePracticalSubmission(payload) {
    if (appState.role === Progress.ROLES.PROFESSOR) {
      showToast('Reviewer accounts cannot create or edit student submissions.', 'error');
      return;
    }

    const title = (payload.title || '').trim();
    const summaryNotes = (payload.summaryNotes || '').trim();
    const rawUrl = (payload.submissionUrl || '').trim();

    if (!title) {
      showToast('Please enter a submission title.', 'error');
      return;
    }
    if (!summaryNotes) {
      showToast('Please write a summary or practical response before submitting.', 'error');
      return;
    }
    if (rawUrl && !Progress.isValidHttpUrl(rawUrl)) {
      showToast('Please enter a valid https:// or http:// link (or leave the URL blank).', 'error');
      return;
    }

    const weekNum = Progress.clampWeek(payload.weekNumber);
    const now = new Date().toISOString();
    const existing = payload.id
      ? (appState.data.practicalSubmissions || []).find((s) => s.id === payload.id)
      : null;

    const entry = {
      id: existing ? existing.id : Progress.generateId('sub'),
      dbId: existing ? existing.dbId || null : null,
      weekNumber: weekNum,
      taskId: (payload.taskId || '').trim(),
      title: title.slice(0, 180),
      submissionType: payload.submissionType || Progress.SUBMISSION_TYPES[0],
      submissionUrl: rawUrl,
      summaryNotes: summaryNotes.slice(0, 3000),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now
    };

    appState.data.practicalSubmissions = appState.data.practicalSubmissions || [];
    if (existing) {
      appState.data.practicalSubmissions = appState.data.practicalSubmissions.map((s) =>
        s.id === existing.id ? entry : s
      );
    } else {
      appState.data.practicalSubmissions.unshift(entry);
    }

    appState.filters.editingSubmissionId = null;
    appState.filters.submissionFormWeek = weekNum;
    renderActiveView();
    showToast(existing ? 'Practical submission updated!' : 'Practical work submitted for professor review!', 'success');

    try {
      const res = await Storage.upsertPracticalSubmission(
        appState.user,
        entry,
        appState.data,
        { resubmit: Boolean(payload.resubmit) }
      );
      if (res && res.migrationPending) {
        showToast('Saved locally. Run SQL migration 005 in Supabase to share submissions with your professor.', 'error');
      }
      renderActiveView();
    } catch (err) {
      showToast(`Cloud save error: ${err.message}`, 'error');
    }
  }

  async function removePracticalSubmission(submissionId) {
    if (appState.role === Progress.ROLES.PROFESSOR) {
      showToast('Reviewer accounts cannot delete student submissions.', 'error');
      return;
    }
    appState.data.practicalSubmissions = (appState.data.practicalSubmissions || []).filter(
      (s) => s.id !== submissionId
    );
    if (appState.data.submissionReviews && appState.data.submissionReviews[submissionId]) {
      delete appState.data.submissionReviews[submissionId];
    }
    if (appState.filters.editingSubmissionId === submissionId) {
      appState.filters.editingSubmissionId = null;
    }
    renderActiveView();
    showToast('Practical submission removed.');

    try {
      await Storage.deletePracticalSubmission(appState.user, submissionId, appState.data);
      updateChrome();
    } catch (err) {
      showToast(`Cloud delete error: ${err.message}`, 'error');
    }
  }

  async function saveProfessorReviewSubmission(payload) {
    if (appState.role !== Progress.ROLES.PROFESSOR) {
      showToast('Only an assigned Professor account can submit review feedback.', 'error');
      return;
    }
    if (!appState.studentData || !appState.supervision) {
      showToast('No linked student workspace loaded.', 'error');
      return;
    }

    const sub = (appState.studentData.practicalSubmissions || []).find(
      (s) => s.id === payload.submissionId
    );
    if (!sub) {
      showToast('Selected submission not found.', 'error');
      return;
    }

    try {
      await Storage.saveProfessorReview(
        appState.user,
        appState.supervision.studentId,
        sub,
        {
          status: payload.status,
          professorFeedback: payload.professorFeedback
        },
        appState.studentData
      );
      renderActiveView();
      showToast(`Review saved as "${payload.status}".`, 'success');
    } catch (err) {
      showToast(`Review save failed: ${err.message}`, 'error');
    }
  }

  /* ========================================================================
     EXPORT & IMPORT JSON
     ======================================================================== */

  function exportBackupJson() {
    const payload = {
      ...appState.data,
      exportedAt: new Date().toISOString(),
      app: SkillTrack.Config.APP_NAME
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `psychology-skilltrack-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded.', 'success');
  }

  async function importBackupFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = Progress.validateImportPayload(parsed, Modules);
      if (!result.ok) {
        showToast(result.error, 'error');
        return;
      }
      appState.data = result.state;
      appState.selectedWeek = appState.data.profile.currentWeek;
      renderActiveView();
      await Storage.syncFullStateToCloud(appState.user, appState.data);
      updateChrome();
      showToast('Progress backup imported successfully!', 'success');
    } catch (err) {
      showToast(`Could not import file: ${err.message}`, 'error');
    }
  }

  /* ========================================================================
     AUTH MODAL & CLOUD SESSION LIFECYCLE
     ======================================================================== */

  function openAuthModal(mode) {
    if (!els.authModal.classList.contains('is-open')) {
      lastFocusedBeforeModal = document.activeElement;
    }
    appState.authMode = mode || 'signin';
    const cfg = Auth.getConfigSummary();
    els.authUnconfiguredNotice.style.display = cfg.configured ? 'none' : 'flex';
    setAuthFeedback('', '');

    document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-auth-tab') === appState.authMode);
    });

    els.authNameGroup.style.display = appState.authMode === 'signup' ? 'flex' : 'none';
    els.authPasswordGroup.style.display = appState.authMode === 'reset' ? 'none' : 'flex';
    els.authPasswordInput.required = appState.authMode !== 'reset';

    if (appState.authMode === 'signin') els.authSubmitBtn.textContent = 'Sign In';
    if (appState.authMode === 'signup') els.authSubmitBtn.textContent = 'Create Account';
    if (appState.authMode === 'reset') els.authSubmitBtn.textContent = 'Send Reset Link';

    els.authModal.classList.add('is-open');
    setTimeout(() => {
      if (appState.authMode === 'signup' && els.authNameInput) {
        els.authNameInput.focus();
      } else if (els.authEmailInput) {
        els.authEmailInput.focus();
      }
    }, 30);
  }

  function closeAuthModal() {
    els.authModal.classList.remove('is-open');
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
      lastFocusedBeforeModal.focus();
      lastFocusedBeforeModal = null;
    }
  }

  async function hydrateSessionUser(user) {
    appState.user = user;
    appState.filters.editingReflectionId = null;
    appState.filters.editingEvidenceId = null;
    appState.filters.editingSubmissionId = null;
    appState.filters.profSelectedSubmissionId = null;

    if (user) {
      try {
        setSyncIndicator('Syncing from cloud...', 'syncing');
        const workspace = await Storage.loadSessionWorkspace(user, Modules);
        appState.role = workspace.role || Progress.ROLES.STUDENT;
        appState.supervision = workspace.supervision || null;
        appState.migrationPending = Boolean(workspace.migrationPending);

        if (appState.role === Progress.ROLES.PROFESSOR) {
          appState.data = workspace.ownState;
          appState.studentData = workspace.studentState || null;
        } else {
          appState.studentData = null;
          // If cloud student profile is brand-new & empty, preserve any guest progress from before sign-in
          const guestData = Storage.readLocalState(null, Modules);
          if (!Storage.hasMeaningfulData(workspace.ownState) && Storage.hasMeaningfulData(guestData)) {
            guestData.profile.displayName =
              workspace.ownState.profile.displayName || guestData.profile.displayName;
            guestData.profile.role = Progress.ROLES.STUDENT;
            appState.data = guestData;
            await Storage.syncFullStateToCloud(user, appState.data);
            Storage.clearGuestLocalState();
            showToast('Your local progress was synced to your new cloud account!', 'success');
          } else {
            appState.data = workspace.ownState;
          }
        }
      } catch (err) {
        appState.role = Progress.ROLES.STUDENT;
        appState.studentData = null;
        appState.supervision = null;
        appState.migrationPending = false;
        const cached = Storage.readLocalState(user.id, Modules);
        appState.data = cached || Progress.createDefaultState();
        showToast(`Loaded offline cache (${err.message}).`, 'error');
      }
    } else {
      appState.role = Progress.ROLES.STUDENT;
      appState.studentData = null;
      appState.supervision = null;
      appState.migrationPending = false;
      appState.data = Storage.readLocalState(null, Modules) || Progress.createDefaultState();
    }

    const activeWk = Progress.clampWeek(appState.data.profile.currentWeek);
    appState.selectedWeek = activeWk;
    appState.filters.commitmentWeek = activeWk;
    appState.filters.reviewWeek = activeWk;
    appState.filters.journalFormWeek = activeWk;
    appState.filters.checkinFormWeek = activeWk;
    appState.filters.submissionFormWeek = activeWk;

    if (appState.role === Progress.ROLES.PROFESSOR) {
      navigateTo(PROFESSOR_VIEWS.has(appState.activeView) ? appState.activeView : 'prof-overview', {
        skipScroll: true
      });
    } else {
      navigateTo(STUDENT_VIEWS.has(appState.activeView) ? appState.activeView : 'dashboard', {
        skipScroll: true
      });
    }
  }

  /* ========================================================================
     EVENT DELEGATION
     ======================================================================== */

  function bindGlobalEvents() {
    // Sidebar & bottom nav clicks
    document.addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        navigateTo(navBtn.getAttribute('data-nav'));
        return;
      }

      const jumpBtn = e.target.closest('[data-nav-jump]');
      if (jumpBtn) {
        navigateTo(jumpBtn.getAttribute('data-nav-jump'));
        return;
      }

      const openWeekBtn = e.target.closest('[data-open-week]');
      if (openWeekBtn) {
        navigateTo('module', { week: Number(openWeekBtn.getAttribute('data-open-week')) });
        return;
      }

      const setCurrBtn = e.target.closest('[data-set-current-week]');
      if (setCurrBtn) {
        setCurrentActiveWeek(Number(setCurrBtn.getAttribute('data-set-current-week')));
        return;
      }

      const toggleWeekBtn = e.target.closest('[data-toggle-week-complete]');
      if (toggleWeekBtn) {
        toggleWeekManualComplete(Number(toggleWeekBtn.getAttribute('data-toggle-week-complete')));
        return;
      }

      const editRefBtn = e.target.closest('[data-edit-reflection]');
      if (editRefBtn) {
        appState.filters.editingReflectionId = editRefBtn.getAttribute('data-edit-reflection');
        renderActiveView();
        return;
      }

      const delRefBtn = e.target.closest('[data-delete-reflection]');
      if (delRefBtn) {
        removeReflectionEntry(delRefBtn.getAttribute('data-delete-reflection'));
        return;
      }

      const editEvBtn = e.target.closest('[data-edit-evidence]');
      if (editEvBtn) {
        appState.filters.editingEvidenceId = editEvBtn.getAttribute('data-edit-evidence');
        renderActiveView();
        return;
      }

      const delEvBtn = e.target.closest('[data-delete-evidence]');
      if (delEvBtn) {
        removeEvidenceItem(delEvBtn.getAttribute('data-delete-evidence'));
        return;
      }

      const editCommBtn = e.target.closest('[data-edit-commitment]');
      if (editCommBtn) {
        appState.filters.commitmentWeek = Progress.clampWeek(editCommBtn.getAttribute('data-edit-commitment'));
        navigateTo('commitments');
        return;
      }

      const delCommBtn = e.target.closest('[data-delete-commitment]');
      if (delCommBtn) {
        removeWeeklyCommitment(Number(delCommBtn.getAttribute('data-delete-commitment')));
        return;
      }

      const addHrsBtn = e.target.closest('[data-add-study-hours]');
      if (addHrsBtn) {
        addStudyHoursToCommitment(
          Number(addHrsBtn.getAttribute('data-commitment-week')),
          Number(addHrsBtn.getAttribute('data-add-study-hours'))
        );
        return;
      }

      const editChkBtn = e.target.closest('[data-edit-checkin]');
      if (editChkBtn) {
        appState.filters.checkinDate = editChkBtn.getAttribute('data-edit-checkin');
        navigateTo('checkins');
        return;
      }

      const delChkBtn = e.target.closest('[data-delete-checkin]');
      if (delChkBtn) {
        removeDailyCheckin(delChkBtn.getAttribute('data-delete-checkin'));
        return;
      }

      const appendTaskBtn = e.target.closest('[data-append-checkin-task]');
      if (appendTaskBtn) {
        const area = document.getElementById('checkin-tasks');
        const label = appendTaskBtn.getAttribute('data-append-checkin-task');
        if (area && label) {
          const cur = area.value.trim();
          if (!cur.includes(label)) {
            area.value = cur ? `${cur}; ${label}` : label;
          }
          area.focus();
        }
        return;
      }

      const editRevBtn = e.target.closest('[data-edit-review]');
      if (editRevBtn) {
        appState.filters.reviewWeek = Progress.clampWeek(editRevBtn.getAttribute('data-edit-review'));
        navigateTo('reviews');
        return;
      }

      const delRevBtn = e.target.closest('[data-delete-review]');
      if (delRevBtn) {
        removeWeeklyReview(Number(delRevBtn.getAttribute('data-delete-review')));
        return;
      }

      if (e.target.id === 'review-autofill-incomplete') {
        const weekSel = document.getElementById('review-form-week');
        const weekNum = Progress.clampWeek(weekSel ? weekSel.value : appState.filters.reviewWeek);
        const mod = Modules.find((m) => m.week === weekNum);
        const targetArea = document.getElementById('review-incomplete-tasks');
        if (mod && targetArea) {
          const wStat = Progress.calculateWeekStats(mod, (appState.data.weeklyProgress || {})[String(weekNum)]);
          const done = new Set(wStat.completedTaskIds);
          const openLabels = mod.tasks.filter((t) => !done.has(t.id)).map((t) => `- ${t.label}`);
          targetArea.value = openLabels.length ? openLabels.join('\n') : 'All checklist tasks completed.';
          targetArea.focus();
        }
        return;
      }

      if (e.target.id === 'journal-cancel-edit') {
        appState.filters.editingReflectionId = null;
        renderActiveView();
        return;
      }

      if (e.target.id === 'ev-cancel-edit') {
        appState.filters.editingEvidenceId = null;
        renderActiveView();
        return;
      }

      const submitWeekPracticalBtn = e.target.closest('[data-submit-week-practical]');
      if (submitWeekPracticalBtn) {
        appState.filters.submissionFormWeek = Progress.clampWeek(
          submitWeekPracticalBtn.getAttribute('data-submit-week-practical')
        );
        appState.filters.editingSubmissionId = null;
        navigateTo('submissions');
        return;
      }

      const editSubBtn = e.target.closest('[data-edit-submission]');
      if (editSubBtn) {
        appState.filters.editingSubmissionId = editSubBtn.getAttribute('data-edit-submission');
        renderActiveView();
        return;
      }

      const delSubBtn = e.target.closest('[data-delete-submission]');
      if (delSubBtn) {
        removePracticalSubmission(delSubBtn.getAttribute('data-delete-submission'));
        return;
      }

      if (e.target.id === 'cancel-edit-submission') {
        appState.filters.editingSubmissionId = null;
        renderActiveView();
        return;
      }

      const profOpenSubBtn = e.target.closest('[data-prof-open-submission]');
      if (profOpenSubBtn) {
        appState.filters.profSelectedSubmissionId = profOpenSubBtn.getAttribute('data-prof-open-submission');
        navigateTo('prof-submissions');
        return;
      }

      const profSelectSubBtn = e.target.closest('[data-prof-select-submission]');
      if (profSelectSubBtn) {
        appState.filters.profSelectedSubmissionId = profSelectSubBtn.getAttribute('data-prof-select-submission');
        renderActiveView();
        return;
      }

      if (e.target.id === 'prof-refresh-data-btn') {
        hydrateSessionUser(appState.user).then(() => {
          showToast('Live student records refreshed.', 'success');
        });
        return;
      }

      if (e.target.id === 'prof-signin-cta') {
        openAuthModal('signin');
        return;
      }

      if (e.target.id === 'export-json-btn') {
        exportBackupJson();
        return;
      }

      if (e.target.id === 'reset-local-btn') {
        if (global.confirm('Reset all 12-week tasks, commitments, daily check-ins, reviews, reflections, and evidence? Export a backup first if needed.')) {
          appState.data = Progress.createDefaultState();
          appState.selectedWeek = 1;
          appState.filters.commitmentWeek = 1;
          appState.filters.reviewWeek = 1;
          renderActiveView();
          Storage.syncFullStateToCloud(appState.user, appState.data).catch(() => {});
          showToast('Progress reset to a fresh start.');
        }
        return;
      }

      if (e.target.id === 'settings-open-auth-btn') {
        openAuthModal('signin');
        return;
      }

      if (e.target.id === 'settings-signout-btn') {
        Auth.signOut()
          .then(() => {
            showToast('Signed out.');
            return hydrateSessionUser(null);
          })
          .catch((err) => showToast(err.message, 'error'));
        return;
      }

      if (e.target.id === 'settings-sync-now-btn') {
        Storage.syncFullStateToCloud(appState.user, appState.data)
          .then(() => {
            updateChrome();
            showToast('All data pushed to Supabase cloud.', 'success');
          })
          .catch((err) => showToast(`Sync failed: ${err.message}`, 'error'));
        return;
      }

      if (e.target.id === 'sb-clear-btn') {
        Auth.clearCustomCredentials();
        hydrateSessionUser(null);
        showToast('Cleared browser Supabase keys.');
        return;
      }
    });

    // Checkbox & Select Changes
    document.addEventListener('change', (e) => {
      const taskCheckbox = e.target.closest('[data-toggle-task]');
      if (taskCheckbox) {
        toggleTask(
          Number(taskCheckbox.getAttribute('data-task-week')),
          taskCheckbox.getAttribute('data-toggle-task'),
          taskCheckbox.checked
        );
        return;
      }

      if (e.target.id === 'dashboard-active-week-select') {
        setCurrentActiveWeek(Number(e.target.value));
        return;
      }

      if (e.target.id === 'curriculum-status-filter') {
        appState.filters.curriculumStatus = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'journal-week-filter') {
        appState.filters.journalWeek = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'journal-form-week') {
        appState.filters.journalFormWeek = e.target.value;
        const mod = Modules.find((m) => String(m.week) === String(e.target.value));
        const datalist = document.getElementById('journal-prompt-suggestions');
        const promptInput = document.getElementById('journal-form-prompt');
        if (datalist && mod) {
          datalist.innerHTML = mod.reflectionQuestions
            .map((q) => `<option value="${Renderers.escapeHtml(q)}"></option>`)
            .join('');
          if (promptInput && !promptInput.value) {
            promptInput.value = mod.reflectionQuestions[0] || '';
          }
        }
        return;
      }

      if (e.target.id === 'library-week-filter') {
        appState.filters.libraryWeek = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'library-access-filter') {
        appState.filters.libraryAccess = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.matches('[data-book-status]')) {
        updateBookReadingStatus(e.target.getAttribute('data-book-status'), e.target.value);
        return;
      }

      if (e.target.id === 'evidence-week-filter') {
        appState.filters.evidenceWeek = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'commitment-form-week') {
        appState.filters.commitmentWeek = Progress.clampWeek(e.target.value);
        renderActiveView();
        return;
      }

      if (e.target.id === 'commitment-status-filter') {
        appState.filters.commitmentStatus = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'checkin-date') {
        appState.filters.checkinDate = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'checkin-week-filter') {
        appState.filters.checkinWeek = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'checkin-week') {
        appState.filters.checkinFormWeek = e.target.value;
        return;
      }

      if (e.target.id === 'review-form-week') {
        appState.filters.reviewWeek = Progress.clampWeek(e.target.value);
        renderActiveView();
        return;
      }

      if (e.target.id === 'review-history-week-filter') {
        appState.filters.reviewHistoryWeek = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'submission-status-filter') {
        appState.filters.submissionStatus = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'submission-week-filter') {
        appState.filters.submissionWeek = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'sub-week') {
        appState.filters.submissionFormWeek = Progress.clampWeek(e.target.value);
        const mod = Modules.find((m) => m.week === appState.filters.submissionFormWeek);
        const taskSelect = document.getElementById('sub-task-id');
        if (taskSelect && mod) {
          taskSelect.innerHTML = `<option value="">General Week ${mod.week} Practical Work</option>` +
            mod.tasks
              .map((t) => `<option value="${Renderers.escapeHtml(t.id)}">${Renderers.escapeHtml(t.label)}</option>`)
              .join('');
        }
        return;
      }

      if (e.target.id === 'prof-sub-status-filter') {
        appState.filters.profSubStatus = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'prof-sub-week-filter') {
        appState.filters.profSubWeek = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'prof-activity-week-filter') {
        appState.filters.profActivityWeek = e.target.value;
        renderActiveView();
        return;
      }

      if (e.target.id === 'import-json-input' && e.target.files && e.target.files[0]) {
        importBackupFile(e.target.files[0]);
        e.target.value = '';
      }
    });

    // Live Search Inputs
    document.addEventListener('input', (e) => {
      if (e.target.id === 'curriculum-search-input') {
        appState.filters.curriculumQuery = e.target.value;
        renderActiveView({ preserveFocus: true });
      } else if (e.target.id === 'journal-search-input') {
        appState.filters.journalQuery = e.target.value;
        renderActiveView({ preserveFocus: true });
      } else if (e.target.id === 'library-search-input') {
        appState.filters.libraryQuery = e.target.value;
        renderActiveView({ preserveFocus: true });
      } else if (e.target.id === 'evidence-search-input') {
        appState.filters.evidenceQuery = e.target.value;
        renderActiveView({ preserveFocus: true });
      } else if (e.target.id === 'checkin-search-input') {
        appState.filters.checkinQuery = e.target.value;
        renderActiveView({ preserveFocus: true });
      } else if (e.target.id === 'submission-search-input') {
        appState.filters.submissionQuery = e.target.value;
        renderActiveView({ preserveFocus: true });
      } else if (e.target.id === 'prof-sub-search') {
        appState.filters.profSubQuery = e.target.value;
        renderActiveView({ preserveFocus: true });
      }
    });

    // Forms Submission
    document.addEventListener('submit', async (e) => {
      if (e.target.id === 'module-reflection-form') {
        e.preventDefault();
        const week = Number(e.target.getAttribute('data-week'));
        const promptQuestion = document.getElementById('mod-ref-prompt').value;
        const content = document.getElementById('mod-ref-content').value.trim();
        if (!content) return;
        await saveReflectionEntry({ weekNumber: week, promptQuestion, content, moodTag: 'Reflective' });
        return;
      }

      if (e.target.id === 'module-evidence-form') {
        e.preventDefault();
        const week = Number(e.target.getAttribute('data-week'));
        await saveEvidenceItem({
          weekNumber: week,
          title: document.getElementById('mod-ev-title').value,
          url: document.getElementById('mod-ev-url').value,
          category: document.getElementById('mod-ev-category').value,
          notes: ''
        });
        return;
      }

      if (e.target.id === 'journal-form') {
        e.preventDefault();
        const rawWeek = document.getElementById('journal-form-week').value;
        const content = document.getElementById('journal-form-content').value.trim();
        if (!content) return;
        await saveReflectionEntry({
          id: document.getElementById('journal-entry-id').value || null,
          weekNumber: rawWeek ? Number(rawWeek) : null,
          promptQuestion: document.getElementById('journal-form-prompt').value.trim(),
          content,
          moodTag: document.getElementById('journal-form-mood').value
        });
        return;
      }

      if (e.target.id === 'evidence-form') {
        e.preventDefault();
        await saveEvidenceItem({
          id: document.getElementById('ev-id').value || null,
          weekNumber: Number(document.getElementById('ev-week').value),
          title: document.getElementById('ev-title').value,
          url: document.getElementById('ev-url').value,
          category: document.getElementById('ev-category').value,
          notes: document.getElementById('ev-notes').value
        });
        return;
      }

      if (e.target.id === 'commitment-form') {
        e.preventDefault();
        await saveWeeklyCommitment({
          weekNumber: Number(document.getElementById('commitment-form-week').value),
          targetHours: Number(document.getElementById('commitment-target-hours').value),
          actualHours: Number(document.getElementById('commitment-actual-hours').value),
          targetTasks: Number(document.getElementById('commitment-target-tasks').value),
          focusSkill: document.getElementById('commitment-focus-skill').value,
          weeklyObjective: document.getElementById('commitment-objective').value
        });
        return;
      }

      if (e.target.id === 'checkin-form') {
        e.preventDefault();
        const rawWeek = document.getElementById('checkin-week').value;
        await saveDailyCheckin({
          checkinDate: document.getElementById('checkin-date').value,
          weekNumber: rawWeek ? Number(rawWeek) : null,
          learningTopic: document.getElementById('checkin-topic').value,
          tasksWorked: document.getElementById('checkin-tasks').value,
          durationMinutes: Number(document.getElementById('checkin-duration').value),
          whatLearned: document.getElementById('checkin-learned').value,
          challenges: document.getElementById('checkin-challenges').value,
          nextAction: document.getElementById('checkin-next-action').value
        });
        return;
      }

      if (e.target.id === 'weekly-review-form') {
        e.preventDefault();
        await saveWeeklyReview({
          weekNumber: Number(document.getElementById('review-form-week').value),
          achievedGoals: document.getElementById('review-achieved-goals').value,
          incompleteTasks: document.getElementById('review-incomplete-tasks').value,
          challenges: document.getElementById('review-challenges').value,
          skillsDeveloped: document.getElementById('review-skills-developed').value,
          improvements: document.getElementById('review-improvements').value,
          nextWeekCommitment: document.getElementById('review-next-commitment').value
        });
        return;
      }

      if (e.target.id === 'submission-form') {
        e.preventDefault();
        const resubmitCheckbox = document.getElementById('sub-resubmit');
        await savePracticalSubmission({
          id: document.getElementById('sub-id').value || null,
          weekNumber: Number(document.getElementById('sub-week').value),
          taskId: document.getElementById('sub-task-id').value,
          submissionType: document.getElementById('sub-type').value,
          title: document.getElementById('sub-title').value,
          submissionUrl: document.getElementById('sub-url').value,
          summaryNotes: document.getElementById('sub-notes').value,
          resubmit: resubmitCheckbox ? Boolean(resubmitCheckbox.checked) : false
        });
        return;
      }

      if (e.target.id === 'prof-review-form') {
        e.preventDefault();
        await saveProfessorReviewSubmission({
          submissionId: document.getElementById('prof-rev-submission-id').value,
          status: document.getElementById('prof-rev-status').value,
          professorFeedback: document.getElementById('prof-rev-feedback').value
        });
        return;
      }

      if (e.target.id === 'profile-form') {
        e.preventDefault();
        const isProfessor = appState.role === Progress.ROLES.PROFESSOR;
        appState.data.profile.displayName =
          document.getElementById('prof-name').value.trim() ||
          (isProfessor ? 'Psychology Professor' : 'Psychology Learner');
        if (!isProfessor) {
          const goalEl = document.getElementById('prof-goal');
          const weekEl = document.getElementById('prof-week');
          if (goalEl) appState.data.profile.learningGoal = goalEl.value.trim();
          if (weekEl) {
            appState.data.profile.currentWeek = Progress.clampWeek(weekEl.value);
            appState.selectedWeek = appState.data.profile.currentWeek;
          }
        }
        renderActiveView();
        try {
          await Storage.saveProfileAndMeta(appState.user, appState.data);
          updateChrome();
          showToast('Profile saved.', 'success');
        } catch (err) {
          showToast(`Cloud save error: ${err.message}`, 'error');
        }
        return;
      }

      if (e.target.id === 'supabase-config-form') {
        e.preventDefault();
        const url = document.getElementById('sb-url-input').value;
        let anon = document.getElementById('sb-anon-input').value.trim();
        if (!anon) {
          try {
            const saved = JSON.parse(global.localStorage.getItem(SkillTrack.Config.CUSTOM_SUPABASE_CONFIG_KEY) || '{}');
            if (saved && saved.anonKey) {
              anon = saved.anonKey;
            } else if (SkillTrack.Config.SUPABASE_ANON_KEY) {
              anon = SkillTrack.Config.SUPABASE_ANON_KEY;
            }
          } catch (_err) {
            anon = SkillTrack.Config.SUPABASE_ANON_KEY || '';
          }
        }
        try {
          Auth.saveCustomCredentials(url, anon);
          Auth.onAuthStateChange((_ev, session) => {
            hydrateSessionUser(session ? session.user : null);
          });
          renderActiveView();
          showToast('Supabase connected! You can now Sign In or Create an Account.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  }

  function bindShellControls() {
    els.mobileMenuBtn.addEventListener('click', openMobileDrawer);
    els.sidebarBackdrop.addEventListener('click', closeMobileDrawer);
    els.closeAuthModal.addEventListener('click', closeAuthModal);

    els.authModal.addEventListener('click', (e) => {
      if (e.target === els.authModal) closeAuthModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (els.authModal.classList.contains('is-open')) {
          closeAuthModal();
        } else if (els.sidebar.classList.contains('is-open')) {
          closeMobileDrawer();
          if (els.mobileMenuBtn) els.mobileMenuBtn.focus();
        }
      }
    });

    const handleAuthTrigger = () => {
      if (appState.user) {
        navigateTo('settings');
      } else {
        openAuthModal('signin');
      }
    };
    els.sidebarAuthBtn.addEventListener('click', handleAuthTrigger);
    els.topbarAuthBtn.addEventListener('click', handleAuthTrigger);

    els.authOpenSettingsBtn.addEventListener('click', () => {
      closeAuthModal();
      navigateTo('settings');
    });

    document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        openAuthModal(tab.getAttribute('data-auth-tab'));
      });
    });

    els.authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!Auth.isConfigured()) {
        setAuthFeedback('Connect your Supabase URL and Anon Key in Account & Backup first.', 'error');
        return;
      }

      const email = els.authEmailInput.value.trim();
      const password = els.authPasswordInput.value;
      const displayName = els.authNameInput.value.trim();

      els.authSubmitBtn.disabled = true;
      setAuthFeedback('Connecting to your study account...', 'loading');

      try {
        if (appState.authMode === 'signin') {
          const data = await Auth.signIn(email, password);
          closeAuthModal();
          await hydrateSessionUser(data.user);
          showToast('Signed in! Cloud sync active.', 'success');
        } else if (appState.authMode === 'signup') {
          const data = await Auth.signUp(email, password, displayName);
          if (data.session && data.user) {
            closeAuthModal();
            await hydrateSessionUser(data.user);
            showToast('Account created & signed in!', 'success');
          } else {
            setAuthFeedback(
              'Account created! Check your email inbox to confirm your address, then sign in.',
              'success'
            );
          }
        } else if (appState.authMode === 'reset') {
          await Auth.sendPasswordReset(email);
          setAuthFeedback('Password reset link sent! Check your email.', 'success');
        }
      } catch (err) {
        setAuthFeedback(err.message || 'Authentication error.', 'error');
      } finally {
        els.authSubmitBtn.disabled = false;
      }
    });
  }

  async function init() {
    els = {
      sidebar: document.getElementById('sidebar'),
      sidebarBackdrop: document.getElementById('sidebar-backdrop'),
      mobileMenuBtn: document.getElementById('mobile-menu-btn'),
      topbarTitle: document.getElementById('topbar-title'),
      topbarLastUpdated: document.getElementById('topbar-last-updated'),
      topbarAuthBtn: document.getElementById('topbar-auth-btn'),
      sidebarAuthBtn: document.getElementById('sidebar-auth-btn'),
      sidebarSyncDot: document.getElementById('sidebar-sync-dot'),
      sidebarSyncLabel: document.getElementById('sidebar-sync-label'),
      sidebarUserEmail: document.getElementById('sidebar-user-email'),
      studentNavContainer: document.getElementById('student-nav-container'),
      professorNavContainer: document.getElementById('professor-nav-container'),
      mobileNavStudent: document.getElementById('mobile-nav-student'),
      mobileNavProfessor: document.getElementById('mobile-nav-professor'),
      roleBadgeChip: document.getElementById('role-badge-chip'),
      navOverallPill: document.getElementById('nav-overall-pill'),
      navWeeksPill: document.getElementById('nav-weeks-pill'),
      navCurrentWeekPill: document.getElementById('nav-current-week-pill'),
      navCommitmentsPill: document.getElementById('nav-commitments-pill'),
      navScorecardPill: document.getElementById('nav-scorecard-pill'),
      navSubmissionsPill: document.getElementById('nav-submissions-pill'),
      navCheckinsPill: document.getElementById('nav-checkins-pill'),
      navReviewsPill: document.getElementById('nav-reviews-pill'),
      navJournalPill: document.getElementById('nav-journal-pill'),
      navEvidencePill: document.getElementById('nav-evidence-pill'),
      profNavProgressPill: document.getElementById('prof-nav-progress-pill'),
      profNavPendingPill: document.getElementById('prof-nav-pending-pill'),
      profNavCommitmentsPill: document.getElementById('prof-nav-commitments-pill'),
      profNavCheckinsPill: document.getElementById('prof-nav-checkins-pill'),
      authModal: document.getElementById('auth-modal'),
      closeAuthModal: document.getElementById('close-auth-modal'),
      authUnconfiguredNotice: document.getElementById('auth-unconfigured-notice'),
      authForm: document.getElementById('auth-form'),
      authNameGroup: document.getElementById('auth-name-group'),
      authPasswordGroup: document.getElementById('auth-password-group'),
      authNameInput: document.getElementById('auth-display-name'),
      authEmailInput: document.getElementById('auth-email'),
      authPasswordInput: document.getElementById('auth-password'),
      authFeedback: document.getElementById('auth-feedback'),
      authSubmitBtn: document.getElementById('auth-submit-btn'),
      authOpenSettingsBtn: document.getElementById('auth-open-settings-btn'),
      toastRegion: document.getElementById('toast-region')
    };

    bindShellControls();
    bindGlobalEvents();

    Auth.initClient();
    const user = await Auth.getCurrentUser();
    await hydrateSessionUser(user);

    Auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        hydrateSessionUser(null);
      } else if (event === 'SIGNED_IN' && session && session.user) {
        if (!appState.user || appState.user.id !== session.user.id) {
          hydrateSessionUser(session.user);
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
