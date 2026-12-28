# 域观 Codex 插件市场

这里收录域观自研的插件和团队在实际工作中验证过的第三方插件，供同事按需安装。仅支持 Codex。

**首次接入飞书文档**，从 [域观飞书助手](plugins/yuguan-feishu/README.md) 开始。查阅 **PRD** 和 **TDD** 规范与模板，分别使用 [域观 PM](plugins/yuguan-pm/README.md) 和 [域观 Engineering](plugins/yuguan-engineering/README.md)。查阅项目与交付管理规范或接入飞书项目，使用 [域观 PMO](plugins/yuguan-pmo/README.md)。

[快速开始](#快速开始) · [插件目录](#插件目录) · [更新与排查](#更新与排查) · [仓库结构](#仓库结构) · [收录与维护规范](#收录与维护规范)

## 快速开始

### 让 Codex 帮你安装

把下面这段话复制到本地 Codex 对话中。看到列表后，回复你想安装的插件名。

> 请帮我添加域观插件市场（`yuguankeji/yuguan-plugin-marketplace`）。如果已经添加过，请刷新市场。列出可用插件、用途和所需权限，等我选好后再安装，并检查插件是否已启用。

### 在终端手动安装

先确认本机已安装 Git 和 Codex CLI。首次使用时，运行以下命令添加市场并查看插件列表。

```sh
codex plugin marketplace add yuguankeji/yuguan-plugin-marketplace
codex plugin list --marketplace yuguan --available --json
```

在 Codex 中打开 `/plugins`，选择「域观插件市场」，或在终端按需运行以下安装命令。

```sh
codex plugin add yuguan-feishu@yuguan
codex plugin add yuguan-pm@yuguan
codex plugin add yuguan-pmo@yuguan
codex plugin add yuguan-engineering@yuguan
```

安装后，在 `/plugins` 中确认已启用，再新建对话试用。查阅飞书文档时，每位员工创建或复用本人独立的飞书应用，并用工作账号授权。Meegle CLI 单独登录。安装插件不会自动创建应用、安装 CLI 或授予飞书权限。

## 插件目录

| 插件 | 版本 | 适用场景 | 使用说明 |
| --- | --- | --- | --- |
| 域观飞书助手 · `yuguan-feishu` | 0.1.0 | 检查 CLI、引导安装、创建个人应用及登录 | [接入指南](plugins/yuguan-feishu/README.md) |
| 域观 PM · `yuguan-pm` | 0.2.0 | 自动定位知识库，按需读取 PRD 规范和两份模板 | [权限与示例](plugins/yuguan-pm/README.md) |
| 域观 PMO · `yuguan-pmo` | 0.1.0 | 读取《项目与交付管理规范》，按需安装 Meegle CLI 并验证空间访问 | [接入与示例](plugins/yuguan-pmo/README.md) |
| 域观 Engineering · `yuguan-engineering` | 0.1.0 | 读取 TDD 编写与管理规范和技术设计文档模板 | [权限与示例](plugins/yuguan-engineering/README.md) |

### 第一次试用

- **飞书助手**　“请用 feishu-setup 检查我的飞书环境，只做检查。”
- **域观 PM**　“请用 yuguan-prd 读取公司的 PRD 编写规范和两份模板，列出各自的章节。” 完成个人飞书授权后，插件会自动定位目录，无需填写链接。首次使用需要文档及知识库目录的只读权限，详见[个人接入说明](plugins/yuguan-pm/README.md#接入)。
- **域观 PMO**　“查阅《项目与交付管理规范》，谁可以确认交付改期？” 或“请用 meegle-setup 检查 Meegle CLI，只做本地检查。”
- **域观 Engineering**　“请用 yuguan-tdd 查阅技术评审的规定，并列出技术设计文档模板的一级章节。”

## 更新与排查

在终端刷新市场，再查看列表。要确认某个插件是否已升级，请核对该插件的已安装版本。

```sh
codex plugin marketplace upgrade yuguan
codex plugin list --marketplace yuguan --available --json
```

| 遇到的问题 | 处理方法 |
| --- | --- |
| 找不到域观市场 | 运行 `codex plugin marketplace list`。如果没有 `yuguan`，按快速开始中的步骤添加市场。 |
| 刷新后看不到某个插件 | 先确认插件已收录，再检查本机能否访问插件的来源仓库。 |
| 安装后无法使用 | 在 `/plugins` 中检查启用状态，按插件说明完成授权，再新建对话试用。 |

## 仓库结构

以下是仓库的目录约定。模板、文档和脚本目录按需启用。

```text
yuguan-plugin-marketplace/
├── .agents/
│   └── plugins/
│       └── marketplace.json    # Codex 读取的市场清单
├── plugins/
│   ├── yuguan-feishu/          # 飞书安装与个人应用接入
│   ├── yuguan-pm/              # 产品需求规范与模板
│   ├── yuguan-pmo/             # 项目与交付管理规范及飞书项目接入
│   └── yuguan-engineering/     # 技术设计规范与模板
├── templates/                  # 可复用的插件和技能模板
├── docs/                       # 多个插件共用的开发、测试和发布指南
├── scripts/                    # 仓库维护脚本，如清单校验
├── AGENTS.md                   # Codex 修改本仓库时遵循的操作说明
├── CONTRIBUTING.md             # 提交变更和参与评审的流程
├── README.md                   # 安装入口、插件目录和维护规范
└── .gitignore                  # 排除本地配置和临时文件
```

[市场清单](.agents/plugins/marketplace.json) 决定 Codex 能发现哪些插件。市场标识为 `yuguan`，显示名称为「域观插件市场」。

## 收录与维护规范

### 域观自研

每个插件占用一个独立目录 `plugins/<插件名>/`。插件名使用小写英文字母、数字和连字符。目录名、插件清单中的 `name` 和市场清单中的插件名保持一致。

| 插件内的相对路径 | 内容要求 |
| --- | --- |
| `.codex-plugin/plugin.json` | 写明插件名、版本、用途和维护者。 |
| `README.md` | 说明适用场景、前置条件、所需权限和使用步骤，提供一组示例输入与预期结果。 |
| `skills/<技能名>/SKILL.md` | 提供技能时使用。文件头填写 `name` 和 `description`，正文写明执行步骤和验收方法。 |
| `.mcp.json` | 连接 MCP 服务时使用。只提交可公开的连接配置，凭证由使用者在本地配置或通过登录获取。 |

插件独用的脚本、模板和参考资料放在插件目录内，确保单独安装后仍能使用。每个插件独立维护版本号，格式为 `主版本.次版本.修订号`。

- 修复问题，递增修订号，如 `1.0.0 → 1.0.1`。
- 新增向后兼容的功能，递增次版本号，如 `1.0.1 → 1.1.0`。
- 引入不兼容变更，递增主版本号并写明迁移步骤，如 `1.1.0 → 2.0.0`。

### 第三方精选

优先引用原仓库，在本页「插件目录」中链接使用说明，注明作者、原仓库、许可证和已验证版本。用 `sha` 固定到已验证的完整提交，升级时重新试用并更新引用。

如需复制或修改第三方代码，先确认许可证允许相应使用和再分发，保留原始声明并注明本地修改。

### 登记市场清单

在 `.agents/plugins/marketplace.json` 的 `plugins` 数组中为每个插件登记一条记录。填写唯一的 `name`、分类 `category`、安装策略 `policy.installation` 和授权时机 `policy.authentication`。根据插件存放位置填写 `source` 对象。

| 插件位置 | `source.source` | 其余字段 |
| --- | --- | --- |
| 本仓库 | `local` | `path` 从仓库根目录写起，格式为 `./plugins/<插件名>`。 |
| 外部 Git 仓库根目录 | `url` | `url` 填仓库地址，`sha` 填已验证的提交。 |
| 外部 Git 仓库子目录 | `git-subdir` | 在 `url` 和 `sha` 之外，用 `path` 指明插件在原仓库中的相对路径。 |

### 提交与发布

通过拉取请求（PR）提交变更。合并前逐项检查。

- [ ] 核对市场清单中的插件名、来源、版本或提交记录，确认引用路径可访问。
- [ ] 在独立测试环境的仓库根目录运行 `codex plugin marketplace add .`，检查插件能否被发现、安装和启用。
- [ ] 新建对话运行使用示例，在 PR 中记录 Codex 版本、操作和实际结果。
- [ ] 同步更新本页插件目录和对应的使用说明。权限或依赖发生变化时，说明对现有用户的影响。
- [ ] 仓库和 PR 公开可见。提交前检查代码、示例、截图和日志，移除密钥、内部链接、客户资料和真实业务数据。

遇到问题或希望推荐插件，可[提交 Issue](https://github.com/yuguankeji/yuguan-plugin-marketplace/issues)。反馈问题时请附插件名、版本和可公开的复现步骤。

格式参考：[Codex 插件与市场清单](https://developers.openai.com/plugins/build/plugins) · [技能文件规范](https://learn.chatgpt.com/docs/build-skills)
