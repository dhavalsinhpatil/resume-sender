// One command to run Pratik's dashboard on http://localhost:3000
//   npm start        (from the repo root)
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const backend = path.join(root, 'backend');
const frontend = path.join(root, 'frontend');

function run(cmd, args, cwd, env = {}) {
  const r = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...env },
  });
  if (r.status !== 0) {
    console.error(`\nFailed: ${cmd} ${args.join(' ')} (in ${cwd})`);
    process.exit(r.status || 1);
  }
}

if (!fs.existsSync(path.join(backend, 'node_modules'))) run('npm', ['install'], backend);
if (!fs.existsSync(path.join(frontend, 'node_modules'))) run('npm', ['install'], frontend);
run('npm', ['run', 'build'], frontend, { VITE_API_BASE_URL: '/api' });

process.env.PORT = process.env.PORT || '3000';
console.log(`\nOpen http://localhost:${process.env.PORT}\n`);
require(path.join(backend, 'src', 'server.js'));
