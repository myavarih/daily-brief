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

### 2. Enable 2-Way GitHub Sync (Optional, ~1 min)
1. Create a **fine-grained Personal Access Token** at GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens.
2. Scope it **only** to your `daily-brief` repository with **Contents: Read and write**.
3. Open **Daily Brief → Config → GitHub 2-Way Sync**, enter `owner/repo`, `main`, and paste your token (stored strictly in your browser's `localStorage`, never committed).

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
