/**
 * Editorial UI renderers for Today, Saved, Agent, and Config views.
 * Zero emojis in UI chrome — crisp 1.5px-stroke inline SVG icons throughout.
 */

export const ICONS = {
  thumbUp: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4v-9h3Zm0 0 3.7-6.5a1.5 1.5 0 0 1 2.7 1.1L12.6 9H19a1.8 1.8 0 0 1 1.75 2.2l-1.35 6A2.2 2.2 0 0 1 17.25 19H7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  thumbDown: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 13V4h3v9h-3Zm0 0-3.7 6.5a1.5 1.5 0 0 1-2.7-1.1L11.4 15H5a1.8 1.8 0 0 1-1.75-2.2l1.35-6A2.2 2.2 0 0 1 6.75 5H17" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bookmark: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4h11a.5.5 0 0 1 .5.5V20l-6-3.8L6 20V4.5a.5.5 0 0 1 .5-.5Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  comment: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 6.5A2 2 0 0 1 6.5 4.5h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9.2L4.5 19V6.5Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  external: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-8.5 8.5M18 13.5V18a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V7.5A1.5 1.5 0 0 1 6 6h4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  check: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  close: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 15H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5h8.5A1.5 1.5 0 0 1 15 5v1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2m-7 0 .8 12a1.5 1.5 0 0 0 1.5 1.4h4.4a1.5 1.5 0 0 0 1.5-1.4l.8-12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  sync: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 0 1-13.66 5.66M4 12A8 8 0 0 1 17.66 6.34M20 7v5h-5M4 17v-5h5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  download: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 18.5h14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatEditorialDate(isoDate) {
  if (!isoDate) return '';
  try {
    const d = new Date(`${isoDate}T12:00:00Z`);
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(d);
  } catch {
    return isoDate;
  }
}

function formatShortTime(isoTs) {
  if (!isoTs) return '';
  try {
    const d = new Date(isoTs);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return isoTs;
  }
}

function formatRelativePublished(isoTs) {
  if (!isoTs) return '';
  try {
    const d = new Date(isoTs);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '';
  }
}

/* ==========================================================================
   View 1: Today's Brief
   ========================================================================== */

