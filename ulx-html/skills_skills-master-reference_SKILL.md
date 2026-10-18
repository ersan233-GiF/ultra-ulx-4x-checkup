---
name: skills-master-reference
description: Matt Pocock 技能系统完整参考 — 架构、调用模型、技能目录、工作流模式及技能创建指南。
disable-model-invocation: true
---

# Skills 系统完全参考手册

Matt Pocock 技能生态系统的完整参考。帮助 AI Agent（Copilot、Claude Code、Codex 等）理解技能系统的全部能力并高效使用。

---

## 架构总览

```
skills/
├── engineering/       # 日常编码技能
├── productivity/      # 非代码工作流工具
├── misc/              # 偶尔使用的工具
├── personal/          # 个人定制（不在插件中推广）
├── in-progress/       # 开发中的草稿
└── deprecated/        # 已废弃
```

每个技能 = 一个文件夹，内含 `SKILL.md` + 可选的辅助参考文件。

插件注册：`.claude-plugin/plugin.json` 列出所有已发布技能。

---

## 调用模型

技能可达性的两个维度：

| 类型 | 谁可以调用 | 前页配置 | 描述风格 |
|------|-----------|---------|----------|
| **模型调用** | 模型或用户 | 省略 `disable-model-invocation` | 面向模型，含丰富触发短语 |
| **用户调用** | 仅人类（输入名称） | `disable-model-invocation: true` | 面向人类，一行摘要 |

**关键约束**：用户调用技能可以调用模型调用技能，但不能调用另一个用户调用技能。依赖关系用 `/技能名` 散文指针表示，而非文件交叉引用。

**路由技能**：当用户调用技能多到记不住时，创建一个用户调用技能来列出所有其他技能及使用时机。

---

## 完整技能目录

### 工程类（编码工作）

**用户调用：**

| 技能 | 用途 |
|------|------|
| `/ask-matt` | 路由 — 询问哪个技能适合当前场景 |
| `/grill-with-docs` | 盘问式访谈 + 构建领域模型，更新 CONTEXT.md 和 ADR |
| `/triage` | 按状态机分类角色推进 issue |
| `/improve-codebase-architecture` | 扫描代码库寻找深化机会，生成 HTML 报告，逐一讨论 |
| `/setup-matt-pocock-skills` | 每个仓库一次性配置（issue 追踪器、分类标签、文档布局） |
| `/to-issues` | 将计划/规格/PRD 拆分为垂直切片的 issue |
| `/to-prd` | 将对话转为 PRD 并发布到 issue 追踪器 |
| `/prototype` | 构建一次性原型（终端应用或可切换 UI 变体） |
| `/implement` | 基于 PRD/issue 实现工作，在接缝处使用 TDD，定期类型检查 |

**模型调用：**

| 技能 | 触发条件 |
|------|----------|
| `/diagnosing-bugs` | 复现 → 最小化 → 假设 → 插桩 → 修复 → 回归测试 |
| `/tdd` | 红-绿-重构循环，每次一个垂直切片 |
| `/domain-modeling` | 构建/打磨领域模型 — 挑战术语，用场景压力测试 |
| `/codebase-design` | 深层模块：小接口、清晰接缝、可通过接口测试 |

### 生产力类（非代码工作流）

**用户调用：**

| 技能 | 用途 |
|------|------|
| `/grill-me` | 无情盘问以打磨计划或设计 |
| `/handoff` | 将对话压缩为交接文档，供另一个 agent 继续 |
| `/teach` | 多会话教学新技能或概念 |
| `/writing-great-skills` | 编写/编辑技能的参考 — 词汇和原则 |

**模型调用：**

| 技能 | 触发条件 |
|------|----------|
| `/grilling` | 无情盘问用户的计划/设计 — 每次一个问题 |

### 杂项（偶尔使用）

| 技能 | 用途 |
|------|------|
| `git-guardrails-claude-code` | 阻止危险 git 命令（push, reset --hard, clean） |
| `migrate-to-shoehorn` | 迁移 `as` 断言到 @total-typescript/shoehorn |
| `scaffold-exercises` | 创建练习目录结构 |
| `setup-pre-commit` | Husky + lint-staged + Prettier + 类型检查 + 测试 |

---

## 核心概念词汇

