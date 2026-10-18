# 智能体配置手册 — Agent Configuration Manual

> 基于 Matt Pocock Skills 系统 + Google Stitch DESIGN.md 体系
> 适用于：Copilot、Claude Code、Codex、Cursor 等 AI 编程助手

---

## 一、智能体的三层架构

```
┌─────────────────────────────────────────────┐
│  Layer 3: 设计感知层 (DESIGN.md)             │
│  → 控制 UI 的外观、颜色、排版、间距         │
├─────────────────────────────────────────────┤
│  Layer 2: 工程流程层 (Skills)                │
│  → 控制工作方法：需求→设计→实现→审查        │
├─────────────────────────────────────────────┤
│  Layer 1: 领域认知层 (CONTEXT.md + ADR)      │
│  → 共享语言、术语表、架构决策记录           │
└─────────────────────────────────────────────┘
```

---

## 二、Layer 1 — 领域认知：让 Agent 说你的语言

### 2.1 CONTEXT.md — 共享词汇表

**为什么需要**：Agent 默认用通用术语描述你的项目，20 个词才表达清楚 1 个概念。`CONTEXT.md` 把 20 个词压缩到 1 个。

**模板**：
```markdown
# 项目上下文

## 领域语言
- **术语A**: 精确定义。避免使用的同义词：X, Y, Z
- **术语B**: 精确定义。与术语A的关系是...

## 关系
- 一个 A 包含多个 B
- B 只能处于一种 C 状态

## 已标记的歧义
- "旧术语" 曾用于表示 X 和 Y，已解决：现在只用 "新术语"
```

**放置位置**：项目根目录 `CONTEXT.md`

### 2.2 ADR — 架构决策记录

**何时写 ADR**（三个条件同时满足）：
1. 决策难以逆转
2. 没有上下文时会令人惊讶
3. 是经过了真实权衡的结果

**格式**（`docs/adr/0001-决策简述.md`）：
```markdown
# ADR-0001: 决策标题

## 背景
为什么需要做这个决策

## 决策
我们选择了什么方案

## 考虑的替代方案
- 方案A: 优点/缺点
- 方案B: 优点/缺点

## 后果
这个决策带来的影响
```

---

## 三、Layer 2 — 工程流程：Skills 技能系统

### 3.1 核心概念

| 概念 | 定义 |
|------|------|
| **技能 (Skill)** | 一个可复用的 Agent 行为单元，= 一个文件夹 + `SKILL.md` |
| **用户调用** | `disable-model-invocation: true`，仅人类输入技能名触发，零上下文负载 |
| **模型调用** | 默认模式，模型可根据 description 中的触发短语自动触发 |
| **路由技能** | 当用户调用技能过多时，用一个"路由器"列出全部技能及使用场景 |
| **完成标准** | 可检查的、穷尽的条件，告诉 Agent "这一步完成了" |
| **主导词** | 来自模型预训练的精炼概念（如 "tracer bullet"、"red-green-refactor"），用最少 token 锚定行为 |

### 3.2 技能目录结构

```
skills/
├── engineering/       # 日常编码：需求→设计→实现→审查
├── productivity/      # 非代码工作流：头脑风暴、交接、教学
├── misc/              # 偶尔使用：git 防护、迁移工具
├── personal/          # 个人定制，不对外推广
├── in-progress/       # 开发中的草稿
└── deprecated/        # 已废弃
```

### 3.3 完整技能清单

#### 工程类技能

| 技能 | 类型 | 一句话 |
|------|------|--------|
| `ask-matt` | 用户 | 路由器 — 根据场景推荐合适的技能流程 |
| `grill-with-docs` | 用户 | 盘问式访谈 + 构建领域模型，更新 CONTEXT.md 和 ADR |
| `to-prd` | 用户 | 将对话内容合成为 PRD，发布到 issue 追踪器 |
| `to-issues` | 用户 | 将计划拆分为垂直切片（tracer bullet）的独立 issue |
| `triage` | 用户 | 按状态机对 issue 进行分类、验证、打标签 |
| `implement` | 用户 | 基于 PRD/issue 实现代码，在接缝处 TDD，定期类型检查 |
| `prototype` | 用户 | 构建一次性原型（终端逻辑验证 或 可切换 UI 变体） |
| `improve-codebase-architecture` | 用户 | 扫描代码库寻找深化机会，生成 HTML 报告，逐一讨论 |
| `setup-matt-pocock-skills` | 用户 | 一次性仓库配置（issue 追踪器、分类标签、文档布局） |
| `diagnosing-bugs` | 模型 | 系统化诊断循环：复现→最小化→假设→插桩→修复→回归 |
| `tdd` | 模型 | 红-绿-重构循环，每次一个垂直切片，行为测试而非实现测试 |
| `domain-modeling` | 模型 | 主动构建领域模型：挑战术语、场景压力测试、更新 CONTEXT.md |
| `codebase-design` | 模型 | 深层模块设计：小接口、清晰接缝、可通过接口测试 |
| `resolving-merge-conflicts` | 模型 | 五步解决合并冲突：查看→溯源→逐块解决→检查→完成 |

