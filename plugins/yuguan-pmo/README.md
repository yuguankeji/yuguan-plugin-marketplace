# 域观 PMO

需要查项目规则时用 `yuguan-pmo-guide`。准备在本机使用飞书项目时用 `meegle-setup`。两项功能可独立使用。插件不会自动分派工作、审批或更新工作项。

## 安装

按[市场快速开始](../../README.md#快速开始)添加或刷新域观插件市场，运行以下命令后在 Codex 中新建对话。

```sh
codex plugin add yuguan-pmo@yuguan
```

建议使用 Node.js 22 或以上。安装插件只提供技能和辅助脚本。员工按需要接入以下服务。

## 查阅管理规范

使用本人独立的飞书应用、工作账号和官方 `lark-cli`。首次使用可先通过[域观飞书助手](../yuguan-feishu/README.md)配置应用。已经能查阅域观 PM 资料的同事可复用同一配置，并确认本人有权阅读目标规范。

| 个人应用只读权限 | 用途 |
| --- | --- |
| `wiki:space:retrieve` | 在本人可见的知识库中定位目标库 |
| `wiki:node:retrieve` | 定位规范目录和文档节点 |
| `docx:document:readonly` | 读取《项目与交付管理规范》最新正文 |

> 查阅《项目与交付管理规范》，列出改期的确认人和应保留的记录，附上出处。

预期得到相关条文、文档状态、原文链接和飞书修订号。也可以要求全文、指定章节或表格。无需手填地址。脚本每次按固定标识的指纹匹配知识库、目录和文档，不缓存正文，不访问文中的关联文档。

## 接入 Meegle CLI

| 对 Codex 说 | 预期结果 |
| --- | --- |
| “检查 Meegle CLI，只做本地检查。” | 核对版本，不登录、不查询空间。 |
| “帮我安装 Meegle CLI。” | 已安装时复用。缺失时用 npm 全局安装已验证的 `@lark-project/meegle@1.0.28` 并复查版本。 |
| “帮我接入飞书项目并验证公司空间。” | 按需安装，用本人工作账号完成 OAuth 登录，核实目标空间的工作项类型是否可读。 |

Meegle CLI 独立授权，无需创建飞书文档应用。首次接入时，如果最近访问列表没有目标空间，在飞书项目打开一次公司空间，再请 Codex 验证。插件只读取接入所需的空间和类型信息。空间的写入权限不在验证范围内。

多配置用户可分别用 `YUGUAN_FEISHU_PROFILE` 和 `YUGUAN_MEEGLE_PROFILE` 指定本人已有配置。未指定时各 CLI 使用自己的当前配置。配置名以字母或数字开头，支持字母、数字、点、下划线和连字符，最长 63 位。不要在对话里发送凭证或授权响应。

## 维护者验证

在插件根目录执行。第一条仅检查本机，后两条需要本人已授权。最后一条输出包含内部文档，只在有权限的本地环境核对，禁止把原始输出提交到仓库、Issue 或 PR。

```sh
node skills/meegle-setup/scripts/check.mjs
node skills/meegle-setup/scripts/check.mjs --verify
node skills/yuguan-pmo-guide/scripts/read-guide.mjs
```

应依次得到 `LOCAL_OK`、`SPACE_VERIFIED` 和包含原文、链接与修订号的 JSON。目录迁移或空间重建后，请维护者核对脚本中的匹配指纹。不要把内部地址、空间标识或个人配置写入公开代码。