export function renderToday(store) {
  const { state } = store;
  const issue = store.getCurrentIssue();
  const issuesList = state.index.issues || [];

  if (!issue) {
    return `
      <header class="masthead">
        <div class="masthead-bar">
          <span class="masthead-kicker">DAILY BRIEF</span>
          <span>NO EDITION YET</span>
        </div>
        <h1 class="masthead-title">Waiting for your first <em>dispatch</em>.</h1>
        <div class="double-rule"></div>
      </header>
      <div class="empty-state">
        <h3>No issues found</h3>
        <p>Run your Antigravity Remote Agent or add an edition to <code>data/issues/</code>.</p>
      </div>
    `;
  }

  const allStories = issue.stories || [];
  const topics = Array.from(new Set(allStories.map((s) => s.topic).filter(Boolean)));
  const issueNumber = Math.max(1, issuesList.length - issuesList.findIndex((i) => i.date === issue.date));

  const filtered = allStories.filter((s) => {
    if (state.selectedTopic !== 'all' && s.topic !== state.selectedTopic) return false;
    if (state.unreadOnly && state.readIds.has(s.id)) return false;
    return true;
  });

  const unreadStories = allStories.filter((s) => !state.readIds.has(s.id));
  const totalMins = allStories.reduce((acc, s) => acc + (Number(s.read_minutes) || 2), 0);
  const unreadMins = unreadStories.reduce((acc, s) => acc + (Number(s.read_minutes) || 2), 0);
  const allExpanded = filtered.length > 0 && filtered.every((s) => state.expandedBullets.has(s.id));

  const sampleBanner =
    issue.is_sample && !state.sampleBannerDismissed
      ? `
      <div class="editorial-notice" role="status">
        <div>
          <strong>Sample edition</strong> — Connect your Antigravity Remote Agent to generate live daily briefs tailored to your profile.
        </div>
        <button class="notice-dismiss" type="button" data-action="dismiss-sample" aria-label="Dismiss sample notice">
          ${ICONS.close}
        </button>
      </div>
      `
      : '';

  const issueOptions = issuesList
    .map(
      (item) =>
        `<option value="${esc(item.date)}" ${item.date === issue.date ? 'selected' : ''}>${esc(item.date)}${item.is_sample ? ' (Sample)' : ''} — ${item.story_count} stories</option>`
    )
    .join('');

  const topicPills = [
    `<button class="pill ${state.selectedTopic === 'all' ? 'is-active' : ''}" type="button" data-action="filter-topic" data-topic="all">All (${allStories.length})</button>`,
    ...topics.map(
      (t) =>
        `<button class="pill ${state.selectedTopic === t ? 'is-active' : ''}" type="button" data-action="filter-topic" data-topic="${esc(t)}">${esc(t)}</button>`
    ),
  ].join('');

  const allowLead = state.selectedTopic === 'all' && !state.unreadOnly;
  const storiesHtml =
    filtered.length === 0
      ? `
      <div class="empty-state">
        <h3>${state.unreadOnly ? 'All caught up' : 'No matching stories'}</h3>
        <p>${state.unreadOnly ? 'Every story in this filter has been read. Switch off “Unread only” to revisit.' : 'Try another topic filter above.'}</p>
      </div>
      `
      : `<div class="story-stream is-broadsheet ${allowLead ? 'has-lead' : ''}">${filtered
          .map((story, idx) => renderStoryEntry(store, story, issue.date, idx, allowLead))
          .join('')}</div>`;

  return `
    ${sampleBanner}
    <header class="masthead">
      <div class="masthead-bar">
        <span class="masthead-kicker">DAILY BRIEF · NO. ${String(issueNumber).padStart(3, '0')}</span>
        <span>${esc(formatEditorialDate(issue.date))}</span>
        <span>${totalMins} MIN READ</span>
      </div>
      <h1 class="masthead-title">${esc(issue.title || 'Today’s Edition')}</h1>
      ${issue.subtitle ? `<p class="masthead-dek">${esc(issue.subtitle)}</p>` : ''}
      <div class="double-rule"></div>
    </header>

    <div class="issue-toolbar">
      <div class="issue-select-wrap">
        <select class="select-control" id="issue-date-select" aria-label="Select edition date">
          ${issueOptions}
        </select>
      </div>
      <div class="reading-stats">
        <span>${unreadStories.length} of ${allStories.length} unread</span>
        <span>·</span>
        <span>${unreadMins} min left</span>
      </div>
    </div>

    <div class="filter-row">
      ${topicPills}
      <button class="pill ${state.unreadOnly ? 'is-active' : ''}" type="button" data-action="toggle-unread">Unread only</button>
      ${
        filtered.length > 0
          ? `<button class="pill pill-ghost" type="button" data-action="toggle-all-bullets">${allExpanded ? 'Collapse all' : 'Expand all'}</button>`
          : ''
      }
    </div>

    ${storiesHtml}

    <footer class="edition-colophon">
      <span class="colophon-edition">End of Edition No. ${String(issueNumber).padStart(3, '0')} · ${allStories.length} ${allStories.length === 1 ? 'story' : 'stories'}</span>
      <span class="colophon-keys" aria-hidden="true"><kbd>j</kbd> <kbd>k</kbd> stories <span class="meta-dot">·</span> <kbd>t</kbd> theme</span>
    </footer>
  `;
}

