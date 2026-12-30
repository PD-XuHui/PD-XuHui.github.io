#!/usr/bin/env node
/**
 * 静态站生成器（零依赖）
 *
 * 数据来源：
 *   - skills 目录：$SKILLS_DIR 或 ../My skills 里的 catalog.json + 各 SKILL.md
 *   - 文章：content/workflows/*.md
 *   - 站点信息与项目：site.config.mjs
 *
 * 输出：dist/（含每个页面的 index.html）
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { renderMarkdown, escapeHtml } from './markdown.mjs';
import { site, projects, featuredSkills, featuredWorkflows, method } from '../site.config.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DIST = path.join(ROOT, 'dist');
const CONTENT = path.join(ROOT, 'content', 'workflows');
/** skills 仓库位置：优先环境变量，其次同盘符的 D:\My skills，最后站点旁的 ../My skills */
function resolveSkillsDir() {
  if (process.env.SKILLS_DIR) return path.resolve(ROOT, process.env.SKILLS_DIR);
  const candidates = [path.resolve(ROOT, '../../My skills'), 'D:/My skills', path.resolve(ROOT, '../My skills')];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, 'catalog.json'))) return c;
  }
  return candidates[0];
}

const SKILLS_DIR = resolveSkillsDir();

const read = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
const esc = escapeHtml;

/* ---------------- 数据 ---------------- */

function loadCatalog() {
  const file = path.join(SKILLS_DIR, 'catalog.json');
  if (!fs.existsSync(file)) {
    throw new Error(`找不到 catalog.json：${file}\n请先在 skills 仓库运行：node scripts/build-catalog.mjs`);
  }
  return JSON.parse(read(file));
}

function loadSkillBody(relPath) {
  const file = path.join(SKILLS_DIR, relPath, 'SKILL.md');
  if (!fs.existsSync(file)) return '';
  return read(file).replace(/^---\n[\s\S]*?\n---\n/, '');
}