#### 生产力类技能

| 技能 | 类型 | 一句话 |
|------|------|--------|
| `grill-me` | 用户 | 无情盘问（无状态版，不保存任何本地文件） |
| `grilling` | 模型 | 可复用的盘问循环 — 每次一个问题，附带推荐答案 |
| `handoff` | 用户 | 将对话压缩为交接文档，跨越上下文窗口限制 |
| `teach` | 用户 | 多会话教学系统，含课程、测验、模拟器 |
| `writing-great-skills` | 用户 | 技能设计元参考 — 词汇表、原则、失败模式 |

### 3.4 标准工作流

#### 流程 A：从零开始新功能
```
/grill-with-docs  → 对齐需求，构建共享语言
        ↓
/to-prd           → 发布 PRD 到 issue 追踪器
        ↓
/to-issues        → 拆分为垂直切片 issue
        ↓
/triage           → 打标签（ready-for-agent）
        ↓
/implement        → 逐个切片 TDD 实现
```

#### 流程 B：快速头脑风暴
```
/grill-me  →  被无情盘问你的想法
    ↓
/prototype →  构建一次性原型验证关键假设
```

#### 流程 C：Bug 修复
```
/diagnosing-bugs  →  复现 → 最小化 → 假设 → 插桩 → 修复 → 回归
```

#### 流程 D：代码库健康检查
```
/improve-codebase-architecture  →  扫描 → HTML 报告 → 选择深化区域
        ↓
/domain-modeling                →  打磨术语，写 ADR
        ↓
/codebase-design                →  审查模块接口和接缝
```

### 3.5 SKILL.md 编写规范

```yaml
---
name: my-skill-name
description: 一句话摘要。当用户想要 X、提到 Y、要求 Z 时触发。
# disable-model-invocation: true   # 取消注释 = 用户调用
---
```

**信息层级**（从近到远）：
1. **技能内步骤** — 有序动作 + 可检查的完成标准
2. **技能内参考** — 定义、规则（同类信息放在同一标题下）
3. **外部参考** — 通过指针延迟加载的辅助文件

**设计原则**：
- **可预测性优先** — Agent 每次走相同的过程（不追求相同输出）
- **激进修剪** — 空操作（Agent 默认已遵守的）直接删除
- **单一真相源** — 每个含义只在一个权威位置
- **渐进披露** — 不常用的材料推到下层，保持顶层清晰

**五种失败模式**：
| 模式 | 症状 | 修复 |
|------|------|------|
| 过早完成 | 步骤未完就结束 | 尖锐化完成标准 |
| 重复 | 同一含义出现在多处 | 合并到单一来源 |
| 沉积 | 因不敢删而堆积的过时层 | 激进删除 |
| 膨胀 | 技能过长，即使每行都有效 | 披露参考，按分支拆分 |
| 空操作 | Agent 默认已遵守的内容 | 删除或换成更强主导词 |

---

## 四、Layer 3 — 设计感知：DESIGN.md 系统

### 4.1 DESIGN.md 是什么

Google Stitch 提出的纯文本设计系统。一份 markdown 文件 = 整个设计语言。无需 Figma 导出、无需 JSON schema。

| 文件 | 谁读 | 定义什么 |
|------|------|----------|
| `AGENTS.md` | 编程 Agent | 如何构建项目 |
| `DESIGN.md` | 设计 Agent | 项目的外观与感觉 |

### 4.2 DESIGN.md 标准格式

