// Runs a command with this folder's Python virtual environment, on Windows, macOS or Linux.
//   node apps/api-py/run.mjs --setup            create .venv and install requirements-dev.txt
//   node apps/api-py/run.mjs --int              run the integration tests
//   node apps/api-py/run.mjs -m uvicorn ...     run python with any arguments
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const win = process.platform === 'win32';
const venvPython = join(here, '.venv', win ? 'Scripts/python.exe' : 'bin/python');
const args = process.argv.slice(2);

function run(cmd, cmdArgs) {
  const r = spawnSync(cmd, cmdArgs, { cwd: here, stdio: 'inherit', env: process.env });
  if (r.error) throw r.error;
  return r.status ?? 1;
}

if (args[0] === '--setup') {
  if (!existsSync(venvPython)) {
    const status = run(win ? 'python' : 'python3', ['-m', 'venv', '.venv']);
    if (status) process.exit(status);
  }
  process.exit(run(venvPython, ['-m', 'pip', 'install', '-r', 'requirements-dev.txt']));
}

if (args[0] === '--int') {
  // Integration tests empty their database, so they use a separate one (created once with:
  //   docker compose exec postgres createdb -U stream streamsphere_test).
  process.env.TEST_DATABASE_URL ??= 'postgresql://stream:stream@localhost:5432/streamsphere_test';
  args.splice(0, 1, '-m', 'pytest', '-m', 'integration');
}

if (!existsSync(venvPython)) {
  console.error('Python environment not found. Run first:  npm run setup:api');
  process.exit(1);
}
process.exit(run(venvPython, args));
