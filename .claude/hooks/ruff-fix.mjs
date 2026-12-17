// PostToolUse (Edit|Write|MultiEdit): ruff-fix the edited .py file. Silent on success; findings go to stderr, exit 2.
import { spawnSync } from 'node:child_process';

let input = '';
process.stdin.on('data', (d) => (input += d)).on('end', () => {
  const file = JSON.parse(input || '{}').tool_input?.file_path;
  if (!file?.endsWith('.py')) process.exit(0);
  // --force-exclude: pyproject.toml deliberately skips legacy paths (models/, util/, ...); keep skipping them.
  const r = spawnSync('uv', ['run', '--locked', 'ruff', 'check', '--fix', '--force-exclude', file], { encoding: 'utf8' });
  if (r.error?.code === 'ENOENT') process.exit(0); // shortcut: no uv on this machine, skip; CI still gates
  if (r.status !== 0) {
    console.error(r.stdout + r.stderr);
    process.exit(2);
  }
});
