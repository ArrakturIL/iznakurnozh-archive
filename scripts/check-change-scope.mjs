import { execFileSync } from 'node:child_process';

const fullSha = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;
const isDocumentation = (path) => path.startsWith('docs/') || path.startsWith('design/') || path.endsWith('.md');

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] });
}

function docsOnly(base, head, comparison) {
  if (!fullSha.test(base) || !fullSha.test(head) || base === head) return false;
  try {
    if (comparison === 'pr') {
      const common = git('merge-base', '--all', base, head).trim();
      if (!fullSha.test(common) || common === head) return false;
      base = common;
    } else {
      // For deployments, a first build, shallow clone or divergent history must build.
      git('merge-base', '--is-ancestor', base, head);
    }
    // Do not follow renames: moving source into docs still removes an app file.
    const paths = git('diff', '--no-renames', '--name-only', '-z', base, head, '--').split('\0').filter(Boolean);
    return paths.length > 0 && paths.every(isDocumentation);
  } catch {
    return false;
  }
}

const mode = process.argv[2];
const env = (name) => process.env[name] ?? '';
if (mode === 'vercel') {
  // Vercel exit 0 cancels the build; exit 1 runs it.
  process.exitCode = docsOnly(env('VERCEL_GIT_PREVIOUS_SHA'), env('VERCEL_GIT_COMMIT_SHA'), 'range') ? 0 : 1;
} else if (mode === 'ci') {
  const skip = docsOnly(env('CHANGE_BASE'), env('CHANGE_HEAD'), env('CHANGE_COMPARISON') === 'pr' ? 'pr' : 'range');
  process.stdout.write('run_app=' + (skip ? 'false' : 'true') + '\n');
} else {
  process.stderr.write('Usage: check-change-scope.mjs ci|vercel\n');
  process.exitCode = 1;
}
