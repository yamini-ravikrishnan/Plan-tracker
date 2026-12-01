/**
 * renderers.js — Editorial Cozy Journal HTML Renderers for All 7 Views
 * Preserves every existing DOM id, data-* hook, and real calculated metric.
 * Escapes all user-supplied text before rendering into the DOM.
 */
(function (global) {
  'use strict';

  const SkillTrack = (global.SkillTrack = global.SkillTrack || {});
  const Progress = SkillTrack.Progress;
  const Doodles = SkillTrack.Doodles;

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function statusBadge(status) {
    if (status === 'completed') return '<span class="badge badge-success">Completed</span>';
    if (status === 'in_progress') return '<span class="badge badge-blush">In Progress</span>';
    return '<span class="badge badge-neutral">Not Started</span>';
  }

  function commitmentStatusBadge(comm) {
    const tone = comm && comm.statusTone ? comm.statusTone : 'neutral';
    const label = comm && comm.status ? comm.status : 'No Target Set';
    return `<span class="commitment-status-pill is-${escapeHtml(tone)}">${escapeHtml(label)}</span>`;
  }

  function submissionStatusBadge(status) {
    const meta = Progress.getSubmissionStatusMeta(status);
    return `<span class="commitment-status-pill is-${escapeHtml(meta.tone)}">${escapeHtml(meta.status)}</span>`;
  }

  function timeGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  /**
   * 1. DASHBOARD VIEW
   */
  function renderDashboard(ctx) {
    const { state, modules, books, user } = ctx;
    const insights = Progress.calculateDashboardInsights(state, modules);
    const {
      stats,
      activeMod,
      activeWeekStats,
      completedCount,
      pendingCount,
      overdueTasks,
      upcomingDeadlines,
      recentActivity,
      motivation,
      weeklyGoals
    } = insights;

    // SVG Progress Ring Geometry (r = 58 -> C = 2 * pi * 58)
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (stats.overallPercentage / 100) * circumference;

    const featuredBooks = books.filter((b) => b.isFree).slice(0, 2).concat(
      books.filter((b) => !b.isFree).slice(0, 2)
    );

    const journeyHtml = stats.weekStats
      .map((w) => {
        const mod = modules.find((m) => m.week === w.week);
        const cls = [
          'journey-node',
          w.isCompleted ? 'is-completed' : '',
          w.week === stats.activeWeek ? 'is-current' : ''
        ]
          .filter(Boolean)
          .join(' ');
        return `
          <button type="button" class="${cls}" data-open-week="${w.week}">
            <div class="journey-node-top">
              <span>Week ${w.week}</span>
              <span>${w.isCompleted ? '✓ Done' : w.week === stats.activeWeek ? '✦ Active' : `${w.percentage}%`}</span>
            </div>
            <div class="journey-node-title">${escapeHtml(mod.title)}</div>
            <div class="progress-bar-track is-sm">
              <div class="progress-bar-fill ${w.isCompleted ? 'is-complete' : ''}" style="width: ${w.percentage}%"></div>
            </div>
            <div class="journey-node-meta">
              <span>${w.completedCount}/${w.totalTasks} tasks</span>
              <span>${escapeHtml(mod.estimatedHours)}</span>
            </div>
          </button>
        `;
      })
      .join('');

    const pendingTasksHtml = stats.upcomingTasks.length
      ? `<ul class="checklist">
          ${stats.upcomingTasks
            .map(
              (item) => `
              <li class="check-item">
                <input
                  type="checkbox"
                  id="dash-task-${escapeHtml(item.taskId)}"
                  data-toggle-task="${escapeHtml(item.taskId)}"
                  data-task-week="${item.week}"
                />
                <div class="check-item-body">
                  <label class="check-item-label" for="dash-task-${escapeHtml(item.taskId)}">
                    ${escapeHtml(item.label)}
                  </label>
                  <div class="check-item-sub">
                    Week ${item.week}: ${escapeHtml(item.weekTitle)} · Est. ${escapeHtml(item.duration)}
                  </div>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" data-open-week="${item.week}">Open</button>
              </li>
            `
            )
            .join('')}
        </ul>`
      : `<div class="empty-state">
          <span class="journal-hand-note" style="margin-bottom: 0.35rem;">wonderful milestone</span><br />
          <strong>All upcoming module tasks are complete.</strong> Visit Week 12 to review your final portfolio and export a backup.
        </div>`;

    const overdueSectionHtml = overdueTasks.length
      ? `
        <div class="card overdue-card">
          <div class="card-header">
            <div>
              <span class="journal-hand-note" style="color: var(--terracotta-dark);">gentle catch-up</span>
              <h3 class="card-title" style="margin-top: 0.1rem;">Overdue Tasks from Earlier Weeks</h3>
              <p class="card-subtitle">${overdueTasks.length} ${overdueTasks.length === 1 ? 'task' : 'tasks'} remaining from weeks prior to Week ${activeMod.week}.</p>
            </div>
            <span class="badge badge-terracotta">${overdueTasks.length} Open</span>
          </div>
          <ul class="checklist">
            ${overdueTasks
              .slice(0, 5)
              .map(
                (item) => `
                <li class="check-item" style="background: rgba(255, 253, 249, 0.85);">
                  <input
                    type="checkbox"
                    id="dash-overdue-${escapeHtml(item.taskId)}"
                    data-toggle-task="${escapeHtml(item.taskId)}"
                    data-task-week="${item.week}"
                  />
                  <div class="check-item-body">
                    <label class="check-item-label" for="dash-overdue-${escapeHtml(item.taskId)}">
                      ${escapeHtml(item.label)}
                    </label>
                    <div class="check-item-sub">
                      Week ${item.week}: ${escapeHtml(item.weekTitle)} · Est. ${escapeHtml(item.duration)}
                    </div>
                  </div>
                  <button type="button" class="btn btn-terracotta btn-sm" data-open-week="${item.week}">Week ${item.week}</button>
                </li>
              `
              )
              .join('')}
          </ul>
          ${
            overdueTasks.length > 5
              ? `<p style="font-size: 0.8rem; color: var(--terracotta-dark); margin: 0.75rem 0 0;">Showing 5 of ${overdueTasks.length} earlier-week tasks. Open the 12-Week Plan to view all modules.</p>`
              : ''
          }
        </div>
      `
      : '';

    const deadlinesHtml = upcomingDeadlines.length
      ? `<div style="display: grid; gap: 0.75rem;">
          ${upcomingDeadlines
            .map(
              (dl) => `
              <div class="milestone-item ${dl.week === activeMod.week ? 'is-active-milestone' : ''}">
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
                  <span class="badge ${dl.week === activeMod.week ? 'badge-sage' : 'badge-blue'}">${escapeHtml(dl.badge)}</span>
                  <span style="font-size: 0.76rem; color: var(--text-muted); font-weight: 600;">${dl.remainingTasks} of ${dl.totalTasks} tasks left · ${escapeHtml(dl.estimatedHours)}</span>
                </div>
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;">
                  <strong style="font-family: var(--font-serif); font-size: 0.98rem;">Week ${dl.week}: ${escapeHtml(dl.title)}</strong>
                  <button type="button" class="btn btn-secondary btn-sm" data-open-week="${dl.week}">Open</button>
                </div>
                <div style="font-size: 0.81rem; color: var(--text-secondary);">
                  <strong>Deliverable target:</strong> ${escapeHtml(dl.deliverables[0] || 'Complete weekly checklist & reflection')}
                </div>
              </div>
            `
            )
            .join('')}
        </div>`
      : `<div class="empty-state">
          <strong>All 12 weekly milestones are complete!</strong> Review your Evidence Vault or export a portfolio backup.
        </div>`;

    const recentActivityHtml = recentActivity.length
      ? `<div class="activity-feed">
          ${recentActivity
            .map((item) => {
              const targetAttr =
                item.nav === 'module' && item.week
                  ? `data-open-week="${item.week}"`
                  : `data-nav-jump="${escapeHtml(item.nav)}"`;
              const badgeCls =
                item.type === 'reflection'
                  ? 'badge-blush'
                  : item.type === 'evidence'
                  ? 'badge-blue'
                  : 'badge-sage';
              return `
                <button type="button" class="activity-item" ${targetAttr}>
                  <div style="min-width: 0;">
                    <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; margin-bottom: 0.25rem;">
                      <span class="badge ${badgeCls}">${escapeHtml(item.badge)}</span>
                      <span style="font-size: 0.76rem; color: var(--text-muted);">${escapeHtml(item.detail)}</span>
                    </div>
                    <div style="font-weight: 600; font-size: 0.88rem; color: var(--text-primary);">${escapeHtml(item.title)}</div>
                  </div>
                  <span style="font-size: 0.74rem; color: var(--text-muted); white-space: nowrap;">${escapeHtml(Progress.formatTimestamp(item.timestamp))}</span>
                </button>
              `;
            })
            .join('')}
        </div>`
      : `<div class="empty-state">
          No saved study activity yet. Tick your first task in Week ${activeMod.week} or save a reflection to see your learning timeline here.
        </div>`;

    const weeklyIndicatorsHtml = stats.weekStats
      .map(
        (w) => `
        <div style="display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 0.85rem; align-items: center; padding: 0.5rem 0; border-bottom: 1px solid var(--border-subtle);">
          <div style="min-width: 0;">
            <button type="button" data-open-week="${w.week}" style="background: none; border: none; padding: 0; font-weight: 600; font-size: 0.85rem; color: var(--text-primary); text-align: left;">
              Week ${w.week} · ${escapeHtml(w.title)}
            </button>
            <div class="progress-bar-track is-sm" style="margin-top: 0.32rem;">
              <div class="progress-bar-fill ${w.isCompleted ? 'is-complete' : ''}" style="width: ${w.percentage}%"></div>
            </div>
          </div>
          <div style="text-align: right;">
            <span style="font-size: 0.8rem; font-weight: 700; color: var(--muted-blue-dark);">${w.percentage}%</span>
          </div>
        </div>
      `
      )
      .join('');

    return `
      <!-- 1. Personalised Welcome Message, 2. Current Learning Week, 3. Overall Progress, 11. Continue Learning CTA -->
      <div class="hero-banner">
        <div style="flex: 1; min-width: 0; position: relative; z-index: 1;">
          <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.65rem; margin-bottom: 0.75rem;">
            <div class="hero-eyebrow" style="margin-bottom: 0;">
              <span>Week ${activeMod.week} of 12 · ${escapeHtml(activeMod.pillar)}</span>
              <span>·</span>
              <span>${user ? 'Cloud Synced' : 'Local Journal'}</span>
            </div>
            <span class="journal-hand-note">chapter ${activeMod.week}: ${escapeHtml(activeMod.title)}</span>
          </div>

          <div class="heading-underline-wrap">
            <h2 class="hero-title" style="margin-bottom: 0;">${timeGreeting()}, ${escapeHtml(state.profile.displayName)}</h2>
            ${Doodles.handUnderline()}
          </div>
          <p class="hero-desc" style="margin-top: 0.55rem;">
            ${escapeHtml(state.profile.learningGoal)}
          </p>

          <div class="hero-actions">
            <button type="button" class="btn btn-primary btn-continue-hero" data-open-week="${activeMod.week}">
              Continue Learning · Week ${activeMod.week} →
            </button>
            <button type="button" class="btn btn-sage" data-nav-jump="checkins">
              Daily Check-in
            </button>
            <button type="button" class="btn btn-secondary" data-nav-jump="curriculum">
              12-Week Plan
            </button>
            <button type="button" class="btn btn-blush" data-nav-jump="journal">
              Write Reflection
            </button>
            <button type="button" class="btn btn-secondary" data-nav-jump="evidence">
              Evidence Vault
            </button>
          </div>
        </div>

        <div class="hero-doodle-cluster">
          ${Doodles.curvedArrow()}
          <div class="progress-ring-card card-taped">
            <span class="paper-tape" aria-hidden="true"></span>
            ${Doodles.sparkle('doodle-sparkle-top')}
            ${Doodles.sparkle('doodle-sparkle-bottom')}
            <div class="progress-ring-wrap" aria-label="Overall progress ${stats.overallPercentage}%">
              <svg class="progress-ring-svg" viewBox="0 0 144 144">
                <circle class="progress-ring-track" cx="72" cy="72" r="${radius}"></circle>
                <circle
                  class="progress-ring-fill"
                  cx="72"
                  cy="72"
                  r="${radius}"
                  stroke-dasharray="${circumference.toFixed(2)}"
                  stroke-dashoffset="${offset.toFixed(2)}"
                ></circle>
              </svg>
              <div class="progress-ring-center">
                <div class="progress-ring-pct">${stats.overallPercentage}%</div>
                <div class="progress-ring-label">Overall</div>
              </div>
            </div>
            <span class="journal-hand-note" style="font-size: 1.02rem;">${completedCount} / ${stats.totalTasks} tasks done</span>
          </div>
        </div>
      </div>

      <!-- 12. Motivational Message Based on Actual Progress -->
      <div class="motivation-strip">
        <div style="flex: 1; min-width: 240px;">
          <div class="heading-doodle-row">
            ${Doodles.heart()}
            <span class="journal-hand-note" style="font-size: 1.15rem;">${escapeHtml(motivation.tag)} · one quiet session at a time</span>
          </div>
          <h3 class="card-title" style="margin-top: 0.15rem; font-size: 1.08rem;">${escapeHtml(motivation.headline)}</h3>
          <p style="margin: 0.25rem 0 0; font-size: 0.88rem;">
            ${escapeHtml(motivation.message)}
            ${motivation.extraNote ? `<br /><span style="color: var(--terracotta-dark); font-weight: 600;">${escapeHtml(motivation.extraNote)}</span>` : ''}
          </p>
        </div>
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
          <button type="button" class="btn btn-sage btn-sm" data-open-week="${activeMod.week}">Study Week ${activeMod.week}</button>
          <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="library">Reading Shelf</button>
        </div>
      </div>

      <!-- 3. Overall Progress, 4. Weekly Completion Stats, 5. Completed Tasks, 6. Pending Tasks, 7. Overdue Status -->
      <div class="grid-4" style="margin-bottom: 1.5rem;">
        <div class="card stat-card is-sage">
          <div class="stat-label heading-doodle-row"><span>Completed Tasks</span> ${Doodles.sparkle()}</div>
          <div class="stat-value">${completedCount} <span style="font-size: 1rem; font-weight: 500; color: var(--text-muted);">/ ${stats.totalTasks}</span></div>
          <div class="stat-foot">${stats.overallPercentage}% of total checklist finished</div>
        </div>

        <div class="card stat-card">
          <div class="stat-label">Pending Tasks</div>
          <div class="stat-value" style="color: var(--muted-blue);">${pendingCount}</div>
          <div class="stat-foot">
            ${overdueTasks.length > 0 ? `${overdueTasks.length} overdue in earlier weeks` : '0 overdue · right on pace'}
          </div>
        </div>

        <div class="card stat-card is-blush">
          <div class="stat-label">Current Learning Week</div>
          <div class="stat-value">Week ${activeMod.week}</div>
          <div class="stat-foot">${escapeHtml(activeMod.title)} (${activeWeekStats ? activeWeekStats.percentage : 0}%)</div>
        </div>

        <div class="card stat-card card-cream">
          <div class="stat-label">Weekly Completion</div>
          <div class="stat-value">${stats.completedWeeks} <span style="font-size: 1rem; font-weight: 500; color: var(--text-muted);">/ 12 weeks</span></div>
          <div class="stat-foot">${stats.inProgressWeeks} in progress · Updated ${escapeHtml(Progress.formatTimestamp(state.lastUpdated))}</div>
        </div>
      </div>

      <!-- 12-Week Learning Journey Map -->
      <div class="card card-cream" style="margin-bottom: 1.4rem;">
        <div class="card-header">
          <div>
            <span class="journal-hand-note">your study roadmap</span>
            <div class="heading-doodle-row" style="margin-top: 0.15rem;">
              <h3 class="card-title">My 12-Week Learning Journey</h3>
              ${Doodles.flower()}
            </div>
            <p class="card-subtitle">Select any week to open its study guide, exercises, checklist, and reflection prompts (4–6 hrs/week).</p>
          </div>
          <div style="display: flex; align-items: center; gap: 0.55rem;">
            <label for="dashboard-active-week-select" style="font-size: 0.8rem; color: var(--text-muted); font-weight: 600;">Active Week:</label>
            <select id="dashboard-active-week-select" class="select" style="min-width: 140px; padding: 0.4rem 0.75rem; font-size: 0.84rem;">
              ${modules
                .map(
                  (m) =>
                    `<option value="${m.week}" ${m.week === stats.activeWeek ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
                )
                .join('')}
            </select>
          </div>
        </div>
        <div class="journey-grid">
          ${journeyHtml}
        </div>
      </div>

      ${Doodles.squigglyDivider()}

      <!-- Main Split: Pending/Overdue Tasks + Deadlines + Resources | Weekly Goals + Recent Activity + Weekly Stats -->
      <div class="dashboard-split">
        <div style="display: flex; flex-direction: column; gap: 1.4rem;">
          <!-- 7. Overdue Tasks (only rendered when applicable) -->
          ${overdueSectionHtml}

          <!-- 6. Pending Tasks Checklist -->
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Pending Tasks</h3>
                <p class="card-subtitle">Next activities in Week ${activeMod.week}${activeMod.week < 12 ? `–${activeMod.week + 1}` : ''}. Tick items as you finish.</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-open-week="${activeMod.week}">Week ${activeMod.week} Guide</button>
            </div>
            ${pendingTasksHtml}
          </div>

          ${Doodles.dottedConnector()}

          <!-- 8. Upcoming Deadlines & Weekly Deliverables -->
          <div class="card">
            <div class="card-header">
              <div>
                <span class="journal-hand-note">upcoming milestones</span>
                <h3 class="card-title" style="margin-top: 0.1rem;">Upcoming Deadlines &amp; Deliverables</h3>
                <p class="card-subtitle">Module targets remaining from Week ${activeMod.week} onward.</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="evidence">Submit Evidence</button>
            </div>
            ${deadlinesHtml}
          </div>

          <!-- Quick Access to Learning Resources -->
          <div class="card card-blush has-doodle-corner">
            ${Doodles.botanicalCorner('is-top-right')}
            <div class="card-header" style="position: relative; z-index: 1;">
              <div>
                <span class="journal-hand-note">on your reading desk</span>
                <h3 class="card-title" style="margin-top: 0.1rem;">Quick Learning Resources</h3>
                <p class="card-subtitle">Free open-access textbooks are prioritised first.</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="library">Full Library</button>
            </div>
            <div class="grid-2" style="position: relative; z-index: 1;">
              ${featuredBooks
                .map(
                  (book) => `
                  <div class="topic-card" style="background: rgba(255, 253, 249, 0.9); display: flex; flex-direction: column; justify-content: space-between; gap: 0.65rem;">
                    <div>
                      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.4rem;">
                        <span class="badge ${book.isFree ? 'badge-sage' : 'badge-neutral'}">${book.isFree ? 'Free Resource' : escapeHtml(book.category)}</span>
                        <span style="font-size: 0.72rem; color: var(--text-muted);">Weeks ${escapeHtml(book.weeks.join(', '))}</span>
                      </div>
                      <strong>${escapeHtml(book.title)}</strong>
                      <p style="font-size: 0.8rem;">${escapeHtml(book.author)}</p>
                    </div>
                    <a href="${escapeHtml(book.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm" style="align-self: flex-start;">
                      Open Official Link ↗
                    </a>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 1.4rem;">
          <!-- Weekly Commitment Snapshot & Accountability Scorecard Link -->
          ${(() => {
            const sc = Progress.calculateAccountabilityScorecard(state, modules);
            const rawComm = (state.weeklyCommitments || {})[String(activeMod.week)] || null;
            const comm = Progress.calculateCommitmentStats(rawComm, activeWeekStats, activeMod.week);
            return `
              <div class="card card-blush">
                <div class="card-header">
                  <div>
                    <span class="journal-hand-note">week ${activeMod.week} pledge</span>
                    <h3 class="card-title" style="margin-top: 0.1rem;">Weekly Commitment</h3>
                    <p class="card-subtitle">${comm.hasCommitment ? escapeHtml(comm.focusSkill) : 'Set hours, task target & weekly objective'}</p>
                  </div>
                  ${commitmentStatusBadge(comm)}
                </div>

                ${
                  comm.hasCommitment
                    ? `
                      ${comm.weeklyObjective ? `<p style="font-size: 0.86rem; color: var(--text-primary); background: rgba(255,253,249,0.75); padding: 0.65rem 0.85rem; border-radius: var(--radius-sm); border: 1px solid var(--blush-border); margin-bottom: 0.85rem;">"${escapeHtml(comm.weeklyObjective)}"</p>` : ''}
                      <div style="display: grid; gap: 0.65rem; margin-bottom: 0.9rem;">
                        <div>
                          <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 0.25rem;">
                            <span>Learning Hours</span>
                            <strong>${comm.actualHours} / ${comm.targetHours} hrs (${comm.hoursPercentage}%)</strong>
                          </div>
                          <div class="progress-bar-track is-sm" role="progressbar" aria-valuenow="${comm.hoursPercentage}" aria-valuemin="0" aria-valuemax="100">
                            <div class="progress-bar-fill ${comm.hoursPercentage >= 100 ? 'is-complete' : ''}" style="width: ${comm.hoursPercentage}%"></div>
                          </div>
                        </div>
                        <div>
                          <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 0.25rem;">
                            <span>Tasks vs Target</span>
                            <strong>${comm.completedTasks} / ${comm.targetTasks} tasks (${comm.tasksPercentage}%)</strong>
                          </div>
                          <div class="progress-bar-track is-sm" role="progressbar" aria-valuenow="${comm.tasksPercentage}" aria-valuemin="0" aria-valuemax="100">
                            <div class="progress-bar-fill ${comm.tasksPercentage >= 100 ? 'is-complete' : ''}" style="width: ${comm.tasksPercentage}%"></div>
                          </div>
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.82rem; padding-top: 0.25rem;">
                          <span>Weekly Goal Achievement</span>
                          <strong style="color: var(--muted-blue-dark); font-size: 0.95rem;">${comm.achievementPercentage}%</strong>
                        </div>
                      </div>
                      <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                        <button type="button" class="btn btn-sage btn-sm" data-add-study-hours="0.5" data-commitment-week="${activeMod.week}">+0.5h Studied</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-edit-commitment="${activeMod.week}">Edit Commitment</button>
                      </div>
                    `
                    : `
                      <p style="font-size: 0.86rem; margin-bottom: 0.85rem;">You haven’t set a formal commitment for Week ${activeMod.week} yet. Define your hours target, task target, and skill focus.</p>
                      <button type="button" class="btn btn-primary btn-sm" data-edit-commitment="${activeMod.week}">Set Week ${activeMod.week} Commitment</button>
                    `
                }
              </div>

              <!-- Accountability Scorecard Quick Snapshot -->
              <div class="card">
                <div class="card-header">
                  <div>
                    <span class="journal-hand-note">real-data summary</span>
                    <h3 class="card-title" style="margin-top: 0.1rem;">Accountability Scorecard</h3>
                    <p class="card-subtitle">${sc.totalCheckins} check-ins · ${sc.totalLoggedHours} hrs logged across 12 weeks</p>
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="accountability">Full Scorecard →</button>
                </div>
                <div class="grid-2" style="gap: 0.65rem;">
                  <div class="commitment-metric-box">
                    <span class="commitment-metric-label">Tasks</span>
                    <span style="font-weight: 700; font-size: 0.95rem;">${sc.completedTasks} done · ${sc.pendingTasks} left</span>
                    <span style="font-size: 0.74rem; color: var(--text-muted);">${sc.overdueCount} overdue</span>
                  </div>
                  <div class="commitment-metric-box">
                    <span class="commitment-metric-label">Commitments</span>
                    <span style="font-weight: 700; font-size: 0.95rem;">${sc.commitmentsAchieved} / ${sc.commitmentsSet} achieved</span>
                    <span style="font-size: 0.74rem; color: var(--text-muted);">${sc.commitmentCompletionRate !== null ? `${sc.commitmentCompletionRate}% rate` : 'No targets set'}</span>
                  </div>
                </div>
              </div>

              ${(() => {
                const subSummary = Progress.calculatePracticalSubmissionsSummary(state, modules);
                const latestWithFeedback = subSummary.items.find((i) => i.professorFeedback);
                return `
                  <div class="card card-cream">
                    <div class="card-header">
                      <div>
                        <span class="journal-hand-note">supervisor feedback</span>
                        <h3 class="card-title" style="margin-top: 0.1rem;">Practical Work &amp; Reviews</h3>
                        <p class="card-subtitle">${subSummary.totalSubmissions} submitted · ${subSummary.reviewedCount} reviewed</p>
                      </div>
                      <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="submissions">Open Queue →</button>
                    </div>
                    <div class="grid-2" style="gap: 0.65rem; margin-bottom: ${latestWithFeedback ? '0.85rem' : '0'};">
                      <div class="commitment-metric-box">
                        <span class="commitment-metric-label">Pending Review</span>
                        <span style="font-weight: 700; font-size: 0.95rem;">${subSummary.pendingReviewCount} item${subSummary.pendingReviewCount === 1 ? '' : 's'}</span>
                      </div>
                      <div class="commitment-metric-box">
                        <span class="commitment-metric-label">Needs Revision</span>
                        <span style="font-weight: 700; font-size: 0.95rem;">${subSummary.needsImprovementCount} item${subSummary.needsImprovementCount === 1 ? '' : 's'}</span>
                      </div>
                    </div>
                    ${
                      latestWithFeedback
                        ? `<div class="feedback-quote-box">
                            <div style="display: flex; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.3rem;">
                              <strong style="font-size: 0.82rem;">Latest Feedback · ${escapeHtml(latestWithFeedback.title)}</strong>
                              ${submissionStatusBadge(latestWithFeedback.status)}
                            </div>
                            <p style="font-size: 0.84rem; margin: 0;">${escapeHtml(latestWithFeedback.professorFeedback)}</p>
                          </div>`
                        : `<div style="margin-top: 0.85rem;">
                            <button type="button" class="btn btn-sage btn-sm" data-nav-jump="submissions">Submit Practical Work</button>
                          </div>`
                    }
                  </div>
                `;
              })()}
            `;
          })()}

          <!-- 9. Weekly Learning Goals -->
          <div class="card card-cream has-doodle-corner">
            ${Doodles.botanicalCorner()}
            <div class="card-header" style="position: relative; z-index: 1;">
              <div>
                <span class="journal-hand-note">week ${weeklyGoals.week} aims</span>
                <div class="heading-doodle-row" style="margin-top: 0.1rem;">
                  <h3 class="card-title">Weekly Learning Goals</h3>
                  ${Doodles.flower()}
                </div>
                <p class="card-subtitle">Target pace: ${escapeHtml(weeklyGoals.estimatedHours)} / week</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="settings">Edit Goal</button>
            </div>
            <ul class="goal-list">
              ${weeklyGoals.objectives
                .map(
                  (obj, idx) => `
                  <li class="goal-item">
                    <span class="goal-bullet">${idx + 1}</span>
                    <span>${escapeHtml(obj)}</span>
                  </li>
                `
                )
                .join('')}
            </ul>
            <div style="margin-top: 0.9rem; display: flex; gap: 0.5rem; flex-wrap: wrap;">
              <button type="button" class="btn btn-sage btn-sm" data-open-week="${weeklyGoals.week}">Open Week ${weeklyGoals.week}</button>
              <button type="button" class="btn btn-blush btn-sm" data-nav-jump="journal">Reflect on Goals</button>
            </div>
          </div>

          <!-- 10. Recent Learning Activity -->
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Recent Learning Activity</h3>
                <p class="card-subtitle">Latest saved tasks, reflections, and evidence.</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="journal">Journal</button>
            </div>
            ${recentActivityHtml}
          </div>

          <!-- 4. Weekly Completion Statistics (All 12 Weeks) -->
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Weekly Completion Statistics</h3>
                <p class="card-subtitle">Live completion across all 12 modules.</p>
              </div>
              <span class="badge badge-sage">${stats.completedWeeks}/12</span>
            </div>
            <div>
              ${weeklyIndicatorsHtml}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 2. 12-WEEK LEARNING PLAN VIEW
   */
  function renderCurriculum(ctx) {
    const { modules, stats, filters } = ctx;
    const query = (filters.curriculumQuery || '').trim().toLowerCase();
    const statusFilter = filters.curriculumStatus || 'all';

    const filtered = modules.filter((mod) => {
      const wStat = stats.weekStats.find((w) => w.week === mod.week);
      if (statusFilter !== 'all' && wStat && wStat.status !== statusFilter) return false;
      if (!query) return true;
      const haystack = [
        `week ${mod.week}`,
        mod.title,
        mod.pillar,
        mod.summary,
        ...mod.topics.map((t) => `${t.title} ${t.detail}`)
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });

    const cardsHtml = filtered.length
      ? `<div class="grid-3">
          ${filtered
            .map((mod) => {
              const w = stats.weekStats.find((item) => item.week === mod.week);
              return `
                <article class="card card-interactive ${w.isCompleted ? 'card-cream' : ''}" style="display: flex; flex-direction: column; gap: 0.85rem;">
                  <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;">
                    <span class="badge badge-blue">Week ${mod.week} · ${escapeHtml(mod.estimatedHours)}</span>
                    ${statusBadge(w.status)}
                  </div>
                  <div>
                    <span class="journal-hand-note" style="font-size: 1rem;">${escapeHtml(mod.pillar)}</span>
                    <h3 class="card-title" style="font-size: 1.14rem; margin-top: 0.1rem;">${escapeHtml(mod.title)}</h3>
                    <p style="font-size: 0.86rem; margin: 0.4rem 0 0;">${escapeHtml(mod.summary)}</p>
                  </div>
                  <div style="font-size: 0.8rem; color: var(--text-secondary); padding: 0.65rem 0.8rem; background: var(--surface-cream); border-radius: var(--radius-sm); border: 1px solid var(--border-subtle);">
                    <strong>Topics:</strong> ${escapeHtml(mod.topics.map((t) => t.title).join(' · '))}
                  </div>
                  <div style="margin-top: auto;">
                    <div style="display: flex; justify-content: space-between; font-size: 0.78rem; margin-bottom: 0.35rem;">
                      <span>${w.completedCount} of ${w.totalTasks} tasks</span>
                      <strong>${w.percentage}%</strong>
                    </div>
                    <div class="progress-bar-track is-sm" style="margin-bottom: 0.9rem;">
                      <div class="progress-bar-fill ${w.isCompleted ? 'is-complete' : ''}" style="width: ${w.percentage}%"></div>
                    </div>
                    <button type="button" class="btn btn-primary btn-sm" style="width: 100%;" data-open-week="${mod.week}">
                      Open Week ${mod.week} Module →
                    </button>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>`
      : `<div class="empty-state">No weekly modules match your search or status filter.</div>`;

    return `
      <div class="card card-blush has-doodle-corner" style="margin-bottom: 1.45rem;">
        ${Doodles.botanicalCorner('is-top-right')}
        <div class="card-header" style="margin-bottom: 0.9rem; position: relative; z-index: 1;">
          <div>
            <span class="journal-hand-note">syllabus overview</span>
            <div class="heading-underline-wrap" style="display: block;">
              <h2 class="serif-title" style="font-size: 1.65rem; margin: 0.1rem 0 0;">12-Week Psychology Learning Plan</h2>
              ${Doodles.handUnderline()}
            </div>
            <p class="card-subtitle" style="margin-top: 0.45rem;">Estimated pace: 4–6 hours per week. Search topics or filter by completion status.</p>
          </div>
          <span class="badge badge-sage">${stats.completedWeeks}/12 Weeks Done</span>
        </div>

        <div class="toolbar" style="margin-bottom: 0;">
          <div class="search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input
              id="curriculum-search-input"
              class="input"
              type="search"
              placeholder="Search modules or topics (e.g., neurons, empathy, Big Five, ethics)..."
              value="${escapeHtml(filters.curriculumQuery || '')}"
            />
          </div>
          <select id="curriculum-status-filter" class="select" aria-label="Filter by completion status">
            <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
            <option value="not_started" ${statusFilter === 'not_started' ? 'selected' : ''}>Not Started</option>
            <option value="in_progress" ${statusFilter === 'in_progress' ? 'selected' : ''}>In Progress</option>
            <option value="completed" ${statusFilter === 'completed' ? 'selected' : ''}>Completed</option>
          </select>
        </div>
      </div>

      ${cardsHtml}
    `;
  }

  /**
   * 3. WEEKLY MODULE DETAIL VIEW (All 10 Required Sections)
   */
  function renderModuleDetail(ctx) {
    const { state, modules, stats, selectedWeek } = ctx;
    const mod = modules.find((m) => m.week === selectedWeek) || modules[0];
    const wStat = stats.weekStats.find((w) => w.week === mod.week);
    const doneSet = new Set(wStat.completedTaskIds);

    const weekReflections = state.reflections.filter((r) => Number(r.weekNumber) === mod.week);
    const weekEvidence = state.evidence.filter((e) => Number(e.weekNumber) === mod.week);

    const pillsHtml = modules
      .map((m) => {
        const st = stats.weekStats.find((w) => w.week === m.week);
        const cls = [
          'week-pill-btn',
          m.week === mod.week ? 'is-active' : '',
          st && st.isCompleted ? 'is-complete' : ''
        ]
          .filter(Boolean)
          .join(' ');
        return `<button type="button" class="${cls}" data-open-week="${m.week}">Week ${m.week}</button>`;
      })
      .join('');

    return `
      <!-- Quick Week Switcher -->
      <div class="week-pills-strip" role="navigation" aria-label="Select learning week">
        ${pillsHtml}
      </div>

      <!-- Module Hero & Completion Status -->
      <div class="module-hero">
        <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 1.25rem;">
          <div style="flex: 1; min-width: 260px;">
            <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.65rem;">
              <span class="badge badge-blue">Week ${mod.week} of 12</span>
              <span class="badge badge-sage">${escapeHtml(mod.pillar)}</span>
              <span class="badge badge-neutral">Est. ${escapeHtml(mod.estimatedHours)} / week</span>
              ${statusBadge(wStat.status)}
            </div>
            <h2 class="serif-title" style="font-size: 1.75rem; margin-bottom: 0.45rem;">${escapeHtml(mod.title)}</h2>
            <p style="margin: 0; max-width: 720px;">${escapeHtml(mod.summary)}</p>
          </div>

          <div style="display: flex; flex-direction: column; gap: 0.55rem; min-width: 220px; background: rgba(255, 253, 249, 0.82); border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); padding: 1rem;">
            <div style="display: flex; justify-content: space-between; font-size: 0.84rem;">
              <span>Module Progress</span>
              <strong>${wStat.percentage}% (${wStat.completedCount}/${wStat.totalTasks})</strong>
            </div>
            <div class="progress-bar-track" role="progressbar" aria-valuenow="${wStat.percentage}" aria-valuemin="0" aria-valuemax="100" aria-label="Module progress">
              <div class="progress-bar-fill ${wStat.isCompleted ? 'is-complete' : ''}" style="width: ${wStat.percentage}%"></div>
            </div>
            <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 0.35rem;">
              <button type="button" class="btn btn-secondary btn-sm" id="btn-set-current-week" data-set-current-week="${mod.week}">
                ${state.profile.currentWeek === mod.week ? '★ Current Active Week' : 'Set as Current Week'}
              </button>
              <button type="button" class="btn ${wStat.manualCompleted ? 'btn-sage' : 'btn-blush'} btn-sm" id="btn-toggle-week-complete" data-toggle-week-complete="${mod.week}">
                ${wStat.isCompleted ? '✓ Week Complete' : 'Mark Week Complete'}
              </button>
            </div>
          </div>
        </div>
      </div>

      ${(() => {
        const rawComm = (state.weeklyCommitments || {})[String(mod.week)] || null;
        const comm = Progress.calculateCommitmentStats(rawComm, wStat, state.profile.currentWeek);
        return `
          <div class="card card-cream" style="margin-bottom: 1.25rem; padding: 1.1rem 1.35rem;">
            <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem;">
              <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem;">
                <span class="journal-hand-note">week ${mod.week} commitment:</span>
                ${commitmentStatusBadge(comm)}
                ${
                  comm.hasCommitment
                    ? `<span style="font-size: 0.84rem; color: var(--text-secondary);"><strong>${comm.actualHours}/${comm.targetHours} hrs</strong> · <strong>${comm.completedTasks}/${comm.targetTasks} tasks</strong> · ${escapeHtml(comm.focusSkill)} (${comm.achievementPercentage}%)</span>`
                    : `<span style="font-size: 0.84rem; color: var(--text-muted);">No weekly hours or task target set yet.</span>`
                }
              </div>
              <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                ${comm.hasCommitment ? `<button type="button" class="btn btn-sage btn-sm" data-add-study-hours="0.5" data-commitment-week="${mod.week}">+0.5h Studied</button>` : ''}
                <button type="button" class="btn btn-secondary btn-sm" data-edit-commitment="${mod.week}">
                  ${comm.hasCommitment ? 'Edit Commitment' : `Set Week ${mod.week} Commitment`}
                </button>
                <button type="button" class="btn btn-blush btn-sm" data-edit-review="${mod.week}">
                  ${(state.weeklyReviews || {})[String(mod.week)] ? 'Edit Weekly Review' : 'End-of-Week Review'}
                </button>
              </div>
            </div>
          </div>
        `;
      })()}

      <div class="module-detail-grid">
        <!-- LEFT COLUMN: Objectives, Topics, Activities, Exercises, Reading -->
        <div>
          <div class="card module-section-card">
            <span class="journal-hand-note">study aims</span>
            <h3 class="card-title" style="margin-top: 0.1rem;">1. Learning Objectives</h3>
            <p class="card-subtitle" style="margin-bottom: 0.8rem;">What you will understand and apply by the end of Week ${mod.week}.</p>
            <ul style="display: grid; gap: 0.5rem; color: var(--text-secondary);">
              ${mod.objectives.map((obj) => `<li>${escapeHtml(obj)}</li>`).join('')}
            </ul>
          </div>

          <div class="card module-section-card">
            <h3 class="card-title">2. Detailed Topics to Study</h3>
            <p class="card-subtitle" style="margin-bottom: 0.8rem;">Core concepts explored in this module.</p>
            <ul class="topic-list">
              ${mod.topics
                .map(
                  (t) => `
                  <li class="topic-card">
                    <strong>${escapeHtml(t.title)}</strong>
                    <p>${escapeHtml(t.detail)}</p>
                  </li>
                `
                )
                .join('')}
            </ul>
          </div>

          <div class="card module-section-card card-cream">
            <h3 class="card-title">3. Weekly Study Plan (${escapeHtml(mod.estimatedHours)})</h3>
            <p class="card-subtitle" style="margin-bottom: 0.8rem;">Gentle pacing across 4 focused study sessions.</p>
            <ol style="display: grid; gap: 0.55rem; color: var(--text-secondary);">
              ${mod.activities.map((act) => `<li>${escapeHtml(act)}</li>`).join('')}
            </ol>
          </div>

          <div class="card module-section-card">
            <div class="card-header" style="margin-bottom: 0.65rem;">
              <div>
                <h3 class="card-title">4. Recommended Reading</h3>
                <p class="card-subtitle">Open-access textbooks are highlighted first.</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="library">Open Library</button>
            </div>
            <ul style="display: grid; gap: 0.45rem; color: var(--text-secondary);">
              ${mod.recommendedReading.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
            </ul>
          </div>

          <div class="card module-section-card card-blush">
            <span class="journal-hand-note">hands-on practice</span>
            <h3 class="card-title" style="margin-top: 0.1rem;">5. Practical Learning Exercises</h3>
            <p class="card-subtitle" style="margin-bottom: 0.8rem;">Active exercises to move beyond passive reading.</p>
            <ul style="display: grid; gap: 0.65rem; list-style: none; padding: 0;">
              ${mod.practicalExercises
                .map(
                  (ex) => `
                  <li class="topic-card" style="background: rgba(255, 253, 249, 0.88); border-color: var(--blush-border);">
                    <p style="color: var(--text-primary);">${escapeHtml(ex)}</p>
                  </li>
                `
                )
                .join('')}
            </ul>
          </div>
        </div>

        <!-- RIGHT COLUMN: Checklist, Deliverables, Reflection Questions & Quick Journal, Evidence Submission -->
        <div>
          <div class="card module-section-card">
            <div class="card-header" style="margin-bottom: 0.8rem;">
              <div>
                <h3 class="card-title">6. Task Checklist</h3>
                <p class="card-subtitle">Ticking items automatically updates your overall progress.</p>
              </div>
              <span class="badge badge-sage">${wStat.completedCount}/${wStat.totalTasks}</span>
            </div>
            <ul class="checklist">
              ${mod.tasks
                .map((task) => {
                  const checked = doneSet.has(task.id);
                  return `
                    <li class="check-item ${checked ? 'is-done' : ''}">
                      <input
                        type="checkbox"
                        id="mod-task-${escapeHtml(task.id)}"
                        data-toggle-task="${escapeHtml(task.id)}"
                        data-task-week="${mod.week}"
                        ${checked ? 'checked' : ''}
                      />
                      <div class="check-item-body">
                        <label class="check-item-label" for="mod-task-${escapeHtml(task.id)}">
                          ${escapeHtml(task.label)}
                        </label>
                        <div class="check-item-sub">Estimated time: ${escapeHtml(task.duration)}</div>
                      </div>
                    </li>
                  `;
                })
                .join('')}
            </ul>
          </div>

          <div class="card module-section-card card-cream">
            <h3 class="card-title">7. Expected Deliverables</h3>
            <p class="card-subtitle" style="margin-bottom: 0.75rem;">Outputs to create and link as learning evidence.</p>
            <ul style="display: grid; gap: 0.45rem; color: var(--text-secondary);">
              ${mod.deliverables.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
            </ul>
          </div>

          <div class="card module-section-card journal-entry-card">
            <span class="journal-hand-note">pause &amp; reflect</span>
            <h3 class="card-title" style="margin-top: 0.1rem;">8. Reflection Questions</h3>
            <p class="card-subtitle" style="margin-bottom: 0.75rem;">Reflect thoughtfully on what you learned and how it shapes your goals.</p>
            <ol style="display: grid; gap: 0.45rem; color: var(--text-secondary); margin-bottom: 1rem;">
              ${mod.reflectionQuestions.map((q) => `<li>${escapeHtml(q)}</li>`).join('')}
            </ol>

            <form id="module-reflection-form" data-week="${mod.week}" style="border-top: 1px solid var(--border-subtle); padding-top: 0.95rem;">
              <div class="field-group">
                <label class="field-label" for="mod-ref-prompt">Prompt to Reflect On</label>
                <select id="mod-ref-prompt" class="select" style="width: 100%;">
                  ${mod.reflectionQuestions.map((q) => `<option value="${escapeHtml(q)}">${escapeHtml(q)}</option>`).join('')}
                  <option value="Open personal reflection">Open personal reflection</option>
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="mod-ref-content">Your Week ${mod.week} Reflection</label>
                <textarea id="mod-ref-content" class="textarea" required placeholder="Write your thoughts, questions, or insights from this week..."></textarea>
              </div>
              <button type="submit" class="btn btn-sage btn-sm">Save to Reflection Journal</button>
            </form>

            ${
              weekReflections.length
                ? `<div style="margin-top: 1.05rem; display: grid; gap: 0.6rem;">
                    <div style="font-size: 0.76rem; font-weight: 700; color: var(--text-muted); letter-spacing: 0.04em;">SAVED WEEK ${mod.week} REFLECTIONS (${weekReflections.length})</div>
                    ${weekReflections
                      .map(
                        (r) => `
                        <div class="entry-item">
                          <div style="font-size: 0.79rem; font-weight: 600; color: var(--muted-blue-dark);">${escapeHtml(r.promptQuestion || 'Personal Reflection')}</div>
                          <div style="font-size: 0.86rem; white-space: pre-wrap;">${escapeHtml(r.content)}</div>
                          <div style="font-size: 0.74rem; color: var(--text-muted);">${escapeHtml(Progress.formatTimestamp(r.updatedAt))}</div>
                        </div>
                      `
                      )
                      .join('')}
                  </div>`
                : ''
            }
          </div>

          <div class="card module-section-card">
            <h3 class="card-title">9. Evidence Submission</h3>
            <p class="card-subtitle" style="margin-bottom: 0.85rem;">Save links to your notes, slides, worksheets, or study documents (Google Docs, Notion, Drive, GitHub).</p>

            <form id="module-evidence-form" data-week="${mod.week}">
              <div class="field-group">
                <label class="field-label" for="mod-ev-title">Evidence Title</label>
                <input id="mod-ev-title" class="input" type="text" required placeholder="e.g., Week ${mod.week} Study Summary" />
              </div>
              <div class="field-group">
                <label class="field-label" for="mod-ev-url">Resource Link (https://...)</label>
                <input id="mod-ev-url" class="input" type="url" required placeholder="https://docs.google.com/..." />
              </div>
              <div class="field-group">
                <label class="field-label" for="mod-ev-category">Type</label>
                <select id="mod-ev-category" class="select" style="width: 100%;">
                  <option value="Study Notes">Study Notes</option>
                  <option value="Assignment / Worksheet">Assignment / Worksheet</option>
                  <option value="Presentation">Presentation</option>
                  <option value="Research Breakdown">Research Breakdown</option>
                </select>
              </div>
              <div style="display: flex; gap: 0.55rem; flex-wrap: wrap;">
                <button type="submit" class="btn btn-primary btn-sm">Add Week ${mod.week} Evidence Link</button>
                <button type="button" class="btn btn-sage btn-sm" data-submit-week-practical="${mod.week}">Submit for Professor Review →</button>
              </div>
            </form>

            ${
              weekEvidence.length
                ? `<div style="margin-top: 1rem; display: grid; gap: 0.55rem;">
                    ${weekEvidence
                      .map(
                        (e) => `
                        <div class="entry-item">
                          <div class="entry-header">
                            <a href="${escapeHtml(e.url)}" target="_blank" rel="noopener noreferrer" style="font-weight: 700; font-size: 0.88rem;">
                              ${escapeHtml(e.title)} ↗
                            </a>
                            <button type="button" class="btn btn-danger-soft btn-sm" data-delete-evidence="${escapeHtml(e.id)}">Remove</button>
                          </div>
                          <span class="badge badge-neutral" style="align-self: flex-start;">${escapeHtml(e.category)}</span>
                        </div>
                      `
                      )
                      .join('')}
                  </div>`
                : `<p style="font-size: 0.82rem; color: var(--text-muted); margin-top: 0.85rem; margin-bottom: 0;">No evidence links added for Week ${mod.week} yet.</p>`
            }
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 3B. WEEKLY COMMITMENTS VIEW
   */
  function renderCommitments(ctx) {
    const { state, modules, stats, filters } = ctx;
    const summary = Progress.calculateAllCommitmentsSummary(state, modules);
    const formWeek = Progress.clampWeek(filters.commitmentWeek || stats.activeWeek);
    const statusFilter = filters.commitmentStatus || 'all';

    const selectedEntry = (state.weeklyCommitments || {})[String(formWeek)] || null;
    const selectedMod = modules.find((m) => m.week === formWeek) || modules[0];
    const selectedWeekStats = stats.weekStats.find((w) => w.week === formWeek);
    const selectedStats = Progress.calculateCommitmentStats(selectedEntry, selectedWeekStats, stats.activeWeek);

    const savedList = summary.perWeek.filter((c) => {
      if (!c.hasCommitment) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      return true;
    });

    return `
      <!-- Top Summary Header & Status Filter -->
      <div class="card card-blush has-doodle-corner" style="margin-bottom: 1.45rem;">
        ${Doodles.botanicalCorner('is-top-right')}
        <div class="card-header" style="margin-bottom: 0.9rem; position: relative; z-index: 1;">
          <div>
            <span class="journal-hand-note">intentional weekly pacing</span>
            <div class="heading-underline-wrap" style="display: block;">
              <h2 class="serif-title" style="font-size: 1.65rem; margin: 0.1rem 0 0;">Weekly Commitment System</h2>
              ${Doodles.handUnderline()}
            </div>
            <p class="card-subtitle" style="margin-top: 0.45rem;">Set weekly learning-hour and task targets, track actual progress, and review previous commitments.</p>
          </div>
          <span class="badge badge-sage">${summary.totalCommitments} / 12 Weeks Planned</span>
        </div>

        <div class="grid-4" style="position: relative; z-index: 1;">
          <div class="commitment-metric-box" style="background: rgba(255,253,249,0.88);">
            <span class="commitment-metric-label">Commitments Set</span>
            <span class="commitment-metric-val">${summary.totalCommitments} <span style="font-size: 0.88rem; color: var(--text-muted); font-weight: 500;">/ 12</span></span>
          </div>
          <div class="commitment-metric-box" style="background: rgba(255,253,249,0.88);">
            <span class="commitment-metric-label">Goal Achieved</span>
            <span class="commitment-metric-val" style="color: var(--status-success);">${summary.achievedCount}</span>
          </div>
          <div class="commitment-metric-box" style="background: rgba(255,253,249,0.88);">
            <span class="commitment-metric-label">On Track</span>
            <span class="commitment-metric-val" style="color: var(--sage-dark);">${summary.onTrackCount}</span>
          </div>
          <div class="commitment-metric-box" style="background: rgba(255,253,249,0.88);">
            <span class="commitment-metric-label">Needs Attention</span>
            <span class="commitment-metric-val" style="color: var(--terracotta-dark);">${summary.attentionCount}</span>
          </div>
        </div>
      </div>

      <div class="dashboard-split">
        <!-- Left: Selected Week Comparison + Previous Commitments Review -->
        <div style="display: flex; flex-direction: column; gap: 1.4rem;">
          <!-- Selected Week Progress & Target vs Actual Comparison -->
          <div class="card card-cream">
            <div class="card-header">
              <div>
                <span class="journal-hand-note">week ${formWeek} comparison</span>
                <div class="heading-doodle-row" style="margin-top: 0.1rem;">
                  <h3 class="card-title">Week ${formWeek}: ${escapeHtml(selectedMod.title)}</h3>
                  ${Doodles.flower()}
                </div>
                <p class="card-subtitle">${selectedStats.hasCommitment ? `Focus Skill: ${escapeHtml(selectedStats.focusSkill)}` : 'Save a commitment on the right to start comparing targets.'}</p>
              </div>
              ${commitmentStatusBadge(selectedStats)}
            </div>

            ${
              selectedStats.weeklyObjective
                ? `<p style="font-size: 0.9rem; background: var(--surface-card); border-left: 3px solid var(--sage); padding: 0.7rem 0.95rem; border-radius: var(--radius-sm); margin-bottom: 1rem;"><strong>Weekly Objective:</strong> ${escapeHtml(selectedStats.weeklyObjective)}</p>`
                : ''
            }

            <div class="commitment-comparison-grid">
              <div class="commitment-metric-box" style="background: var(--surface-card);">
                <span class="commitment-metric-label">Learning Hours</span>
                <span class="commitment-metric-val">${selectedStats.actualHours} / ${selectedStats.targetHours} hrs</span>
                <div class="progress-bar-track is-sm" role="progressbar" aria-valuenow="${selectedStats.hoursPercentage}" aria-valuemin="0" aria-valuemax="100">
                  <div class="progress-bar-fill ${selectedStats.hoursPercentage >= 100 ? 'is-complete' : ''}" style="width: ${selectedStats.hoursPercentage}%"></div>
                </div>
                <span style="font-size: 0.76rem; color: var(--text-muted);">${selectedStats.hoursPercentage}% of hour target</span>
              </div>

              <div class="commitment-metric-box" style="background: var(--surface-card);">
                <span class="commitment-metric-label">Tasks Completed</span>
                <span class="commitment-metric-val">${selectedStats.completedTasks} / ${selectedStats.targetTasks} tasks</span>
                <div class="progress-bar-track is-sm" role="progressbar" aria-valuenow="${selectedStats.tasksPercentage}" aria-valuemin="0" aria-valuemax="100">
                  <div class="progress-bar-fill ${selectedStats.tasksPercentage >= 100 ? 'is-complete' : ''}" style="width: ${selectedStats.tasksPercentage}%"></div>
                </div>
                <span style="font-size: 0.76rem; color: var(--text-muted);">${selectedStats.tasksPercentage}% of task target</span>
              </div>

              <div class="commitment-metric-box" style="background: var(--surface-card);">
                <span class="commitment-metric-label">Goal Achievement</span>
                <span class="commitment-metric-val" style="color: var(--muted-blue-dark);">${selectedStats.achievementPercentage}%</span>
                <div class="progress-bar-track is-sm" role="progressbar" aria-valuenow="${selectedStats.achievementPercentage}" aria-valuemin="0" aria-valuemax="100">
                  <div class="progress-bar-fill ${selectedStats.achievementPercentage >= 100 ? 'is-complete' : ''}" style="width: ${selectedStats.achievementPercentage}%"></div>
                </div>
                <span style="font-size: 0.76rem; color: var(--text-muted);">Combined hours &amp; tasks</span>
              </div>
            </div>

            <div style="display: flex; gap: 0.55rem; flex-wrap: wrap; margin-top: 1rem;">
              ${
                selectedStats.hasCommitment
                  ? `<button type="button" class="btn btn-sage btn-sm" data-add-study-hours="0.5" data-commitment-week="${formWeek}">+0.5h Study Logged</button>
                     <button type="button" class="btn btn-secondary btn-sm" data-add-study-hours="1" data-commitment-week="${formWeek}">+1h Study Logged</button>`
                  : ''
              }
              <button type="button" class="btn btn-secondary btn-sm" data-open-week="${formWeek}">Open Week ${formWeek} Checklist →</button>
            </div>
          </div>

          <!-- Previous & Saved Weekly Commitments -->
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Saved &amp; Previous Weekly Commitments</h3>
                <p class="card-subtitle">Review your targets, actual study hours, and achievement across weeks.</p>
              </div>
              <select id="commitment-status-filter" class="select" aria-label="Filter commitments by status">
                <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
                <option value="Goal Achieved" ${statusFilter === 'Goal Achieved' ? 'selected' : ''}>Goal Achieved</option>
                <option value="On Track" ${statusFilter === 'On Track' ? 'selected' : ''}>On Track</option>
                <option value="Needs Attention" ${statusFilter === 'Needs Attention' ? 'selected' : ''}>Needs Attention</option>
              </select>
            </div>

            <div style="display: grid; gap: 0.85rem;">
              ${
                savedList.length
                  ? savedList
                      .map(
                        (c) => `
                        <article class="entry-item" style="background: var(--surface-card);">
                          <div class="entry-header">
                            <div style="display: flex; gap: 0.45rem; flex-wrap: wrap; align-items: center;">
                              <span class="badge badge-blue">Week ${c.weekNumber}: ${escapeHtml(c.weekTitle)}</span>
                              <span class="badge badge-sage">${escapeHtml(c.focusSkill)}</span>
                            </div>
                            ${commitmentStatusBadge(c)}
                          </div>

                          ${c.weeklyObjective ? `<p style="font-size: 0.88rem; color: var(--text-primary); margin: 0.2rem 0 0.45rem;">${escapeHtml(c.weeklyObjective)}</p>` : ''}

                          <div style="display: flex; flex-wrap: wrap; gap: 1rem; font-size: 0.82rem; color: var(--text-secondary);">
                            <span>Hours: <strong>${c.actualHours} / ${c.targetHours} hrs</strong></span>
                            <span>Tasks: <strong>${c.completedTasks} / ${c.targetTasks}</strong></span>
                            <span>Achievement: <strong>${c.achievementPercentage}%</strong></span>
                          </div>

                          <div class="progress-bar-track is-sm" style="margin: 0.25rem 0 0.45rem;" role="progressbar" aria-valuenow="${c.achievementPercentage}" aria-valuemin="0" aria-valuemax="100">
                            <div class="progress-bar-fill ${c.achievementPercentage >= 100 ? 'is-complete' : ''}" style="width: ${c.achievementPercentage}%"></div>
                          </div>

                          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center;">
                            <button type="button" class="btn btn-secondary btn-sm" data-edit-commitment="${c.weekNumber}">Edit</button>
                            <button type="button" class="btn btn-secondary btn-sm" data-open-week="${c.weekNumber}">Open Module</button>
                            <button type="button" class="btn btn-danger-soft btn-sm" data-delete-commitment="${c.weekNumber}" style="margin-left: auto;">Delete</button>
                          </div>
                        </article>
                      `
                      )
                      .join('')
                  : `<div class="empty-state">No commitments match this filter yet. Use the form on the right to create your first weekly commitment.</div>`
              }
            </div>
          </div>
        </div>

        <!-- Right: Set / Edit Weekly Commitment Form -->
        <div class="card card-cream card-taped sticky-panel">
          <span class="paper-tape" aria-hidden="true"></span>
          <span class="journal-hand-note">${selectedEntry ? `editing week ${formWeek}` : `plan week ${formWeek}`}</span>
          <h3 class="card-title" style="margin-top: 0.1rem;">${selectedEntry ? `Edit Week ${formWeek} Commitment` : `Set Week ${formWeek} Commitment`}</h3>
          <p class="card-subtitle" style="margin-bottom: 1rem;">Commitments sync to Supabase and work offline in localStorage.</p>

          <form id="commitment-form">
            <div class="field-group">
              <label class="field-label" for="commitment-form-week">Learning Week</label>
              <select id="commitment-form-week" class="select" style="width: 100%;">
                ${modules
                  .map(
                    (m) =>
                      `<option value="${m.week}" ${m.week === formWeek ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
                  )
                  .join('')}
              </select>
            </div>

            <div class="grid-2" style="gap: 0.75rem;">
              <div class="field-group" style="margin-bottom: 0.5rem;">
                <label class="field-label" for="commitment-target-hours">Target Hours</label>
                <input
                  id="commitment-target-hours"
                  class="input"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="40"
                  required
                  value="${selectedEntry ? selectedEntry.targetHours : 5}"
                />
              </div>
              <div class="field-group" style="margin-bottom: 0.5rem;">
                <label class="field-label" for="commitment-actual-hours">Actual Hours</label>
                <input
                  id="commitment-actual-hours"
                  class="input"
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  required
                  value="${selectedEntry ? selectedEntry.actualHours : 0}"
                />
              </div>
            </div>

            <div class="field-group">
              <label class="field-label" for="commitment-target-tasks">Weekly Task Target (module has ${selectedMod.tasks.length} tasks)</label>
              <input
                id="commitment-target-tasks"
                class="input"
                type="number"
                step="1"
                min="1"
                max="20"
                required
                value="${selectedEntry ? selectedEntry.targetTasks : selectedMod.tasks.length}"
              />
            </div>

            <div class="field-group">
              <label class="field-label" for="commitment-focus-skill">Learning Focus / Skill</label>
              <select id="commitment-focus-skill" class="select" style="width: 100%;">
                ${Progress.PSYCHOLOGY_FOCUS_SKILLS.map(
                  (skill) =>
                    `<option value="${escapeHtml(skill)}" ${selectedEntry && selectedEntry.focusSkill === skill ? 'selected' : ''}>${escapeHtml(skill)}</option>`
                ).join('')}
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="commitment-objective">Weekly Learning Objective</label>
              <textarea
                id="commitment-objective"
                class="textarea"
                style="min-height: 96px;"
                required
                placeholder="What is your concrete personal focus for Week ${formWeek}?"
              >${escapeHtml(selectedEntry ? selectedEntry.weeklyObjective : '')}</textarea>
            </div>

            <div style="display: flex; gap: 0.6rem; flex-wrap: wrap;">
              <button type="submit" class="btn btn-primary" style="flex: 1;">
                ${selectedEntry ? 'Update Commitment' : 'Save Commitment'}
              </button>
              ${
                selectedEntry
                  ? `<button type="button" class="btn btn-danger-soft" data-delete-commitment="${formWeek}">Delete</button>`
                  : ''
              }
            </div>
          </form>
        </div>
      </div>
    `;
  }

  /**
   * 3D. ACCOUNTABILITY SCORECARD VIEW
   */
  function renderAccountability(ctx) {
    const { state, modules } = ctx;
    const sc = Progress.calculateAccountabilityScorecard(state, modules);

    // Task proportion bar percentages
    const totalT = sc.totalTasks || 1;
    const donePct = Math.round((sc.completedTasks / totalT) * 100);
    const overduePct = Math.round((sc.overdueCount / totalT) * 100);
    const pendingOnPacePct = Math.max(0, 100 - donePct - overduePct);

    // Build 12-week SVG progress trend chart geometry (viewBox 620 x 195)
    const chartW = 620;
    const chartH = 185;
    const padLeft = 36;
    const padTop = 18;
    const plotH = 128;
    const stepX = (chartW - padLeft - 16) / 12;

    const trendPoints = sc.weeklySummaries.map((w, idx) => {
      const cx = padLeft + idx * stepX + stepX / 2;
      const barH = Math.round((w.taskPercentage / 100) * plotH);
      const cy = padTop + plotH - barH;
      return { ...w, cx, cy, barH };
    });

    const polylineStr = trendPoints.map((p) => `${p.cx.toFixed(1)},${p.cy.toFixed(1)}`).join(' ');

    const trendSvg = `
      <svg class="scorecard-svg-chart" viewBox="0 0 ${chartW} ${chartH}" role="img" aria-label="12-week learning progress trend chart">
        <!-- Horizontal Reference Lines -->
        <line x1="${padLeft}" y1="${padTop}" x2="${chartW - 12}" y2="${padTop}" stroke="#E6E1D5" stroke-dasharray="3 4" />
        <line x1="${padLeft}" y1="${padTop + plotH / 2}" x2="${chartW - 12}" y2="${padTop + plotH / 2}" stroke="#E6E1D5" stroke-dasharray="3 4" />
        <line x1="${padLeft}" y1="${padTop + plotH}" x2="${chartW - 12}" y2="${padTop + plotH}" stroke="#CCC4B4" />

        <text x="4" y="${padTop + 4}" font-size="10" fill="#5E6963">100%</text>
        <text x="10" y="${padTop + plotH / 2 + 4}" font-size="10" fill="#5E6963">50%</text>
        <text x="16" y="${padTop + plotH + 4}" font-size="10" fill="#5E6963">0%</text>

        <!-- Weekly Task Completion Bars -->
        ${trendPoints
          .map((p) => {
            const barWidth = 22;
            const bx = p.cx - barWidth / 2;
            const fill = p.isActiveWeek
              ? '#D99A68'
              : p.taskPercentage >= 100
              ? '#4F8469'
              : '#6F9584';
            const opacity = p.taskPercentage === 0 ? '0.25' : '0.85';
            const minDisplayH = Math.max(4, p.barH);
            const by = padTop + plotH - minDisplayH;
            return `
              <g>
                <title>Week ${p.week}: ${escapeHtml(p.title)} — ${p.taskPercentage}% tasks (${p.completedTasks}/${p.totalTasks}), ${p.loggedHours} hrs</title>
                <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barWidth}" height="${minDisplayH}" rx="6" fill="${fill}" fill-opacity="${opacity}" />
                <text x="${p.cx.toFixed(1)}" y="${padTop + plotH + 17}" text-anchor="middle" font-size="11" font-weight="${p.isActiveWeek ? '700' : '500'}" fill="${p.isActiveWeek ? '#96582B' : '#48554F'}">W${p.week}</text>
              </g>
            `;
          })
          .join('')}

        <!-- Connecting Trend Line -->
        <polyline
          fill="none"
          stroke="#527F78"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          points="${polylineStr}"
        />
        ${trendPoints
          .map(
            (p) =>
              `<circle cx="${p.cx.toFixed(1)}" cy="${p.cy.toFixed(1)}" r="3.4" fill="#FFFDF9" stroke="#527F78" stroke-width="1.8" />`
          )
          .join('')}
      </svg>
    `;

    // Study Hours Chart across weeks with targets or logged hours
    const maxHoursScale = Math.max(
      6,
      ...sc.weeklySummaries.map((w) => Math.max(w.loggedHours || 0, w.targetHours || 0))
    );

    const hoursChartHtml = sc.weeklySummaries
      .map((w) => {
        const loggedPct = Math.min(100, Math.round((w.loggedHours / maxHoursScale) * 100));
        const targetLabel = w.targetHours !== null ? `${w.targetHours}h target` : 'No target set';
        return `
          <div style="display: grid; grid-template-columns: 74px 1fr auto; gap: 0.65rem; align-items: center; font-size: 0.8rem;">
            <button type="button" data-open-week="${w.week}" style="background: none; border: none; padding: 0; text-align: left; font-weight: ${w.isActiveWeek ? '700' : '600'}; color: var(--text-primary);">
              Week ${w.week}${w.isActiveWeek ? ' ★' : ''}
            </button>
            <div class="progress-bar-track is-sm" role="progressbar" aria-valuenow="${loggedPct}" aria-valuemin="0" aria-valuemax="100" aria-label="Week ${w.week} logged hours">
              <div class="progress-bar-fill ${w.targetHours !== null && w.loggedHours >= w.targetHours ? 'is-complete' : ''}" style="width: ${loggedPct}%"></div>
            </div>
            <span style="color: var(--text-secondary); white-space: nowrap;">
              <strong>${w.loggedHours}h</strong> <span style="color: var(--text-muted);">(${targetLabel})</span>
            </span>
          </div>
        `;
      })
      .join('');

    return `
      <!-- Top Scorecard Header & Core Metrics -->
      <div class="card card-blush has-doodle-corner" style="margin-bottom: 1.45rem;">
        ${Doodles.botanicalCorner('is-top-right')}
        <div class="card-header" style="margin-bottom: 1rem; position: relative; z-index: 1;">
          <div>
            <div class="heading-doodle-row">
              <span class="journal-hand-note">honest progress overview</span>
              ${Doodles.sparkle()}
            </div>
            <div class="heading-underline-wrap" style="display: block;">
              <h2 class="serif-title" style="font-size: 1.65rem; margin: 0.1rem 0 0;">Accountability Scorecard</h2>
              ${Doodles.handUnderline()}
            </div>
            <p class="card-subtitle" style="margin-top: 0.45rem;">Calculated exclusively from your real tasks, weekly commitments, and daily check-in records.</p>
          </div>
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <button type="button" class="btn btn-sage btn-sm" data-nav-jump="checkins">Log Daily Check-in</button>
            <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="commitments">Manage Commitments</button>
          </div>
        </div>

        <div class="grid-4" style="position: relative; z-index: 1;">
          <div class="card stat-card is-sage" style="padding: 1rem 1.1rem;">
            <div class="stat-label">Completed Tasks</div>
            <div class="stat-value">${sc.completedTasks} <span style="font-size: 0.95rem; color: var(--text-muted); font-weight: 500;">/ ${sc.totalTasks}</span></div>
            <div class="stat-foot">${sc.overallTaskPercentage}% overall checklist</div>
          </div>

          <div class="card stat-card" style="padding: 1rem 1.1rem;">
            <div class="stat-label">Pending &amp; Overdue</div>
            <div class="stat-value">${sc.pendingTasks}</div>
            <div class="stat-foot">${sc.overdueCount} overdue from earlier weeks</div>
          </div>

          <div class="card stat-card is-blush" style="padding: 1rem 1.1rem;">
            <div class="stat-label">Week ${sc.activeWeek} Hours</div>
            <div class="stat-value">${sc.currentWeekHours} <span style="font-size: 0.95rem; color: var(--text-muted); font-weight: 500;">hrs</span></div>
            <div class="stat-foot">${sc.currentWeekTargetHours !== null ? `Target: ${sc.currentWeekTargetHours} hrs` : 'No target set for Week ' + sc.activeWeek}</div>
          </div>

          <div class="card stat-card card-cream" style="padding: 1rem 1.1rem;">
            <div class="stat-label">Commitments</div>
            <div class="stat-value">${sc.commitmentsAchieved} <span style="font-size: 0.95rem; color: var(--text-muted); font-weight: 500;">/ ${sc.commitmentsSet}</span></div>
            <div class="stat-foot">
              ${sc.averageCommitmentAchievement !== null ? `Avg. score: ${sc.averageCommitmentAchievement}%` : 'No commitments set yet'}
            </div>
          </div>
        </div>
      </div>

      <!-- Task Distribution & Overdue Status -->
      <div class="card" style="margin-bottom: 1.45rem;">
        <div class="card-header">
          <div>
            <h3 class="card-title">Task Accountability Breakdown</h3>
            <p class="card-subtitle">Proportion of completed tasks, overdue earlier-week tasks, and upcoming pending tasks.</p>
          </div>
          <span class="badge badge-sage">${sc.completedWeeks} / 12 Weeks Complete</span>
        </div>

        <div class="task-proportion-bar" role="img" aria-label="Task breakdown: ${sc.completedTasks} completed, ${sc.overdueCount} overdue, ${sc.pendingTasks - sc.overdueCount} upcoming pending">
          <div class="task-prop-completed" style="width: ${donePct}%"></div>
          <div class="task-prop-overdue" style="width: ${overduePct}%"></div>
          <div class="task-prop-pending" style="width: ${pendingOnPacePct}%"></div>
        </div>

        <div style="display: flex; flex-wrap: wrap; gap: 1rem; margin-top: 0.75rem; font-size: 0.82rem; color: var(--text-secondary);">
          <span><strong style="color: var(--sage-dark);">● Completed:</strong> ${sc.completedTasks} (${donePct}%)</span>
          <span><strong style="color: var(--terracotta-dark);">● Overdue (earlier weeks):</strong> ${sc.overdueCount}</span>
          <span><strong style="color: var(--muted-blue-dark);">● Pending (Week ${sc.activeWeek}–12):</strong> ${Math.max(0, sc.pendingTasks - sc.overdueCount)}</span>
        </div>

        ${
          sc.overdueCount > 0
            ? `<div class="callout callout-warm" style="margin-top: 0.95rem; margin-bottom: 0;">
                <div style="width: 100%;">
                  <strong>Overdue tasks needing attention (${sc.overdueCount}):</strong>
                  <div style="display: flex; flex-wrap: wrap; gap: 0.45rem; margin-top: 0.5rem;">
                    ${Array.from(new Set(sc.overdueTasks.map((t) => t.week)))
                      .map(
                        (wk) =>
                          `<button type="button" class="btn btn-terracotta btn-sm" data-open-week="${wk}">Review Week ${wk}</button>`
                      )
                      .join('')}
                  </div>
                </div>
              </div>`
            : ''
        }
      </div>

      <!-- Charts Split: 12-Week Progress Trend SVG + Weekly Study Hours vs Target -->
      <div class="grid-2" style="margin-bottom: 1.45rem;">
        <div class="card card-cream">
          <div class="card-header">
            <div>
              <span class="journal-hand-note">12-week trajectory</span>
              <h3 class="card-title" style="margin-top: 0.1rem;">Weekly Learning Progress Trend</h3>
              <p class="card-subtitle">Task completion percentage across Weeks 1–12 (active week highlighted in terracotta).</p>
            </div>
          </div>
          <div class="scorecard-chart-wrap">
            ${trendSvg}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <span class="journal-hand-note">time invested</span>
              <h3 class="card-title" style="margin-top: 0.1rem;">Weekly Learning Hours vs. Target</h3>
              <p class="card-subtitle">Total logged: ${sc.totalLoggedHours} hrs (from commitments &amp; daily check-ins).</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="commitments">Set Targets</button>
          </div>
          <div style="display: grid; gap: 0.55rem;">
            ${hoursChartHtml}
          </div>
        </div>
      </div>

      <!-- Weekly Summaries (All 12 Weeks) -->
      <div class="card" style="margin-bottom: 1.45rem;">
        <div class="card-header">
          <div>
            <div class="heading-doodle-row">
              <h3 class="card-title">Weekly Summaries (Weeks 1–12)</h3>
              ${Doodles.flower()}
            </div>
            <p class="card-subtitle">Targets, logged study hours, check-ins, and commitment status per module.</p>
          </div>
        </div>

        <div class="weekly-summary-list">
          ${sc.weeklySummaries
            .map(
              (w) => `
              <div class="weekly-summary-row ${w.isActiveWeek ? 'is-active' : ''}">
                <div>
                  <div style="font-weight: 700; font-size: 0.92rem; color: var(--text-primary);">
                    Week ${w.week}: ${escapeHtml(w.title)} ${w.isActiveWeek ? '<span class="badge badge-blush" style="margin-left: 0.3rem;">Current</span>' : ''}
                  </div>
                  <div class="progress-bar-track is-sm" style="margin-top: 0.4rem;" role="progressbar" aria-valuenow="${w.taskPercentage}" aria-valuemin="0" aria-valuemax="100">
                    <div class="progress-bar-fill ${w.taskPercentage >= 100 ? 'is-complete' : ''}" style="width: ${w.taskPercentage}%"></div>
                  </div>
                </div>

                <div style="font-size: 0.82rem; color: var(--text-secondary);">
                  <div><strong>${w.completedTasks}/${w.totalTasks}</strong> tasks (${w.taskPercentage}%)</div>
                  <div><strong>${w.checkinCount}</strong> check-in${w.checkinCount === 1 ? '' : 's'}</div>
                </div>

                <div style="font-size: 0.82rem; color: var(--text-secondary);">
                  <div><strong>${w.loggedHours}h</strong> ${w.targetHours !== null ? `/ ${w.targetHours}h target` : '(no target set)'}</div>
                  <div>Goal score: <strong>${w.achievementPercentage !== null ? `${w.achievementPercentage}%` : '—'}</strong></div>
                </div>

                <div style="display: flex; align-items: center; gap: 0.5rem; justify-content: flex-end; flex-wrap: wrap;">
                  <span class="commitment-status-pill is-${escapeHtml(w.commitmentTone)}">${escapeHtml(w.commitmentStatus)}</span>
                  <button type="button" class="btn btn-secondary btn-sm" data-open-week="${w.week}">Open</button>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>

      <!-- Bottom Split: Daily Check-in History & Recent Activity -->
      <div class="grid-2">
        <div class="card card-cream">
          <div class="card-header">
            <div>
              <h3 class="card-title">Daily Check-in History</h3>
              <p class="card-subtitle">${sc.totalCheckins} entries · ${sc.totalCheckinMinutes} min (${sc.totalCheckinHours} hrs) logged</p>
            </div>
            <button type="button" class="btn btn-sage btn-sm" data-nav-jump="checkins">Check-ins</button>
          </div>
          ${
            sc.recentCheckins.length
              ? `<div style="display: grid; gap: 0.7rem;">
                  ${sc.recentCheckins
                    .map(
                      (c) => `
                      <div class="entry-item" style="background: var(--surface-card);">
                        <div class="entry-header">
                          <span class="badge badge-sage">${escapeHtml(c.checkinDate)}</span>
                          <span class="badge badge-blush">${c.durationMinutes} min</span>
                        </div>
                        <strong style="font-size: 0.92rem;">${escapeHtml(c.learningTopic)}</strong>
                        <p style="font-size: 0.84rem; margin: 0;">${escapeHtml(c.whatLearned)}</p>
                        <button type="button" class="btn btn-secondary btn-sm" style="align-self: flex-start;" data-edit-checkin="${escapeHtml(c.checkinDate)}">Edit</button>
                      </div>
                    `
                    )
                    .join('')}
                </div>`
              : `<div class="empty-state">No daily check-ins logged yet. Record your first study check-in to build your accountability log.</div>`
          }
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Recent Learning Activity</h3>
              <p class="card-subtitle">Latest saved progress across tasks, check-ins, commitments, reflections, and evidence.</p>
            </div>
          </div>
          ${
            sc.recentActivity.length
              ? `<div class="activity-feed">
                  ${sc.recentActivity
                    .map((item) => {
                      const targetAttr =
                        item.nav === 'module' && item.week
                          ? `data-open-week="${item.week}"`
                          : `data-nav-jump="${escapeHtml(item.nav)}"`;
                      return `
                        <button type="button" class="activity-item" ${targetAttr}>
                          <div style="min-width: 0;">
                            <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; margin-bottom: 0.2rem;">
                              <span class="badge badge-sage">${escapeHtml(item.badge)}</span>
                              <span style="font-size: 0.76rem; color: var(--text-muted);">${escapeHtml(item.detail)}</span>
                            </div>
                            <div style="font-weight: 600; font-size: 0.88rem; color: var(--text-primary);">${escapeHtml(item.title)}</div>
                          </div>
                          <span style="font-size: 0.74rem; color: var(--text-muted); white-space: nowrap;">${escapeHtml(Progress.formatTimestamp(item.timestamp))}</span>
                        </button>
                      `;
                    })
                    .join('')}
                </div>`
              : `<div class="empty-state">No recent activity recorded yet. Start by completing a task or logging a daily check-in.</div>`
          }
        </div>
      </div>
    `;
  }

  /**
   * 3C. DAILY ACCOUNTABILITY CHECK-IN VIEW
   */
  function renderCheckins(ctx) {
    const { state, modules, stats, filters } = ctx;
    const checkins = state.dailyCheckins || [];
    const summary = Progress.calculateDailyCheckinsSummary(checkins);
    const query = (filters.checkinQuery || '').trim().toLowerCase();
    const weekFilter = filters.checkinWeek || 'all';
    const selectedDate = Progress.isValidDateString(filters.checkinDate)
      ? filters.checkinDate
      : Progress.getTodayDateString();

    const existingForDate = checkins.find((c) => c.checkinDate === selectedDate) || null;
    const formWeek = existingForDate
      ? existingForDate.weekNumber || ''
      : filters.checkinFormWeek !== undefined
      ? filters.checkinFormWeek
      : stats.activeWeek;

    const activeModForChips = modules.find((m) => String(m.week) === String(formWeek || stats.activeWeek)) || modules[0];

    const filtered = checkins.filter((c) => {
      if (weekFilter !== 'all') {
        if (weekFilter === 'general' && c.weekNumber !== null) return false;
        if (weekFilter !== 'general' && String(c.weekNumber) !== String(weekFilter)) return false;
      }
      if (!query) return true;
      return `${c.checkinDate} ${c.learningTopic} ${c.tasksWorked} ${c.whatLearned} ${c.challenges} ${c.nextAction}`
        .toLowerCase()
        .includes(query);
    });

    const topicSuggestions = modules.flatMap((m) => [m.title, ...m.topics.map((t) => t.title)]);

    return `
      <!-- Top Check-in Overview & Filter Toolbar -->
      <div class="card card-cream has-doodle-corner" style="margin-bottom: 1.45rem;">
        ${Doodles.botanicalCorner('is-top-right')}
        <div class="card-header" style="margin-bottom: 0.9rem; position: relative; z-index: 1;">
          <div>
            <div class="heading-doodle-row">
              <span class="journal-hand-note">daily study log</span>
              ${Doodles.flower()}
            </div>
            <div class="heading-underline-wrap" style="display: block;">
              <h2 class="serif-title" style="font-size: 1.65rem; margin: 0.1rem 0 0;">Daily Accountability Check-in</h2>
              ${Doodles.handUnderline()}
            </div>
            <p class="card-subtitle" style="margin-top: 0.45rem;">Record one focused check-in per day—saved securely to your account and local backup.</p>
          </div>
          <span class="badge ${summary.hasTodayCheckin ? 'badge-success' : 'badge-blush'}">
            ${summary.hasTodayCheckin ? '✓ Checked in today' : 'Today not logged yet'}
          </span>
        </div>

        <div class="grid-3" style="margin-bottom: 1.05rem; position: relative; z-index: 1;">
          <div class="commitment-metric-box" style="background: rgba(255,253,249,0.9);">
            <span class="commitment-metric-label">Total Check-ins</span>
            <span class="commitment-metric-val">${summary.totalCheckins}</span>
          </div>
          <div class="commitment-metric-box" style="background: rgba(255,253,249,0.9);">
            <span class="commitment-metric-label">Study Time Logged</span>
            <span class="commitment-metric-val">${summary.totalMinutes} min <span style="font-size: 0.85rem; color: var(--text-muted); font-weight: 500;">(${summary.totalHours} hrs)</span></span>
          </div>
          <div class="commitment-metric-box" style="background: rgba(255,253,249,0.9);">
            <span class="commitment-metric-label">Latest Check-in</span>
            <span class="commitment-metric-val" style="font-size: 1.05rem;">${checkins[0] ? escapeHtml(checkins[0].checkinDate) : 'None yet'}</span>
          </div>
        </div>

        <div class="toolbar" style="margin-bottom: 0; position: relative; z-index: 1;">
          <div class="search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="checkin-search-input" class="input" type="search" placeholder="Search check-ins by topic, takeaway, or challenge..." value="${escapeHtml(filters.checkinQuery || '')}" />
          </div>
          <select id="checkin-week-filter" class="select" aria-label="Filter check-ins by week">
            <option value="all" ${weekFilter === 'all' ? 'selected' : ''}>All Weeks</option>
            ${modules
              .map(
                (m) =>
                  `<option value="${m.week}" ${String(weekFilter) === String(m.week) ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
              )
              .join('')}
            <option value="general" ${weekFilter === 'general' ? 'selected' : ''}>General Study</option>
          </select>
        </div>
      </div>

      <div class="dashboard-split">
        <!-- Left: Check-in History -->
        <div>
          <div style="display: grid; gap: 1rem;">
            ${
              filtered.length
                ? filtered
                    .map((c) => {
                      const mod = c.weekNumber ? modules.find((m) => m.week === c.weekNumber) : null;
                      return `
                        <article class="card journal-entry-card">
                          <div class="entry-header" style="margin-bottom: 0.55rem;">
                            <div style="display: flex; gap: 0.45rem; flex-wrap: wrap; align-items: center;">
                              <span class="badge badge-sage">${escapeHtml(c.checkinDate)}</span>
                              <span class="badge badge-blush">${c.durationMinutes} min</span>
                              ${mod ? `<span class="badge badge-blue">Week ${mod.week}: ${escapeHtml(mod.title)}</span>` : '<span class="badge badge-neutral">General Study</span>'}
                            </div>
                            <span style="font-size: 0.76rem; color: var(--text-muted);">Saved ${escapeHtml(Progress.formatTimestamp(c.updatedAt))}</span>
                          </div>

                          <h3 class="card-title" style="font-size: 1.12rem; margin-bottom: 0.55rem;">${escapeHtml(c.learningTopic)}</h3>

                          ${
                            c.tasksWorked
                              ? `<div style="font-size: 0.85rem; margin-bottom: 0.45rem;"><strong>Tasks worked on:</strong> <span style="color: var(--text-secondary);">${escapeHtml(c.tasksWorked)}</span></div>`
                              : ''
                          }
                          <div style="font-size: 0.88rem; margin-bottom: 0.45rem;">
                            <strong>What I learned:</strong>
                            <p style="margin: 0.2rem 0 0; white-space: pre-wrap; color: var(--text-primary);">${escapeHtml(c.whatLearned)}</p>
                          </div>
                          ${
                            c.challenges
                              ? `<div style="font-size: 0.85rem; margin-bottom: 0.45rem;"><strong>Challenges encountered:</strong> <span style="color: var(--text-secondary); white-space: pre-wrap;">${escapeHtml(c.challenges)}</span></div>`
                              : ''
                          }
                          ${
                            c.nextAction
                              ? `<div style="font-size: 0.85rem; margin-bottom: 0.85rem; padding: 0.55rem 0.75rem; background: var(--sage-light); border-radius: var(--radius-sm); color: var(--sage-dark);"><strong>Next learning action:</strong> ${escapeHtml(c.nextAction)}</div>`
                              : ''
                          }

                          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                            <button type="button" class="btn btn-secondary btn-sm" data-edit-checkin="${escapeHtml(c.checkinDate)}">Edit Check-in</button>
                            <button type="button" class="btn btn-danger-soft btn-sm" data-delete-checkin="${escapeHtml(c.checkinDate)}">Delete</button>
                          </div>
                        </article>
                      `;
                    })
                    .join('')
                : `<div class="empty-state">
                    ${Doodles.sparkle()}<br />
                    <strong>No daily check-ins recorded yet.</strong><br />
                    Use the notebook card on the right to log today’s study session, key takeaway, and next step.
                  </div>`
            }
          </div>
        </div>

        <!-- Right: Daily Check-in Form (Automatic Duplicate Prevention by Date) -->
        <div class="card card-blush card-taped sticky-panel">
          <span class="paper-tape" aria-hidden="true"></span>
          <div class="heading-doodle-row">
            <span class="journal-hand-note">${existingForDate ? 'updating saved date' : 'daily reflection & focus'}</span>
            ${Doodles.heart()}
          </div>
          <h3 class="card-title" style="margin-top: 0.1rem;">${existingForDate ? `Edit Check-in (${escapeHtml(selectedDate)})` : 'New Daily Check-in'}</h3>
          <p class="card-subtitle" style="margin-bottom: 0.9rem;">One entry per date prevents accidental duplicates.</p>

          ${
            existingForDate
              ? `<div class="callout callout-info" style="margin-bottom: 0.95rem;">
                  <div>A check-in already exists for <strong>${escapeHtml(selectedDate)}</strong>. Saving below will update that entry cleanly.</div>
                </div>`
              : ''
          }

          <form id="checkin-form">
            <div class="grid-2" style="gap: 0.75rem;">
              <div class="field-group" style="margin-bottom: 0.6rem;">
                <label class="field-label" for="checkin-date">Date</label>
                <input id="checkin-date" class="input" type="date" required value="${escapeHtml(selectedDate)}" />
              </div>
              <div class="field-group" style="margin-bottom: 0.6rem;">
                <label class="field-label" for="checkin-duration">Duration (minutes)</label>
                <input
                  id="checkin-duration"
                  class="input"
                  type="number"
                  min="1"
                  max="1440"
                  required
                  value="${existingForDate ? existingForDate.durationMinutes : 45}"
                />
              </div>
            </div>

            <div class="field-group">
              <label class="field-label" for="checkin-week">Related Module (optional)</label>
              <select id="checkin-week" class="select" style="width: 100%;">
                ${modules
                  .map(
                    (m) =>
                      `<option value="${m.week}" ${String(formWeek) === String(m.week) ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
                  )
                  .join('')}
                <option value="" ${formWeek === '' ? 'selected' : ''}>General Study</option>
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="checkin-topic">Learning Topic</label>
              <input
                id="checkin-topic"
                class="input"
                type="text"
                list="checkin-topic-suggestions"
                required
                placeholder="e.g., Neurons & Synaptic Transmission"
                value="${escapeHtml(existingForDate ? existingForDate.learningTopic : '')}"
              />
              <datalist id="checkin-topic-suggestions">
                ${topicSuggestions.map((t) => `<option value="${escapeHtml(t)}"></option>`).join('')}
              </datalist>
            </div>

            <div class="field-group">
              <label class="field-label" for="checkin-tasks">Tasks Worked On</label>
              <textarea
                id="checkin-tasks"
                class="textarea"
                style="min-height: 76px;"
                placeholder="Which checklist tasks or readings did you work on?"
              >${escapeHtml(existingForDate ? existingForDate.tasksWorked : '')}</textarea>
              ${
                activeModForChips
                  ? `<div style="display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.35rem;">
                      ${activeModForChips.tasks
                        .slice(0, 3)
                        .map(
                          (t) =>
                            `<button type="button" class="btn btn-secondary btn-sm" style="font-size: 0.72rem; min-height: 28px; padding: 0.2rem 0.6rem;" data-append-checkin-task="${escapeHtml(t.label)}">+ ${escapeHtml(t.label.slice(0, 32))}${t.label.length > 32 ? '…' : ''}</button>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
            </div>

            <div class="field-group">
              <label class="field-label" for="checkin-learned">What I Learned</label>
              <textarea
                id="checkin-learned"
                class="textarea"
                style="min-height: 92px;"
                required
                placeholder="Summarise the key idea or insight you took away today..."
              >${escapeHtml(existingForDate ? existingForDate.whatLearned : '')}</textarea>
            </div>

            <div class="field-group">
              <label class="field-label" for="checkin-challenges">Challenges Encountered</label>
              <textarea
                id="checkin-challenges"
                class="textarea"
                style="min-height: 74px;"
                placeholder="Any tricky concepts, distractions, or questions? (optional)"
              >${escapeHtml(existingForDate ? existingForDate.challenges : '')}</textarea>
            </div>

            <div class="field-group">
              <label class="field-label" for="checkin-next-action">Next Learning Action</label>
              <input
                id="checkin-next-action"
                class="input"
                type="text"
                required
                placeholder="e.g., Complete Week 3 neurotransmitter flashcards tomorrow"
                value="${escapeHtml(existingForDate ? existingForDate.nextAction : '')}"
              />
            </div>

            <button type="submit" class="btn btn-primary" style="width: 100%;">
              ${existingForDate ? `Update Check-in (${escapeHtml(selectedDate)})` : 'Save Daily Check-in'}
            </button>
          </form>
        </div>
      </div>
    `;
  }

  /**
   * 3E. WEEKLY ACCOUNTABILITY REVIEWS VIEW
   */
  function renderReviews(ctx) {
    const { state, modules, stats, filters } = ctx;
    const scorecard = Progress.calculateAccountabilityScorecard(state, modules);
    const reviewsMap = state.weeklyReviews || {};
    const formWeek = Progress.clampWeek(filters.reviewWeek || stats.activeWeek);
    const historyWeekFilter = filters.reviewHistoryWeek || 'all';

    const selectedReview = reviewsMap[String(formWeek)] || null;
    const selectedMod = modules.find((m) => m.week === formWeek) || modules[0];
    const selectedSummary =
      scorecard.weeklySummaries.find((w) => w.week === formWeek) || scorecard.weeklySummaries[0];
    const selectedWeekStats = stats.weekStats.find((w) => w.week === formWeek);
    const doneSet = new Set(selectedWeekStats ? selectedWeekStats.completedTaskIds : []);
    const incompleteTaskLabels = (selectedMod.tasks || [])
      .filter((t) => !doneSet.has(t.id))
      .map((t) => t.label);

    const selectedWeekReflections = (state.reflections || []).filter(
      (r) => Number(r.weekNumber) === formWeek
    );

    const savedReviews = Object.values(reviewsMap)
      .filter((rev) => {
        if (!rev) return false;
        if (historyWeekFilter !== 'all' && String(rev.weekNumber) !== String(historyWeekFilter)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.weekNumber - a.weekNumber);

    const totalReviewsCount = Object.keys(reviewsMap).length;

    return `
      <!-- Header & Overview -->
      <div class="card card-cream has-doodle-corner" style="margin-bottom: 1.45rem;">
        ${Doodles.botanicalCorner('is-top-right')}
        <div class="card-header" style="margin-bottom: 0.9rem; position: relative; z-index: 1;">
          <div>
            <div class="heading-doodle-row">
              <span class="journal-hand-note">end-of-week reflection &amp; reset</span>
              ${Doodles.flower()}
            </div>
            <div class="heading-underline-wrap" style="display: block;">
              <h2 class="serif-title" style="font-size: 1.65rem; margin: 0.1rem 0 0;">Weekly Accountability Reviews</h2>
              ${Doodles.handUnderline()}
            </div>
            <p class="card-subtitle" style="margin-top: 0.45rem;">Evaluate each week honestly alongside your completion statistics and previous journal reflections.</p>
          </div>
          <span class="badge badge-sage">${totalReviewsCount} / 12 Reviews Saved</span>
        </div>

        <div class="toolbar" style="margin-bottom: 0; position: relative; z-index: 1;">
          <select id="review-history-week-filter" class="select" aria-label="Filter review history by week">
            <option value="all" ${historyWeekFilter === 'all' ? 'selected' : ''}>Show All Saved Reviews (${totalReviewsCount})</option>
            ${modules
              .map(
                (m) =>
                  `<option value="${m.week}" ${String(historyWeekFilter) === String(m.week) ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
              )
              .join('')}
          </select>
          <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="journal">Open Reflection Journal</button>
          <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="accountability">View Accountability Scorecard</button>
        </div>
      </div>

      <div class="dashboard-split">
        <!-- Left Column: Selected Week Stats + Previous Reflections + Review History -->
        <div style="display: flex; flex-direction: column; gap: 1.4rem;">
          <!-- Actual Weekly Completion Statistics for Selected Week -->
          <div class="card card-blush">
            <div class="card-header">
              <div>
                <span class="journal-hand-note">week ${formWeek} snapshot</span>
                <h3 class="card-title" style="margin-top: 0.1rem;">Week ${formWeek}: ${escapeHtml(selectedMod.title)}</h3>
                <p class="card-subtitle">Actual saved completion statistics to inform your review.</p>
              </div>
              <span class="commitment-status-pill is-${escapeHtml(selectedSummary.commitmentTone)}">${escapeHtml(selectedSummary.commitmentStatus)}</span>
            </div>

            <div class="commitment-comparison-grid">
              <div class="commitment-metric-box" style="background: rgba(255,253,249,0.9);">
                <span class="commitment-metric-label">Tasks Completed</span>
                <span class="commitment-metric-val">${selectedSummary.completedTasks} / ${selectedSummary.totalTasks}</span>
                <div class="progress-bar-track is-sm" role="progressbar" aria-valuenow="${selectedSummary.taskPercentage}" aria-valuemin="0" aria-valuemax="100">
                  <div class="progress-bar-fill ${selectedSummary.taskPercentage >= 100 ? 'is-complete' : ''}" style="width: ${selectedSummary.taskPercentage}%"></div>
                </div>
                <span style="font-size: 0.76rem; color: var(--text-muted);">${selectedSummary.taskPercentage}% complete</span>
              </div>

              <div class="commitment-metric-box" style="background: rgba(255,253,249,0.9);">
                <span class="commitment-metric-label">Study Hours</span>
                <span class="commitment-metric-val">${selectedSummary.loggedHours} hrs</span>
                <span style="font-size: 0.76rem; color: var(--text-muted);">${selectedSummary.targetHours !== null ? `Target: ${selectedSummary.targetHours} hrs` : 'No commitment target set'}</span>
              </div>

              <div class="commitment-metric-box" style="background: rgba(255,253,249,0.9);">
                <span class="commitment-metric-label">Daily Check-ins</span>
                <span class="commitment-metric-val">${selectedSummary.checkinCount}</span>
                <span style="font-size: 0.76rem; color: var(--text-muted);">${selectedSummary.checkinMinutes} min logged</span>
              </div>
            </div>

            ${
              incompleteTaskLabels.length
                ? `<div style="margin-top: 0.9rem; font-size: 0.82rem; color: var(--text-secondary); background: rgba(255,253,249,0.8); border: 1px solid var(--blush-border); border-radius: var(--radius-sm); padding: 0.65rem 0.85rem;">
                    <strong>Currently incomplete in Week ${formWeek}:</strong> ${escapeHtml(incompleteTaskLabels.join(' · '))}
                  </div>`
                : `<div style="margin-top: 0.9rem; font-size: 0.82rem; color: var(--status-success); font-weight: 600;">✓ All checklist tasks in Week ${formWeek} are complete!</div>`
            }
          </div>

          <!-- Revisit Previous Reflections for Selected Week -->
          <div class="card">
            <div class="card-header">
              <div>
                <div class="heading-doodle-row">
                  <h3 class="card-title">Week ${formWeek} Journal Reflections</h3>
                  ${Doodles.heart()}
                </div>
                <p class="card-subtitle">Revisit your Week ${formWeek} reflection entries while writing your review.</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="journal">All Reflections</button>
            </div>
            ${
              selectedWeekReflections.length
                ? `<div style="display: grid; gap: 0.65rem;">
                    ${selectedWeekReflections
                      .map(
                        (r) => `
                        <div class="entry-item">
                          <div class="entry-header">
                            <span class="badge badge-blush">${escapeHtml(r.moodTag || 'Reflective')}</span>
                            <span style="font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(Progress.formatTimestamp(r.updatedAt))}</span>
                          </div>
                          ${r.promptQuestion ? `<div style="font-size: 0.82rem; font-weight: 700; color: var(--muted-blue-dark);">${escapeHtml(r.promptQuestion)}</div>` : ''}
                          <p style="font-size: 0.86rem; white-space: pre-wrap; margin: 0;">${escapeHtml(r.content)}</p>
                        </div>
                      `
                      )
                      .join('')}
                  </div>`
                : `<div class="empty-state" style="padding: 1.4rem 1rem;">No reflection journal entries saved for Week ${formWeek} yet.</div>`
            }
          </div>

          <!-- Review History -->
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Weekly Review History</h3>
                <p class="card-subtitle">Revisit and edit your previous end-of-week accountability reviews.</p>
              </div>
            </div>

            <div style="display: grid; gap: 1rem;">
              ${
                savedReviews.length
                  ? savedReviews
                      .map((rev) => {
                        const wkSummary = scorecard.weeklySummaries.find((w) => w.week === rev.weekNumber);
                        const wkReflections = (state.reflections || []).filter(
                          (r) => Number(r.weekNumber) === rev.weekNumber
                        );
                        return `
                          <article class="card journal-entry-card">
                            <div class="entry-header" style="margin-bottom: 0.65rem;">
                              <div style="display: flex; gap: 0.45rem; flex-wrap: wrap; align-items: center;">
                                <span class="badge badge-blue">Week ${rev.weekNumber}${wkSummary ? `: ${escapeHtml(wkSummary.title)}` : ''}</span>
                                ${wkSummary ? `<span class="badge badge-sage">${wkSummary.completedTasks}/${wkSummary.totalTasks} tasks (${wkSummary.taskPercentage}%)</span>` : ''}
                                ${wkSummary ? `<span class="badge badge-neutral">${wkSummary.loggedHours}h logged</span>` : ''}
                              </div>
                              <span style="font-size: 0.76rem; color: var(--text-muted);">Updated ${escapeHtml(Progress.formatTimestamp(rev.updatedAt))}</span>
                            </div>

                            <div style="display: grid; gap: 0.55rem; font-size: 0.86rem; margin-bottom: 0.85rem;">
                              <div><strong>1. Goals achieved:</strong> <span style="white-space: pre-wrap;">${escapeHtml(rev.achievedGoals)}</span></div>
                              ${rev.incompleteTasks ? `<div><strong>2. Incomplete tasks:</strong> <span style="white-space: pre-wrap;">${escapeHtml(rev.incompleteTasks)}</span></div>` : ''}
                              ${rev.challenges ? `<div><strong>3. Challenges:</strong> <span style="white-space: pre-wrap;">${escapeHtml(rev.challenges)}</span></div>` : ''}
                              <div><strong>4. New knowledge &amp; skills:</strong> <span style="white-space: pre-wrap;">${escapeHtml(rev.skillsDeveloped)}</span></div>
                              ${rev.improvements ? `<div><strong>5. To improve next week:</strong> <span style="white-space: pre-wrap;">${escapeHtml(rev.improvements)}</span></div>` : ''}
                              <div style="padding: 0.55rem 0.75rem; background: var(--sage-light); border-radius: var(--radius-sm); color: var(--sage-dark);">
                                <strong>6. Next week commitment:</strong> <span style="white-space: pre-wrap;">${escapeHtml(rev.nextWeekCommitment)}</span>
                              </div>
                            </div>

                            ${
                              wkReflections.length
                                ? `<div style="font-size: 0.78rem; color: var(--text-muted); margin-bottom: 0.65rem;">
                                    Linked reflections in Journal: <strong>${wkReflections.length}</strong> entry${wkReflections.length === 1 ? '' : 'ies'}
                                  </div>`
                                : ''
                            }

                            <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                              <button type="button" class="btn btn-secondary btn-sm" data-edit-review="${rev.weekNumber}">Edit Review</button>
                              <button type="button" class="btn btn-secondary btn-sm" data-open-week="${rev.weekNumber}">Open Week ${rev.weekNumber}</button>
                              <button type="button" class="btn btn-danger-soft btn-sm" data-delete-review="${rev.weekNumber}" style="margin-left: auto;">Delete</button>
                            </div>
                          </article>
                        `;
                      })
                      .join('')
                  : `<div class="empty-state">
                      ${Doodles.sparkle()}<br />
                      <strong>No weekly accountability reviews saved yet.</strong><br />
                      Complete the 6 reflection prompts on the right at the end of your week.
                    </div>`
              }
            </div>
          </div>
        </div>

        <!-- Right Column: Structured 6-Question Weekly Review Composer -->
        <div class="card card-cream card-taped sticky-panel">
          <span class="paper-tape" aria-hidden="true"></span>
          <span class="journal-hand-note">${selectedReview ? `editing week ${formWeek} review` : `week ${formWeek} wrap-up`}</span>
          <h3 class="card-title" style="margin-top: 0.1rem;">${selectedReview ? `Edit Week ${formWeek} Review` : `Write Week ${formWeek} Review`}</h3>
          <p class="card-subtitle" style="margin-bottom: 1rem;">Saves one structured review per week to Supabase and localStorage.</p>

          <form id="weekly-review-form">
            <div class="field-group">
              <label class="field-label" for="review-form-week">Learning Week</label>
              <select id="review-form-week" class="select" style="width: 100%;">
                ${modules
                  .map(
                    (m) =>
                      `<option value="${m.week}" ${m.week === formWeek ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
                  )
                  .join('')}
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="review-achieved-goals">1. What learning goals did I achieve?</label>
              <textarea id="review-achieved-goals" class="textarea" style="min-height: 82px;" required placeholder="Summarise the concepts, chapters, or goals you accomplished this week...">${escapeHtml(selectedReview ? selectedReview.achievedGoals : '')}</textarea>
            </div>

            <div class="field-group">
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem;">
                <label class="field-label" for="review-incomplete-tasks">2. Which tasks remain incomplete?</label>
                <button type="button" id="review-autofill-incomplete" class="btn btn-secondary btn-sm" style="font-size: 0.72rem; min-height: 28px; padding: 0.2rem 0.6rem;">Auto-fill</button>
              </div>
              <textarea id="review-incomplete-tasks" class="textarea" style="min-height: 76px;" placeholder="List unfinished tasks or write 'All tasks completed'...">${escapeHtml(selectedReview ? selectedReview.incompleteTasks : '')}</textarea>
            </div>

            <div class="field-group">
              <label class="field-label" for="review-challenges">3. What challenges affected my learning?</label>
              <textarea id="review-challenges" class="textarea" style="min-height: 76px;" placeholder="Time constraints, difficult concepts, distractions...">${escapeHtml(selectedReview ? selectedReview.challenges : '')}</textarea>
            </div>

            <div class="field-group">
              <label class="field-label" for="review-skills-developed">4. What new knowledge or skills did I develop?</label>
              <textarea id="review-skills-developed" class="textarea" style="min-height: 82px;" required placeholder="Key psychological ideas, research skills, or study habits gained...">${escapeHtml(selectedReview ? selectedReview.skillsDeveloped : '')}</textarea>
            </div>

            <div class="field-group">
              <label class="field-label" for="review-improvements">5. What could I improve next week?</label>
              <textarea id="review-improvements" class="textarea" style="min-height: 76px;" placeholder="Adjustments to study schedule, active recall, note-taking...">${escapeHtml(selectedReview ? selectedReview.improvements : '')}</textarea>
            </div>

            <div class="field-group">
              <label class="field-label" for="review-next-commitment">6. What is my main learning commitment for the next week?</label>
              <textarea id="review-next-commitment" class="textarea" style="min-height: 78px;" required placeholder="Your primary focus and target for Week ${Math.min(12, formWeek + 1)}...">${escapeHtml(selectedReview ? selectedReview.nextWeekCommitment : '')}</textarea>
            </div>

            <div style="display: flex; gap: 0.6rem; flex-wrap: wrap;">
              <button type="submit" class="btn btn-primary" style="flex: 1;">
                ${selectedReview ? `Update Week ${formWeek} Review` : `Save Week ${formWeek} Review`}
              </button>
              ${
                selectedReview
                  ? `<button type="button" class="btn btn-danger-soft" data-delete-review="${formWeek}">Delete</button>`
                  : ''
              }
            </div>
          </form>
        </div>
      </div>
    `;
  }

  /**
   * 4. REFLECTION JOURNAL VIEW
   */
  function renderJournal(ctx) {
    const { state, modules, filters } = ctx;
    const query = (filters.journalQuery || '').trim().toLowerCase();
    const weekFilter = filters.journalWeek || 'all';
    const editingId = filters.editingReflectionId || null;
    const editingEntry = editingId ? state.reflections.find((r) => r.id === editingId) : null;

    const filtered = state.reflections.filter((r) => {
      if (weekFilter !== 'all') {
        if (weekFilter === 'general' && r.weekNumber !== null) return false;
        if (weekFilter !== 'general' && String(r.weekNumber) !== String(weekFilter)) return false;
      }
      if (!query) return true;
      return `${r.promptQuestion} ${r.content} ${r.moodTag}`.toLowerCase().includes(query);
    });

    const selectedFormWeek = editingEntry
      ? editingEntry.weekNumber || ''
      : filters.journalFormWeek || state.profile.currentWeek || 1;

    const selectedMod = modules.find((m) => String(m.week) === String(selectedFormWeek));
    const promptSuggestions = selectedMod ? selectedMod.reflectionQuestions : [];

    return `
      <div class="dashboard-split">
        <!-- Left: Reflection Entries List -->
        <div>
          <div class="card card-blush has-doodle-corner" style="margin-bottom: 1.25rem;">
            ${Doodles.botanicalCorner('is-top-right')}
            <div class="card-header" style="margin-bottom: 0.85rem; position: relative; z-index: 1;">
              <div>
                <div class="heading-doodle-row">
                  <span class="journal-hand-note">quiet thoughts &amp; takeaways</span>
                  ${Doodles.heart()}
                </div>
                <div class="heading-underline-wrap" style="display: block;">
                  <h2 class="serif-title" style="font-size: 1.55rem; margin: 0.1rem 0 0;">Personal Reflection Journal</h2>
                  ${Doodles.handUnderline()}
                </div>
                <p class="card-subtitle" style="margin-top: 0.45rem;">Capture insights, ethical questions, and personal growth across your 12-week journey.</p>
              </div>
              <span class="badge badge-sage">${state.reflections.length} Entries</span>
            </div>

            <div class="toolbar" style="margin-bottom: 0;">
              <div class="search-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <input id="journal-search-input" class="input" type="search" placeholder="Search reflections..." value="${escapeHtml(filters.journalQuery || '')}" />
              </div>
              <select id="journal-week-filter" class="select">
                <option value="all" ${weekFilter === 'all' ? 'selected' : ''}>All Weeks</option>
                ${modules
                  .map(
                    (m) =>
                      `<option value="${m.week}" ${String(weekFilter) === String(m.week) ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
                  )
                  .join('')}
                <option value="general" ${weekFilter === 'general' ? 'selected' : ''}>General Reflection</option>
              </select>
            </div>
          </div>

          <div style="display: grid; gap: 1rem;">
            ${
              filtered.length
                ? filtered
                    .map((r) => {
                      const modTitle = r.weekNumber
                        ? `Week ${r.weekNumber}: ${(modules.find((m) => m.week === r.weekNumber) || {}).title || ''}`
                        : 'General Reflection';
                      return `
                        <article class="card journal-entry-card">
                          <div class="entry-header" style="margin-bottom: 0.55rem;">
                            <div style="display: flex; gap: 0.45rem; flex-wrap: wrap; align-items: center;">
                              <span class="badge badge-blue">${escapeHtml(modTitle)}</span>
                              <span class="badge badge-blush">${escapeHtml(r.moodTag)}</span>
                            </div>
                            <span style="font-size: 0.76rem; color: var(--text-muted);">${escapeHtml(Progress.formatTimestamp(r.updatedAt))}</span>
                          </div>
                          ${
                            r.promptQuestion
                              ? `<div style="font-size: 0.85rem; font-weight: 700; color: var(--muted-blue-dark); margin-bottom: 0.45rem;">Prompt: ${escapeHtml(r.promptQuestion)}</div>`
                              : ''
                          }
                          <p style="white-space: pre-wrap; color: var(--text-primary); margin-bottom: 0.9rem;">${escapeHtml(r.content)}</p>
                          <div style="display: flex; gap: 0.5rem;">
                            <button type="button" class="btn btn-secondary btn-sm" data-edit-reflection="${escapeHtml(r.id)}">Edit</button>
                            <button type="button" class="btn btn-danger-soft btn-sm" data-delete-reflection="${escapeHtml(r.id)}">Delete</button>
                          </div>
                        </article>
                      `;
                    })
                    .join('')
                : `<div class="empty-state">No reflection entries yet. Use the notebook composer to record your first insight.</div>`
            }
          </div>
        </div>

        <!-- Right: Add / Edit Reflection Form -->
        <div class="card card-cream card-taped sticky-panel">
          <span class="paper-tape" aria-hidden="true"></span>
          <span class="journal-hand-note">${editingEntry ? 'revising a note' : 'today’s page'}</span>
          <h3 class="card-title" style="margin-top: 0.1rem;">${editingEntry ? 'Edit Reflection Entry' : 'New Reflection Entry'}</h3>
          <p class="card-subtitle" style="margin-bottom: 1rem;">Guided reflection deepens memory and professional self-awareness.</p>

          <form id="journal-form">
            <input type="hidden" id="journal-entry-id" value="${editingEntry ? escapeHtml(editingEntry.id) : ''}" />

            <div class="field-group">
              <label class="field-label" for="journal-form-week">Related Module</label>
              <select id="journal-form-week" class="select" style="width: 100%;">
                ${modules
                  .map(
                    (m) =>
                      `<option value="${m.week}" ${String(selectedFormWeek) === String(m.week) ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
                  )
                  .join('')}
                <option value="" ${selectedFormWeek === '' ? 'selected' : ''}>General Reflection</option>
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="journal-form-prompt">Reflection Question / Title</label>
              <input
                id="journal-form-prompt"
                class="input"
                type="text"
                list="journal-prompt-suggestions"
                placeholder="Choose a week prompt or write your own focus..."
                value="${escapeHtml(editingEntry ? editingEntry.promptQuestion : (promptSuggestions[0] || ''))}"
              />
              <datalist id="journal-prompt-suggestions">
                ${promptSuggestions.map((q) => `<option value="${escapeHtml(q)}"></option>`).join('')}
              </datalist>
            </div>

            <div class="field-group">
              <label class="field-label" for="journal-form-mood">Learning Mindset Tag</label>
              <select id="journal-form-mood" class="select" style="width: 100%;">
                ${['Curious', 'Reflective', 'Inspired', 'Challenged', 'Confident']
                  .map(
                    (tag) =>
                      `<option value="${tag}" ${editingEntry && editingEntry.moodTag === tag ? 'selected' : ''}>${tag}</option>`
                  )
                  .join('')}
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="journal-form-content">Your Reflection</label>
              <textarea id="journal-form-content" class="textarea" required placeholder="What clicked for you? What questions remain?">${escapeHtml(editingEntry ? editingEntry.content : '')}</textarea>
            </div>

            <div style="display: flex; gap: 0.6rem;">
              <button type="submit" class="btn btn-primary" style="flex: 1;">
                ${editingEntry ? 'Update Entry' : 'Save Reflection'}
              </button>
              ${
                editingEntry
                  ? `<button type="button" id="journal-cancel-edit" class="btn btn-secondary">Cancel</button>`
                  : ''
              }
            </div>
          </form>
        </div>
      </div>
    `;
  }

  /**
   * 5. READING LIBRARY VIEW
   */
  function renderLibrary(ctx) {
    const { state, books, filters } = ctx;
    const query = (filters.libraryQuery || '').trim().toLowerCase();
    const weekFilter = filters.libraryWeek || 'all';
    const accessFilter = filters.libraryAccess || 'all';

    // Sort free resources first (OpenStax Psychology 2e at #1), then by book number
    const sorted = books.slice().sort((a, b) => {
      if (a.isFree !== b.isFree) return a.isFree ? -1 : 1;
      return a.number - b.number;
    });

    const filtered = sorted.filter((b) => {
      if (accessFilter === 'free' && !b.isFree) return false;
      if (weekFilter !== 'all' && !b.weeks.includes(Number(weekFilter))) return false;
      if (!query) return true;
      return `${b.title} ${b.author} ${b.description} ${b.category}`.toLowerCase().includes(query);
    });

    return `
      <div class="card card-cream has-doodle-corner" style="margin-bottom: 1.45rem;">
        ${Doodles.botanicalCorner('is-top-right')}
        <div class="card-header" style="margin-bottom: 0.85rem; position: relative; z-index: 1;">
          <div>
            <span class="journal-hand-note">curated shelf</span>
            <div class="heading-doodle-row" style="margin-top: 0.1rem;">
              <h2 class="serif-title" style="font-size: 1.65rem; margin: 0;">Psychology Reading Library</h2>
              ${Doodles.flower()}
            </div>
            <p class="card-subtitle">Core beginner-to-professional book references. Free open-access resources like <strong>OpenStax Psychology 2e</strong> are prioritised first.</p>
          </div>
          <span class="badge badge-sage">${books.filter((b) => b.isFree).length} Free Open Resources</span>
        </div>

        <div class="toolbar" style="margin-bottom: 0;">
          <div class="search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="library-search-input" class="input" type="search" placeholder="Search by title, author, or topic..." value="${escapeHtml(filters.libraryQuery || '')}" />
          </div>
          <select id="library-week-filter" class="select">
            <option value="all" ${weekFilter === 'all' ? 'selected' : ''}>All Learning Weeks</option>
            ${Array.from({ length: 12 }, (_, i) => i + 1)
              .map((w) => `<option value="${w}" ${String(weekFilter) === String(w) ? 'selected' : ''}>Week ${w}</option>`)
              .join('')}
          </select>
          <select id="library-access-filter" class="select">
            <option value="all" ${accessFilter === 'all' ? 'selected' : ''}>All Resources</option>
            <option value="free" ${accessFilter === 'free' ? 'selected' : ''}>Free / Open Access Only</option>
          </select>
        </div>
      </div>

      ${
        filtered.length
          ? `<div class="grid-2">
              ${filtered
                .map((b) => {
                  const readingStatus = state.readingStatuses[b.id] || 'want_to_read';
                  return `
                    <article class="card card-interactive book-card ${b.isFree ? 'is-featured' : ''}">
                      <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 0.65rem; margin-bottom: 0.65rem; flex-wrap: wrap;">
                        <span class="badge ${b.isFree ? 'badge-sage' : 'badge-blush'}">
                          ${b.isFree ? '★ Free Open Resource' : escapeHtml(b.category)}
                        </span>
                        <span class="badge badge-blue">Relevant: Weeks ${escapeHtml(b.weeks.join(', '))}</span>
                      </div>

                      <h3 class="card-title" style="font-size: 1.16rem;">${b.number}. ${escapeHtml(b.title)}</h3>
                      <p style="font-size: 0.85rem; font-weight: 600; color: var(--muted-blue-dark); margin: 0.25rem 0 0.6rem;">
                        by ${escapeHtml(b.author)}
                      </p>
                      <p style="font-size: 0.88rem; margin-bottom: 0.8rem;">${escapeHtml(b.description)}</p>
                      <p style="font-size: 0.78rem; color: var(--text-muted); margin-bottom: 0.95rem;">
                        Publisher / Source: <strong>${escapeHtml(b.publisher)}</strong> (${escapeHtml(b.accessLabel)})
                      </p>

                      <div class="book-footer">
                        <select class="select" data-book-status="${escapeHtml(b.id)}" style="min-width: 150px; padding: 0.42rem 0.75rem; font-size: 0.82rem;" aria-label="Reading status for ${escapeHtml(b.title)}">
                          <option value="want_to_read" ${readingStatus === 'want_to_read' ? 'selected' : ''}>Want to Read</option>
                          <option value="reading" ${readingStatus === 'reading' ? 'selected' : ''}>Currently Reading</option>
                          <option value="completed" ${readingStatus === 'completed' ? 'selected' : ''}>Completed</option>
                        </select>
                        <a href="${escapeHtml(b.url)}" target="_blank" rel="noopener noreferrer" class="btn ${b.isFree ? 'btn-sage' : 'btn-secondary'} btn-sm">
                          Official Info ↗
                        </a>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>`
          : `<div class="empty-state">No books match your search or filters.</div>`
      }
    `;
  }

  /**
   * 6. EVIDENCE VAULT VIEW
   */
  function renderEvidence(ctx) {
    const { state, modules, filters } = ctx;
    const query = (filters.evidenceQuery || '').trim().toLowerCase();
    const weekFilter = filters.evidenceWeek || 'all';
    const editingId = filters.editingEvidenceId || null;
    const editingItem = editingId ? state.evidence.find((e) => e.id === editingId) : null;

    const filtered = state.evidence.filter((e) => {
      if (weekFilter !== 'all' && String(e.weekNumber) !== String(weekFilter)) return false;
      if (!query) return true;
      return `${e.title} ${e.category} ${e.notes} ${e.url}`.toLowerCase().includes(query);
    });

    return `
      <div class="dashboard-split">
        <div>
          <div class="card card-cream" style="margin-bottom: 1.25rem;">
            <div class="card-header" style="margin-bottom: 0.85rem;">
              <div>
                <span class="journal-hand-note">learning portfolio</span>
                <h2 class="serif-title" style="font-size: 1.55rem; margin: 0.1rem 0 0;">Evidence &amp; Assignments Vault</h2>
                <p class="card-subtitle">Store reference links to your study notes and worksheets. Ready for feedback? Use <strong>Practical Work</strong> to submit assignments for your professor.</p>
              </div>
              <span class="badge badge-blue">${state.evidence.length} Items</span>
            </div>
            <div class="toolbar" style="margin-bottom: 0;">
              <div class="search-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <input id="evidence-search-input" class="input" type="search" placeholder="Search evidence title or notes..." value="${escapeHtml(filters.evidenceQuery || '')}" />
              </div>
              <select id="evidence-week-filter" class="select">
                <option value="all" ${weekFilter === 'all' ? 'selected' : ''}>All Weeks</option>
                ${modules
                  .map(
                    (m) =>
                      `<option value="${m.week}" ${String(weekFilter) === String(m.week) ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>

          <div style="display: grid; gap: 1rem;">
            ${
              filtered.length
                ? filtered
                    .map((item) => {
                      const mod = modules.find((m) => m.week === item.weekNumber);
                      return `
                        <article class="card card-interactive">
                          <div class="entry-header" style="margin-bottom: 0.5rem;">
                            <div style="display: flex; gap: 0.45rem; flex-wrap: wrap;">
                              <span class="badge badge-blue">Week ${item.weekNumber}${mod ? `: ${escapeHtml(mod.title)}` : ''}</span>
                              <span class="badge badge-sage">${escapeHtml(item.category)}</span>
                            </div>
                            <span style="font-size: 0.76rem; color: var(--text-muted);">${escapeHtml(Progress.formatTimestamp(item.updatedAt))}</span>
                          </div>
                          <h3 class="card-title" style="margin-bottom: 0.25rem;">
                            <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)} ↗</a>
                          </h3>
                          <p style="font-size: 0.78rem; color: var(--text-muted); word-break: break-all; margin-bottom: 0.5rem;">${escapeHtml(item.url)}</p>
                          ${item.notes ? `<p style="font-size: 0.88rem; margin-bottom: 0.85rem;">${escapeHtml(item.notes)}</p>` : ''}
                          <div style="display: flex; gap: 0.5rem;">
                            <button type="button" class="btn btn-secondary btn-sm" data-edit-evidence="${escapeHtml(item.id)}">Edit</button>
                            <button type="button" class="btn btn-danger-soft btn-sm" data-delete-evidence="${escapeHtml(item.id)}">Delete</button>
                          </div>
                        </article>
                      `;
                    })
                    .join('')
                : `<div class="empty-state">No evidence links saved yet. Add links to your Google Docs, Notion pages, PDFs, or slides.</div>`
            }
          </div>
        </div>

        <div class="card card-blush sticky-panel">
          <span class="journal-hand-note">${editingItem ? 'updating artifact' : 'save your work'}</span>
          <h3 class="card-title" style="margin-top: 0.1rem;">${editingItem ? 'Edit Evidence Link' : 'Add Learning Evidence'}</h3>
          <p class="card-subtitle" style="margin-bottom: 1rem;">Only valid http:// or https:// links are accepted.</p>

          <form id="evidence-form">
            <input type="hidden" id="ev-id" value="${editingItem ? escapeHtml(editingItem.id) : ''}" />
            <div class="field-group">
              <label class="field-label" for="ev-week">Learning Week</label>
              <select id="ev-week" class="select" style="width: 100%;">
                ${modules
                  .map((m) => {
                    const chosen = editingItem ? editingItem.weekNumber : state.profile.currentWeek;
                    return `<option value="${m.week}" ${Number(chosen) === m.week ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`;
                  })
                  .join('')}
              </select>
            </div>
            <div class="field-group">
              <label class="field-label" for="ev-title">Title</label>
              <input id="ev-title" class="input" type="text" required placeholder="e.g., Week 3 Brain & Neuron Diagram" value="${escapeHtml(editingItem ? editingItem.title : '')}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="ev-url">URL</label>
              <input id="ev-url" class="input" type="url" required placeholder="https://..." value="${escapeHtml(editingItem ? editingItem.url : '')}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="ev-category">Category</label>
              <select id="ev-category" class="select" style="width: 100%;">
                ${['Study Notes', 'Assignment / Worksheet', 'Presentation', 'Research Breakdown', 'Continuation Plan']
                  .map(
                    (cat) =>
                      `<option value="${cat}" ${editingItem && editingItem.category === cat ? 'selected' : ''}>${cat}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div class="field-group">
              <label class="field-label" for="ev-notes">Summary / Notes (optional)</label>
              <textarea id="ev-notes" class="textarea" style="min-height: 85px;" placeholder="What did you create or learn in this deliverable?">${escapeHtml(editingItem ? editingItem.notes : '')}</textarea>
            </div>
            <div style="display: flex; gap: 0.6rem;">
              <button type="submit" class="btn btn-primary" style="flex: 1;">
                ${editingItem ? 'Update Evidence' : 'Save Evidence Link'}
              </button>
              ${editingItem ? `<button type="button" id="ev-cancel-edit" class="btn btn-secondary">Cancel</button>` : ''}
            </div>
          </form>
        </div>
      </div>
    `;
  }

  /**
   * 6B. STUDENT PRACTICAL WORK SUBMISSIONS & PROFESSOR FEEDBACK VIEW
   */
  function renderSubmissions(ctx) {
    const { state, modules, filters, supervision } = ctx;
    const summary = Progress.calculatePracticalSubmissionsSummary(state, modules);
    const query = (filters.submissionQuery || '').trim().toLowerCase();
    const weekFilter = filters.submissionWeek || 'all';
    const statusFilter = filters.submissionStatus || 'all';
    const editingId = filters.editingSubmissionId || null;
    const editingItem = editingId
      ? summary.items.find((s) => s.id === editingId) || null
      : null;

    const formWeek = editingItem
      ? editingItem.weekNumber
      : Progress.clampWeek(filters.submissionFormWeek || state.profile.currentWeek || 1);
    const activeModule = modules.find((m) => m.week === formWeek) || modules[0];

    const filtered = summary.items.filter((item) => {
      if (weekFilter !== 'all' && String(item.weekNumber) !== String(weekFilter)) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!query) return true;
      return `${item.title} ${item.submissionType} ${item.summaryNotes} ${item.professorFeedback} ${item.taskTitle}`
        .toLowerCase()
        .includes(query);
    });

    return `
      <div class="card card-cream has-doodle-corner" style="margin-bottom: 1.35rem;">
        ${Doodles.botanicalCorner()}
        <div class="card-header" style="margin-bottom: 0.85rem; position: relative; z-index: 1;">
          <div>
            <span class="journal-hand-note">guided practice &amp; review</span>
            <h2 class="serif-title" style="font-size: 1.65rem; margin: 0.1rem 0 0;">Practical Work Submissions &amp; Feedback</h2>
            <p class="card-subtitle">
              Submit completed practical psychology activities for supervisor review, track statuses, and read written feedback.
              ${supervision ? '<strong style="color: var(--sage-dark);">Supervisor linked.</strong>' : ''}
            </p>
          </div>
          <span class="badge badge-blue">${summary.totalSubmissions} Submissions</span>
        </div>

        <div class="grid-4" style="position: relative; z-index: 1;">
          <div class="commitment-metric-box">
            <span class="commitment-metric-label">Total Submitted</span>
            <span class="commitment-metric-val">${summary.totalSubmissions}</span>
          </div>
          <div class="commitment-metric-box">
            <span class="commitment-metric-label">Pending Review</span>
            <span class="commitment-metric-val">${summary.pendingReviewCount}</span>
          </div>
          <div class="commitment-metric-box">
            <span class="commitment-metric-label">Reviewed</span>
            <span class="commitment-metric-val" style="color: var(--status-success);">${summary.reviewedCount}</span>
          </div>
          <div class="commitment-metric-box">
            <span class="commitment-metric-label">Needs Improvement</span>
            <span class="commitment-metric-val" style="color: var(--terracotta-dark);">${summary.needsImprovementCount}</span>
          </div>
        </div>
      </div>

      <div class="dashboard-split">
        <div>
          <div class="card" style="margin-bottom: 1.2rem;">
            <div class="toolbar" style="margin-bottom: 0;">
              <div class="search-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <input id="submission-search-input" class="input" type="search" placeholder="Search submission title, notes, or feedback..." value="${escapeHtml(filters.submissionQuery || '')}" />
              </div>
              <select id="submission-status-filter" class="select" aria-label="Filter by review status">
                <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
                ${Progress.SUBMISSION_STATUSES.map(
                  (st) => `<option value="${escapeHtml(st)}" ${statusFilter === st ? 'selected' : ''}>${escapeHtml(st)}</option>`
                ).join('')}
              </select>
              <select id="submission-week-filter" class="select" aria-label="Filter by week">
                <option value="all" ${weekFilter === 'all' ? 'selected' : ''}>All Weeks</option>
                ${modules
                  .map(
                    (m) =>
                      `<option value="${m.week}" ${String(weekFilter) === String(m.week) ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>

          <div style="display: grid; gap: 1rem;">
            ${
              filtered.length
                ? filtered
                    .map(
                      (item) => `
                        <article class="card card-interactive">
                          <div class="entry-header" style="margin-bottom: 0.55rem;">
                            <div style="display: flex; gap: 0.45rem; flex-wrap: wrap; align-items: center;">
                              <span class="badge badge-blue">Week ${item.weekNumber}: ${escapeHtml(item.weekTitle)}</span>
                              <span class="badge badge-neutral">${escapeHtml(item.submissionType)}</span>
                              ${submissionStatusBadge(item.status)}
                            </div>
                            <span style="font-size: 0.76rem; color: var(--text-muted);">${escapeHtml(Progress.formatTimestamp(item.updatedAt))}</span>
                          </div>

                          <h3 class="card-title" style="margin-bottom: 0.35rem;">${escapeHtml(item.title)}</h3>
                          ${
                            item.taskTitle
                              ? `<p style="font-size: 0.8rem; color: var(--muted-blue-dark); font-weight: 600; margin-bottom: 0.45rem;">Activity: ${escapeHtml(item.taskTitle)}</p>`
                              : ''
                          }
                          <p style="font-size: 0.9rem; white-space: pre-wrap; color: var(--text-primary); margin-bottom: 0.65rem;">${escapeHtml(item.summaryNotes)}</p>
                          ${
                            item.submissionUrl
                              ? `<p style="font-size: 0.82rem; margin-bottom: 0.75rem; word-break: break-all;">
                                  <a href="${escapeHtml(item.submissionUrl)}" target="_blank" rel="noopener noreferrer">Open Attached Work Link ↗</a>
                                </p>`
                              : ''
                          }

                          ${
                            item.professorFeedback
                              ? `<div class="feedback-quote-box" style="margin-bottom: 0.85rem;">
                                  <div style="display: flex; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.35rem;">
                                    <span style="font-size: 0.78rem; font-weight: 700; color: var(--muted-blue-dark);">Professor Feedback</span>
                                    <span style="font-size: 0.74rem; color: var(--text-muted);">${item.reviewedAt ? escapeHtml(Progress.formatTimestamp(item.reviewedAt)) : ''}</span>
                                  </div>
                                  <p style="font-size: 0.88rem; white-space: pre-wrap; margin: 0; color: var(--text-primary);">${escapeHtml(item.professorFeedback)}</p>
                                </div>`
                              : `<div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.8rem;">Awaiting supervisor feedback.</div>`
                          }

                          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                            <button type="button" class="btn btn-secondary btn-sm" data-edit-submission="${escapeHtml(item.id)}">
                              ${item.status === 'Needs Improvement' ? 'Revise & Edit' : 'Edit Submission'}
                            </button>
                            <button type="button" class="btn btn-danger-soft btn-sm" data-delete-submission="${escapeHtml(item.id)}">Delete</button>
                          </div>
                        </article>
                      `
                    )
                    .join('')
                : `<div class="empty-state">No practical work submissions match your filter yet. Use the submission form to send completed work for professor review.</div>`
            }
          </div>
        </div>

        <aside class="sticky-panel">
          <div class="card card-blush">
            <div class="card-header" style="margin-bottom: 0.85rem;">
              <div>
                <span class="journal-hand-note">${editingItem ? 'revise work' : 'send for review'}</span>
                <h3 class="card-title" style="margin-top: 0.1rem;">${editingItem ? 'Edit Practical Submission' : 'Submit Practical Work'}</h3>
              </div>
            </div>

            <form id="submission-form">
              <input id="sub-id" type="hidden" value="${editingItem ? escapeHtml(editingItem.id) : ''}" />
              <div class="field-group">
                <label class="field-label" for="sub-week">Module Week</label>
                <select id="sub-week" class="select" style="width: 100%;">
                  ${modules
                    .map(
                      (m) => `<option value="${m.week}" ${formWeek === m.week ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="sub-task-id">Linked Practical Activity (Optional)</label>
                <select id="sub-task-id" class="select" style="width: 100%;">
                  <option value="">General Week ${formWeek} Practical Work</option>
                  ${(activeModule ? activeModule.tasks : [])
                    .map(
                      (t) =>
                        `<option value="${escapeHtml(t.id)}" ${editingItem && editingItem.taskId === t.id ? 'selected' : ''}>${escapeHtml(t.label)}</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="sub-type">Submission Type</label>
                <select id="sub-type" class="select" style="width: 100%;">
                  ${Progress.SUBMISSION_TYPES.map(
                    (tp) =>
                      `<option value="${escapeHtml(tp)}" ${(editingItem ? editingItem.submissionType : '') === tp ? 'selected' : ''}>${escapeHtml(tp)}</option>`
                  ).join('')}
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="sub-title">Submission Title</label>
                <input id="sub-title" class="input" type="text" required maxlength="180" placeholder="e.g., Week ${formWeek} Case Study Reflection" value="${editingItem ? escapeHtml(editingItem.title) : ''}" />
              </div>
              <div class="field-group">
                <label class="field-label" for="sub-url">Work Link (Optional, https://...)</label>
                <input id="sub-url" class="input" type="url" placeholder="https://docs.google.com/..." value="${editingItem ? escapeHtml(editingItem.submissionUrl || '') : ''}" />
              </div>
              <div class="field-group">
                <label class="field-label" for="sub-notes">Practical Summary / Written Response</label>
                <textarea id="sub-notes" class="textarea" required maxlength="3000" placeholder="Summarize what you did, key findings, or write your complete practical response...">${editingItem ? escapeHtml(editingItem.summaryNotes) : ''}</textarea>
              </div>
              ${
                editingItem && editingItem.status !== 'Submitted'
                  ? `<label class="check-item" style="margin-bottom: 0.9rem; padding: 0.7rem 0.85rem;">
                      <input id="sub-resubmit" type="checkbox" checked />
                      <span class="check-item-label" style="font-size: 0.84rem;">Mark status back to <strong>Submitted</strong> for professor re-review</span>
                    </label>`
                  : ''
              }
              <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                <button type="submit" class="btn btn-primary">${editingItem ? 'Save Submission Changes' : 'Submit for Review'}</button>
                ${editingItem ? `<button type="button" id="cancel-edit-submission" class="btn btn-secondary">Cancel</button>` : ''}
              </div>
            </form>
          </div>
        </aside>
      </div>
    `;
  }

  /**
   * 7. ACCOUNT, CLOUD CONNECTION & BACKUP SETTINGS VIEW (Role-Aware)
   */
  function renderSettings(ctx) {
    const { state, user, authConfig, role, supervision, studentState } = ctx;
    const isProfessor = role === Progress.ROLES.PROFESSOR;

    if (isProfessor) {
      return `
        <div class="grid-2">
          <div class="card card-cream">
            <span class="journal-hand-note">supervisor profile</span>
            <h2 class="serif-title" style="font-size: 1.45rem; margin-top: 0.1rem;">Reviewer Account</h2>
            <p class="card-subtitle" style="margin-bottom: 1rem;">Manage your reviewer display name. Student records remain strictly under the student's ownership.</p>

            <div class="callout callout-info" style="margin-bottom: 1rem;">
              <div>
                <strong>Role:</strong> Professor / Supervisor (Read-only student access + Submission Review &amp; Feedback)<br />
                <strong>Assigned Student:</strong> ${
                  supervision && studentState
                    ? `${escapeHtml(studentState.profile.displayName)} (Week ${studentState.profile.currentWeek})`
                    : 'Not linked yet in Supabase <code>supervisions</code> table'
                }
              </div>
            </div>

            <form id="profile-form">
              <div class="field-group">
                <label class="field-label" for="prof-name">Professor Display Name</label>
                <input id="prof-name" class="input" type="text" required value="${escapeHtml(state.profile.displayName)}" />
              </div>
              <button type="submit" class="btn btn-primary">Save Display Name</button>
            </form>
          </div>

          <div class="card">
            <span class="journal-hand-note">cloud session</span>
            <h2 class="serif-title" style="font-size: 1.45rem; margin-top: 0.1rem;">Supabase Cloud Sync &amp; Session</h2>
            <p class="card-subtitle" style="margin-bottom: 1rem;">
              ${user ? `Signed in as <strong>${escapeHtml(user.email)}</strong>.` : 'Not signed in.'}
            </p>
            <div style="display: flex; gap: 0.6rem; flex-wrap: wrap;">
              ${
                user
                  ? `<button type="button" id="prof-refresh-data-btn" class="btn btn-sage">Refresh Student Data</button>
                     <button type="button" id="settings-signout-btn" class="btn btn-danger-soft">Sign Out</button>`
                  : `<button type="button" id="settings-open-auth-btn" class="btn btn-primary">Sign In</button>`
              }
            </div>
          </div>
        </div>
      `;
    }
    return `
      <div class="grid-2">
        <!-- Learner Profile -->
        <div class="card card-cream">
          <span class="journal-hand-note">your study profile</span>
          <h2 class="serif-title" style="font-size: 1.45rem; margin-top: 0.1rem;">Learner Profile</h2>
          <p class="card-subtitle" style="margin-bottom: 1.05rem;">Personalise your learning dashboard and active week.</p>
          <form id="profile-form">
            <div class="field-group">
              <label class="field-label" for="prof-name">Your Display Name</label>
              <input id="prof-name" class="input" type="text" required value="${escapeHtml(state.profile.displayName)}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="prof-goal">Long-Term Psychology Goal</label>
              <textarea id="prof-goal" class="textarea" style="min-height: 92px;" required>${escapeHtml(state.profile.learningGoal)}</textarea>
            </div>
            <div class="field-group">
              <label class="field-label" for="prof-week">Current Active Week</label>
              <select id="prof-week" class="select" style="width: 100%;">
                ${Array.from({ length: 12 }, (_, i) => i + 1)
                  .map(
                    (w) =>
                      `<option value="${w}" ${state.profile.currentWeek === w ? 'selected' : ''}>Week ${w}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <button type="submit" class="btn btn-primary">Save Profile</button>
          </form>
        </div>

        <!-- Account & Cloud Sync -->
        <div class="card">
          <span class="journal-hand-note">cross-device journal</span>
          <h2 class="serif-title" style="font-size: 1.45rem; margin-top: 0.1rem;">Supabase Cloud Sync &amp; Account</h2>
          <p class="card-subtitle" style="margin-bottom: 1rem;">
            ${user ? `Signed in as <strong>${escapeHtml(user.email)}</strong>.` : 'Currently using Local Fallback Mode in this browser.'}
          </p>

          <div class="callout ${user ? 'callout-info' : 'callout-warm'}">
            <div>
              ${
                user
                  ? '<strong>Cloud persistence active.</strong> Every task, reflection, and evidence link syncs to your Supabase database protected by Row Level Security.'
                  : authConfig.configured
                  ? '<strong>Supabase connected!</strong> Sign in or create an account so your progress persists across logout/login and different devices.'
                  : '<strong>Not connected to Supabase yet.</strong> Paste your Supabase Project URL and public Anon Key below (or edit <code>js/config.js</code>) to enable cloud accounts.'
              }
            </div>
          </div>

          <div style="display: flex; gap: 0.6rem; flex-wrap: wrap; margin-bottom: 1.15rem;">
            ${
              user
                ? `<button type="button" id="settings-sync-now-btn" class="btn btn-sage">Push Local Backup to Cloud</button>
                   <button type="button" id="settings-signout-btn" class="btn btn-danger-soft">Sign Out</button>`
                : `<button type="button" id="settings-open-auth-btn" class="btn btn-primary">Sign In / Create Account</button>`
            }
          </div>

          <form id="supabase-config-form" style="border-top: 1px solid var(--border-subtle); padding-top: 1rem;">
            <div style="font-size: 0.82rem; font-weight: 700; margin-bottom: 0.65rem;">Supabase Public Connection (Safe Frontend Keys Only)</div>
            <div class="field-group">
              <label class="field-label" for="sb-url-input">Supabase Project URL</label>
              <input id="sb-url-input" class="input" type="url" placeholder="https://your-project-id.supabase.co" value="${escapeHtml(authConfig.url || '')}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="sb-anon-input">Supabase Public Anon Key</label>
              <input id="sb-anon-input" class="input" type="text" placeholder="${authConfig.hasAnonKey ? 'Public Anon Key saved — paste a new key to replace' : 'eyJhbGciOi...'}" value="" />
            </div>
            <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
              <button type="submit" class="btn btn-secondary btn-sm">Save Connection</button>
              <button type="button" id="sb-clear-btn" class="btn btn-danger-soft btn-sm">Clear Browser Keys</button>
            </div>
          </form>
        </div>

        <!-- Data Export & Import -->
        <div class="card card-blush" style="grid-column: 1 / -1;">
          <span class="journal-hand-note">portable archive</span>
          <h2 class="serif-title" style="font-size: 1.45rem; margin-top: 0.1rem;">Data Export &amp; Import</h2>
          <p class="card-subtitle" style="margin-bottom: 1.05rem;">
            Download a portable JSON backup of your 12-week progress, reflection journal, reading statuses, and evidence links—or restore from a previous backup file.
          </p>
          <div style="display: flex; gap: 0.75rem; flex-wrap: wrap; align-items: center;">
            <button type="button" id="export-json-btn" class="btn btn-sage">
              Download Progress Backup (.json)
            </button>
            <label class="btn btn-secondary" style="cursor: pointer;">
              Import Backup (.json)
              <input id="import-json-input" type="file" accept=".json,application/json" style="display: none;" />
            </label>
            <button type="button" id="reset-local-btn" class="btn btn-danger-soft" style="margin-left: auto;">
              Reset Progress
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Shared empty/unlinked state helper for Professor Reviewer views.
   */
  function renderProfessorGateCard(ctx) {
    const { user, supervision, studentState, migrationPending } = ctx;
    if (!user) {
      return `
        <div class="card card-cream">
          <h2 class="serif-title">Professor Sign-In Required</h2>
          <p class="card-subtitle">Sign in with your Supabase Professor account to inspect student progress and review practical submissions.</p>
          <button type="button" id="prof-signin-cta" class="btn btn-primary">Sign In</button>
        </div>
      `;
    }
    if (migrationPending) {
      return `
        <div class="card card-blush">
          <span class="journal-hand-note">database setup needed</span>
          <h2 class="serif-title">Apply Migration 005 in Supabase</h2>
          <p>The supervision &amp; review tables (<code>supervisions</code>, <code>practical_submissions</code>, <code>submission_reviews</code>) are not yet present in your Supabase project.</p>
          <p class="card-subtitle">Run <code>supabase/migrations/005_professor_review_system.sql</code> in Supabase SQL Editor, then refresh this page.</p>
        </div>
      `;
    }
    if (!supervision || !studentState) {
      return `
        <div class="card card-cream">
          <span class="journal-hand-note">supervision pairing</span>
          <h2 class="serif-title">No Student Assigned Yet</h2>
          <p>Your account has the <strong>Professor</strong> role, and it is ready to supervise one student once paired in <code>public.supervisions</code>.</p>
          <div class="callout callout-info" style="margin-bottom: 1rem;">
            <div>
              In your Supabase SQL Editor, insert one row into <code>public.supervisions</code> mapping your Professor UUID (<code>${escapeHtml(user.id)}</code>) to your Student's user UUID, then click Refresh below.
            </div>
          </div>
          <button type="button" id="prof-refresh-data-btn" class="btn btn-primary">Refresh Student Link</button>
        </div>
      `;
    }
    return '';
  }

  /**
   * PROFESSOR 1: REVIEWER OVERVIEW DASHBOARD
   */
  function renderProfOverview(ctx) {
    const gate = renderProfessorGateCard(ctx);
    if (gate) return gate;

    const { studentState, modules } = ctx;
    const overview = Progress.calculateProfessorOverview(studentState, modules);
    const { studentProfile, scorecard, submissionsSummary, commitmentsSummary, checkins } = overview;
    const pendingItems = submissionsSummary.items.filter(
      (s) => s.status === 'Submitted' || s.status === 'Under Review'
    );

    return `
      <section class="hero-banner has-doodle-corner">
        ${Doodles.botanicalCorner()}
        <div style="position: relative; z-index: 1; flex: 1;">
          <div class="hero-eyebrow">
            <span>Supervisor Review Workspace</span>
            <span>·</span>
            <span>Read-Only Monitoring + Written Feedback</span>
          </div>
          <h2 class="hero-title">${escapeHtml(studentProfile.displayName)}’s Learning Progress</h2>
          <p class="hero-desc">${escapeHtml(studentProfile.learningGoal)}</p>
          <div class="hero-actions">
            <button type="button" class="btn btn-primary btn-continue-hero" data-nav-jump="prof-submissions">
              Review Pending Submissions (${submissionsSummary.pendingReviewCount}) →
            </button>
            <button type="button" class="btn btn-secondary" data-nav-jump="prof-accountability">
              Accountability Reports
            </button>
            <button type="button" id="prof-refresh-data-btn" class="btn btn-sage">
              Refresh Live Data
            </button>
          </div>
        </div>
        <div class="progress-ring-card">
          <div class="progress-ring-wrap">
            <svg class="progress-ring-svg" viewBox="0 0 146 146">
              <circle class="progress-ring-track" cx="73" cy="73" r="58"></circle>
              <circle class="progress-ring-fill" cx="73" cy="73" r="58" stroke-dasharray="${2 * Math.PI * 58}" stroke-dashoffset="${2 * Math.PI * 58 - (scorecard.overallTaskPercentage / 100) * (2 * Math.PI * 58)}"></circle>
            </svg>
            <div class="progress-ring-center">
              <div class="progress-ring-pct">${scorecard.overallTaskPercentage}%</div>
              <div class="progress-ring-label">Overall</div>
            </div>
          </div>
          <div style="font-size: 0.78rem; color: var(--text-muted); font-weight: 600;">
            Active: Week ${scorecard.activeWeek}
          </div>
        </div>
      </section>

      <div class="grid-4" style="margin-bottom: 1.45rem;">
        <div class="card stat-card is-sage">
          <div class="stat-label">Tasks Completed</div>
          <div class="stat-value">${scorecard.completedTasks} / ${scorecard.totalTasks}</div>
          <div class="stat-foot">${scorecard.pendingTasks} remaining · ${scorecard.overdueCount} overdue</div>
        </div>
        <div class="card stat-card is-blush">
          <div class="stat-label">Pending Review</div>
          <div class="stat-value">${submissionsSummary.pendingReviewCount}</div>
          <div class="stat-foot">${submissionsSummary.submittedCount} Submitted · ${submissionsSummary.underReviewCount} Under Review</div>
        </div>
        <div class="card stat-card">
          <div class="stat-label">Reviewed Work</div>
          <div class="stat-value">${submissionsSummary.reviewedCount} / ${submissionsSummary.totalSubmissions}</div>
          <div class="stat-foot">${submissionsSummary.needsImprovementCount} marked Needs Improvement</div>
        </div>
        <div class="card stat-card is-sage">
          <div class="stat-label">Commitments &amp; Hours</div>
          <div class="stat-value">${scorecard.commitmentsAchieved} / ${scorecard.commitmentsSet}</div>
          <div class="stat-foot">${scorecard.totalLoggedHours} hrs logged · ${checkins.length} check-ins</div>
        </div>
      </div>

      <div class="dashboard-split">
        <div style="display: grid; gap: 1.35rem;">
          <div class="card card-cream">
            <div class="card-header">
              <div>
                <span class="journal-hand-note">action queue</span>
                <h3 class="card-title" style="margin-top: 0.1rem;">Practical Submissions Awaiting Review</h3>
                <p class="card-subtitle">Click Review to inspect full work, update status, and leave written feedback.</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="prof-submissions">View All (${submissionsSummary.totalSubmissions})</button>
            </div>
            ${
              pendingItems.length
                ? `<div style="display: grid; gap: 0.75rem;">
                    ${pendingItems
                      .slice(0, 5)
                      .map(
                        (item) => `
                          <div class="entry-item">
                            <div class="entry-header">
                              <div style="display: flex; gap: 0.4rem; flex-wrap: wrap; align-items: center;">
                                <span class="badge badge-blue">Week ${item.weekNumber}</span>
                                <span class="badge badge-neutral">${escapeHtml(item.submissionType)}</span>
                                ${submissionStatusBadge(item.status)}
                              </div>
                              <span style="font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(Progress.formatTimestamp(item.updatedAt))}</span>
                            </div>
                            <strong style="font-size: 0.94rem;">${escapeHtml(item.title)}</strong>
                            <p style="font-size: 0.84rem; margin: 0;">${escapeHtml(item.summaryNotes.slice(0, 180))}${item.summaryNotes.length > 180 ? '...' : ''}</p>
                            <div>
                              <button type="button" class="btn btn-primary btn-sm" data-prof-open-submission="${escapeHtml(item.id)}">Review &amp; Give Feedback</button>
                            </div>
                          </div>
                        `
                      )
                      .join('')}
                  </div>`
                : `<div class="empty-state">No submissions waiting in the review queue right now.</div>`
            }
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Recent Daily Check-in History</h3>
                <p class="card-subtitle">Student’s latest study logs and challenges.</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="prof-activity">All Check-ins →</button>
            </div>
            ${
              checkins.length
                ? `<div style="display: grid; gap: 0.65rem;">
                    ${checkins
                      .slice(0, 5)
                      .map(
                        (c) => `
                          <div class="entry-item">
                            <div class="entry-header">
                              <strong>${escapeHtml(c.learningTopic)}</strong>
                              <span class="badge badge-sage">${escapeHtml(c.checkinDate)} · ${c.durationMinutes} min</span>
                            </div>
                            <div style="font-size: 0.85rem;">${escapeHtml(c.whatLearned)}</div>
                            ${c.challenges ? `<div style="font-size: 0.8rem; color: var(--terracotta-dark);">Challenge: ${escapeHtml(c.challenges)}</div>` : ''}
                          </div>
                        `
                      )
                      .join('')}
                  </div>`
                : `<div class="empty-state">No daily check-ins recorded by student yet.</div>`
            }
          </div>
        </div>

        <div style="display: grid; gap: 1.35rem;">
          <div class="card">
            <div class="card-header">
              <div>
                <span class="journal-hand-note">weekly pace</span>
                <h3 class="card-title" style="margin-top: 0.1rem;">Weekly Commitment Completion</h3>
                <p class="card-subtitle">${commitmentsSummary.achievedCount} achieved · ${commitmentsSummary.onTrackCount} on track · ${commitmentsSummary.attentionCount} need attention</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-nav-jump="prof-accountability">Details →</button>
            </div>
            ${
              commitmentsSummary.currentCommitment && commitmentsSummary.currentCommitment.hasCommitment
                ? (() => {
                    const cur = commitmentsSummary.currentCommitment;
                    return `
                      <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; margin-bottom: 0.55rem;">
                        <strong>Week ${cur.weekNumber}: ${escapeHtml(cur.focusSkill)}</strong>
                        ${commitmentStatusBadge(cur)}
                      </div>
                      <div class="progress-bar-track" style="margin-bottom: 0.65rem;">
                        <div class="progress-bar-fill ${cur.achievementPercentage >= 100 ? 'is-complete' : ''}" style="width: ${Math.min(100, cur.achievementPercentage)}%"></div>
                      </div>
                      <div style="font-size: 0.82rem; color: var(--text-secondary);">
                        Hours: <strong>${cur.actualHours} / ${cur.targetHours} hrs</strong> · Tasks: <strong>${cur.completedTasks} / ${cur.targetTasks}</strong> (${cur.achievementPercentage}%)
                      </div>
                    `;
                  })()
                : `<p style="font-size: 0.86rem; color: var(--text-muted); margin: 0;">Student has not set a commitment target for Week ${scorecard.activeWeek} yet.</p>`
            }
          </div>

          <div class="card card-cream">
            <div class="card-header">
              <div>
                <h3 class="card-title">Recent Feedback History</h3>
                <p class="card-subtitle">${submissionsSummary.feedbackHistory.length} review updates logged</p>
              </div>
            </div>
            ${
              submissionsSummary.feedbackHistory.length
                ? `<div style="display: grid; gap: 0.6rem;">
                    ${submissionsSummary.feedbackHistory
                      .slice(0, 5)
                      .map(
                        (fb) => `
                          <div class="entry-item">
                            <div class="entry-header">
                              <strong style="font-size: 0.84rem;">${escapeHtml(fb.submissionTitle)}</strong>
                              ${submissionStatusBadge(fb.status)}
                            </div>
                            ${fb.feedback ? `<p style="font-size: 0.82rem; margin: 0;">${escapeHtml(fb.feedback)}</p>` : ''}
                            <span style="font-size: 0.72rem; color: var(--text-muted);">Week ${fb.weekNumber} · ${fb.reviewedAt ? escapeHtml(Progress.formatTimestamp(fb.reviewedAt)) : 'Recorded'}</span>
                          </div>
                        `
                      )
                      .join('')}
                  </div>`
                : `<div class="empty-state">No professor feedback written yet.</div>`
            }
          </div>
        </div>
      </div>
    `;
  }

  /**
   * PROFESSOR 2: PRACTICAL SUBMISSIONS & WRITTEN FEEDBACK QUEUE
   */
  function renderProfSubmissions(ctx) {
    const gate = renderProfessorGateCard(ctx);
    if (gate) return gate;

    const { studentState, modules, filters } = ctx;
    const summary = Progress.calculatePracticalSubmissionsSummary(studentState, modules);
    const query = (filters.profSubQuery || '').trim().toLowerCase();
    const weekFilter = filters.profSubWeek || 'all';
    const statusFilter = filters.profSubStatus || 'all';

    const filtered = summary.items.filter((item) => {
      if (weekFilter !== 'all' && String(item.weekNumber) !== String(weekFilter)) return false;
      if (statusFilter === 'pending') {
        if (item.status !== 'Submitted' && item.status !== 'Under Review') return false;
      } else if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      return `${item.title} ${item.submissionType} ${item.summaryNotes} ${item.professorFeedback}`
        .toLowerCase()
        .includes(query);
    });

    const selectedId = filters.profSelectedSubmissionId || (filtered[0] ? filtered[0].id : null);
    const selectedItem = summary.items.find((i) => i.id === selectedId) || null;

    return `
      <div class="callout callout-info" style="margin-bottom: 1.25rem;">
        <div>
          <strong>Professor Review Desk:</strong> Student work fields are strictly read-only. You can update the review status (<code>Submitted</code>, <code>Under Review</code>, <code>Reviewed</code>, <code>Needs Improvement</code>) and write feedback for the student.
        </div>
      </div>

      <div class="grid-4" style="margin-bottom: 1.3rem;">
        <div class="card stat-card"><div class="stat-label">All Submissions</div><div class="stat-value">${summary.totalSubmissions}</div></div>
        <div class="card stat-card is-blush"><div class="stat-label">Pending Review</div><div class="stat-value">${summary.pendingReviewCount}</div></div>
        <div class="card stat-card is-sage"><div class="stat-label">Reviewed</div><div class="stat-value">${summary.reviewedCount}</div></div>
        <div class="card stat-card"><div class="stat-label">Needs Improvement</div><div class="stat-value">${summary.needsImprovementCount}</div></div>
      </div>

      <div class="dashboard-split">
        <div>
          <div class="card card-cream" style="margin-bottom: 1.15rem;">
            <div class="toolbar" style="margin-bottom: 0;">
              <div class="search-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <input id="prof-sub-search" class="input" type="search" placeholder="Search practical submissions..." value="${escapeHtml(filters.profSubQuery || '')}" />
              </div>
              <select id="prof-sub-status-filter" class="select">
                <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
                <option value="pending" ${statusFilter === 'pending' ? 'selected' : ''}>Pending Review Queue</option>
                ${Progress.SUBMISSION_STATUSES.map(
                  (st) => `<option value="${escapeHtml(st)}" ${statusFilter === st ? 'selected' : ''}>${escapeHtml(st)}</option>`
                ).join('')}
              </select>
              <select id="prof-sub-week-filter" class="select">
                <option value="all" ${weekFilter === 'all' ? 'selected' : ''}>All Weeks</option>
                ${modules
                  .map(
                    (m) =>
                      `<option value="${m.week}" ${String(weekFilter) === String(m.week) ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>

          <div style="display: grid; gap: 0.95rem; margin-bottom: 1.5rem;">
            ${
              filtered.length
                ? filtered
                    .map(
                      (item) => `
                        <article class="card card-interactive ${selectedItem && selectedItem.id === item.id ? 'card-blush' : ''}">
                          <div class="entry-header" style="margin-bottom: 0.5rem;">
                            <div style="display: flex; gap: 0.45rem; flex-wrap: wrap; align-items: center;">
                              <span class="badge badge-blue">Week ${item.weekNumber}: ${escapeHtml(item.weekTitle)}</span>
                              <span class="badge badge-neutral">${escapeHtml(item.submissionType)}</span>
                              ${submissionStatusBadge(item.status)}
                            </div>
                            <span style="font-size: 0.76rem; color: var(--text-muted);">${escapeHtml(Progress.formatTimestamp(item.updatedAt))}</span>
                          </div>
                          <h3 class="card-title" style="margin-bottom: 0.3rem;">${escapeHtml(item.title)}</h3>
                          ${item.taskTitle ? `<p style="font-size: 0.8rem; font-weight: 600; color: var(--muted-blue-dark); margin-bottom: 0.4rem;">Activity: ${escapeHtml(item.taskTitle)}</p>` : ''}
                          <p style="font-size: 0.88rem; white-space: pre-wrap; margin-bottom: 0.65rem;">${escapeHtml(item.summaryNotes)}</p>
                          ${
                            item.submissionUrl
                              ? `<p style="font-size: 0.82rem; word-break: break-all; margin-bottom: 0.65rem;">
                                  <a href="${escapeHtml(item.submissionUrl)}" target="_blank" rel="noopener noreferrer">Open Student Work Link ↗</a>
                                </p>`
                              : ''
                          }
                          ${
                            item.professorFeedback
                              ? `<div class="feedback-quote-box" style="margin-bottom: 0.75rem;">
                                  <strong style="font-size: 0.78rem; color: var(--muted-blue-dark);">Saved Feedback:</strong>
                                  <p style="font-size: 0.84rem; margin: 0.2rem 0 0; white-space: pre-wrap;">${escapeHtml(item.professorFeedback)}</p>
                                </div>`
                              : ''
                          }
                          <button type="button" class="btn btn-primary btn-sm" data-prof-select-submission="${escapeHtml(item.id)}">
                            ${selectedItem && selectedItem.id === item.id ? 'Selected in Review Panel' : 'Open in Review Panel'}
                          </button>
                        </article>
                      `
                    )
                    .join('')
                : `<div class="empty-state">No practical work submissions match your filter.</div>`
            }
          </div>

          <!-- Feedback History Log -->
          <div class="card">
            <h3 class="card-title" style="margin-bottom: 0.35rem;">Professor Feedback History</h3>
            <p class="card-subtitle" style="margin-bottom: 0.9rem;">Chronological audit trail of status decisions and written feedback.</p>
            ${
              summary.feedbackHistory.length
                ? `<div style="display: grid; gap: 0.65rem;">
                    ${summary.feedbackHistory
                      .map(
                        (fb) => `
                          <div class="entry-item">
                            <div class="entry-header">
                              <strong>Week ${fb.weekNumber} · ${escapeHtml(fb.submissionTitle)}</strong>
                              ${submissionStatusBadge(fb.status)}
                            </div>
                            ${fb.feedback ? `<div style="font-size: 0.86rem; white-space: pre-wrap;">${escapeHtml(fb.feedback)}</div>` : ''}
                            <div style="font-size: 0.74rem; color: var(--text-muted);">${fb.reviewedAt ? escapeHtml(Progress.formatTimestamp(fb.reviewedAt)) : 'Timestamp recorded on save'}</div>
                          </div>
                        `
                      )
                      .join('')}
                  </div>`
                : `<div class="empty-state">No feedback entries recorded yet.</div>`
            }
          </div>
        </div>

        <aside class="sticky-panel">
          <div class="card card-cream">
            ${
              selectedItem
                ? `
                  <span class="journal-hand-note">supervisor evaluation</span>
                  <h3 class="card-title" style="margin-top: 0.1rem;">Review: ${escapeHtml(selectedItem.title)}</h3>
                  <p class="card-subtitle" style="margin-bottom: 0.9rem;">Week ${selectedItem.weekNumber} · ${escapeHtml(selectedItem.submissionType)}</p>

                  <form id="prof-review-form">
                    <input id="prof-rev-submission-id" type="hidden" value="${escapeHtml(selectedItem.id)}" />
                    <div class="field-group">
                      <label class="field-label" for="prof-rev-status">Review Status</label>
                      <select id="prof-rev-status" class="select" style="width: 100%;">
                        ${Progress.SUBMISSION_STATUSES.map(
                          (st) => `<option value="${escapeHtml(st)}" ${selectedItem.status === st ? 'selected' : ''}>${escapeHtml(st)}</option>`
                        ).join('')}
                      </select>
                    </div>
                    <div class="field-group">
                      <label class="field-label" for="prof-rev-feedback">Written Feedback for Student</label>
                      <textarea id="prof-rev-feedback" class="textarea" maxlength="2000" placeholder="Write constructive feedback on strengths, conceptual accuracy, research depth, and next improvements...">${escapeHtml(selectedItem.professorFeedback || '')}</textarea>
                    </div>
                    <button type="submit" class="btn btn-primary" style="width: 100%;">Save Status &amp; Feedback</button>
                  </form>
                `
                : `<div class="empty-state">Select a submission from the list to inspect and review it.</div>`
            }
          </div>
        </aside>
      </div>
    `;
  }

  /**
   * PROFESSOR 3: COMMITMENTS, SCORECARD & WEEKLY ACCOUNTABILITY REVIEWS (READ-ONLY)
   */
  function renderProfAccountability(ctx) {
    const gate = renderProfessorGateCard(ctx);
    if (gate) return gate;

    const { studentState, modules } = ctx;
    const overview = Progress.calculateProfessorOverview(studentState, modules);
    const { scorecard, commitmentsSummary, weeklyReviewsList } = overview;

    const maxChartHours = Math.max(
      1,
      ...scorecard.weeklySummaries.map((w) => Math.max(w.loggedHours || 0, w.targetHours || 0))
    );
    const barGap = 44;
    const chartLeft = 40;
    const chartHeight = 145;
    const chartBottom = 175;
    const svgWidth = chartLeft + scorecard.weeklySummaries.length * barGap + 24;

    return `
      <div class="callout callout-info" style="margin-bottom: 1.25rem;">
        <div>
          <strong>Read-Only Accountability View:</strong> Displaying real student task completion, logged hours, weekly commitments, and end-of-week self-reviews.
        </div>
      </div>

      <div class="grid-4" style="margin-bottom: 1.35rem;">
        <div class="card stat-card is-sage"><div class="stat-label">Tasks Done</div><div class="stat-value">${scorecard.completedTasks} / ${scorecard.totalTasks}</div></div>
        <div class="card stat-card"><div class="stat-label">Commitments Achieved</div><div class="stat-value">${commitmentsSummary.achievedCount} / ${commitmentsSummary.totalCommitments}</div></div>
        <div class="card stat-card is-blush"><div class="stat-label">Weekly Reviews Filled</div><div class="stat-value">${weeklyReviewsList.length} / 12</div></div>
        <div class="card stat-card"><div class="stat-label">Logged Study Hours</div><div class="stat-value">${scorecard.totalLoggedHours} hrs</div></div>
      </div>

      <div class="card" style="margin-bottom: 1.35rem;">
        <div class="card-header">
          <div>
            <h3 class="card-title">Weekly Learning Hours &amp; Targets Trend (Weeks 1–12)</h3>
            <p class="card-subtitle">Sage = actual logged hours · Dotted/dashed outline = commitment hours target.</p>
          </div>
        </div>
        <div class="scorecard-chart-wrap">
          <svg class="scorecard-svg-chart" viewBox="0 0 ${svgWidth} 210" role="img" aria-label="Student 12-week logged hours versus commitment target">
            ${scorecard.weeklySummaries
              .map((w, idx) => {
                const x = chartLeft + idx * barGap;
                const actualH = Math.round(((w.loggedHours || 0) / maxChartHours) * chartHeight);
                const targetH = w.targetHours ? Math.round((w.targetHours / maxChartHours) * chartHeight) : 0;
                return `
                  <g>
                    ${
                      w.targetHours
                        ? `<rect x="${x}" y="${chartBottom - targetH}" width="24" height="${Math.max(2, targetH)}" rx="4" fill="none" stroke="#8FA89B" stroke-width="1.5" stroke-dasharray="3 2"></rect>`
                        : ''
                    }
                    <rect x="${x + 3}" y="${chartBottom - actualH}" width="18" height="${Math.max(2, actualH)}" rx="4" fill="${w.isActiveWeek ? '#527F78' : '#6F9584'}"></rect>
                    <text x="${x + 12}" y="195" text-anchor="middle" font-size="11" fill="#5D6B65">W${w.week}</text>
                    <text x="${x + 12}" y="${chartBottom - Math.max(actualH, targetH) - 6}" text-anchor="middle" font-size="10" fill="#2A3531">${w.loggedHours}h</text>
                  </g>
                `;
              })
              .join('')}
          </svg>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom: 1.35rem;">
        <div class="card card-cream">
          <h3 class="card-title" style="margin-bottom: 0.75rem;">Weekly Commitments Breakdown</h3>
          <div class="weekly-summary-list">
            ${commitmentsSummary.perWeek
              .map(
                (c) => `
                  <div class="weekly-summary-row ${c.weekNumber === scorecard.activeWeek ? 'is-active' : ''}">
                    <div>
                      <strong>Week ${c.weekNumber}: ${escapeHtml(c.weekTitle)}</strong>
                      <div style="font-size: 0.78rem; color: var(--text-muted);">${c.hasCommitment ? escapeHtml(c.focusSkill) : 'No commitment set'}</div>
                    </div>
                    <div style="font-size: 0.82rem;">Hours: <strong>${c.hasCommitment ? `${c.actualHours}/${c.targetHours}` : '—'}</strong></div>
                    <div style="font-size: 0.82rem;">Tasks: <strong>${c.hasCommitment ? `${c.completedTasks}/${c.targetTasks}` : '—'}</strong></div>
                    <div>${commitmentStatusBadge(c)}</div>
                  </div>
                `
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          <h3 class="card-title" style="margin-bottom: 0.75rem;">Weekly Accountability Reviews (Student Reports)</h3>
          ${
            weeklyReviewsList.length
              ? `<div style="display: grid; gap: 0.9rem;">
                  ${weeklyReviewsList
                    .map(
                      (rev) => `
                        <article class="entry-item">
                          <div class="entry-header">
                            <strong>Week ${rev.weekNumber} Review</strong>
                            ${rev.summary ? `<span class="badge badge-sage">${rev.summary.completedTasks}/${rev.summary.totalTasks} tasks · ${rev.summary.loggedHours}h</span>` : ''}
                          </div>
                          ${rev.achievedGoals ? `<div style="font-size: 0.83rem;"><strong>Achieved:</strong> ${escapeHtml(rev.achievedGoals)}</div>` : ''}
                          ${rev.incompleteTasks ? `<div style="font-size: 0.83rem;"><strong>Incomplete:</strong> ${escapeHtml(rev.incompleteTasks)}</div>` : ''}
                          ${rev.challenges ? `<div style="font-size: 0.83rem;"><strong>Challenges:</strong> ${escapeHtml(rev.challenges)}</div>` : ''}
                          ${rev.skillsDeveloped ? `<div style="font-size: 0.83rem;"><strong>Skills Developed:</strong> ${escapeHtml(rev.skillsDeveloped)}</div>` : ''}
                          ${rev.improvements ? `<div style="font-size: 0.83rem;"><strong>Improvements:</strong> ${escapeHtml(rev.improvements)}</div>` : ''}
                          ${rev.nextWeekCommitment ? `<div style="font-size: 0.83rem; color: var(--muted-blue-dark);"><strong>Next Week Commitment:</strong> ${escapeHtml(rev.nextWeekCommitment)}</div>` : ''}
                        </article>
                      `
                    )
                    .join('')}
                </div>`
              : `<div class="empty-state">Student has not saved any Weekly Accountability Reviews yet.</div>`
          }
        </div>
      </div>
    `;
  }

  /**
   * PROFESSOR 4: STUDENT CHECK-INS, MODULE PROGRESS & REFLECTION JOURNAL (READ-ONLY)
   */
  function renderProfActivity(ctx) {
    const gate = renderProfessorGateCard(ctx);
    if (gate) return gate;

    const { studentState, modules, filters } = ctx;
    const overview = Progress.calculateProfessorOverview(studentState, modules);
    const weekFilter = filters.profActivityWeek || 'all';

    const checkins = overview.checkins.filter(
      (c) => weekFilter === 'all' || String(c.weekNumber) === String(weekFilter)
    );
    const reflections = overview.reflections.filter(
      (r) => weekFilter === 'all' || String(r.weekNumber) === String(weekFilter)
    );
    const evidence = overview.evidence.filter(
      (e) => weekFilter === 'all' || String(e.weekNumber) === String(weekFilter)
    );

    return `
      <div class="callout callout-info" style="margin-bottom: 1.25rem;">
        <div>
          <strong>Read-Only Learning Activity &amp; Reflections:</strong> Student journals, daily check-ins, completed activities, and evidence links cannot be altered by reviewers.
        </div>
      </div>

      <div class="card card-cream" style="margin-bottom: 1.35rem;">
        <div class="card-header" style="margin-bottom: 0;">
          <div>
            <h2 class="serif-title" style="font-size: 1.5rem; margin: 0;">Student Check-ins, Reflections &amp; Module Activity</h2>
            <p class="card-subtitle">${overview.checkins.length} check-ins · ${overview.reflections.length} reflections · ${overview.evidence.length} evidence items</p>
          </div>
          <select id="prof-activity-week-filter" class="select" aria-label="Filter student activity by week">
            <option value="all" ${weekFilter === 'all' ? 'selected' : ''}>All 12 Weeks</option>
            ${modules
              .map(
                (m) => `<option value="${m.week}" ${String(weekFilter) === String(m.week) ? 'selected' : ''}>Week ${m.week}: ${escapeHtml(m.title)}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom: 1.35rem;">
        <div class="card">
          <h3 class="card-title" style="margin-bottom: 0.75rem;">Daily Check-in Logs (${checkins.length})</h3>
          ${
            checkins.length
              ? `<div style="display: grid; gap: 0.75rem;">
                  ${checkins
                    .map(
                      (c) => `
                        <article class="entry-item">
                          <div class="entry-header">
                            <strong>${escapeHtml(c.learningTopic)}</strong>
                            <span class="badge badge-sage">${escapeHtml(c.checkinDate)} · ${c.durationMinutes} min</span>
                          </div>
                          ${c.tasksWorked ? `<div style="font-size: 0.8rem; color: var(--muted-blue-dark);">Tasks: ${escapeHtml(c.tasksWorked)}</div>` : ''}
                          <div style="font-size: 0.86rem;"><strong>Learned:</strong> ${escapeHtml(c.whatLearned)}</div>
                          ${c.challenges ? `<div style="font-size: 0.82rem; color: var(--terracotta-dark);"><strong>Challenges:</strong> ${escapeHtml(c.challenges)}</div>` : ''}
                          ${c.nextAction ? `<div style="font-size: 0.82rem;"><strong>Next Action:</strong> ${escapeHtml(c.nextAction)}</div>` : ''}
                        </article>
                      `
                    )
                    .join('')}
                </div>`
              : `<div class="empty-state">No daily check-ins for the selected filter.</div>`
          }
        </div>

        <div class="card card-cream">
          <h3 class="card-title" style="margin-bottom: 0.75rem;">Personal Reflection Journal (${reflections.length})</h3>
          ${
            reflections.length
              ? `<div style="display: grid; gap: 0.75rem;">
                  ${reflections
                    .map(
                      (r) => `
                        <article class="entry-item journal-entry-card">
                          <div class="entry-header">
                            <span class="badge badge-blush">${r.weekNumber ? `Week ${r.weekNumber}` : 'General'} · ${escapeHtml(r.moodTag)}</span>
                            <span style="font-size: 0.74rem; color: var(--text-muted);">${escapeHtml(Progress.formatTimestamp(r.updatedAt))}</span>
                          </div>
                          ${r.promptQuestion ? `<div style="font-size: 0.8rem; font-weight: 600; color: var(--muted-blue-dark);">${escapeHtml(r.promptQuestion)}</div>` : ''}
                          <p style="font-size: 0.87rem; white-space: pre-wrap; margin: 0;">${escapeHtml(r.content)}</p>
                        </article>
                      `
                    )
                    .join('')}
                </div>`
              : `<div class="empty-state">No journal reflections for the selected filter.</div>`
          }
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom: 0.75rem;">Module Completion Breakdown</h3>
          <div style="display: grid; gap: 0.65rem;">
            ${overview.overallStats.weekStats
              .filter((w) => weekFilter === 'all' || String(w.week) === String(weekFilter))
              .map(
                (w) => `
                  <div class="entry-item">
                    <div class="entry-header">
                      <strong>Week ${w.week}: ${escapeHtml(w.title)}</strong>
                      ${statusBadge(w.status)}
                    </div>
                    <div class="progress-bar-track is-sm">
                      <div class="progress-bar-fill ${w.isCompleted ? 'is-complete' : ''}" style="width: ${w.percentage}%"></div>
                    </div>
                    <div style="font-size: 0.78rem; color: var(--text-muted);">${w.completedCount} of ${w.totalTasks} practical &amp; study tasks completed (${w.percentage}%)</div>
                  </div>
                `
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          <h3 class="card-title" style="margin-bottom: 0.75rem;">Evidence Vault Links (${evidence.length})</h3>
          ${
            evidence.length
              ? `<div style="display: grid; gap: 0.65rem;">
                  ${evidence
                    .map(
                      (e) => `
                        <div class="entry-item">
                          <div class="entry-header">
                            <a href="${escapeHtml(e.url)}" target="_blank" rel="noopener noreferrer" style="font-weight: 700;">${escapeHtml(e.title)} ↗</a>
                            <span class="badge badge-blue">Week ${e.weekNumber}</span>
                          </div>
                          <span class="badge badge-neutral" style="align-self: flex-start;">${escapeHtml(e.category)}</span>
                          ${e.notes ? `<p style="font-size: 0.82rem; margin: 0;">${escapeHtml(e.notes)}</p>` : ''}
                        </div>
                      `
                    )
                    .join('')}
                </div>`
              : `<div class="empty-state">No evidence items for the selected filter.</div>`
          }
        </div>
      </div>
    `;
  }

  SkillTrack.Renderers = {
    escapeHtml,
    renderDashboard,
    renderCurriculum,
    renderModuleDetail,
    renderCommitments,
    renderAccountability,
    renderCheckins,
    renderReviews,
    renderJournal,
    renderLibrary,
    renderEvidence,
    renderSubmissions,
    renderSettings,
    renderProfOverview,
    renderProfSubmissions,
    renderProfAccountability,
    renderProfActivity
  };
})(window);
