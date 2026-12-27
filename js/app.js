import { Store } from './store.js';
import { renderAgent, renderConfig, renderSaved, renderToday } from './ui.js';

const store = new Store();
const contentEl = document.getElementById('app-content');
const toastRegion = document.getElementById('toast-region');
const themeMeta = document.getElementById('theme-color-meta');
const progressBar = document.getElementById('reading-progress');
const progressFill = document.getElementById('reading-progress-fill');

let lastStreamKey = '';
let activeStoryIndex = -1;

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function updateReadingProgress() {
  if (!progressBar || !progressFill) return;
  if (store.state.route !== 'today') {
    progressBar.classList.remove('is-visible');
    progressFill.style.transform = 'scaleX(0)';
    return;
  }
  const doc = document.documentElement;
  const maxScroll = doc.scrollHeight - window.innerHeight;
  if (maxScroll <= 40) {
    progressBar.classList.remove('is-visible');
    progressFill.style.transform = 'scaleX(0)';
    return;
  }
  const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
  progressBar.classList.add('is-visible');
  progressFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
}

function toast(message, kind = 'default') {
  const el = document.createElement('div');
  el.className = `toast ${kind === 'ok' ? 'is-ok' : kind === 'err' ? 'is-err' : ''}`;
  el.textContent = message;
  toastRegion.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, 2600);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  if (themeMeta) {
    themeMeta.setAttribute('content', theme === 'light' ? '#F6F3EC' : '#111110');
  }
}

function updateNavAndBadges() {
  const { state } = store;

  document.querySelectorAll('[data-nav]').forEach((el) => {
    if (el.classList.contains('nav-item') || el.classList.contains('bottom-nav-item')) {
      el.classList.toggle('is-active', el.dataset.nav === state.route);
    }
  });

  const issue = store.getCurrentIssue();

  // Top colophon date (broadsheet utility strip)
  const colophonDate = document.getElementById('colophon-date');
  if (colophonDate) {
    if (issue?.date) {
      try {
        const d = new Date(`${issue.date}T12:00:00Z`);
        colophonDate.textContent = new Intl.DateTimeFormat('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
        })
          .format(d)
          .toUpperCase();
      } catch {
        colophonDate.textContent = issue.date;
      }
    } else {
      colophonDate.textContent = 'PERSONAL DISPATCH';
    }
  }

  // Unread badge
  const unreadCount = issue
    ? (issue.stories || []).filter((s) => !state.readIds.has(s.id)).length
    : 0;
  const unreadBadge = document.getElementById('badge-unread');
  if (unreadBadge) {
    unreadBadge.textContent = String(unreadCount);
    unreadBadge.hidden = unreadCount === 0;
  }

  // Saved badge
  const savedCount = Object.keys(state.bookmarks).length;
  const savedBadge = document.getElementById('badge-saved');
  if (savedBadge) {
    savedBadge.textContent = String(savedCount);
    savedBadge.hidden = savedCount === 0;
  }

  // Agent replies count
  const repliesCount = state.remoteReplies.length;
  const agentBadge = document.getElementById('badge-agent');
  if (agentBadge) {
    agentBadge.textContent = String(repliesCount);
    agentBadge.hidden = repliesCount === 0;
  }

  // Sync status pills (desktop & mobile)
  const pending = store.getPendingCount();
  const configured = store.isSyncConfigured();
  let pillState = 'local';
  let desktopLabel = 'Local only';
  let mobileLabel = 'Local';

  if (state.syncStatus.state === 'syncing') {
    pillState = 'syncing';
    desktopLabel = 'Syncing…';
    mobileLabel = 'Syncing';
  } else if (state.syncStatus.state === 'error') {
    pillState = 'error';
    desktopLabel = 'Sync error';
    mobileLabel = 'Error';
  } else if (configured && pending > 0) {
    pillState = 'pending';
    desktopLabel = `${pending} unsynced`;
    mobileLabel = `${pending} pending`;
  } else if (configured) {
    pillState = 'synced';
    desktopLabel = 'Synced';
    mobileLabel = 'Synced';
  } else if (pending > 0) {
    pillState = 'pending';
    desktopLabel = `${pending} local`;
    mobileLabel = `${pending} local`;
  }

  const desktopPill = document.getElementById('desktop-sync-btn');
  const mobilePill = document.getElementById('mobile-sync-btn');
  if (desktopPill) {
    desktopPill.dataset.state = pillState;
    desktopPill.querySelector('.sync-label').textContent = desktopLabel;
  }
  if (mobilePill) {
    mobilePill.dataset.state = pillState;
    mobilePill.querySelector('.sync-label').textContent = mobileLabel;
  }
}

