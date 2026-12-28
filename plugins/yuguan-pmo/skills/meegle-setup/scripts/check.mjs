import { matches, resolveCli, run, json } from '../../../scripts/cli.mjs';

const projectPin = '8828c236f005efd180ca135dc2c918de7ac8b97ecc9ab84789d71e9c1723993b';
const correctHost = host => typeof host === 'string' &&
  host.toLowerCase().replace(/\.$/, '') === 'project.feishu.cn';

function check() {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--verify'))
    throw new Error('用法 node check.mjs [--verify]');
  const cli = resolveCli('meegle');
  const version = run(cli, ['--version'], 'Meegle CLI 无法启动，请检查安装及 PATH。').trim();
  if (!/^v?\d+\.\d+\.\d+([+-][\w.-]+)?$/.test(version))
    throw new Error('无法识别 Meegle CLI 版本，请检查命令来源。');
  if (!args.length) return { version, state: 'LOCAL_OK' };

  const profile = process.env.YUGUAN_MEEGLE_PROFILE;
  if (profile && !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/.test(profile))
    throw new Error('请核实 Meegle 个人配置名。');
  if (process.env.MEEGLE_USER_ACCESS_TOKEN) return { version, state: 'CHECK_IDENTITY' };
  if (process.env.MEEGLE_HOST && !correctHost(process.env.MEEGLE_HOST))
    return { version, state: 'HOST_MISMATCH' };
  function query(command, failure) {
    return json(cli, [...(profile ? ['--profile', profile] : []), ...command, '--format', 'json'], failure);
  }

  const auth = query(['auth', 'status'], '无法查询登录状态，请检查网络、版本和个人配置。');
  if (typeof auth?.authenticated !== 'boolean') throw new Error('无法识别登录状态。');
  if (auth.host && !correctHost(auth.host)) return { version, state: 'HOST_MISMATCH' };
  if (!auth.authenticated) return { version, state: 'LOGIN_REQUIRED' };
  if (!correctHost(auth.host)) return { version, state: 'HOST_MISMATCH' };

  // Search returns recent spaces only. Verify access to the exact space using
  // type metadata, without touching any individual work item.
  for (let page = 1; ; page++) {
    const data = query(['project', 'search', '--page-num', String(page)], '已登录，查询最近访问的空间失败。');
    if (!data?.pagination || data.pagination.page_num !== page ||
        typeof data.pagination.has_more !== 'boolean' ||
        !(Array.isArray(data.projects) || (data.projects == null && data.pagination.total === 0)))
      throw new Error('已登录，无法核实空间列表。');
    const target = data.projects?.find(p => matches('project', p.project_key, projectPin));
    if (target) {
      const types = query(['workitem', 'meta-types', '--project-key', target.project_key],
        '已登录，无法读取目标空间的工作项类型。请检查网络和空间权限。');
      if (!Array.isArray(types?.list) || !types.list.length)
        throw new Error('已登录，目标空间未返回可见的工作项类型。');
      return { version, state: 'SPACE_VERIFIED' };
    }
    if (!data.pagination.has_more) return { version, state: 'SPACE_NOT_RECENT' };
    if (!data.projects?.length || page >= 100) throw new Error('空间列表不完整，暂时无法确认访问。');
  }
}

try {
  console.log(JSON.stringify(check()));
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