### Issue 追踪与 Issue
- **Issue tracker**：GitHub Issues、Linear 或本地 `.scratch/` markdown 约定
- **Issue**：单个跟踪的工作单元（bug、任务、PRD、`/to-issues` 产生的切片）
- **Triage role**：规范的状态机标签（如 `needs-triage`、`ready-for-afk`）
- 使用这些精确术语 — 永远不用 "ticket"、"backlog manager"、"backlog backend"

### 领域语言
- **CONTEXT.md**：共享语言文档，解码项目行话
- **ADR**（架构决策记录）：记录难以解释的决策
- **主导词（Leading word）**：来自模型预训练的精炼概念（如 "tracer bullets"、"red-green-refactor"）— 以最少 token 锚定行为
- **统一语言（Ubiquitous language）**：变量、函数、文件全部使用共享词汇

### 技能设计原则
- **可预测性**：Agent 每次运行采取相同的过程（不是相同输出）
- **信息层级**：技能内步骤 → 技能内参考 → 外部参考
- **完成标准**：可检查、穷尽的判断条件，告诉 agent "完成了"
- **渐进式披露**：将材料下推到层级底部，保持顶层清晰
- **空操作测试**：这行文字是否改变了默认行为？如果不是，删除它。
- **单一真相源**：每个含义只在一个权威位置
- **同位置原则**：将概念的定义、规则和注意点放在一个标题下

### 需要诊断的失败模式
- **过早完成**：步骤未完成就结束 → 尖锐化完成标准
- **重复**：同一含义出现在多处 → 合并到单一来源
- **沉积**：因不敢删除而堆积的过时层次 → 激进修剪
- **膨胀**：技能过长，即便每行都是活的 → 披露参考，按分支拆分
- **空操作**：模型已经默认遵守的内容 → 更强的引导词，或删除

---

## 常用工作流

### 开始新工作
```
1. /grill-with-docs    → 对齐设计，构建共享语言
2. /to-prd             → 发布 PRD 到 issue 追踪器
3. /to-issues          → 拆分为垂直切片 issue
4. /triage             → 给 issue 打上分类标签
5. /implement          → 使用 TDD 逐个构建切片
```

### 快速头脑风暴
```
1. /grill-me           → 被无情盘问你的想法
   （或用 /grill-with-docs 同时做领域建模）
2. /prototype          → 构建一次性原型验证假设
```

### Bug 修复
```
1. /diagnosing-bugs    → 复现 → 最小化 → 假设 → 插桩 → 修复
```

### 代码库健康
```
1. /improve-codebase-architecture  → 扫描、报告、选择深化区域
2. /domain-modeling                 → 打磨术语，写 ADR
3. /codebase-design                 → 审查模块接口和接缝
```

### 上下文交接
```
1. /handoff             → 压缩对话为另一 agent 可继续的文档
```

---

## 创建新技能 — 快速清单

1. **选择调用类型**：仅当模型必须自主触发时才选模型调用
2. **编写前页**：`name`、`description`、可选 `disable-model-invocation: true`
3. **组织内容**：带完成标准的步骤，或平坦参考
4. **修剪**：单一真相源、无空操作、激进删除
5. **使用主导词**：调动预训练概念（如 "垂直切片" 而非 "端到端功能块"）
6. **放入正确分类**：engineering/productivity/misc/personal/in-progress/deprecated
7. **更新分类 README.md**：一行链接描述，置于用户调用或模型调用下
8. **更新 plugin.json**（如果不是 personal/in-progress/deprecated）

### SKILL.md 前页模板

```yaml
---
name: my-skill-name
description: 一行摘要。当用户想要 X、提到 Y、要求 Z 时使用。
# disable-model-invocation: true   # 取消注释表示用户调用
---
```

---

## 关键要点

1. **技能是可组合的** — 小而专注，通过名称互相引用
2. **用户调用 = 零上下文负载** — 除非模型必须自动触发，否则优先选择
3. **领域语言是超能力** — `/grill-with-docs` + CONTEXT.md + ADR = 巨大杠杆
4. **激进修剪** — 空操作和沉积是任何技能的默认命运
5. **垂直切片，非水平层** — 每个 tracer bullet 贯穿所有层
6. **完成标准必须可检查** — "每个模型都已考虑" 而非 "生成变更列表"