```yaml
---
version: alpha
name: 项目名-design-analysis
description: 设计语言概述

colors:
  primary: "#hex"          # 主色 — 唯一的 CTA 色
  ink: "#hex"              # 正文色
  canvas: "#hex"           # 页面背景
  muted: "#hex"            # 次要文字
  hairline: "#hex"         # 边框/分割线
  surface-dark: "#hex"     # 暗色表面
  on-primary: "#hex"       # 主色上的文字色
  error: "#hex"            # 错误/危险色
  # ... 15-25 个语义颜色 token

typography:
  display-xl:
    fontFamily: "主字体, 回退字体, generic"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -1px
  body-md:
    fontFamily: "主字体, 回退字体, generic"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  # ... 10-15 个排版层级

rounded:
  none: 0px
  sm: 4px
  md: 8px
  lg: 12px
  pill: 9999px

spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 64px
  section: 120px

components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.pill}"
    padding: 8px 16px
  card-default:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.lg}"
    padding: 24px
---
```

### 4.3 DESIGN.md 设计叙事写作指南

在 YAML 前页之后，markdown 正文应覆盖以下 9 个板块：

| 板块 | 内容 |
|------|------|
| **1. 视觉主题** | 一句话概括设计哲学（如"激进减法 — 产品即一切，界面几乎消失"） |
| **2. 颜色使用规则** | 每个颜色的语义角色、使用场景、禁止场景 |
| **3. 排版规则** | 字体气质、字重使用逻辑、关键排版特征 |
| **4. 组件样式** | 按钮、卡片、导航等关键组件的具体参数 |
| **5. 布局原则** | 网格、间距尺度、最大宽度、响应式断点 |
| **6. 深度与高度** | 阴影系统、图层关系、是否使用阴影 |
| **7. 可做/不可做** | 明确的 DO/DON'T 列表 |
| **8. 响应式行为** | 每个断点下的布局和排版变化 |
| **9. Agent 提示词指南** | 可直接复制使用的提示词模板 |

### 4.4 Token 引用语法

组件定义中使用 `{colors.primary}` 引用颜色、`{typography.body-md}` 引用排版。生成代码时必须解析为实际值。

### 4.5 Agent 使用 DESIGN.md 的行为准则

1. ✅ 首先检查项目根目录是否有 `DESIGN.md`
2. ✅ 解析所有 token 引用再生成代码
3. ✅ 严格遵守排版层级（字体大小、粗细、行高）
4. ✅ 使用语义颜色 token（`ink` = 正文，`muted` = 次要文字，`hairline` = 边框）
5. ✅ 遵循设计叙事中的"禁止"规则（如"Ruby 绝不用作按钮色"）
6. ✅ 匹配圆角 token — 不同类元素不混用 `pill` 和 `sm`
7. ❌ 不用原始 hex 值代替 token 引用
8. ❌ 不混用不同 DESIGN.md 的排版层级
9. ❌ 不只看 token 而忽略设计叙事
10. ❌ 不在定义好的间距尺度外创建新值

### 4.6 73 套设计系统速查

| 类别 | 可用设计系统 |
|------|-------------|
| **AI & LLM** | Claude（暖珊瑚+奶油）、Cohere（渐变仪表板）、ElevenLabs（暗黑电影风）、Mistral AI（法式极简紫）、Ollama（终端单色）、Together AI（蓝图科技风）、x.ai（极简黑白） |
| **开发者工具** | Vercel（几何精密）、Supabase（绿色开发风）、Raycast（半透明启动器）、Linear（键盘优先暗色）、Warp（渐变终端）、Cursor（AI IDE）、Expo（跨平台开发） |
| **设计工具** | Figma（紫色协作）、Framer（暗色交互原型）、Webflow（蓝白可视化）、Miro（黄色白板） |
| **金融/加密** | Stripe（深蓝+靛蓝渐变）、Coinbase（蓝白加密）、Revolut（暗色渐变银行）、Wise（绿色国际转账）、Binance（暗色黄调数据密集） |
| **消费/社交** | Airbnb（温暖圆润）、Spotify（暗绿黑+专辑艺术）、Notion（干净单色）、Pinterest（丰富图像+红调）、Slack（多彩聊天优先） |
| **汽车/奢侈** | Tesla（极简减法）、Ferrari（竞速红）、Lamborghini（大胆黄）、BMW/BMW-M（德国精密）、Bugatti（深蓝碳纤维） |
| **硬件/科技** | Apple（SF Pro + 摄影优先）、NVIDIA（单绿超棱角）、Meta（蓝渐变）、IBM（企业蓝网格）、PlayStation（游戏暗蓝） |
| **复古/怀旧** | Dell-1996（90年代科技）、Nintendo-2001（GameCube 时代） |

