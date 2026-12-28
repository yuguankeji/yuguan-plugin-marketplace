// Only this file talks to Feishu. No document text or login material is cached.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { delimiter, join, isAbsolute } from 'node:path';

function fail(message) { throw new Error(message); }
// Match stable IDs returned under the employee's account. Names can change.
// These checks select resources; Feishu still enforces every permission.
const pins = {
  space: 'c95193615caf6131915a5e2a49e7faa3172e547eaba352a5f8b41de9e9bcdaf1',
  index: 'be7d8974f854388f1d03f391407b561bd95f46fb15d7edf770af48907411ed29',
  guide: '7e6a35fce84cd55f03d90698c07133e79354f49145a50e3c12a12358e34312e4',
  template: 'e9cd0fc2db6ca742de3735c455a16c5e904d6fefdfac4128a2c602ebad360c6c',
  origin: '8a90cd10fcf6ade09b3c53ed21cc92512e5a7b272e16cba9d1a552c673b72f3b'
};
function matches(kind, value) {
  return typeof value === 'string' &&
    createHash('sha256').update(kind + '/' + value, 'utf8').digest('hex') === pins[kind];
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

const titles = {
  guide: /^技术设计文档[（(]TDD[）)]编写与管理规范$/i,
  template: /^(技术方案|技术设计文档|技术设计方案)模板([（(]TDD[）)])?$/i
};

// A document may appear more than once, with new labels or section anchors.
// Only consider links to the pinned node on the pinned tenant.
function findLink(content, mode) {
  const found = new Set();
  for (const a of content.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    let url;
    try { url = new URL(a[1]); } catch { continue; }
    if (url.username || url.password || !matches('origin', url.origin)) continue;
    const token = url.pathname.match(/^\/wiki\/([A-Za-z0-9]+)\/?$/)?.[1];
    if (matches(mode, token)) found.add(url.origin + '/wiki/' + token);
  }
  if (found.size !== 1) fail('目录中找不到所选资料的唯一有效链接，请维护者核对文档节点。');
  return [...found][0];
}

function fetchDoc(cli, target, kind) {
  const doc = read(cli, kind, ['docs', '+fetch', '--doc', target, '--detail', 'with-ids'],
    'docx:document:readonly').document;
  if (typeof doc?.content !== 'string' || !doc.content || doc.revision_id == null)
    fail(kind + '未返回完整正文或修订号。');
  return doc;
}

function readTdd(mode) {
  if (process.argv.length !== 3 || !Object.hasOwn(titles, mode))
    fail('用法 node read-tdd.mjs guide|template');
  const cli = resolveCli();
  const index = fetchDoc(cli, locate(cli), '模板目录');
  const url = findLink(index.content, mode);
  const doc = fetchDoc(cli, url, mode === 'guide' ? 'TDD 规范' : '技术方案模板');
  const title = doc.content.match(/<title\b[^>]*>(.*?)<\/title>/s)?.[1].replace(/<[^>]+>/g, '').trim();
  if (!title || !titles[mode].test(title.replace(/\s+/g, '').replace(/^\d+[A-Za-z]?/, '')))
    fail('所选资料与飞书文档标题不符，请核对目标文档。');
  if (!/<h1\b/.test(doc.content) || !/<table\b/.test(doc.content))
    fail('缺少预期章节或表格，无法确认文档完整。');
  return { mode, indexRevision: index.revision_id, url, title, revision: doc.revision_id, content: doc.content };
}

try {
  console.log(JSON.stringify(readTdd(process.argv[2])));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