function renderStoryEntry(store, story, issueDate, index, allowLead) {
  const { state } = store;
  const isLead = allowLead && index === 0;
  const isRead = state.readIds.has(story.id);
  const isSaved = Boolean(state.bookmarks[story.id]);
  const reaction = store.getStoryReaction(story.id);
  const comments = store.getStoryComments(story.id);
  const isBulletsOpen = state.expandedBullets.has(story.id);
  const isCommentsOpen = state.openComments.has(story.id);
  const numLabel = String(index + 1).padStart(2, '0');

  const bulletsHtml = (story.bullets || [])
    .map((b) => `<li>${esc(b)}</li>`)
    .join('');

  const commentsHtml = comments
    .map((c) => {
      if (state.editingCommentId === c.id) {
        return `
          <form class="comment-form" data-form="edit-comment" data-comment-id="${esc(c.id)}">
            <input class="comment-input" name="text" value="${esc(c.text)}" required />
            <button class="btn btn-primary btn-sm" type="submit">Save</button>
            <button class="btn btn-sm" type="button" data-action="cancel-edit-comment">Cancel</button>
          </form>
        `;
      }
      return `
        <div class="comment-item">
          <div class="comment-item-head">
            <span>Note for agent · ${esc(formatShortTime(c.updated_at || c.ts))}</span>
            <div class="comment-item-actions">
              <button class="text-link-btn" type="button" data-action="edit-comment" data-comment-id="${esc(c.id)}">Edit</button>
              <button class="text-link-btn is-danger" type="button" data-action="delete-comment" data-comment-id="${esc(c.id)}">Delete</button>
            </div>
          </div>
          <div>${esc(c.text)}</div>
        </div>
      `;
    })
    .join('');

  return `
    <article class="story-entry ${isLead ? 'is-lead' : ''} ${isRead ? 'is-read' : ''}" data-story-id="${esc(story.id)}" style="--i: ${index}">
      <div class="story-meta">
        ${
          isLead
            ? `<span class="lead-kicker">${numLabel} · LEAD STORY</span>`
            : `<span class="story-num">${numLabel}</span>`
        }
        <span class="topic-label">${esc(story.topic || 'General')}</span>
        <span class="meta-dot">/</span>
        <span>${esc(story.source || 'Web')}</span>
        ${story.published_at ? `<span class="meta-dot">·</span><span>${esc(formatRelativePublished(story.published_at))}</span>` : ''}
        <span class="meta-dot">·</span>
        <span>${Number(story.read_minutes) || 2} min</span>
        <button class="story-read-toggle" type="button" data-action="toggle-read" data-story-id="${esc(story.id)}" title="${isRead ? 'Mark unread' : 'Mark read'}">
          ${ICONS.check}
          <span>${isRead ? 'Read' : 'Mark read'}</span>
        </button>
      </div>

      <h2 class="story-headline">
        <a href="${esc(story.url)}" target="_blank" rel="noopener noreferrer" data-action="open-story" data-story-id="${esc(story.id)}">
          ${esc(story.title)}
        </a>
      </h2>

      ${
        story.why_you_care
          ? `
        <div class="why-note">
          <span class="why-label">Why you care</span>
          ${esc(story.why_you_care)}
        </div>
        `
          : ''
      }

      ${
        bulletsHtml
          ? `
        <button class="bullets-toggle" type="button" aria-expanded="${isBulletsOpen ? 'true' : 'false'}" data-action="toggle-bullets" data-story-id="${esc(story.id)}">
          ${ICONS.chevronRight}
          <span>${isBulletsOpen ? 'Hide key takeaways' : `Key takeaways (${story.bullets.length})`}</span>
        </button>
        <ul class="story-bullets" ${isBulletsOpen ? '' : 'hidden'}>
          ${bulletsHtml}
        </ul>
        `
          : ''
      }

      <div class="story-actions">
        <button class="action-btn ${reaction === 'like' ? 'is-liked' : ''}" type="button" data-action="react" data-reaction="like" data-story-id="${esc(story.id)}" aria-label="Like story">
          ${ICONS.thumbUp}
          <span>More like this</span>
        </button>
        <button class="action-btn ${reaction === 'dislike' ? 'is-disliked' : ''}" type="button" data-action="react" data-reaction="dislike" data-story-id="${esc(story.id)}" aria-label="Dislike story">
          ${ICONS.thumbDown}
          <span>Less</span>
        </button>
        <button class="action-btn ${comments.length > 0 ? 'has-comments' : ''}" type="button" data-action="toggle-comments" data-story-id="${esc(story.id)}">
          ${ICONS.comment}
          <span>Note</span>
          ${comments.length > 0 ? `<span class="action-count">${comments.length}</span>` : ''}
        </button>
        <button class="action-btn ${isSaved ? 'is-saved' : ''}" type="button" data-action="toggle-bookmark" data-story-id="${esc(story.id)}">
          ${ICONS.bookmark}
          <span>${isSaved ? 'Saved' : 'Save'}</span>
        </button>
        <a class="action-btn action-link" href="${esc(story.url)}" target="_blank" rel="noopener noreferrer" data-action="open-story" data-story-id="${esc(story.id)}">
          <span>Read source</span>
          ${ICONS.external}
        </a>
      </div>

      <div class="comment-drawer" ${isCommentsOpen ? '' : 'hidden'}>
        ${comments.length > 0 ? `<div class="comment-list">${commentsHtml}</div>` : ''}
        <form class="comment-form" data-form="add-comment" data-story-id="${esc(story.id)}" data-issue-date="${esc(issueDate)}">
          <input class="comment-input" name="text" placeholder="Leave a note for your Curator Agent on this story…" required />
          <button class="btn btn-primary btn-sm" type="submit">Add</button>
        </form>
      </div>
    </article>
  `;
}