function render() {
  const { state } = store;
  applyTheme(state.theme);
  updateNavAndBadges();

  if (state.loading) return;

  // Preserve search focus if typing in saved search
  const activeId = document.activeElement?.id;
  const selStart = document.activeElement?.selectionStart;

  contentEl.dataset.route = state.route;

  if (state.route === 'today') {
    contentEl.innerHTML = renderToday(store);
  } else if (state.route === 'saved') {
    contentEl.innerHTML = renderSaved(store);
  } else if (state.route === 'agent') {
    contentEl.innerHTML = renderAgent(store);
  } else if (state.route === 'config') {
    contentEl.innerHTML = renderConfig(store);
  }

  // Trigger subtle staggered entrance only on view / edition / filter transitions
  const issue = store.getCurrentIssue();
  const streamKey = `${state.route}:${issue?.date || ''}:${state.selectedTopic}:${state.unreadOnly}`;
  if (streamKey !== lastStreamKey) {
    lastStreamKey = streamKey;
    activeStoryIndex = -1;
    const stream = contentEl.querySelector('.story-stream');
    if (stream) stream.classList.add('is-entering');
  }

  requestAnimationFrame(updateReadingProgress);

  if (activeId === 'saved-search-input') {
    const input = document.getElementById('saved-search-input');
    if (input) {
      input.focus();
      if (typeof selStart === 'number') input.setSelectionRange(selStart, selStart);
    }
  }
}

function getStoryById(storyId) {
  const issue = store.getCurrentIssue();
  if (!issue) return null;
  return (issue.stories || []).find((s) => s.id === storyId) || null;
}

function routeFromHash() {
  const hash = (window.location.hash || '#today').replace('#', '').toLowerCase();
  return ['today', 'saved', 'agent', 'config'].includes(hash) ? hash : 'today';
}

