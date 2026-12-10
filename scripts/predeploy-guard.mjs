#!/usr/bin/env node
/**
 * Pre-publish guard for the Psychic Studio production release.
 *
 * Why this exists: more than one agent publishes to this Pages project (blog work,
 * checkout work). A release built from a stale base silently reverts whatever landed
 * on main or in production after that base was taken.
 *
 * Usage, around a full release:
 *   node scripts/predeploy-guard.mjs snapshot   # after `git pull`/rebase, before the build
 *   npm run build:release
 *   node scripts/predeploy-guard.mjs check      # immediately before `wrangler pages deploy`
 *
 * `check` fails (exit 1) and prints what to do when:
 *   - HEAD does not contain origin/main (someone pushed; rebase and rebuild)
 *   - the working tree HEAD changed since the snapshot (the build no longer matches source)
 *   - the live site's asset fingerprint changed since the snapshot (production moved
 *     while this build was running; rebuild from the newer base)
 *
 * A failed check means: rebuild, do not deploy.
 */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const SNAPSHOT_PATH = process.env.RELEASE_GUARD_SNAPSHOT || '/tmp/psychic-release-guard.json';
const ORIGIN_BRANCH = 'origin/main';
const SITE = 'https://thepsychicstudio.com';
// The homepage carries the main bundle; the checkout page carries the checkout chunk,
// which is what concurrent checkout work changes. Keep this list short and stable.
const PROBE_PAGES = ['/', '/blog', '/checkout/closure-and-moving-on'];

function git(args) {
  return execSync(`git ${args}`, { encoding: 'utf8' }).trim();
}

function isAncestor(ancestor, descendant) {
  try {
    execSync(`git merge-base --is-ancestor ${ancestor} ${descendant}`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function liveFingerprint() {
  const chunks = [];
  for (const page of PROBE_PAGES) {
    const res = await fetch(SITE + page, { headers: { 'cache-control': 'no-cache' } });
    if (!res.ok) throw new Error(`probe ${page} returned ${res.status}`);
    const html = await res.text();
    const assets = [...new Set(html.match(/\/assets\/[A-Za-z0-9_.-]+\.(?:js|css)/g) || [])].sort();
    chunks.push(`${page}=${assets.join(',')}`);
  }
  return createHash('sha256').update(chunks.join('|')).digest('hex').slice(0, 16);
}

function fail(lines) {
  console.error('\nPRE-PUBLISH GUARD: BLOCKED\n');
  for (const line of lines) console.error(`  ${line}`);
  console.error('\nDo not deploy this build. Rebuild, then re-run the check.\n');
  process.exit(1);
}

const mode = process.argv[2];

if (mode === 'snapshot') {
  const commit = git('rev-parse HEAD');
  const fingerprint = await liveFingerprint();
  const record = {
    commit,
    originMain: git(`rev-parse ${ORIGIN_BRANCH}`),
    liveFingerprint: fingerprint,
    at: new Date().toISOString(),
  };
  writeFileSync(SNAPSHOT_PATH, JSON.stringify(record, null, 2));
  console.log(`snapshot: commit ${commit.slice(0, 7)}, live fingerprint ${fingerprint}`);
  process.exit(0);
}

if (mode === 'check') {
  let record;
  try {
    record = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8'));
  } catch {
    fail([`no snapshot at ${SNAPSHOT_PATH}.`, 'Run `node scripts/predeploy-guard.mjs snapshot` before building.']);
  }

  // 1. Bring origin up to date, then make sure this build's base contains it.
  try {
    git('fetch --quiet origin main');
  } catch {
    fail(['could not reach origin to verify the base commit.', 'Check network access, then re-run the check.']);
  }
  const originMain = git(`rev-parse ${ORIGIN_BRANCH}`);
  const head = git('rev-parse HEAD');
  if (!isAncestor(originMain, head)) {
    fail([
      `HEAD ${head.slice(0, 7)} does not contain ${ORIGIN_BRANCH} ${originMain.slice(0, 7)}.`,
      'Someone pushed to main after this build started. Rebase onto origin/main and rebuild.',
    ]);
  }

  // 2. The build must still match the source it was built from.
  if (head !== record.commit) {
    fail([
      `HEAD moved from ${record.commit.slice(0, 7)} to ${head.slice(0, 7)} since the snapshot.`,
      'The build on disk no longer matches source. Rebuild.',
    ]);
  }

  // 3. Production must not have moved while this build was running.
  let live;
  try {
    live = await liveFingerprint();
  } catch (err) {
    fail([`could not fingerprint the live site: ${err.message}`, 'Verify the site is reachable, then re-run the check.']);
  }
  if (live !== record.liveFingerprint) {
    fail([
      `live asset fingerprint changed since the snapshot (${record.liveFingerprint} -> ${live}).`,
      'Another release reached production after this build started. Pull it in and rebuild.',
    ]);
  }

  console.log(`check: OK. HEAD ${head.slice(0, 7)} contains ${ORIGIN_BRANCH}, production unchanged since snapshot.`);
  process.exit(0);
}

console.error('usage: node scripts/predeploy-guard.mjs <snapshot|check>');
process.exit(2);
