# PD-XuHui.github.io

个人站：记录我怎么把日常重复的工作，拆成 Agent 能照着执行的流程（skill）。

**线上地址**：https://pd-xuhui.github.io

## 这个仓库是什么

零依赖的静态站生成器。没有框架、没有构建工具、没有运行时依赖，只需要 Node。

```
site.config.mjs      站点信息、项目清单、首页精选（改内容改这里）
content/workflows/   工作流笔记（Markdown，frontmatter 里写 title/summary/date/tags/skills）
content/skill-meta.json  给人看的标题与一句话说明（覆盖 SKILL.md 里的生硬名字）
scripts/build.mjs    生成器：读 skills 数据 + 文章 → 输出 dist/
scripts/markdown.mjs 极简 Markdown 渲染（本库自用，覆盖实际语法）
scripts/serve.mjs    本地预览
assets/              样式与交互（styles.css / app.js）
dist/                构建产物（不进仓库，由 Actions 生成）
```

## 数据从哪来

skill 内容不放在这个仓库。构建时从 [PD-XuHui/my-skills](https://github.com/PD-XuHui/my-skills) 读取：

- `catalog.json`：6 个分类、25 个 skill 的「场景 / 问题 / 产出」
- 每个 `<分类>/<skill>/SKILL.md`：详情页正文

所以**加一个 skill 不用改这个仓库**：在 my-skills 里提交 SKILL.md → 重新生成 catalog → 本站重建就出现了。

## 本地跑

```bash
# 生成（默认读 D:\My skills；也可用环境变量指定）
node scripts/build.mjs
SKILLS_DIR=../my-skills node scripts/build.mjs   # macOS / Linux
set SKILLS_DIR=..\my-skills && node scripts\build.mjs  # Windows

# 预览（http://127.0.0.1:8765）
node scripts/serve.mjs
```

## 部署

推送到 `main` 自动部署（GitHub Actions → Pages）。另外：

- 每天 UTC 20:00 定时重建一次，保证 skill 数据不落后
- 支持 `repository_dispatch`（`skills-updated`），my-skills 推送后可以触发本站重建
- 也可以在 Actions 页面手动跑

## 设计约定

- 只有两档字重（标题 600 / 正文 400），字号 6 档，颜色用中性灰 + 单一强调色
- 动效 180–420ms，弹性曲线 `cubic-bezier(0.32, 0.72, 0, 1)`，错峰 45ms 进场
- 系统开启「减弱动态效果」时全部退化为静止
- 导航毛玻璃 + 滚动后出现发丝分隔线；移动端折叠为菜单
- 无外链字体、无追踪脚本

## 要补的内容

- `site.config.mjs` 里 `about.paragraphs` / `about.email` / `about.location` —— 个人介绍与联系方式（当前是占位）
- `projects` 里的 `blurb` —— 每个仓库一句话简介
