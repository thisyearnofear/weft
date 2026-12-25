import { keccak256, stringToBytes } from 'viem';

/**
 * Public GitHub pull-request evidence — a canonical, deterministic snapshot a
 * work order can commit to. Fetching is explicit and unauthenticated; the
 * digest commits to the manifest bytes exactly as produced by
 * `JSON.stringify(evidence)`.
 */

export type PullEvidence = {
  schema: 'weft.github-pr.v1';
  repository: string;
  pull: number;
  head: string;
  base: string;
  mergedAt: string | null;
  mergeCommit: string | null;
  checks: { id: number; name: string; status: string; conclusion: string | null }[];
};

export function evidenceDigest(m: PullEvidence) {
  return keccak256(stringToBytes(JSON.stringify(m)));
}

const PR_URL = /^https:\/\/github\.com\/([a-z0-9-]+)\/([a-z0-9_.-]+)\/pull\/([1-9]\d{0,8})\/?$/i;
const HEX40 = /^[0-9a-f]{40}$/;

type Json = Record<string, unknown>;

async function getJson(url: string, signal: AbortSignal): Promise<Json> {
  const res = await fetch(url, {
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal,
    headers: { accept: 'application/vnd.github+json' },
  });
  if (!res.ok) throw new Error(`GitHub responded ${res.status} for this pull request.`);
  const data: unknown = await res.json();
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error('Unexpected GitHub response shape.');
  return data as Json;
}

export async function collectPull(url: string, signal: AbortSignal): Promise<PullEvidence> {
  const m = PR_URL.exec(url.trim());
  if (!m) throw new Error('Expected a public pull request URL like https://github.com/owner/repo/pull/123');
  const [, owner, repo, numStr] = m;
  if (repo === '.' || repo === '..') throw new Error('Invalid repository name.');
  const pull = Number(numStr);

  const pr = await getJson(`https://api.github.com/repos/${owner}/${repo}/pulls/${pull}`, signal);

  // validate: right repo + number, pinned full SHAs
  const head = pr.head as Json | undefined;
  const base = pr.base as Json | undefined;
  const headSha = head?.sha, baseSha = base?.sha;
  const baseRepo = (base?.repo as Json | undefined)?.full_name;
  if (pr.number !== pull || typeof baseRepo !== 'string' || baseRepo.toLowerCase() !== `${owner}/${repo}`.toLowerCase())
    throw new Error('GitHub returned a different pull request.');
  if (typeof headSha !== 'string' || !HEX40.test(headSha) || typeof baseSha !== 'string' || !HEX40.test(baseSha))
    throw new Error('Pull request SHAs are missing or malformed.');
  // head.repo may be null on deleted forks — only head.sha is required

  const merged = pr.merged === true;
  if (merged && (typeof pr.merged_at !== 'string' || typeof pr.merge_commit_sha !== 'string' || !HEX40.test(pr.merge_commit_sha)))
    throw new Error('Merged pull request is missing its merge timestamp or commit SHA.');
  const mergedAt = merged ? (pr.merged_at as string) : null;
  const mergeCommit = merged ? (pr.merge_commit_sha as string) : null;

  // latest check-runs on the head commit, in the base repo
  const cr = await getJson(
    `https://api.github.com/repos/${owner}/${repo}/commits/${headSha}/check-runs?per_page=100&filter=latest`,
    signal,
  );
  const runs = cr.check_runs;
  const total = cr.total_count;
  if (!Array.isArray(runs) || typeof total !== 'number' || total !== runs.length || runs.length > 100)
    throw new Error('Check-run list is incomplete or unavailable.');
  const checks = runs.map((r): PullEvidence['checks'][number] => {
    const run = r as Json;
    if (typeof run.id !== 'number' || typeof run.name !== 'string' || typeof run.status !== 'string')
      throw new Error('Check-run shape is unexpected.');
    if (run.head_sha !== headSha) throw new Error('Check-run is pinned to a different commit.');
    return {
      id: run.id,
      name: run.name,
      status: run.status,
      conclusion: typeof run.conclusion === 'string' ? run.conclusion : null,
    };
  }).sort((a, b) => a.id - b.id);

  return {
    schema: 'weft.github-pr.v1',
    repository: `${owner}/${repo}`.toLowerCase(),
    pull,
    head: headSha,
    base: baseSha,
    mergedAt,
    mergeCommit,
    checks,
  };
}
