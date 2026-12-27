/**
 * Minimal GitHub Contents API client (zero dependencies, UTF-8 safe, conflict-resilient).
 * Used for 2-way sync of config/profile.json, data/feedback.jsonl, and data/agent-inbox.jsonl.
 */

const API_BASE = 'https://api.github.com';

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64Utf8(b64) {
  const clean = (b64 || '').replace(/\n/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function parseRepo(repoStr) {
  const trimmed = (repoStr || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '');
  const parts = trimmed.split('/').filter(Boolean);
  if (parts.length !== 2) return null;
  return { owner: parts[0], name: parts[1], full: `${parts[0]}/${parts[1]}` };
}

function headers(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export async function testConnection({ repo, branch = 'main', token }) {
  const parsed = parseRepo(repo);
  if (!parsed) throw new Error('Repository must be formatted as owner/repo.');
  if (!token || !token.trim()) throw new Error('Fine-grained PAT is required.');

  const url = `${API_BASE}/repos/${parsed.owner}/${parsed.name}/branches/${encodeURIComponent(branch)}`;
  const res = await fetch(url, { headers: headers(token), cache: 'no-store' });

  if (res.status === 401) throw new Error('Invalid or expired GitHub token (401).');
  if (res.status === 403) throw new Error('Token lacks permission for this repository (403).');
  if (res.status === 404) throw new Error(`Repo "${parsed.full}" or branch "${branch}" not found (404).`);
  if (!res.ok) throw new Error(`GitHub API error (${res.status}).`);

  const data = await res.json();
  return {
    repo: parsed.full,
    branch: data.name,
    commitSha: data.commit?.sha?.slice(0, 7) || '',
  };
}

export async function getFile({ repo, branch = 'main', token, path }) {
  const parsed = parseRepo(repo);
  if (!parsed) throw new Error('Invalid repository format.');

  const cleanPath = path.replace(/^\/+/, '');
  const url = `${API_BASE}/repos/${parsed.owner}/${parsed.name}/contents/${cleanPath}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, { headers: headers(token), cache: 'no-store' });

  if (res.status === 404) {
    return { content: null, sha: null };
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || `Failed to read ${cleanPath} (${res.status})`);
  }

  const data = await res.json();
  return {
    content: data.content ? fromBase64Utf8(data.content) : '',
    sha: data.sha || null,
  };
}

export async function putFile({ repo, branch = 'main', token, path, content, message, sha }) {
  const parsed = parseRepo(repo);
  if (!parsed) throw new Error('Invalid repository format.');

  const cleanPath = path.replace(/^\/+/, '');
  const url = `${API_BASE}/repos/${parsed.owner}/${parsed.name}/contents/${cleanPath}`;
  const body = {
    message,
    content: toBase64Utf8(content),
    branch,
  };
  if (sha) body.sha = sha;

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      ...headers(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (res.status === 409) {
    const err = new Error('SHA conflict');
    err.status = 409;
    throw err;
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || `Failed to write ${cleanPath} (${res.status})`);
  }

  return res.json();
}

/**
 * Fetches latest remote content, merges via mergeFn(remoteText) -> nextText,
 * and commits with automatic retry on 409 SHA conflicts.
 */
export async function upsertWithMerge({ repo, branch = 'main', token, path, mergeFn, message, maxRetries = 2 }) {
  let attempt = 0;
  while (attempt <= maxRetries) {
    const { content: remoteContent, sha } = await getFile({ repo, branch, token, path });
    const nextContent = mergeFn(remoteContent);
    if (nextContent === remoteContent && sha !== null) {
      return { skipped: true, content: remoteContent };
    }
    try {
      const result = await putFile({ repo, branch, token, path, content: nextContent, message, sha });
      return { skipped: false, content: nextContent, result };
    } catch (err) {
      if (err.status === 409 && attempt < maxRetries) {
        attempt += 1;
        continue;
      }
      throw err;
    }
  }
  throw new Error(`Sync conflict on ${path} after ${maxRetries + 1} attempts.`);
}
