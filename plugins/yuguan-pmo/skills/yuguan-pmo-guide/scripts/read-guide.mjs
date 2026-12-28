import { matches, resolveCli, json } from '../../../scripts/cli.mjs';

const pins = {
  space: 'c95193615caf6131915a5e2a49e7faa3172e547eaba352a5f8b41de9e9bcdaf1',
  parent: '86cbb5f9daa7a352c72e8df1ad6e7b6197e3d1825a8e85748a1a9ac19eeeb4f9',
  node: '7ad0a672c0b1cd3135c970eeb9051896e211074b936f04196c9bfad366125f44',
  origin: '8a90cd10fcf6ade09b3c53ed21cc92512e5a7b272e16cba9d1a552c673b72f3b'
};

function unique(page, items, predicate, label) {
  const found = Array.isArray(items) ? items.filter(predicate) : [];
  if (page.has_more || found.length !== 1)
    throw new Error('未能唯一定位' + label + '。请核对个人账号、阅读权限和目录位置。');
  return found[0];
}

// Derive the canonical tenant URL from pinned Feishu origins in the document.
// No embedded link is fetched.
function source(content, token) {
  for (const link of content.matchAll(/<a\b[^>]*\bhref="(https:\/\/[a-z0-9-]+\.feishu\.cn)\//gi)) {
    if (matches('origin', link[1], pins.origin)) return link[1] + '/wiki/' + token;
  }
  return null;
}

function readGuide() {
  if (process.argv.length !== 2) throw new Error('请直接运行 read-guide.mjs，无需提供链接。');
  const profile = process.env.YUGUAN_FEISHU_PROFILE;
  if (profile && !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/.test(profile))
    throw new Error('请核实个人飞书应用配置名。');
  const cli = resolveCli('lark-cli');
  function read(command, label, scope) {
    const result = json(cli, [...(profile ? ['--profile', profile] : []), ...command, '--as', 'user'],
      label + '读取失败。请检查网络、本人登录、资源访问权限及 ' + scope + '。');
    if (!result?.ok || result.identity !== 'user' || !result.data)
      throw new Error(label + '未返回个人身份下的有效结果。');
    return result.data;
  }

  const pages = ['--page-all', '--page-limit', '0'];
  const spaces = read(['wiki', '+space-list', ...pages], '知识库', 'wiki:space:retrieve');
  const space = unique(spaces, spaces.spaces, s => matches('space', s.space_id, pins.space), '目标知识库');
  function locate(kind, label, parent) {
    const args = ['wiki', '+node-list', '--space-id', space.space_id, ...pages];
    if (parent) args.push('--parent-node-token', parent.node_token);
    const page = read(args, label, 'wiki:node:retrieve');
    return unique(page, page.nodes, n => n.space_id === space.space_id && n.node_type === 'origin' &&
      (!parent || n.parent_node_token === parent.node_token) && matches(kind, n.node_token, pins[kind]), label);
  }
  const parent = locate('parent', '规范目录');
  const node = locate('node', '项目与交付管理规范', parent);
  if (node.obj_type !== 'docx' || !/^[A-Za-z0-9]+$/.test(node.obj_token || ''))
    throw new Error('规范的文档类型或标识异常，已停止读取。');

  const doc = read(['docs', '+fetch', '--doc', node.obj_token, '--detail', 'with-ids'],
    '项目与交付管理规范', 'docx:document:readonly').document;
  if (doc?.document_id !== node.obj_token || doc.revision_id == null || typeof doc.content !== 'string')
    throw new Error('无法核对规范的来源或修订号。');
  const title = doc.content.match(/<title\b[^>]*>(.*?)<\/title>/s)?.[1].replace(/<[^>]+>/g, '').trim();
  if (title?.replace(/\s+/g, '').replace(/^\d+/, '') !== '项目与交付管理规范' ||
      !/<h1\b/.test(doc.content) || !/<table\b/.test(doc.content))
    throw new Error('规范标题或内容结构异常，请核对原文。');
  return { title, url: source(doc.content, node.node_token), revision: doc.revision_id, content: doc.content };
}

try {
  console.log(JSON.stringify(readGuide()));
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
