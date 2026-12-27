#!/usr/bin/env python3
"""
Fallback publisher for Antigravity Remote Agents where `git push` to GitHub HTTP
is blocked (403) or incompatible with Bearer-only Network Secret proxies.

Pushes files changed between `origin/main` and `HEAD` directly to GitHub via the
REST Contents API (`https://api.github.com`) using `Authorization: Bearer $GITHUB_TOKEN`.
"""

import base64
import json
import os
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request

REPO = os.environ.get("GITHUB_REPO", "myavarih/daily-brief")
BRANCH = os.environ.get("GITHUB_BRANCH", "main")
API = "https://api.github.com"


def run_git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def api_request(method, path, token, payload=None):
    url = f"{API}{path}"
    headers = {
        "Accept": "application/vnd.github+json",
        "Authorization": f"Bearer {token}",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "antigravity-remote-publisher/1.0",
    }
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = resp.read().decode("utf-8")
            return resp.status, json.loads(body) if body else {}
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        return e.code, body


def get_remote_sha(rel_path, token):
    q = urllib.parse.quote(rel_path, safe="/")
    status, data = api_request("GET", f"/repos/{REPO}/contents/{q}?ref={BRANCH}", token)
    if status == 200 and isinstance(data, dict):
        return data.get("sha")
    if status == 404:
        return None
    raise RuntimeError(f"GET {rel_path} failed ({status}): {data}")


def main():
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    if not token:
        print("Error: GITHUB_TOKEN is not set.", file=sys.stderr)
        sys.exit(1)

    base = "origin/main"
    try:
        diff = run_git("diff", "--name-status", f"{base}..HEAD")
    except subprocess.CalledProcessError:
        diff = run_git("diff-tree", "--no-commit-id", "--name-status", "-r", "HEAD")

    if not diff:
        print("No changed files between origin/main and HEAD; nothing to publish.")
        return

    commit_msg = run_git("log", "-1", "--pretty=%s") or "chore: publish update via API"
    lines = [ln for ln in diff.splitlines() if ln.strip()]

    for ln in lines:
        parts = ln.split("\t")
        status_code = parts[0][0]
        rel_path = parts[-1]
        q = urllib.parse.quote(rel_path, safe="/")

        if status_code == "D":
            sha = get_remote_sha(rel_path, token)
            if not sha:
                continue
            code, resp = api_request(
                "DELETE",
                f"/repos/{REPO}/contents/{q}",
                token,
                {"message": f"{commit_msg} (delete {rel_path})", "sha": sha, "branch": BRANCH},
            )
            if code not in (200, 204):
                raise RuntimeError(f"DELETE {rel_path} failed ({code}): {resp}")
            print(f"Deleted: {rel_path}")
        else:
            with open(rel_path, "rb") as f:
                content_b64 = base64.b64encode(f.read()).decode("ascii")
            sha = get_remote_sha(rel_path, token)
            payload = {
                "message": commit_msg,
                "content": content_b64,
                "branch": BRANCH,
            }
            if sha:
                payload["sha"] = sha
            code, resp = api_request("PUT", f"/repos/{REPO}/contents/{q}", token, payload)
            if code not in (200, 201):
                raise RuntimeError(f"PUT {rel_path} failed ({code}): {resp}")
            print(f"Published: {rel_path}")

    print(f"All {len(lines)} file(s) published to {REPO}@{BRANCH} via GitHub REST API.")


if __name__ == "__main__":
    main()