function parseFrontmatter(text) {
  if (!text.startsWith('---\n')) return { data: {}, body: text };
  const end = text.indexOf('\n---', 3);
  if (end === -1) return { data: {}, body: text };
  const raw = text.slice(4, end);
  const body = text.slice(end + 4).replace(/^\n/, '');
  const data = {};
  for (const line of raw.split('\n')) {
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!m) continue;
    let val = m[2].trim();
    if (val.startsWith('[') && val.endsWith(']')) {
      data[m[1]] = val.slice(1, -1).split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    } else {
      data[m[1]] = val.replace(/^["']|["']$/g, '');
    }
  }
  return { data, body };
}

function loadWorkflows() {
  if (!fs.existsSync(CONTENT)) return [];
  const toList = (v) => {
    if (Array.isArray(v)) return v;
    if (!v) return [];
    return String(v).split(',').map((s) => s.trim()).filter(Boolean);
  };
  return fs
    .readdirSync(CONTENT)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const { data, body } = parseFrontmatter(read(path.join(CONTENT, f)));
      return {
        slug: f.replace(/\.md$/, ''),
        title: data.title || f,
        summary: data.summary || '',
        date: data.date || '',
        tags: toList(data.tags),
        skills: toList(data.skills),
        body,
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

/* ---------------- 模板片段 ---------------- */

const NAV = [
  { href: '/', label: '首页' },
  { href: '/workflows/', label: '工作流' },
  { href: '/skills/', label: 'Skills' },
  { href: '/projects/', label: '项目' },
  { href: '/about/', label: '关于' },
];

function nav(activePath) {
  const link = (n, cls = '') => {
    const isActive = n.href === '/' ? activePath === '/' : activePath.startsWith(n.href);
    return `<a href="${n.href}"${isActive ? ' aria-current="page"' : ''}${cls ? ` class="${cls}"` : ''}>${n.label}</a>`;
  };
  const links = NAV.map((n) => link(n)).join('');
  const menuLinks = NAV.map((n) => link(n)).join('');

  return `<header class="nav">
  <div class="nav-inner">
    <a class="brand" href="/"><span class="dot"></span>${esc(site.name)}</a>
    <nav class="nav-links" aria-label="主导航">${links}</nav>
    <div class="nav-tail">
      <button class="icon-btn" data-theme-toggle type="button" aria-label="切换主题"></button>
      <details class="menu">
        <summary class="icon-btn" aria-label="打开菜单">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round"/></svg>
        </summary>
        <div class="menu-panel">${menuLinks}</div>
      </details>
    </div>
  </div>
</header>`;
}

function footer() {
  return `<footer class="footer">
  <div class="wrap footer-inner">
    <span>© ${new Date().getFullYear()} ${esc(site.name)}</span>
    <span class="small">
      内容源 <a href="${site.github}/${site.skillsRepo.split('/')[1]}" target="_blank" rel="noopener">${esc(site.skillsRepo)}</a>
      · <a href="${site.github}/${site.name}.github.io" target="_blank" rel="noopener">本站源码</a>
      · <a href="${site.github}" target="_blank" rel="noopener">GitHub</a>
    </span>
  </div>
</footer>`;
}

function layout({ title, description, currentPath, body, bodyClass = '' }) {
  const fullTitle = title ? `${title} · ${site.name}` : `${site.name} · 把工作变成 Agent 能执行的流程`;
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description || site.intro)}" />
<meta name="color-scheme" content="light dark" />
<meta property="og:title" content="${esc(fullTitle)}" />
<meta property="og:description" content="${esc(description || site.intro)}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${site.url}${currentPath}" />
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230071e3'/%3E%3Ccircle cx='32' cy='32' r='9' fill='white'/%3E%3C/svg%3E" />
<link rel="stylesheet" href="/assets/styles.css" />
<script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
</head>
<body class="${bodyClass}">
<a class="skip-link" href="#main">跳到正文</a>
${nav(currentPath)}
<main id="main">
${body}
</main>
${footer()}
<script src="/assets/app.js" defer></script>
</body>
</html>
`;
}

function skillRows(skill) {
  const rows = [];
  if (skill.scenario?.length) {
    rows.push(`<div class="row3"><span class="label">场景</span><span class="val">${esc(skill.scenario[0])}${
      skill.scenario.length > 1 ? ` <span class="tiny">等 ${skill.scenario.length} 种</span>` : ''
    }</span></div>`);
  }
  if (skill.problem) {
    rows.push(`<div class="row3"><span class="label">问题</span><span class="val">${esc(skill.problem)}</span></div>`);
  }
  if (skill.outputs?.length) {
    rows.push(`<div class="row3"><span class="label">产出</span><span class="val">${esc(skill.outputs[0])}${
      skill.outputs.length > 1 ? ` <span class="tiny">等 ${skill.outputs.length} 项</span>` : ''
    }</span></div>`);
  }
  return `<div class="skill-rows">${rows.join('')}</div>`;
}

function skillCard(skill, { id = true } = {}) {
  return `<a class="skill-item" href="/skills/${skill.name}/"${id ? ` data-id="${esc(skill.name)}"` : ''}>
  <header>
    <h3>${esc(skill.name)}</h3>
    <div class="badges">
      <span class="badge">${esc(skill.category.replace(/^\d{2}-/, ''))}</span>
      ${skill.hasScripts ? '<span class="badge badge-accent">带脚本</span>' : ''}
    </div>
  </header>
  ${skillRows(skill)}
</a>`;
}

/* ---------------- 页面 ---------------- */

function pageHome(catalog, workflows) {
  const { stats } = catalog;
  const byName = new Map(catalog.skills.map((s) => [s.name, s]));

  const statItems = [
    { n: stats.skills, k: '个可复用 skill' },
    { n: stats.categories, k: '个工作分类' },
    { n: stats.withScripts, k: '个带可执行脚本' },
    { n: 13, k: '个工作区提炼而来' },
  ];

  const methodCards = method
    .map(
      (m, i) => `<article class="card reveal" style="--delay:${i * 60}ms">
      <div class="tiny mono" style="margin-bottom:10px">${m.step}</div>
      <h3>${esc(m.title)}</h3>
      <p style="margin-top:8px">${esc(m.body)}</p>
    </article>`
    )
    .join('');

  const featured = featuredSkills
    .map((n) => byName.get(n))
    .filter(Boolean)
    .map((s) => skillCard(s, { id: false }))
    .join('');

  const catCards = catalog.categories
    .map((c, i) => {
      const inCat = catalog.skills.filter((s) => s.category === c.id).slice(0, 3);
      const lis = inCat.map((s) => `<li>${esc(s.name)}</li>`).join('');
      return `<a class="card cat-card reveal" href="/skills/?cat=${encodeURIComponent(c.id)}" style="--delay:${i * 45}ms">
        <div class="top">
          <h3>${esc(c.name)}</h3>
          <span class="count">${c.count} 个</span>
        </div>
        <ul>${lis}</ul>
      </a>`;
    })
    .join('');

  const wfCards = workflows
    .filter((w) => featuredWorkflows.includes(w.slug) || featuredWorkflows.length === 0)
    .map(
      (w, i) => `<a class="card reveal" href="/workflows/${w.slug}/" style="--delay:${i * 50}ms">
      <div class="tiny mono" style="margin-bottom:10px">${esc(w.date)}</div>
      <h3>${esc(w.title)}</h3>
      <p style="margin-top:8px">${esc(w.summary)}</p>
    </a>`
    )
    .join('');

  const projCards = projects
    .slice(0, 5)
    .map(
      (p, i) => `<a class="card reveal" href="${site.github}/${p.repo}" target="_blank" rel="noopener" style="--delay:${i * 45}ms">
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline">
        <h3>${esc(p.name)}</h3>
        <span class="badge">${esc(p.tag)}</span>
      </div>
      <p style="margin-top:8px">${esc(p.blurb)}</p>
    </a>`
    )
    .join('');

  const body = `
<section class="hero">
  <div class="wrap">
    <span class="pill"><span class="pulse"></span>${esc(site.status)} · ${stats.skills} 个 skill 已整理</span>
    <h1>${esc(site.headline)}</h1>
    <p class="lead">${esc(site.intro)}</p>
    <div class="hero-actions">
      <a class="btn btn-primary" href="/skills/">浏览 ${stats.skills} 个 skill</a>
      <a class="btn btn-ghost" href="/workflows/">看我怎么做的</a>
    </div>
    <div class="stats">
      ${statItems.map((s) => `<div class="stat reveal"><span class="n">${s.n}</span><span class="k">${s.k}</span></div>`).join('')}
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head">
      <div>
        <h2>我怎么工作</h2>
        <p>三句话概括：先认重复，再写判据，最后才交给 Agent。</p>
      </div>
    </div>
    <div class="grid grid-3">${methodCards}</div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head">
      <div>
        <h2>精选 skill</h2>
        <p>每个都写清「什么场景 → 什么问题 → 拿到什么」。点进去看完整步骤与判据。</p>
      </div>
      <a class="btn btn-ghost" href="/skills/">全部 ${stats.skills} 个</a>
    </div>
    <div class="grid grid-2">${featured}</div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head">
      <div>
        <h2>按分类找</h2>
        <p>${stats.categories} 个分类，覆盖从需求受理到交付清算的整条链路。</p>
      </div>
    </div>
    <div class="grid grid-3">${catCards}</div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head">
      <div>
        <h2>工作流笔记</h2>
        <p>不是教程，是「这件事我以前怎么做、现在怎么做、为什么改」。</p>
      </div>
      <a class="btn btn-ghost" href="/workflows/">全部文章</a>
    </div>
    <div class="grid grid-3">${wfCards}</div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head">
      <div>
        <h2>项目</h2>
        <p>公开仓库里能看的东西。</p>
      </div>
      <a class="btn btn-ghost" href="/projects/">全部项目</a>
    </div>
    <div class="grid grid-2">${projCards}</div>
  </div>
</section>
`;
  return layout({ title: '', description: site.intro, currentPath: '/', body });
}

function pageSkills(catalog) {
  const data = catalog.skills.map((s) => ({
    name: s.name,
    categoryId: s.category,
    categoryName: s.category.replace(/^\d{2}-/, ''),
    description: s.description,
    problem: s.problem,
    scenario: s.scenario,
    outputs: s.outputs,
  }));

  const chips = [
    `<button class="chip" data-cat="all" aria-pressed="true">全部 ${catalog.skills.length}</button>`,
    ...catalog.categories.map(
      (c) => `<button class="chip" data-cat="${esc(c.id)}" aria-pressed="false">${esc(c.name)} ${c.count}</button>`
    ),
  ].join('');

  const groups = catalog.categories
    .map((c) => {
      const items = catalog.skills.filter((s) => s.category === c.id);
      return `<section class="reveal" data-group="${esc(c.id)}" style="margin-bottom:56px">
        <div class="section-head" style="margin-bottom:24px">
          <div>
            <h2 style="font-size:1.5rem">${esc(c.name)}</h2>
            <p class="small" style="margin-top:6px">${items.length} 个 skill</p>
          </div>
        </div>
        <div class="grid grid-2">${items.map((s) => skillCard(s)).join('')}</div>
      </section>`;
    })
    .join('');

  const body = `
<div class="page-head">
  <div class="wrap">
    <h1 style="font-size:clamp(2rem,4.6vw,3rem)">Skills 库</h1>
    <p class="lead" style="margin-top:14px">${catalog.stats.skills} 个可复用工作流，${catalog.stats.withScripts} 个带可执行脚本。按「场景 → 问题 → 产出」描述，点进详情看步骤与判据。</p>
  </div>
</div>

<div class="wrap">
  <div class="toolbar">
    <label class="search">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5" stroke-linecap="round"/></svg>
      <input type="search" placeholder="搜场景、问题、名字…" aria-label="搜索 skill" data-skill-search />
      <kbd>/</kbd>
    </label>
    <span class="result-count" data-count>${catalog.skills.length} / ${catalog.skills.length}</span>
  </div>

  <div class="chips" style="margin-bottom:32px">${chips}</div>

  <div data-skill-list>
    ${groups}
  </div>

  <div class="empty" data-empty hidden>
    没找到匹配的 skill。换个说法试试，或者<a href="/skills/">清空筛选</a>。
  </div>
</div>

<script type="application/json" id="skills-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
`;
  return layout({
    title: 'Skills 库',
    description: `${catalog.stats.skills} 个可复用工作流，按场景、问题、产出描述。`,
    currentPath: '/skills/',
    body,
  });
}

function pageSkillDetail(skill, catalog) {
  const bodyMd = loadSkillBody(skill.path);
  const rendered = renderMarkdown(bodyMd);
  const sameCat = catalog.skills.filter((s) => s.category === skill.category && s.name !== skill.name).slice(0, 3);

  const summaryRows = [];
  if (skill.scenario?.length) {
    summaryRows.push(`<div class="row3"><span class="label">场景</span><span class="val">${skill.scenario.map((s) => esc(s)).join('<br />')}</span></div>`);
  }
  if (skill.problem) {
    summaryRows.push(`<div class="row3"><span class="label">问题</span><span class="val">${esc(skill.problem)}</span></div>`);
  }
  if (skill.outputs?.length) {
    summaryRows.push(`<div class="row3"><span class="label">产出</span><span class="val">${skill.outputs.map((s) => esc(s)).join('<br />')}</span></div>`);
  }

  const body = `
<div class="page-head">
  <div class="wrap">
    <a class="back" href="/skills/">← Skills 库</a>
    <h1 style="font-size:clamp(1.8rem,4vw,2.6rem)">${esc(skill.name)}</h1>
    <div class="meta-line">
      <span class="badge">${esc(skill.category.replace(/^\d{2}-/, ''))}</span>
      ${skill.hasScripts ? '<span class="badge badge-accent">带可执行脚本</span>' : ''}
      <span>更新于 ${esc(skill.updated)}</span>
      <a href="${site.github}/${site.skillsRepo}/blob/main/${encodeURI(skill.path)}/SKILL.md" target="_blank" rel="noopener" style="color:var(--accent)">在 GitHub 看源文件 ↗</a>
    </div>
    <div class="summary-card">
      ${summaryRows.join('')}
    </div>
  </div>
</div>

<div class="wrap" style="padding-bottom:96px">
  <article class="prose">
    ${rendered}
  </article>

  ${
    sameCat.length
      ? `<section style="margin-top:80px">
    <h2 style="font-size:1.3rem;margin-bottom:20px">同分类的其他 skill</h2>
    <div class="grid grid-2">${sameCat.map((s) => skillCard(s, { id: false })).join('')}</div>
  </section>`
      : ''
  }
</div>
`;
  return layout({
    title: skill.name,
    description: skill.problem || skill.description,
    currentPath: `/skills/${skill.name}/`,
    body,
  });
}

function pageWorkflows(workflows) {
  const cards = workflows
    .map(
      (w, i) => `<a class="card reveal" href="/workflows/${w.slug}/" style="--delay:${i * 50}ms">
      <div class="tiny mono" style="margin-bottom:10px">${esc(w.date)}</div>
      <h3>${esc(w.title)}</h3>
      <p style="margin-top:8px">${esc(w.summary)}</p>
      <div class="chips" style="margin-top:16px">${w.tags.map((t) => `<span class="badge">${esc(t)}</span>`).join('')}</div>
    </a>`
    )
    .join('');

  const body = `
<div class="page-head">
  <div class="wrap">
    <h1 style="font-size:clamp(2rem,4.6vw,3rem)">工作流笔记</h1>
    <p class="lead" style="margin-top:14px">记下「以前怎么做、现在怎么做、为什么改」，比记结论有用。</p>
  </div>
</div>
<div class="wrap" style="padding-bottom:96px">
  <div class="grid grid-2">${cards}</div>
</div>
`;
  return layout({ title: '工作流笔记', description: '工作流改造的复盘笔记。', currentPath: '/workflows/', body });
}

function pageWorkflowDetail(w, catalog) {
  const byName = new Map(catalog.skills.map((s) => [s.name, s]));
  const related = w.skills.map((n) => byName.get(n)).filter(Boolean);
  const body = `
<div class="page-head">
  <div class="wrap">
    <a class="back" href="/workflows/">← 工作流笔记</a>
    <h1 style="font-size:clamp(1.7rem,3.6vw,2.4rem);max-width:24ch">${esc(w.title)}</h1>
    <div class="meta-line">
      <span>${esc(w.date)}</span>
      ${w.tags.map((t) => `<span class="badge">${esc(t)}</span>`).join('')}
    </div>
  </div>
</div>
<div class="wrap" style="padding-bottom:96px">
  <article class="prose">${renderMarkdown(w.body)}</article>
  ${
    related.length
      ? `<section style="margin-top:72px">
    <h2 style="font-size:1.3rem;margin-bottom:20px">文中提到的 skill</h2>
    <div class="grid grid-2">${related.map((s) => skillCard(s, { id: false })).join('')}</div>
  </section>`
      : ''
  }
</div>
`;
  return layout({
    title: w.title,
    description: w.summary,
    currentPath: `/workflows/${w.slug}/`,
    body,
  });
}

function pageProjects() {
  const cards = projects
    .map(
      (p, i) => `<a class="card reveal" href="${site.github}/${p.repo}" target="_blank" rel="noopener" style="--delay:${i * 45}ms">
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline">
        <h3>${esc(p.name)}</h3>
        <span class="badge">${esc(p.tag)}</span>
      </div>
      <p style="margin-top:8px">${esc(p.blurb)}</p>
      <div class="tiny mono" style="margin-top:14px">${esc(p.repo)} ↗</div>
    </a>`
    )
    .join('');

  const body = `
<div class="page-head">
  <div class="wrap">
    <h1 style="font-size:clamp(2rem,4.6vw,3rem)">项目</h1>
    <p class="lead" style="margin-top:14px">把工作流程化的工具，和沉淀下来的 skill 库。</p>
  </div>
</div>
<div class="wrap" style="padding-bottom:96px">
  <div class="grid grid-2">${cards}</div>
</div>
`;
  return layout({ title: '项目', description: '公开项目与工具。', currentPath: '/projects/', body });
}

function pageAbout() {
  const paras = site.about.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('');
  const body = `
<div class="page-head">
  <div class="wrap">
    <h1 style="font-size:clamp(2rem,4.6vw,3rem)">关于</h1>
  </div>
</div>
<div class="wrap" style="padding-bottom:96px">
  <div class="prose">
    ${paras}
    <h2>这个站怎么搭的</h2>
    <p>零依赖的 Node 脚本生成静态页，没有框架、没有运行时。skill 数据来自 <a href="${site.github}/${site.skillsRepo}" target="_blank" rel="noopener">${esc(site.skillsRepo)}</a> 的 <code>catalog.json</code>，加一个 skill 只需要提交 SKILL.md，站点会自动重建。</p>
    <p>设计上只守四条：标题层级清楚、留白够、动效短而稳、系统减弱动效时全部退化成静止。</p>
    <h2>联系</h2>
    <p class="muted">${site.about.email ? `<a href="mailto:${esc(site.about.email)}">${esc(site.about.email)}</a>` : '邮箱待补充。'}${
      site.about.location ? ` · ${esc(site.about.location)}` : ''
    }</p>
    <p><a href="${site.github}" target="_blank" rel="noopener">GitHub @${esc(site.name)} ↗</a></p>
  </div>
</div>
`;
  return layout({ title: '关于', description: '关于这个站和这些工作流。', currentPath: '/about/', body });
}

function page404() {
  const body = `
<div class="page-head">
  <div class="wrap">
    <h1 style="font-size:clamp(2rem,4.6vw,3rem)">页面不存在</h1>
    <p class="lead" style="margin-top:14px">链接可能变了。回首页，或者直接去 skills 库找。</p>
    <div class="hero-actions">
      <a class="btn btn-primary" href="/">回首页</a>
      <a class="btn btn-ghost" href="/skills/">Skills 库</a>
    </div>
  </div>
</div>
`;
  return layout({ title: '404', description: '页面不存在', currentPath: '/404.html', body });
}

/* ---------------- 输出 ---------------- */

function write(urlPath, html) {
  let target;
  if (urlPath === '/') target = path.join(DIST, 'index.html');
  else if (urlPath.endsWith('.html')) target = path.join(DIST, urlPath);
  else target = path.join(DIST, urlPath.replace(/\/$/, ''), 'index.html');

  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html, 'utf8');
}

function copyAssets() {
  const src = path.join(ROOT, 'assets');
  const dest = path.join(DIST, 'assets');
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(src)) {
    fs.copyFileSync(path.join(src, f), path.join(dest, f));
  }
}

function main() {
  if (!fs.existsSync(SKILLS_DIR)) {
    throw new Error(`找不到 skills 目录：${SKILLS_DIR}（可用 SKILLS_DIR 环境变量指定）`);
  }
  const catalog = loadCatalog();
  const workflows = loadWorkflows();

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  write('/', pageHome(catalog, workflows));
  write('/skills/', pageSkills(catalog));
  for (const s of catalog.skills) write(`/skills/${s.name}/`, pageSkillDetail(s, catalog));
  write('/workflows/', pageWorkflows(workflows));
  for (const w of workflows) write(`/workflows/${w.slug}/`, pageWorkflowDetail(w, catalog));
  write('/projects/', pageProjects());
  write('/about/', pageAbout());
  write('/404.html', page404());

  // sitemap + robots
  const urls = ['/', '/skills/', '/workflows/', '/projects/', '/about/']
    .concat(catalog.skills.map((s) => `/skills/${s.name}/`))
    .concat(workflows.map((w) => `/workflows/${w.slug}/`));
  fs.writeFileSync(
    path.join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${site.url}${u}</loc></url>`)
      .join('\n')}\n</urlset>\n`,
    'utf8'
  );
  fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`, 'utf8');
  fs.writeFileSync(path.join(DIST, '.nojekyll'), '', 'utf8');

  copyAssets();

  const pages = 5 + catalog.skills.length + workflows.length + 1;
  console.log(`✓ 生成 ${pages} 个页面`);
  console.log(`  skills: ${catalog.stats.skills}（${catalog.stats.categories} 类，${catalog.stats.withScripts} 带脚本）`);
  console.log(`  workflows: ${workflows.length}`);
  console.log(`  数据源: ${SKILLS_DIR}`);
  console.log(`  输出: ${DIST}`);
}

main();