function navigate(route) {
  if (window.location.hash !== `#${route}`) {
    window.location.hash = `#${route}`;
  }
  store.setRoute(route);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* ==========================================================================
   Global Event Wiring
   ========================================================================== */

document.addEventListener('click', async (e) => {
  const navBtn = e.target.closest('[data-nav]');
  if (navBtn) {
    e.preventDefault();
    navigate(navBtn.dataset.nav);
    return;
  }

  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;

  const { action } = actionEl.dataset;
  const issue = store.getCurrentIssue();

  if (action === 'dismiss-sample') {
    store.dismissSampleBanner();
  } else if (action === 'filter-topic') {
    store.setFilter({ topic: actionEl.dataset.topic });
  } else if (action === 'toggle-unread') {
    store.setFilter({ unreadOnly: !store.state.unreadOnly });
  } else if (action === 'toggle-all-bullets') {
    if (!issue) return;
    const ids = (issue.stories || []).map((s) => s.id);
    store.toggleAllBullets(ids);
  } else if (action === 'toggle-bullets') {
    store.toggleBullets(actionEl.dataset.storyId);
  } else if (action === 'toggle-read') {
    const id = actionEl.dataset.storyId;
    store.markRead(id, !store.state.readIds.has(id));
  } else if (action === 'open-story') {
    store.markRead(actionEl.dataset.storyId, true);
  } else if (action === 'toggle-bookmark') {
    const story = getStoryById(actionEl.dataset.storyId);
    if (story && issue) {
      const saved = store.toggleBookmark(story, issue.date);
      toast(saved ? 'Saved to reading archive' : 'Removed from Saved', 'ok');
    }
  } else if (action === 'remove-bookmark') {
    store.removeBookmark(actionEl.dataset.storyId);
    toast('Removed from Saved');
  } else if (action === 'react') {
    const story = getStoryById(actionEl.dataset.storyId);
    if (story && issue) {
      store.setReaction(story, issue.date, actionEl.dataset.reaction);
    }
  } else if (action === 'toggle-comments') {
    store.toggleCommentDrawer(actionEl.dataset.storyId);
  } else if (action === 'edit-comment') {
    store.setEditingComment(actionEl.dataset.commentId);
  } else if (action === 'cancel-edit-comment') {
    store.setEditingComment(null);
  } else if (action === 'delete-comment') {
    store.deleteStoryComment(actionEl.dataset.commentId);
    toast('Note deleted');
  } else if (action === 'fill-agent-chip') {
    const box = document.getElementById('agent-msg-input');
    if (box) {
      box.value = actionEl.dataset.text || '';
      box.focus();
    }
  } else if (action === 'copy-text') {
    const text = actionEl.dataset.copy || '';
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied to clipboard', 'ok');
    } catch {
      toast('Copy failed — select manually', 'err');
    }
  } else if (action === 'add-topic') {
    store.updateProfile((p) => {
      p.topics = p.topics || [];
      p.topics.push({
        id: `topic-${Date.now().toString(36)}`,
        name: 'New Topic',
        weight: 3,
        notes: '',
      });
    });
  } else if (action === 'remove-topic') {
    const idx = Number(actionEl.dataset.topicIndex);
    store.updateProfile((p) => {
      p.topics.splice(idx, 1);
    });
  } else if (action === 'remove-tag') {
    const field = actionEl.dataset.tagField;
    const idx = Number(actionEl.dataset.tagIndex);
    store.updateProfile((p) => {
      if (Array.isArray(p[field])) p[field].splice(idx, 1);
    });
  } else if (action === 'set-sync-mode') {
    const mode = actionEl.dataset.mode === 'pat' ? 'pat' : 'worker';
    store.updateSyncConfig({ mode });
  } else if (action === 'test-github') {
    try {
      const info = await store.testGitHubConnection();
      const label =
        info.mode === 'worker'
          ? `Worker connected → ${info.repo}@${info.branch} (${info.commitSha})`
          : `Connected to ${info.repo}@${info.branch} (${info.commitSha})`;
      toast(label, 'ok');
      const banner = document.getElementById('sync-status-banner');
      if (banner) {
        banner.className = 'status-banner is-ok';
        banner.textContent =
          info.mode === 'worker'
            ? `Worker connected → ${info.repo} (${info.branch} @ ${info.commitSha}).`
            : `Connected to ${info.repo} (${info.branch} @ ${info.commitSha}).`;
      }
    } catch (err) {
      toast(err.message, 'err');
      const banner = document.getElementById('sync-status-banner');
      if (banner) {
        banner.className = 'status-banner is-err';
        banner.textContent = err.message;
      }
    }
  } else if (action === 'sync-now') {
    try {
      const res = await store.syncNow();
      toast(
        res?.committed?.length ? `Synced: ${res.committed.join(', ')}` : 'Already up to date',
        'ok'
      );
    } catch (err) {
      toast(err.message, 'err');
    }
  } else if (action === 'export-local') {
    store.exportLocalData();
    toast('Exported local data JSON', 'ok');
  }
});

document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();

  const kind = form.dataset.form;

  if (kind === 'add-comment') {
    const input = form.querySelector('input[name="text"]');
    const story = getStoryById(form.dataset.storyId);
    if (story && input?.value.trim()) {
      store.addStoryComment(story, form.dataset.issueDate, input.value);
      toast('Note saved for Curator Agent', 'ok');
    }
  } else if (kind === 'edit-comment') {
    const input = form.querySelector('input[name="text"]');
    if (input?.value.trim()) {
      store.updateStoryComment(form.dataset.commentId, input.value);
      toast('Note updated', 'ok');
    }
  } else if (kind === 'agent-message') {
    const textarea = form.querySelector('textarea[name="text"]');
    if (textarea?.value.trim()) {
      store.sendAgentMessage(textarea.value);
      toast('Note queued for Curator Agent', 'ok');
    }
  } else if (kind === 'add-tag') {
    const field = form.dataset.tagField;
    const input = form.querySelector('input[name="tag"]');
    const val = (input?.value || '').trim();
    if (!val) return;
    store.updateProfile((p) => {
      p[field] = p[field] || [];
      if (!p[field].includes(val)) p[field].push(val);
    });
  }
});

