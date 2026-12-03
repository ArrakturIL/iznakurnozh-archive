import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const script = fileURLToPath(new URL('../../scripts/check-change-scope.mjs', import.meta.url));

function repo(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'izna-scope-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Build Scope Test');
  git('config', 'user.email', 'ci@example.invalid');
  function write(path, contents) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), contents);
  }
  function commit(message) {
    git('add', '-A');
    git('commit', '-q', '-m', message);
    return git('rev-parse', 'HEAD');
  }
  function run(mode, env) {
    return spawnSync(process.execPath, [script, mode], { cwd, encoding: 'utf8', env: { ...process.env,
      VERCEL_GIT_PREVIOUS_SHA: '', VERCEL_GIT_COMMIT_SHA: '', CHANGE_BASE: '', CHANGE_HEAD: '', CHANGE_COMPARISON: '', ...env } });
  }
  write('src/test.ts', 'export const x = 1;\n');
  const base = commit('Last deployed');
  return { git, write, commit, run, base };
}

const vercel = (r, base, head) => r.run('vercel', { VERCEL_GIT_PREVIOUS_SHA: base, VERCEL_GIT_COMMIT_SHA: head }).status;
function ci(r, base, head, comparison = 'range') {
  const result = r.run('ci', { CHANGE_BASE: base, CHANGE_HEAD: head, CHANGE_COMPARISON: comparison });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

test('only docs, design and Markdown since deployed SHA can skip', t => {
  const r = repo(t);
  r.write('docs/notes with a space.md', 'change');
  r.write('design/image.svg', '<svg/>');
  r.write('README.md', 'change');
  const head = r.commit('Docs only');
  assert.equal(vercel(r, r.base, head), 0);
  assert.equal(ci(r, r.base, head), 'run_app=false');
});

test('a final docs commit may not hide an earlier application change', t => {
  const r = repo(t);
  r.write('src/test.ts', 'export const x = 2;\n');
  r.commit('App change');
  r.write('README.md', 'change');
  const head = r.commit('Final docs change');
  const old = spawnSync('git',['diff','--quiet','HEAD^','HEAD','--','.',':(exclude)*.md',':(exclude)docs/',':(exclude)design/'],
    { cwd: r.git('rev-parse','--show-toplevel') });
  assert.equal(old.status, 0, 'old PR guard demonstrably skips the mixed push');
  assert.equal(vercel(r, r.base, head), 1);
  assert.equal(ci(r, r.base, head), 'run_app=true');
});

test('unknown, same, malformed and non-ancestor deployment SHAs always build', t => {
  const r = repo(t);
  r.git('switch','-q','-c','other');
  r.write('docs/older.md','one');
  const unrelated = r.commit('Divergent deploy');
  r.git('switch','-q','main');
  r.write('README.md','two');
  const head = r.commit('Docs');
  for(const base of ['',head,'0'.repeat(40),'a'.repeat(40),unrelated,'--output=foo']) assert.equal(vercel(r, base, head),1);
  assert.equal(ci(r, '', head), 'run_app=true');
  assert.equal(vercel(r, r.base, ''), 1);
});

test('pull request ignores application changes made only on diverged main', t => {
  const r = repo(t);
  r.git('switch','-q','-c','docs');
  r.write('README.md','new docs');
  const head = r.commit('Docs');
  r.git('switch','-q','main');
  r.write('src/test.ts','export const x = 2;\n');
  const main = r.commit('Main only change');
  assert.equal(ci(r, main, head, 'pr'), 'run_app=false');
  assert.equal(ci(r, main, head), 'run_app=true');
});

test('moving an application file to docs does not hide its removal', t => {
  const r = repo(t);
  r.write('docs/marker.md','');
  r.git('mv','src/test.ts','docs/test.ts');
  const head = r.commit('Move source');
  assert.equal(vercel(r, r.base, head),1);
  assert.equal(ci(r, r.base, head), 'run_app=true');
});
