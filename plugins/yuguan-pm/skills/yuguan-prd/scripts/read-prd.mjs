// Only this file talks to Feishu. No document text or login material is cached.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join, isAbsolute } from 'node:path';

function fail(message) { throw new Error(message); }
const config = join(homedir(), '.config', 'yuguan-pm', 'index-url.txt');
const routes = {
  guide: { label: /^PRD编写与管理规范$/i, title: /^产品需求文档[（(]PRD[）)]编写与管理规范$/i },
  product: { label: /^产品需求[（(]PRD[）)]$/i, title: /^产品需求模板[（(]PRD[）)]$/i },
  iteration: { label: /^迭代需求[（(]PRD[）)]$/i, title: /^迭代需求模板[（(]PRD[）)]$/i }
};

function wiki(raw, origin) {
  let url;
  try { url = new URL(raw); } catch { fail('入口或关联链接格式无效。'); }
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.feishu\.cn$/.test(url.hostname) ||
      url.username || url.password || url.port || !/^\/wiki\/[a-zA-Z0-9]+\/?$/.test(url.pathname) ||
      (origin && origin !== url.origin)) fail('仅接受同一飞书站点的知识库链接。');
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

function fetchDoc(cli, url, kind) {
  let result;
  const profile = process.env.YUGUAN_FEISHU_PROFILE || '';
  if (profile && !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/.test(profile)) fail('请核实本机的个人应用配置名。');
  const args = profile ? ['--profile',profile] : [];
  try {
    const raw = execFileSync(cli[0], [...cli.slice(1), ...args, 'docs', '+fetch', '--as', 'user', '--doc', url, '--detail', 'with-ids'], {
      encoding: 'utf8', timeout: 45000, maxBuffer: 10 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, shell: false,
      env: { ...process.env, LARKSUITE_CLI_NO_UPDATE_NOTIFIER:'1', LARKSUITE_CLI_NO_SKILLS_NOTIFIER:'1' }
    });
    result = JSON.parse(raw);
  } catch (err) {
    if (err.code === 'ENOENT') fail('未找到 lark-cli。');
    fail(kind + '读取失败，请检查网络、个人飞书登录、应用读取范围和文档访问权限。');
  }
  const doc = result?.data?.document;
  if (!result?.ok || !doc?.content || doc.revision_id == null || result.identity !== 'user')
    fail(kind + '未返回个人身份下的完整文档。');
  const title = doc.content.match(/<title\b[^>]*>(.*?)<\/title>/s)?.[1]?.replace(/<[^>]+>/g, '') || '';
  return { url, title, revision:doc.revision_id, content:doc.content };
}

function resolveLink(index, route) {
  const found = new Set();
  for (const a of index.content.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>(.*?)<\/a>/gs)) {
    const name = a[2].replace(/<[^>]*>/g, '').replace(/\s+/g, '').replace(/^\d+[A-Za-z]?/, '');
    if (route.label.test(name)) found.add(wiki(a[1], new URL(index.url).origin));
  }
  if (found.size !== 1) fail('目录缺少所选文档或有多个匹配项。请核对目录中的链接名称。');
  return [...found][0];
}

try {
  const [mode, option, given, ...extra] = process.argv.slice(2);
  if (!Object.hasOwn(routes, mode) || extra.length || (option !== undefined && (option !== '--index' || !given)))
    fail('用法：node read-prd.mjs guide|product|iteration [--index URL]');
  const entry = given || process.env.YUGUAN_PM_INDEX_URL || (existsSync(config) ? readFileSync(config, 'utf8').trim() : '');
  if (!entry) fail('缺少入口。请提供飞书文档模板目录链接，或在本机配置 YUGUAN_PM_INDEX_URL 或 ~/.config/yuguan-pm/index-url.txt。');
  const url = wiki(entry);
  const cli = resolveCli();
  const index = fetchDoc(cli, url, '模板目录');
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