/* ==========================================================================
   View 2: Saved Stories
   ========================================================================== */

export function renderSaved(store) {
  const { state } = store;
  const allSaved = Object.values(state.bookmarks).sort((a, b) =>
    (b.saved_at || '').localeCompare(a.saved_at || '')
  );
  const q = (state.savedQuery || '').trim().toLowerCase();
  const filtered = q
    ? allSaved.filter((s) =>
        [s.title, s.topic, s.source, s.why_you_care]
          .filter(Boolean)
          .some((field) => field.toLowerCase().includes(q))
      )
    : allSaved;

  const listHtml =
    filtered.length === 0
      ? `
      <div class="empty-state">
        <h3>${allSaved.length === 0 ? 'No saved stories yet' : 'No matching bookmarks'}</h3>
        <p>${allSaved.length === 0 ? 'Tap Save on any story in Today’s Brief to keep it here across editions.' : 'Try a different search keyword.'}</p>
      </div>
      `
      : `<div class="story-stream">${filtered
          .map(
            (s) => `
          <article class="story-entry">
            <div class="story-meta">
              <span class="topic-label">${esc(s.topic || 'General')}</span>
              <span class="meta-dot">/</span>
              <span>${esc(s.source || 'Web')}</span>
              ${s.issue_date ? `<span class="meta-dot">·</span><span>Edition ${esc(s.issue_date)}</span>` : ''}
              <span class="meta-dot">·</span>
              <span>${Number(s.read_minutes) || 2} min</span>
            </div>
            <h2 class="story-headline">
              <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>
            </h2>
            ${
              s.why_you_care
                ? `<div class="why-note"><span class="why-label">Why you care</span>${esc(s.why_you_care)}</div>`
                : ''
            }
            <div class="story-actions">
              <button class="action-btn" type="button" data-action="remove-bookmark" data-story-id="${esc(s.id)}">
                ${ICONS.trash}
                <span>Remove</span>
              </button>
              <a class="action-btn action-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">
                <span>Read source</span>
                ${ICONS.external}
              </a>
            </div>
          </article>
          `
          )
          .join('')}</div>`;

  return `
    <header class="masthead">
      <div class="masthead-bar">
        <span class="masthead-kicker">READING ARCHIVE</span>
        <span>${allSaved.length} SAVED</span>
      </div>
      <h1 class="masthead-title">Saved <em>Stories</em></h1>
      <div class="double-rule"></div>
    </header>

    <div class="search-bar">
      <input class="input" id="saved-search-input" type="search" value="${esc(state.savedQuery)}" placeholder="Search saved headlines, topics, or notes…" aria-label="Search saved stories" />
    </div>

    ${listHtml}
  `;
}

/* ==========================================================================
   View 3: Talk to Agent
   ========================================================================== */

const QUICK_CHIPS = [
  'More deep technical Godot & shader posts; drop generic AI hype.',
  'Keep daily editions to 6 crisp stories max.',
  'Add a topic for Iran tech & startups.',
  'Prioritize engineering postmortems and primary sources.',
];

