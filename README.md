# Daily Brief

A calm, ADHD-friendly personal news digest PWA curated by your **Antigravity Remote Agent** and hosted free on **GitHub Pages** (`https://<username>.github.io/daily-brief/`). Zero backend, zero build step, zero bundler.

## 3-Step Setup

### 1. Push & Enable GitHub Pages
```bash
git remote add origin git@github.com:<username>/daily-brief.git
git push -u origin main
```
Then open **Settings → Pages** in your GitHub repo and set **Source** to **Deploy from a branch → `main` / `/ (root)`**.
Because every asset uses relative `./` paths, it deploys cleanly at `<username>.github.io/daily-brief/` without conflicting with your root portfolio site.

### 2. Enable 2-Way Sync via Cloudflare Worker (~2 min, No PAT on Phone)
Your fine-grained GitHub PAT stays strictly inside **Cloudflare Worker Secrets** — your phone and laptop only need a short passphrase, and the Worker only allows reads/writes to `config/profile.json`, `data/feedback.jsonl`, and `data/agent-inbox.jsonl`.

1. Create a **fine-grained PAT** at GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens, scoped **only** to `myavarih/daily-brief` with **Contents: Read and write**.
2. Deploy `worker/index.js` using **either** method:
   - **Option A — Cloudflare Dashboard (zero CLI):**
     1. Open **Cloudflare Dashboard → Workers & Pages → Create Worker** (e.g. `daily-brief-sync`).
     2. Paste the contents of [`worker/index.js`](worker/index.js) and click **Deploy**.
     3. Under **Settings → Variables and Secrets**, add:
        - **Secrets:** `GITHUB_TOKEN` (your fine-grained PAT) and `APP_PASSCODE` (your chosen passphrase).
        - **Variables:** `GITHUB_REPO=myavarih/daily-brief`, `GITHUB_BRANCH=main`, `ALLOWED_ORIGIN=https://myavarih.github.io`.
   - **Option B — Wrangler CLI:**
     ```bash
     cd worker
     npx wrangler deploy
     npx wrangler secret put GITHUB_TOKEN
     npx wrangler secret put APP_PASSCODE
     ```
3. Open **Daily Brief → Config → 2-Way Sync**, keep **Cloudflare Worker (No PAT on phone)** selected, paste your Worker URL (`https://daily-brief-sync.<subdomain>.workers.dev`) and passphrase, and tap **Test Connection**.

*(Prefer direct GitHub API without a Worker? Switch the mode toggle in Config to **Direct GitHub PAT** and enter your repo, branch, and PAT.)*

Now your topic edits, likes/dislikes, inline story comments, and agent messages commit directly to your repo!

### 3. Start Your Scheduled Antigravity Remote Agent
Run an interactive or scheduled Remote Agent inside this repo:
```bash
agy --remote-agent
```
Inside Antigravity, schedule a daily run with `/schedule` (e.g. `0 7 * * *`) using this prompt:
```text
Read AGENT_INSTRUCTIONS.md, process any unread inbox messages or feedback, curate today's Daily Brief, run python3 scripts/validate_digest.py, and push to main.
```

## Local Preview & Validation
```bash
python3 scripts/validate_digest.py
python3 -m http.server 8080
```
Open `http://localhost:8080` in your browser.
