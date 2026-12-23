// Local probes only. No install, upgrade, login, profile selection or document read.
import { spawnSync } from 'node:child_process';
import { delimiter, join, isAbsolute } from 'node:path';
import { existsSync, realpathSync } from 'node:fs';

function finish(state, data = {}) {
  console.log(JSON.stringify({state, ...data}));
  process.exitCode = state === 'CHECK_FAILED' ? 1 : 0;
}
function binary() {
  for (const dir of (process.env.PATH || '').split(delimiter)) {
    const root = dir.replace(/^"|"$/g, '');
    if (!isAbsolute(root)) continue;
    for (const rel of ['lark-cli', 'node_modules/@larksuite/cli/bin/lark-cli',
      '../lib/node_modules/@larksuite/cli/bin/lark-cli']) {
      const target = join(root, rel + (process.platform === 'win32' ? '.exe' : ''));
      if (!existsSync(target)) continue;
      // Bypass the npm wrapper: a missing binary should not initiate a download.
      if (rel === 'lark-cli' && process.platform !== 'win32') {
        const real = realpathSync(target);
        if (real.endsWith('/@larksuite/cli/scripts/run.js')) {
          const native = join(real, '../../bin/lark-cli');
          if (existsSync(native)) return native;
          continue;
        }
      }
      return target;
    }
  }
}
function inspect() {
  const bin = binary();
  if (!bin) return finish('CLI_NOT_FOUND');
  const profile = process.env.YUGUAN_FEISHU_PROFILE || '';
  if (profile && !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/.test(profile)) return finish('CHECK_FAILED',{step:'profile-name'});
  const run = (...args) => spawnSync(bin,args,{
    encoding:'utf8', shell:false, windowsHide:true, timeout:15000,
    env:{...process.env,LARKSUITE_CLI_NO_UPDATE_NOTIFIER:'1',LARKSUITE_CLI_NO_SKILLS_NOTIFIER:'1'}
  });
  const v = run('--version');
  const version = v.stdout?.match(/\d+\.\d+\.\d+/)?.[0];
  if (v.status !== 0 || !version) return finish('CHECK_FAILED',{step:'version'});
  const list = run('profile','list');
  if (list.status !== 0) return finish('CHECK_FAILED',{version,step:'profile-list'});
  const profiles = JSON.parse(list.stdout);
  if (!Array.isArray(profiles)) return finish('CHECK_FAILED',{version,step:'profile-list'});
  const info = { version, profiles:profiles.length, namedProfile:Boolean(profile) };
  if (profile && !profiles.some(p=>p.name===profile)) return finish('PROFILE_NOT_FOUND',info);
  const args=profile ? ['--profile',profile] : [];
  const r=run(...args,'auth','status','--json');
  let status;
  try { status=JSON.parse(r.stdout?.trim() || r.stderr); }
  catch { return finish('CHECK_FAILED',{...info,step:'auth-status'}); }
  if (status?.error?.subtype==='not_configured' && !profiles.length && !profile)
    return finish('NO_APP', info);
  if (r.status!==0 || !status?.appId) return finish('CHECK_FAILED',{...info,step:'auth-status'});
  if (status.credentialSource !== 'local' || !profiles.length) return finish('CHECK_APP_SOURCE',info);
  const u=status.identities?.user;
  if (!u?.available || u.status!=='ready' || u.tokenStatus!=='valid') return finish('AUTH_REQUIRED',info);
  const auth=run(...args,'auth','check','--scope','docx:document:readonly','--json');
  let result;
  try { result=JSON.parse(auth.stdout?.trim() || auth.stderr); }
  catch { return finish('CHECK_FAILED',{...info,step:'scope'}); }
  if (auth.status===0 && result.ok===true && result.granted?.includes('docx:document:readonly'))
    return finish('LOCAL_READ_SCOPE_OK',info);
  if (result.missing?.includes('docx:document:readonly')) return finish('READ_SCOPE_MISSING',info);
  return finish('CHECK_FAILED',{...info,step:'scope'});
}
try { inspect(); } catch { finish('CHECK_FAILED',{step:'unexpected-response'}); }
