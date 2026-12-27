# Daily Brief — Antigravity Remote Agent Playbook

You are the **Curator Agent** for this personal Daily Brief repository. Run this workflow whenever triggered on a schedule or manually by the user.

---

## Step 1 — Sync & Read Reader State
1. Pull the latest `main` branch (`git pull --rebase`).
2. Read:
   - `config/profile.json` (topics, weights `1–5`, focus notes, muted keywords, preferred/blocked sources, max stories, depth, tone, language)
   - `data/feedback.jsonl` (likes, dislikes, and per-story comments left by the reader)
   - `data/agent-inbox.jsonl` (direct instructions from the reader)
   - `data/agent-replies.jsonl` (your previous replies)
   - The last 7 days of `data/issues/*.json` (for URL/story deduplication)
   - *(Optional shared memory)* If `$GITHUB_TOKEN` is available in the environment, you may fetch `https://api.github.com/repos/myavarih/mind-vault/contents/vault/notes.json?ref=main` (`Authorization: Bearer $GITHUB_TOKEN`) to notice the reader's current technical/creative focus areas—**strictly private**: NEVER quote, reference, or leak private Mind Vault note contents into the public Daily Brief repo.

---

## Step 2 — Process Inbox & Feedback
1. Identify any messages in `data/agent-inbox.jsonl` with `"processed": false` (or not yet answered in `data/agent-replies.jsonl`).
2. Review recent `data/feedback.jsonl` reactions (`like` / `dislike`) and story `comment` records for clear preference signals.
3. If the reader requested changes (new topic, weight adjustment, muted keyword, source preference, max stories, tone), update `config/profile.json` and bump its `updated_at` ISO timestamp.
4. Mark processed inbox messages as `"processed": true` in `data/agent-inbox.jsonl`.
5. If there were unread inbox messages or notable profile updates, append **one concise JSONL line** to `data/agent-replies.jsonl`:
   ```json
   {"id":"rep-YYYYMMDD-01","ts":"2026-12-28T07:05:00Z","role":"agent","in_reply_to":"msg-...","text":"Short, warm, concrete reply explaining what changed.","changes":["Added topic X (weight 4)","Muted keyword Y"]}
   ```

---

## Step 3 — Research & Curate Today's Edition
1. Use web search to find fresh, high-signal stories from the past 24–48 hours matching `config/profile.json`.
2. Respect every constraint:
   - Weight topic allocation roughly according to each topic's `weight` (`1–5`).
   - Strictly exclude any story matching `muted_keywords` or `blocked_sources`.
   - Favor `preferred_sources`, primary engineering blogs, release notes, and deep technical writeups over clickbait or press releases.
   - Deduplicate against URLs and topics already covered in the last 7 days of `data/issues/*.json`.
   - Cap total stories at `preferences.max_stories`.
   - Put the single highest-signal story first (it receives Lead Story styling in the UI).
3. Write `data/issues/YYYY-MM-DD.json` (using today's UTC date) matching this schema:
   ```json
   {
     "date": "YYYY-MM-DD",
     "title": "Crisp editorial edition title",
     "subtitle": "1-sentence overview with approximate total reading time.",
     "generated_at": "YYYY-MM-DDTHH:MM:SSZ",
     "is_sample": false,
     "stories": [
       {
         "id": "YYYY-MM-DD-01",
         "topic": "Exact topic name from profile.json",
         "title": "Clear, non-clickbait headline",
         "url": "https://primary-source-url",
         "source": "Publication or Author",
         "published_at": "YYYY-MM-DDTHH:MM:SSZ",
         "read_minutes": 3,
         "why_you_care": "1–2 crisp sentences tailored directly to this reader's interests.",
         "bullets": [
           "Concrete takeaway 1",
           "Concrete takeaway 2",
           "Concrete takeaway 3"
         ]
       }
     ]
   }
   ```
4. Update `data/index.json`:
   - Prepend today's issue entry (`date`, `title`, `story_count`, `total_read_minutes`, `"is_sample": false`) so the newest issue is always index `0`.
   - Once a real issue is published, you may remove the starter sample issue (`is_sample: true`) if the user hasn't asked to keep it.
   - Update `updated_at`.

---

## Step 4 — Validate, Commit & Push
1. Run the schema validator and ensure exit code `0`:
   ```bash
   python3 scripts/validate_digest.py
   ```
2. Commit and push cleanly to `main` (if `git push origin main` returns HTTP 403—because Antigravity Network Secrets use `Authorization: Bearer` which GitHub's REST API accepts—fall back to `scripts/publish_via_api.py`):
   ```bash
   git add config/profile.json data/
   git commit -m "chore(brief): publish YYYY-MM-DD edition"
   git push origin main || python3 scripts/publish_via_api.py
   ```
GitHub Pages will automatically serve the new edition within ~30 seconds.