export function renderAgent(store) {
  const thread = store.getAgentThread();
  const isSynced = store.isSyncConfigured();

  const threadHtml =
    thread.length === 0
      ? `<div class="empty-state"><h3>No messages yet</h3><p>Send a note below to steer your next edition.</p></div>`
      : `<div class="thread">${thread
          .map((m) => {
            const isAgent = m.role === 'agent';
            const changesHtml =
              isAgent && Array.isArray(m.changes) && m.changes.length > 0
                ? `<ul class="msg-changes">${m.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`
                : '';
            return `
              <div class="msg ${isAgent ? 'msg-agent' : 'msg-user'}">
                <div class="msg-head">
                  <span class="msg-role">${isAgent ? 'Curator Agent' : 'You'}</span>
                  <span>${esc(formatShortTime(m.ts))}</span>
                  ${m._local ? '<span>· pending sync</span>' : ''}
                </div>
                <div>${esc(m.text)}</div>
                ${changesHtml}
              </div>
            `;
          })
          .join('')}</div>`;

  const chipsHtml = QUICK_CHIPS.map(
    (c) => `<button class="chip-starter" type="button" data-action="fill-agent-chip" data-text="${esc(c)}">${esc(c)}</button>`
  ).join('');

  return `
    <header class="masthead">
      <div class="masthead-bar">
        <span class="masthead-kicker">EDITORIAL DESK</span>
        <span>ASYNC &amp; LIVE</span>
      </div>
      <h1 class="masthead-title">Talk to your <em>Curator Agent</em></h1>
      <p class="masthead-dek">Leave instructions here anytime. On its next scheduled run, your Antigravity Remote Agent reads this thread, tunes your profile, and replies.</p>
      <div class="double-rule"></div>
    </header>

    <section class="live-card">
      <div class="live-card-head">
        <h3>Talk Live in Antigravity</h3>
        <span class="live-badge">Interactive Session</span>
      </div>
      <p>Want a real-time back-and-forth or an on-demand edition right now? Start a remote session in your repo:</p>
      <div class="cmd-row">
        <code>agy --remote-agent</code>
        <button class="btn btn-sm" type="button" data-action="copy-text" data-copy="agy --remote-agent">
          ${ICONS.copy}
          <span>Copy</span>
        </button>
      </div>
      <div class="cmd-row">
        <code>Read AGENT_INSTRUCTIONS.md, process my inbox/feedback, and generate today's Daily Brief.</code>
        <button class="btn btn-sm" type="button" data-action="copy-text" data-copy="Read AGENT_INSTRUCTIONS.md, process my inbox/feedback, and generate today's Daily Brief.">
          ${ICONS.copy}
          <span>Copy</span>
        </button>
      </div>
    </section>

    ${threadHtml}

    <form class="compose-card" data-form="agent-message">
      <label class="field-label" for="agent-msg-input">Message to Curator Agent</label>
      <div class="chip-row">${chipsHtml}</div>
      <textarea class="textarea" id="agent-msg-input" name="text" placeholder="Tell your agent what to add, drop, or dig deeper into…" required></textarea>
      <div class="compose-actions">
        <span class="field-hint">${isSynced ? 'Commits to data/agent-inbox.jsonl when synced.' : 'Saved locally — configure 2-Way Sync in Config to push to your repo.'}</span>
        <button class="btn btn-primary" type="submit">Send note</button>
      </div>
    </form>
  `;
}

/* ==========================================================================
   View 4: Configure
   ========================================================================== */

export function renderConfig(store) {
  const { state } = store;
  const profile = store.getProfile();
  const prefs = profile.preferences || {};
  const sync = state.syncConfig;
  const pending = store.getPendingCount();

  const topicsHtml = (profile.topics || [])
    .map(
      (t, idx) => `
      <div class="topic-row" data-topic-index="${idx}">
        <div class="topic-row-top">
          <input class="input" type="text" value="${esc(t.name)}" placeholder="Topic name" data-topic-field="name" data-topic-index="${idx}" />
          <label class="weight-control">
            <span>Weight <strong data-weight-val="${idx}">${Number(t.weight) || 3}</strong>/5</span>
            <input type="range" min="1" max="5" step="1" value="${Number(t.weight) || 3}" data-topic-field="weight" data-topic-index="${idx}" />
          </label>
          <button class="btn btn-sm btn-danger" type="button" data-action="remove-topic" data-topic-index="${idx}" aria-label="Remove topic">
            ${ICONS.trash}
          </button>
        </div>
        <input class="input" type="text" value="${esc(t.notes || '')}" placeholder="Focus notes (e.g. skip hype, focus on shaders & postmortems)" data-topic-field="notes" data-topic-index="${idx}" />
      </div>
      `
    )
    .join('');

  const renderTagSection = (field, label, placeholder, items) => `
    <div style="margin-bottom: 18px;">
      <label class="field-label">${label}</label>
      <div class="tag-list">
        ${
          (items || []).length === 0
            ? `<span class="field-hint" style="margin:0;">None set</span>`
            : (items || [])
                .map(
                  (item, idx) => `
                <span class="tag-chip">
                  <span>${esc(item)}</span>
                  <button type="button" data-action="remove-tag" data-tag-field="${field}" data-tag-index="${idx}" aria-label="Remove ${esc(item)}">&times;</button>
                </span>
                `
                )
                .join('')
        }
      </div>
      <form class="tag-add-row" data-form="add-tag" data-tag-field="${field}">
        <input class="input" name="tag" placeholder="${placeholder}" />
        <button class="btn btn-sm" type="submit">Add</button>
      </form>
    </div>
  `;

  const syncMode = sync.mode === 'pat' ? 'pat' : 'worker';
  let workerHost = sync.workerUrl || '';
  try {
    if (sync.workerUrl) workerHost = new URL(sync.workerUrl).host;
  } catch {
    // Keep raw value if not yet a valid URL
  }

  const statusClass =
    state.syncStatus.state === 'synced'
      ? 'is-ok'
      : state.syncStatus.state === 'error'
      ? 'is-err'
      : '';

  const statusText = state.syncStatus.message
    ? state.syncStatus.message
    : store.isSyncConfigured()
    ? syncMode === 'worker'
      ? pending > 0
        ? `${pending} local change(s) ready to sync via ${workerHost}.`
        : `Connected via Worker (${workerHost}). All changes synced.`
      : pending > 0
      ? `${pending} local change(s) ready to sync to ${sync.repo}.`
      : `Connected to ${sync.repo} (${sync.branch}). All changes synced.`
    : syncMode === 'worker'
    ? 'Not connected yet — edits are saved in your browser localStorage. Enter your Cloudflare Worker URL and passphrase below for 2-way sync.'
    : 'Not connected yet — edits are saved in your browser localStorage. Add a fine-grained PAT below for 2-way GitHub sync.';

  const syncFieldsHtml =
    syncMode === 'worker'
      ? `
      <div class="form-grid">
        <div>
          <label class="field-label" for="sync-worker-url">Worker URL</label>
          <input class="input" id="sync-worker-url" type="url" value="${esc(sync.workerUrl || '')}" placeholder="https://daily-brief-sync.<subdomain>.workers.dev" autocomplete="off" data-sync-field="workerUrl" />
        </div>
        <div>
          <label class="field-label" for="sync-passcode">Passphrase</label>
          <input class="input" id="sync-passcode" type="password" value="${esc(sync.passcode || '')}" placeholder="Your APP_PASSCODE secret" autocomplete="off" data-sync-field="passcode" />
        </div>
      </div>
      <p class="field-hint">Your GitHub PAT stays strictly inside Cloudflare Secrets. Only the passphrase is stored in this browser’s <code>localStorage</code>.</p>
      `
      : `
      <div class="form-grid">
        <div>
          <label class="field-label" for="sync-repo">Repository (owner/repo)</label>
          <input class="input" id="sync-repo" type="text" value="${esc(sync.repo || '')}" placeholder="myavarih/daily-brief" data-sync-field="repo" />
        </div>
        <div>
          <label class="field-label" for="sync-branch">Branch</label>
          <input class="input" id="sync-branch" type="text" value="${esc(sync.branch || 'main')}" placeholder="main" data-sync-field="branch" />
        </div>
      </div>

      <div style="margin-top: 14px;">
        <label class="field-label" for="sync-token">Fine-grained Personal Access Token (Contents: Read &amp; Write)</label>
        <input class="input" id="sync-token" type="password" value="${esc(sync.token || '')}" placeholder="github_pat_..." autocomplete="off" data-sync-field="token" />
        <p class="field-hint">Scope the token to ONLY your <code>daily-brief</code> repo with <strong>Contents: Read and write</strong>.</p>
      </div>
      `;

  return `
    <header class="masthead">
      <div class="masthead-bar">
        <span class="masthead-kicker">EDITION PROFILE</span>
        <span>${pending > 0 ? `${pending} UNSYNCED` : 'UP TO DATE'}</span>
      </div>
      <h1 class="masthead-title">Configure <em>Daily Brief</em></h1>
      <p class="masthead-dek">Shape what your Curator Agent prioritizes, mutes, and how it writes each edition.</p>
      <div class="double-rule"></div>
    </header>

    <!-- Topics -->
    <section class="config-section">
      <div class="config-section-head">
        <div>
          <h2>Topics &amp; Weights</h2>
          <p class="config-section-desc">Higher weight (1–5) gives a topic more slots in each edition.</p>
        </div>
        <button class="btn btn-sm" type="button" data-action="add-topic">
          ${ICONS.plus}
          <span>Add topic</span>
        </button>
      </div>
      <div class="topic-editor-list">
        ${topicsHtml || '<p class="field-hint">No topics yet. Click Add topic to begin.</p>'}
      </div>
    </section>

    <!-- Muted & Sources -->
    <section class="config-section">
      <div class="config-section-head">
        <div>
          <h2>Filters &amp; Sources</h2>
          <p class="config-section-desc">Mute noisy topics or steer toward preferred publications.</p>
        </div>
      </div>
      ${renderTagSection('muted_keywords', 'Muted topics & keywords', 'e.g. crypto, press release, celebrity', profile.muted_keywords)}
      ${renderTagSection('preferred_sources', 'Preferred sources', 'e.g. Hacker News, LWN.net, Godot Blog', profile.preferred_sources)}
      ${renderTagSection('blocked_sources', 'Blocked sources', 'e.g. clickbait-daily.com', profile.blocked_sources)}
    </section>

    <!-- Preferences -->
    <section class="config-section">
      <div class="config-section-head">
        <div>
          <h2>Brief Preferences</h2>
          <p class="config-section-desc">Control length, editorial depth, and writing voice.</p>
        </div>
      </div>
      <div class="form-grid">
        <div>
          <label class="field-label" for="pref-max-stories">Max stories per issue (${Number(prefs.max_stories) || 8})</label>
          <input class="input" id="pref-max-stories" type="number" min="3" max="15" value="${Number(prefs.max_stories) || 8}" data-pref-field="max_stories" />
        </div>
        <div>
          <label class="field-label" for="pref-depth">Depth</label>
          <select class="select-control" style="width:100%;padding:9px 11px;" id="pref-depth" data-pref-field="depth">
            <option value="quick_scan" ${prefs.depth === 'quick_scan' ? 'selected' : ''}>Quick Scan</option>
            <option value="balanced" ${!prefs.depth || prefs.depth === 'balanced' ? 'selected' : ''}>Balanced</option>
            <option value="deep_dive" ${prefs.depth === 'deep_dive' ? 'selected' : ''}>Deep Dive</option>
          </select>
        </div>
        <div>
          <label class="field-label" for="pref-tone">Editorial tone</label>
          <select class="select-control" style="width:100%;padding:9px 11px;" id="pref-tone" data-pref-field="tone">
            <option value="adhd_friendly" ${!prefs.tone || prefs.tone === 'adhd_friendly' ? 'selected' : ''}>Crisp &amp; ADHD-friendly</option>
            <option value="analytical" ${prefs.tone === 'analytical' ? 'selected' : ''}>Analytical</option>
            <option value="casual" ${prefs.tone === 'casual' ? 'selected' : ''}>Casual</option>
          </select>
        </div>
        <div>
          <label class="field-label" for="pref-lang">Language</label>
          <input class="input" id="pref-lang" type="text" value="${esc(prefs.language || 'en')}" placeholder="en, fa, ..." data-pref-field="language" />
        </div>
      </div>
    </section>

    <!-- 2-Way Sync -->
    <section class="config-section">
      <div class="config-section-head">
        <div>
          <h2>2-Way Sync</h2>
          <p class="config-section-desc">Commits your profile, reactions, story notes, and agent messages to your repo so your Curator Agent reads them on its next run.</p>
        </div>
      </div>

      <div class="mode-switch" role="group" aria-label="Sync mode">
        <button class="mode-option ${syncMode === 'worker' ? 'is-active' : ''}" type="button" data-action="set-sync-mode" data-mode="worker">
          Cloudflare Worker (No PAT on phone)
        </button>
        <button class="mode-option ${syncMode === 'pat' ? 'is-active' : ''}" type="button" data-action="set-sync-mode" data-mode="pat">
          Direct GitHub PAT
        </button>
      </div>

      ${syncFieldsHtml}

      <label class="toggle-row">
        <span>Auto-sync changes</span>
        <input type="checkbox" ${sync.autoSync ? 'checked' : ''} data-sync-field="autoSync" />
      </label>

      <div class="sync-actions">
        <button class="btn btn-primary" type="button" data-action="sync-now" ${state.syncStatus.state === 'syncing' ? 'disabled' : ''}>
          ${ICONS.sync}
          <span>${state.syncStatus.state === 'syncing' ? 'Syncing…' : 'Sync Now'}</span>
        </button>
        <button class="btn" type="button" data-action="test-github">Test Connection</button>
        <button class="btn" type="button" data-action="export-local">
          ${ICONS.download}
          <span>Export Local JSON</span>
        </button>
      </div>

      <div class="status-banner ${statusClass}" id="sync-status-banner">${esc(statusText)}</div>
    </section>
  `;
}