---

## 五、智能体配置文件布局

### 5.1 推荐的项目根目录结构

```
project-root/
├── AGENTS.md              # ← Agent 自动读取：项目构建方式
├── DESIGN.md              # ← Agent 自动读取：项目外观
├── CONTEXT.md             # ← 领域语言 + 术语表
├── .github/
│   ├── copilot-instructions.md   # Copilot 专用指令
│   └── skills/                   # 项目级技能
│       └── my-skill/
│           └── SKILL.md
├── docs/
│   └── adr/                      # 架构决策记录
│       └── 0001-xxx.md
└── skills/                       # 全局技能（如用 Claude Code）
    └── ...
```

### 5.2 AGENTS.md 模板

```markdown
# AGENTS.md — 项目名

## 项目概述
一句话说清项目是什么

## 技术栈
- 运行时: ...
- 语言: ...
- 框架: ...
- 关键依赖: ...

## 构建/运行命令
- 开发: `...`
- 构建: `...`
- 测试: `...`

## 代码规范
- 文件命名: ...
- 代码风格: ...
- 提交规范: ...

## 项目结构
src/
├── ...
└── ...

## 禁止事项
- ❌ 不要...
- ❌ 不要...
```

### 5.3 Copilot 专用配置

在 `.github/copilot-instructions.md` 中写入：
```markdown
# Copilot 指令

## 编码风格
- 使用 xxx 模式
- 优先 xxx 而非 xxx

## 测试要求
- 每个新功能必须包含测试
- 使用 xxx 测试框架

## 项目术语
- 参考 CONTEXT.md 中的术语表
```

---

## 六、智能体行为调优

### 6.1 技能调用类型选择决策树

```
需要 Agent 自主触发？
  ├─ 是 → 模型调用（付出上下文负载）
  └─ 否 → 用户调用（零上下文负载，但你得记住它存在）
            └─ 技能多到记不住？
                  └─ 是 → 创建一个路由器技能（用户调用）
```

### 6.2 降低 Agent 啰嗦程度

1. **构建 CONTEXT.md** — 用精确术语代替冗长描述
2. **写 ADR** — 把"为什么这么做"一次性写清楚，Agent 不再反复解释
3. **使用主导词** — 用 "tracer bullet" 代替 "一个贯穿所有层的端到端功能切片"，触发模型已有的精炼理解

### 6.3 提高代码质量

1. **TDD 在接缝处** — `/tdd` 技能确保每个垂直切片有测试
2. **深层模块设计** — `/codebase-design` 确保接口小、实现深
3. **诊断循环** — `/diagnosing-bugs` 确保先复现再修复
4. **架构审查** — `/improve-codebase-architecture` 定期扫描浅层模块

### 6.4 跨会话连续性

1. **CONTEXT.md** — 持久化的共享语言
2. **ADR** — 持久化的关键决策
3. **`/handoff`** — 将当前对话压缩为下一会话的起点
4. **Issue 追踪器** — 所有工作单元有唯一 ID，可追踪

---

## 七、快速配置清单

### 新项目初始化（15 分钟）

- [ ] 1. 创建 `AGENTS.md`（技术栈 + 构建命令 + 项目结构）
- [ ] 2. 从 awesome-design-md 选取 DESIGN.md 复制到根目录
- [ ] 3. 运行 `/setup-matt-pocock-skills` 配置技能系统
- [ ] 4. 运行 `/grill-with-docs` 构建 CONTEXT.md 和首批 ADR
- [ ] 5. 创建 `.github/copilot-instructions.md`（如需 Copilot 专用指令）

### 日常使用流程

- [ ] 新功能：`/grill-with-docs` → `/to-prd` → `/to-issues` → `/implement`
- [ ] Bug 修复：`/diagnosing-bugs`
- [ ] 重构：`/improve-codebase-architecture` → `/codebase-design`
- [ ] 交接：`/handoff`

---

## 附录：关键参考链接

| 资源 | 地址 |
|------|------|
| Matt Pocock Skills | `D:\下载\github下载\skills` — 35 个工程+生产力技能 |
| awesome-design-md | `D:\下载\github下载\awesome-design-md` — 73 套设计系统 |
| Google Stitch DESIGN.md | https://stitch.withgoogle.com/docs/design-md/overview/ |
| Skills 安装器 | `npx skills@latest add mattpocock/skills` |
| DESIGN.md 请求 | https://getdesign.md/request |