document.addEventListener('change', (e) => {
  const target = e.target;

  if (target.id === 'issue-date-select') {
    store.loadIssue(target.value);
    return;
  }

  if (target.dataset.topicField) {
    const idx = Number(target.dataset.topicIndex);
    const field = target.dataset.topicField;
    const val = field === 'weight' ? Number(target.value) : target.value;
    store.updateProfile((p) => {
      if (p.topics[idx]) p.topics[idx][field] = val;
    });
    return;
  }

  if (target.dataset.prefField) {
    const field = target.dataset.prefField;
    const val = field === 'max_stories' ? Math.max(3, Math.min(15, Number(target.value) || 8)) : target.value;
    store.updateProfile((p) => {
      p.preferences = p.preferences || {};
      p.preferences[field] = val;
    });
    return;
  }

  if (target.dataset.syncField) {
    const field = target.dataset.syncField;
    const val = target.type === 'checkbox' ? target.checked : target.value.trim();
    store.updateSyncConfig({ [field]: val });
  }
});

document.addEventListener('input', (e) => {
  const target = e.target;
  if (target.id === 'saved-search-input') {
    store.setSavedQuery(target.value);
    return;
  }
  if (target.dataset.topicField === 'weight') {
    const idx = target.dataset.topicIndex;
    const label = document.querySelector(`[data-weight-val="${idx}"]`);
    if (label) label.textContent = target.value;
  }
});

// Header/Sidebar theme & sync triggers
['desktop-theme-btn', 'mobile-theme-btn'].forEach((id) => {
  document.getElementById(id)?.addEventListener('click', () => store.toggleTheme());
});

['desktop-sync-btn', 'mobile-sync-btn'].forEach((id) => {
  document.getElementById(id)?.addEventListener('click', async () => {
    if (!store.isSyncConfigured()) {
      navigate('config');
      const mode = store.state.syncConfig.mode === 'pat' ? 'pat' : 'worker';
      toast(
        mode === 'pat'
          ? 'Add your GitHub repo & PAT to enable 2-way sync'
          : 'Add your Worker URL & passphrase to enable 2-way sync'
      );
      return;
    }
    try {
      const res = await store.syncNow();
      toast(
        res?.committed?.length ? `Synced: ${res.committed.join(', ')}` : 'Already up to date',
        'ok'
      );
    } catch (err) {
      toast(err.message, 'err');
    }
  });
});

window.addEventListener('hashchange', () => {
  store.setRoute(routeFromHash());
});

// Reading progress hairline on scroll & resize
let progressRaf = 0;
function scheduleProgressUpdate() {
  if (progressRaf) return;
  progressRaf = requestAnimationFrame(() => {
    progressRaf = 0;
    updateReadingProgress();
  });
}
window.addEventListener('scroll', scheduleProgressUpdate, { passive: true });
window.addEventListener('resize', scheduleProgressUpdate, { passive: true });

// Desktop keyboard ergonomics: `t` toggles theme, `j`/`k` steps between stories
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target?.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
    return;
  }

  if (e.key === 't' || e.key === 'T') {
    e.preventDefault();
    store.toggleTheme();
    toast(store.state.theme === 'light' ? 'Warm Newsprint' : 'Midnight Ink');
    return;
  }

  if (e.key === 'j' || e.key === 'k') {
    if (store.state.route !== 'today' && store.state.route !== 'saved') return;
    const entries = Array.from(contentEl.querySelectorAll('.story-entry'));
    if (entries.length === 0) return;

    e.preventDefault();
    const dir = e.key === 'j' ? 1 : -1;
    if (activeStoryIndex < 0 || activeStoryIndex >= entries.length) {
      activeStoryIndex = dir > 0 ? 0 : entries.length - 1;
    } else {
      activeStoryIndex = Math.max(0, Math.min(entries.length - 1, activeStoryIndex + dir));
    }

    entries.forEach((el, idx) => el.classList.toggle('is-kb-focus', idx === activeStoryIndex));
    entries[activeStoryIndex].scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }
});

// Register subpath-safe service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Boot
store.subscribe(render);
store.state.route = routeFromHash();
applyTheme(store.state.theme);
store.init();
