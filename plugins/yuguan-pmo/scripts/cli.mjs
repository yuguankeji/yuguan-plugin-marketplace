import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';

// Match stable identifiers supplied to the employee by the service.
// The service, not the fingerprint, controls access.
export function matches(kind, value, pin) {
  return typeof value === 'string' &&
    createHash('sha256').update(kind + '/' + value).digest('hex') === pin;
}

// Windows npm shims are batch files. Invoke their installed JS entry point
// directly so that arguments never pass through a command shell.
export function resolveCli(name) {
  if (process.platform !== 'win32') return [name];
  const entry = name === 'meegle'
    ? 'node_modules/@lark-project/meegle/bin/meegle.js'
    : 'node_modules/@larksuite/cli/scripts/run.js';
  for (const part of (process.env.PATH || '').split(delimiter)) {
    const dir = part.replace(/^"|"$/g, '');
    if (!isAbsolute(dir)) continue;
    const exe = join(dir, name + '.exe');
    if (existsSync(exe)) return [exe];
    const runner = join(dir, entry);
    if (existsSync(join(dir, name + '.cmd')) && existsSync(runner))
      return [process.execPath, runner];
  }
  throw new Error('找不到 ' + name + '，请检查安装位置与 PATH。');
}

export function run([bin, ...prefix], args, failure) {
  try {
    return execFileSync(bin, [...prefix, ...args], {
      encoding: 'utf8', timeout: 45000, maxBuffer: 10 * 1024 * 1024,
      windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, MEEGLE_NO_UPDATE_CHECK: '1',
        LARKSUITE_CLI_NO_UPDATE_NOTIFIER: '1', LARKSUITE_CLI_NO_SKILLS_NOTIFIER: '1' }
    });
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error('找不到 CLI，请检查安装位置与 PATH。');
    // Subprocess errors may contain tenant identifiers or authentication data.
    throw new Error(failure);
  }
}

export function json(cli, args, failure) {
  const result = run(cli, args, failure);
  try { return JSON.parse(result); } catch { throw new Error(failure); }
}
