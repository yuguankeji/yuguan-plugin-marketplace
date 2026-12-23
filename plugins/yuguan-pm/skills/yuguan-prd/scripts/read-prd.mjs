// Only this file talks to Feishu. No document text or login material is cached.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join, isAbsolute } from 'node:path';

function fail(message) { throw new Error(message); }
const config = join(homedir(), '.config', 'yuguan-pm', 'index-url.txt');
// Match stable IDs returned under the employee's account. Names can change.
// These checks select resources; Feishu still enforces every permission.
const pins = {
  space: 'c95193615caf6131915a5e2a49e7faa3172e547eaba352a5f8b41de9e9bcdaf1',
  index: 'be7d8974f854388f1d03f391407b561bd95f46fb15d7edf770af48907411ed29',
  origin: '8a90cd10fcf6ade09b3c53ed21cc92512e5a7b272e16cba9d1a552c673b72f3b'
};
function matches(kind, value) {
  return typeof value === 'string' &&
    createHash('sha256').update(kind + '/' + value, 'utf8').digest('hex') === pins[kind];
}
const routes = {
  guide: { label: /^PRD编写与管理规范$/i, title: /^产品需求文档[（(]PRD[）)]编写与管理规范$/i },
  product: { label: /^产品需求[（(]PRD[）)]$/i, title: /^产品需求模板[（(]PRD[）)]$/i },
  iteration: { label: /^迭代需求[（(]PRD[）)]$/i, title: /^迭代需求模板[（(]PRD[）)]$/i }
};

function wiki(raw) {
  let url;
  try { url = new URL(raw); } catch { fail('入口或关联链接格式无效。'); }
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.feishu\.cn$/.test(url.hostname) ||
      url.username || url.password || url.port || !/^\/wiki\/[a-zA-Z0-9]+\/?$/.test(url.pathname) ||
      !matches('origin', url.origin)) fail('仅接受指定组织的飞书知识库链接。');
  return url.origin + url.pathname.replace(/\/$/, '');
}

function resolveCli() {
  if (process.platform !== 'win32') return ['lark-cli'];
  for (const part of (process.env.PATH || '').split(delimiter)) {
    if (!part) continue;
    const bin = part.replace(/^"|"$/g, '');
    if (!isAbsolute(bin)) continue;
    const exe = join(bin, 'lark-cli.exe');
    if (existsSync(exe)) return [exe];
    const runner = join(bin, 'node_modules', '@larksuite', 'cli', 'scripts', 'run.js');
    if (existsSync(runner) && existsSync(join(bin, 'lark-cli.cmd'))) return [process.execPath, runner];
  }
  fail('找不到 lark-cli。请检查飞书 CLI 的安装及 PATH。');
}

function read(cli, kind, command, scope) {
  let result;
  const profile = process.env.YUGUAN_FEISHU_PROFILE || '';
  if (profile && !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/.test(profile)) fail('请核实本机的个人应用配置名。');
  const args = profile ? ['--profile',profile] : [];
  try {
    const raw = execFileSync(cli[0], [...cli.slice(1), ...args, ...command, '--as', 'user'], {
      encoding: 'utf8', timeout: 45000, maxBuffer: 10 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, shell: false,
      env: { ...process.env, LARKSUITE_CLI_NO_UPDATE_NOTIFIER:'1', LARKSUITE_CLI_NO_SKILLS_NOTIFIER:'1' }
    });
    result = JSON.parse(raw);
  } catch (err) {
    if (err.code === 'ENOENT') fail('未找到 lark-cli。');
    fail(kind + '读取失败。请检查网络、个人登录、访问范围和只读权限 ' + scope + '。');
  }
  if (!result?.ok || result.identity !== 'user' || !result.data)
    fail(kind + '未返回个人身份下的有效结果。');
  return result.data;
}

function locate(cli) {
  const all = ['--page-all', '--page-limit', '0'];
  const spaces = read(cli, '知识空间列表', ['wiki', '+space-list', ...all], 'wiki:space:retrieve');
  const selected = spaces.spaces?.filter(s => matches('space', s.space_id)) || [];
  if (spaces.has_more || selected.length !== 1)
    fail('未能唯一定位目标知识库。请核对工作账号及知识库成员权限。');
  const id = selected[0].space_id;
  const root = read(cli, '知识库根目录', ['wiki', '+node-list', '--space-id', id, ...all], 'wiki:node:retrieve');
  const nodes = root.nodes?.filter(n => n.space_id === id && n.obj_type === 'docx' &&
    n.node_type === 'origin' && matches('index', n.node_token)) || [];
  if (root.has_more || nodes.length !== 1 || !/^[a-zA-Z0-9]+$/.test(nodes[0].obj_token || ''))
    fail('模板目录不可见或已迁移。请知识库管理员核对目录位置和阅读权限。');
  return nodes[0].obj_token;
}

function indexDocument(cli, given) {
  // Existing installations may already have a direct link and only document scope.
  let cached = process.env.YUGUAN_PM_INDEX_URL;
  if (!given && !cached && existsSync(config)) {
    try { cached = readFileSync(config, 'utf8').trim(); } catch { /* use discovery */ }
  }
  if (given || cached) {
    let direct;
    try { direct = wiki(given || cached); } catch { /* check explicit override below */ }
    if (direct && matches('index', direct.split('/').at(-1))) return direct;
    if (given) fail('指定入口与固定目录不匹配，已停止。');
  }
  return locate(cli);
}

function fetchDoc(cli, url, kind) {
  const doc = read(cli, kind, ['docs', '+fetch', '--doc', url, '--detail', 'with-ids'], 'docx:document:readonly').document;
  if (!doc?.content || doc.revision_id == null)
    fail(kind + '未返回个人身份下的完整文档。');
  const title = doc.content.match(/<title\b[^>]*>(.*?)<\/title>/s)?.[1]?.replace(/<[^>]+>/g, '') || '';
  return { url, title, revision:doc.revision_id, content:doc.content };
}

function resolveLink(index, route) {
  const found = new Set();
  for (const a of index.content.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>(.*?)<\/a>/gs)) {
    const name = a[2].replace(/<[^>]*>/g, '').replace(/\s+/g, '').replace(/^\d+[A-Za-z]?/, '');
    if (route.label.test(name)) found.add(wiki(a[1]));
  }
  if (found.size !== 1) fail('目录缺少所选文档或有多个匹配项。请核对目录中的链接名称。');
  return [...found][0];
}

try {
  const [mode, option, given, ...extra] = process.argv.slice(2);
  if (!Object.hasOwn(routes, mode) || extra.length || (option !== undefined && (option !== '--index' || !given)))
    fail('用法：node read-prd.mjs guide|product|iteration [--index URL]');
  const cli = resolveCli();
  const index = fetchDoc(cli, indexDocument(cli, given), '模板目录');
  const route = routes[mode];
  const selected = fetchDoc(cli, resolveLink(index, route), mode);
  if (!route.title.test(selected.title.replace(/\s+/g,'').replace(/^\d+[A-Za-z]?/,''))) fail('实际文档与预期类型不符，请核对目录。');
  if (!/<h1\b/.test(selected.content) || !/<table\b/.test(selected.content))
    fail('缺少预期章节或表格，无法确认文档完整。');
  // Preserve the original XML (including del, table and whiteboard).
  console.log(JSON.stringify({ mode, indexRevision:index.revision, ...selected }));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
