import { parseRepo, testConnection, upsertWithMerge } from './github.js';

const LS_PREFIX = 'daily_brief_v1_';

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key, value) {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function parseJsonl(text) {
  if (!text || !text.trim()) return [];
  const items = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      items.push(JSON.parse(trimmed));
    } catch {
      // Skip malformed lines gracefully
    }
  }
  return items;
}

export function serializeJsonl(items) {
  if (!items || items.length === 0) return '';
  return items.map((item) => JSON.stringify(item)).join('\n') + '\n';
}

function uid(prefix) {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

async function fetchJson(relPath, fallback) {
  try {
    const res = await fetch(relPath, { cache: 'no-store' });
    if (!res.ok) return fallback;
    return await res.json();
  } catch {
    return fallback;
  }
}

async function fetchText(relPath, fallback = '') {
  try {
    const res = await fetch(relPath, { cache: 'no-store' });
    if (!res.ok) return fallback;
    return await res.text();
  } catch {
    return fallback;
  }
}

const DEFAULT_SYNC_CONFIG = {
  mode: 'worker',
  workerUrl: '',
  passcode: '',
  repo: 'myavarih/daily-brief',
  branch: 'main',
  token: '',
  autoSync: true,
};

function hydrateSyncConfig() {
  const saved = readLS('syncConfig', null);
  if (!saved || typeof saved !== 'object') return { ...DEFAULT_SYNC_CONFIG };
  const inferredMode =
    saved.mode === 'worker' || saved.mode === 'pat'
      ? saved.mode
      : saved.token && String(saved.token).trim().length > 8
        ? 'pat'
        : 'worker';
  return {
    ...DEFAULT_SYNC_CONFIG,
    ...saved,
    mode: inferredMode,
  };
}

export class Store {
  constructor() {
    this.listeners = new Set();
    this.autoSyncTimer = null;

    this.state = {
      route: 'today',
      theme: readLS('theme', 'dark'),
      loading: true,
      error: null,

      // Remote data
      index: { issues: [] },
      currentDate: null,
      issuesByDate: {},
      remoteProfile: null,
      remoteFeedback: [],
      remoteInbox: [],
      remoteReplies: [],

      // Local persisted overlays
      readIds: new Set(readLS('readIds', [])),
      bookmarks: readLS('bookmarks', {}),
      profileLocal: readLS('profileLocal', null),
      profileDirty: readLS('profileDirty', false),
      feedbackOps: readLS('feedbackOps', {}), // id -> record or { id, _deleted: true }
      inboxLocal: readLS('inboxLocal', []),   // array of unsynced user messages
      sampleBannerDismissed: readLS('sampleBannerDismissed', false),

      // UI transient state
      selectedTopic: 'all',
      unreadOnly: false,
      expandedBullets: new Set(),
      openComments: new Set(),
      editingCommentId: null,
      savedQuery: '',

      // 2-Way Sync config (Worker passphrase or PAT stays strictly in browser localStorage)
      syncConfig: hydrateSyncConfig(),
      syncStatus: {
        state: 'idle', // idle | syncing | synced | error
        message: '',
        lastSyncedAt: readLS('lastSyncedAt', null),
      },
    };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this.state);
  }

  async init() {
    this.state.loading = true;
    this.emit();

    const [index, profile, feedbackText, inboxText, repliesText] = await Promise.all([
      fetchJson('./data/index.json', { issues: [] }),
      fetchJson('./config/profile.json', this.defaultProfile()),
      fetchText('./data/feedback.jsonl', ''),
      fetchText('./data/agent-inbox.jsonl', ''),
      fetchText('./data/agent-replies.jsonl', ''),
    ]);

    this.state.index = index || { issues: [] };
    this.state.remoteProfile = profile || this.defaultProfile();
    this.state.remoteFeedback = parseJsonl(feedbackText);
    this.state.remoteInbox = parseJsonl(inboxText);
    this.state.remoteReplies = parseJsonl(repliesText);

    // Clean any local inbox items already present in remote
    const remoteInboxIds = new Set(this.state.remoteInbox.map((m) => m.id));
    this.state.inboxLocal = this.state.inboxLocal.filter((m) => !remoteInboxIds.has(m.id));
    writeLS('inboxLocal', this.state.inboxLocal);

    const issues = this.state.index.issues || [];
    if (issues.length > 0) {
      await this.loadIssue(issues[0].date, false);
    }

    this.state.loading = false;
    this.emit();
  }

  defaultProfile() {
    return {
      version: 1,
      updated_at: new Date().toISOString(),
      topics: [],
      muted_keywords: [],
      preferred_sources: [],
      blocked_sources: [],
      preferences: {
        max_stories: 8,
        depth: 'balanced',
        tone: 'adhd_friendly',
        language: 'en',
      },
    };
  }

  async loadIssue(date, notify = true) {
    if (!date) return;
    this.state.currentDate = date;
    if (!this.state.issuesByDate[date]) {
      const data = await fetchJson(`./data/issues/${date}.json`, null);
      if (data) {
        this.state.issuesByDate[date] = data;
      }
    }
    this.state.selectedTopic = 'all';
    if (notify) this.emit();
  }

  getCurrentIssue() {
    return this.state.currentDate ? this.state.issuesByDate[this.state.currentDate] || null : null;
  }

  getProfile() {
    return this.state.profileDirty && this.state.profileLocal
      ? this.state.profileLocal
      : this.state.remoteProfile || this.defaultProfile();
  }

  getMergedFeedback() {
    const map = new Map();
    for (const item of this.state.remoteFeedback) {
      if (item && item.id) map.set(item.id, item);
    }
    for (const [id, op] of Object.entries(this.state.feedbackOps)) {
      if (op && op._deleted) {
        map.delete(id);
      } else if (op) {
        map.set(id, op);
      }
    }
    return Array.from(map.values());
  }

  getStoryReaction(storyId) {
    const merged = this.getMergedFeedback();
    const rec = merged.find((f) => f.id === `react:${storyId}` && f.type === 'reaction');
    return rec ? rec.reaction : null;
  }

  getStoryComments(storyId) {
    return this.getMergedFeedback()
      .filter((f) => f.type === 'comment' && f.story_id === storyId)
      .sort((a, b) => (a.ts || '').localeCompare(b.ts || ''));
  }

  getAgentThread() {
    const byId = new Map();
    for (const m of this.state.remoteInbox) byId.set(m.id, { ...m, role: 'user' });
    for (const m of this.state.inboxLocal) byId.set(m.id, { ...m, role: 'user', _local: true });
    for (const r of this.state.remoteReplies) byId.set(r.id, { ...r, role: 'agent' });
    return Array.from(byId.values()).sort((a, b) => (a.ts || '').localeCompare(b.ts || ''));
  }

  isSyncConfigured() {
    const cfg = this.state.syncConfig;
    const mode = cfg.mode === 'pat' ? 'pat' : 'worker';
    if (mode === 'pat') {
      return Boolean(parseRepo(cfg.repo) && cfg.token && cfg.token.trim().length > 8);
    }
    return Boolean(
      /^https?:\/\/.+/.test((cfg.workerUrl || '').trim()) &&
        (cfg.passcode || '').trim().length >= 4
    );
  }

  getPendingCount() {
    const feedbackCount = Object.keys(this.state.feedbackOps).length;
    const inboxCount = this.state.inboxLocal.length;
    const profileCount = this.state.profileDirty ? 1 : 0;
    return feedbackCount + inboxCount + profileCount;
  }

  // --- Mutations ---

  setRoute(route) {
    this.state.route = route;
    this.emit();
  }

  toggleTheme() {
    this.state.theme = this.state.theme === 'dark' ? 'light' : 'dark';
    writeLS('theme', this.state.theme);
    this.emit();
  }

  dismissSampleBanner() {
    this.state.sampleBannerDismissed = true;
    writeLS('sampleBannerDismissed', true);
    this.emit();
  }

  setFilter({ topic, unreadOnly }) {
    if (topic !== undefined) this.state.selectedTopic = topic;
    if (unreadOnly !== undefined) this.state.unreadOnly = unreadOnly;
    this.emit();
  }

  toggleBullets(storyId) {
    if (this.state.expandedBullets.has(storyId)) {
      this.state.expandedBullets.delete(storyId);
    } else {
      this.state.expandedBullets.add(storyId);
      this.markRead(storyId, true, false);
    }
    this.emit();
  }

  toggleAllBullets(storyIds) {
    const allOpen = storyIds.every((id) => this.state.expandedBullets.has(id));
    if (allOpen) {
      storyIds.forEach((id) => this.state.expandedBullets.delete(id));
    } else {
      storyIds.forEach((id) => this.state.expandedBullets.add(id));
    }
    this.emit();
  }

  markRead(storyId, isRead = true, notify = true) {
    if (isRead) this.state.readIds.add(storyId);
    else this.state.readIds.delete(storyId);
    writeLS('readIds', Array.from(this.state.readIds));
    if (notify) this.emit();
  }

  toggleBookmark(story, issueDate) {
    if (this.state.bookmarks[story.id]) {
      delete this.state.bookmarks[story.id];
    } else {
      this.state.bookmarks[story.id] = {
        ...story,
        issue_date: issueDate,
        saved_at: new Date().toISOString(),
      };
    }
    writeLS('bookmarks', this.state.bookmarks);
    this.emit();
    return Boolean(this.state.bookmarks[story.id]);
  }

  removeBookmark(storyId) {
    delete this.state.bookmarks[storyId];
    writeLS('bookmarks', this.state.bookmarks);
    this.emit();
  }

  setReaction(story, issueDate, reaction) {
    const id = `react:${story.id}`;
    const current = this.getStoryReaction(story.id);
    if (current === reaction) {
      this.state.feedbackOps[id] = { id, _deleted: true };
    } else {
      this.state.feedbackOps[id] = {
        id,
        ts: new Date().toISOString(),
        issue_date: issueDate,
        story_id: story.id,
        story_title: story.title,
        topic: story.topic,
        type: 'reaction',
        reaction,
      };
    }
    writeLS('feedbackOps', this.state.feedbackOps);
    this.scheduleAutoSync();
    this.emit();
  }

  toggleCommentDrawer(storyId) {
    if (this.state.openComments.has(storyId)) {
      this.state.openComments.delete(storyId);
    } else {
      this.state.openComments.add(storyId);
    }
    this.emit();
  }

  addStoryComment(story, issueDate, text) {
    const clean = (text || '').trim();
    if (!clean) return;
    const id = uid('cmt');
    this.state.feedbackOps[id] = {
      id,
      ts: new Date().toISOString(),
      issue_date: issueDate,
      story_id: story.id,
      story_title: story.title,
      topic: story.topic,
      type: 'comment',
      text: clean,
    };
    writeLS('feedbackOps', this.state.feedbackOps);
    this.scheduleAutoSync();
    this.emit();
  }

  updateStoryComment(commentId, text) {
    const clean = (text || '').trim();
    if (!clean) return;
    const existing = this.getMergedFeedback().find((f) => f.id === commentId);
    if (!existing) return;
    this.state.feedbackOps[commentId] = {
      ...existing,
      text: clean,
      updated_at: new Date().toISOString(),
    };
    this.state.editingCommentId = null;
    writeLS('feedbackOps', this.state.feedbackOps);
    this.scheduleAutoSync();
    this.emit();
  }

  deleteStoryComment(commentId) {
    this.state.feedbackOps[commentId] = { id: commentId, _deleted: true };
    if (this.state.editingCommentId === commentId) {
      this.state.editingCommentId = null;
    }
    writeLS('feedbackOps', this.state.feedbackOps);
    this.scheduleAutoSync();
    this.emit();
  }

  setEditingComment(commentId) {
    this.state.editingCommentId = commentId;
    this.emit();
  }

  sendAgentMessage(text) {
    const clean = (text || '').trim();
    if (!clean) return;
    const msg = {
      id: uid('msg'),
      ts: new Date().toISOString(),
      role: 'user',
      text: clean,
      processed: false,
    };
    this.state.inboxLocal.push(msg);
    writeLS('inboxLocal', this.state.inboxLocal);
    this.scheduleAutoSync();
    this.emit();
  }

  updateProfile(updater) {
    const current = structuredClone(this.getProfile());
    updater(current);
    current.updated_at = new Date().toISOString();
    this.state.profileLocal = current;
    this.state.profileDirty = true;
    writeLS('profileLocal', current);
    writeLS('profileDirty', true);
    this.scheduleAutoSync();
    this.emit();
  }

  updateSyncConfig(patch) {
    const prevMode = this.state.syncConfig.mode;
    this.state.syncConfig = { ...this.state.syncConfig, ...patch };
    if (patch.mode && patch.mode !== prevMode) {
      this.state.syncStatus = { ...this.state.syncStatus, state: 'idle', message: '' };
    }
    writeLS('syncConfig', this.state.syncConfig);
    this.emit();
  }

  setSavedQuery(q) {
    this.state.savedQuery = q;
    this.emit();
  }

  scheduleAutoSync() {
    if (!this.state.syncConfig.autoSync || !this.isSyncConfigured()) return;
    clearTimeout(this.autoSyncTimer);
    this.autoSyncTimer = setTimeout(() => {
      this.syncNow({ silent: true });
    }, 1600);
  }

  async testGitHubConnection() {
    const info = await testConnection(this.state.syncConfig);
    return info;
  }

  async syncNow({ silent = false } = {}) {
    const syncConfig = this.state.syncConfig;
    const mode = syncConfig.mode === 'pat' ? 'pat' : 'worker';

    if (!this.isSyncConfigured()) {
      throw new Error(
        mode === 'pat'
          ? 'Configure your GitHub repo and fine-grained PAT in Config first.'
          : 'Configure your Cloudflare Worker URL and passphrase in Config first.'
      );
    }
    if (this.state.syncStatus.state === 'syncing') return;

    this.state.syncStatus = {
      ...this.state.syncStatus,
      state: 'syncing',
      message: mode === 'pat' ? 'Syncing with GitHub…' : 'Syncing via Worker…',
    };
    this.emit();

    try {
      const committed = [];

      // 1. Sync config/profile.json if dirty
      if (this.state.profileDirty && this.state.profileLocal) {
        const nextProfile = this.state.profileLocal;
        await upsertWithMerge({
          ...syncConfig,
          path: 'config/profile.json',
          message: 'chore(brief): update reader profile',
          mergeFn: () => JSON.stringify(nextProfile, null, 2) + '\n',
        });
        this.state.remoteProfile = nextProfile;
        this.state.profileDirty = false;
        this.state.profileLocal = null;
        writeLS('profileDirty', false);
        writeLS('profileLocal', null);
        committed.push('profile.json');
      }

      // 2. Sync data/feedback.jsonl if pending ops
      const pendingFeedbackOps = { ...this.state.feedbackOps };
      if (Object.keys(pendingFeedbackOps).length > 0) {
        const res = await upsertWithMerge({
          ...syncConfig,
          path: 'data/feedback.jsonl',
          message: 'chore(brief): sync reader feedback',
          mergeFn: (remoteText) => {
            const map = new Map();
            for (const item of parseJsonl(remoteText || '')) {
              if (item && item.id) map.set(item.id, item);
            }
            for (const [id, op] of Object.entries(pendingFeedbackOps)) {
              if (op._deleted) map.delete(id);
              else map.set(id, op);
            }
            return serializeJsonl(Array.from(map.values()));
          },
        });
        this.state.remoteFeedback = parseJsonl(res.content);
        for (const id of Object.keys(pendingFeedbackOps)) {
          delete this.state.feedbackOps[id];
        }
        writeLS('feedbackOps', this.state.feedbackOps);
        committed.push('feedback.jsonl');
      }

      // 3. Sync data/agent-inbox.jsonl if local messages exist
      const pendingInbox = [...this.state.inboxLocal];
      if (pendingInbox.length > 0) {
        const res = await upsertWithMerge({
          ...syncConfig,
          path: 'data/agent-inbox.jsonl',
          message: 'chore(brief): send message to curator agent',
          mergeFn: (remoteText) => {
            const map = new Map();
            for (const item of parseJsonl(remoteText || '')) {
              if (item && item.id) map.set(item.id, item);
            }
            for (const msg of pendingInbox) {
              map.set(msg.id, msg);
            }
            const sorted = Array.from(map.values()).sort((a, b) => (a.ts || '').localeCompare(b.ts || ''));
            return serializeJsonl(sorted);
          },
        });
        this.state.remoteInbox = parseJsonl(res.content);
        const syncedIds = new Set(pendingInbox.map((m) => m.id));
        this.state.inboxLocal = this.state.inboxLocal.filter((m) => !syncedIds.has(m.id));
        writeLS('inboxLocal', this.state.inboxLocal);
        committed.push('agent-inbox.jsonl');
      }

      const now = new Date().toISOString();
      writeLS('lastSyncedAt', now);
      this.state.syncStatus = {
        state: 'synced',
        message: committed.length > 0 ? `Synced ${committed.join(', ')}` : 'Already up to date',
        lastSyncedAt: now,
      };
      this.emit();
      return { committed };
    } catch (err) {
      this.state.syncStatus = {
        ...this.state.syncStatus,
        state: 'error',
        message: err.message || 'Sync failed',
      };
      this.emit();
      if (!silent) throw err;
    }
  }

  exportLocalData() {
    const bundle = {
      exported_at: new Date().toISOString(),
      'config/profile.json': this.getProfile(),
      'data/feedback.jsonl': this.getMergedFeedback(),
      'data/agent-inbox.jsonl': this.getAgentThread().filter((m) => m.role === 'user'),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-brief-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
