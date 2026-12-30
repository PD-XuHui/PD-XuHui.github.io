#!/usr/bin/env node
/**
 * 静态站生成器（零依赖）
 *
 * 数据来源：
 *   - skills：$SKILLS_DIR 或 D:\My skills 里的 catalog.json + 各 SKILL.md
 *   - 人话标题：content/skill-meta.json
 *   - 文章：content/workflows/*.md
 *   - 站点信息：site.config.mjs
 *
 * 输出：dist/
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
const META_FILE = path.join(ROOT, 'content', 'skill-meta.json');

const read = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
const esc = escapeHtml;

/* ---------------- 分类视觉标识 ---------------- */

const ICONS = {
  shield:
    '<path d="M12 3.2 5 6v5.4c0 4.2 2.9 7.6 7 9.4 4.1-1.8 7-5.2 7-9.4V6l-7-2.8Z"/><path d="m9 12 2.2 2.2L15.4 10"/>',
  image:
    '<rect x="3.5" y="4.5" width="17" height="15" rx="2.6"/><circle cx="9" cy="10" r="1.5"/><path d="m4.5 17.5 4.4-4.2 3.3 3.1 3-2.7 4.3 3.8"/>',
  film:
    '<rect x="3.2" y="5" width="17.6" height="14" rx="2.6"/><path d="M8 5v14M16 5v14M3.2 9.6h17.6M3.2 14.4h17.6"/>',
  type:
    '<path d="M5 6.5h14M12 6.5V19M8.6 19h6.8"/>',
  broadcast:
    '<circle cx="12" cy="12" r="2.4"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 16.2a6 6 0 0 0 0-8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 19.1a10 10 0 0 0 0-14.2"/>',
  check:
    '<path d="M4 6.2h9M4 12h9M4 17.8h6"/><path d="m14.4 16.4 2.4 2.4 4-4.8"/>',
};

const CAT_STYLE = {
  '01': { hue: 'var(--c1)', icon: 'shield' },
  '02': { hue: 'var(--c2)', icon: 'image' },
  '03': { hue: 'var(--c3)', icon: 'film' },
  '04': { hue: 'var(--c4)', icon: 'type' },
  '05': { hue: 'var(--c5)', icon: 'broadcast' },
  '06': { hue: 'var(--c6)', icon: 'check' },
};

function catMeta(categoryId, categoryName) {
  const key = (categoryId || '').slice(0, 2);
  const style = CAT_STYLE[key] || { hue: 'var(--accent)', icon: 'check' };
  return { hue: style.hue, icon: style.icon, name: (categoryName || '').replace(/^\d{2}-/, '') };
}

function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.check}</svg>`;
}

function chipIcon(meta, size = 20) {
  return `<span class="chip-icon" style="--hue:${meta.hue}">${icon(meta.icon, size)}</span>`;
}

/* ---------------- 数据 ---------------- */

function resolveSkillsDir() {
  if (process.env.SKILLS_DIR) return path.resolve(ROOT, process.env.SKILLS_DIR);
  const candidates = [path.resolve(ROOT, '../../My skills'), 'D:/My skills', path.resolve(ROOT, '../My skills')];
  for (const c of candidates) if (fs.existsSync(path.join(c, 'catalog.json'))) return c;
  return candidates[0];
}

const SKILLS_DIR = resolveSkillsDir();

function loadCatalog() {
  const file = path.join(SKILLS_DIR, 'catalog.json');
  if (!fs.existsSync(file)) throw new Error(`找不到 catalog.json：${file}`);
  return JSON.parse(read(file));
}

function loadSkillMeta() {
  if (!fs.existsSync(META_FILE)) return {};
  try {
    return JSON.parse(read(META_FILE));
  } catch {
    return {};
  }
}

function loadSkillBody(relPath) {
  const file = path.join(SKILLS_DIR, relPath, 'SKILL.md');
  if (!fs.existsSync(file)) return '';
  return read(file)
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    // 正文开头的一级标题去掉：页面头部已经有中文标题与 slug
    .replace(/^\s*#\s+.+\n+/, '');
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

function toList(v) {
  if (Array.isArray(v)) return v;
  if (!v) return [];
  return String(v).split(',').map((s) => s.trim()).filter(Boolean);
}

function loadWorkflows() {
  if (!fs.existsSync(CONTENT)) return [];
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

/** 给每个 skill 补上人话标题、一句话、分类色 */
function enrich(catalog, meta) {
  return catalog.skills.map((s) => {
    const m = meta[s.name] || {};
    const cm = catMeta(s.category, s.category.replace(/^\d{2}-/, ''));
    return {
      ...s,
      title: m.title || s.name,
      tagline: m.tagline || (s.description ? s.description.split('。')[0] : ''),
      catId: s.category.slice(0, 2),
      catName: s.category.replace(/^\d{2}-/, ''),
      hue: cm.hue,
      icon: cm.icon,
    };
  });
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
  const link = (n) => {
    const isActive = n.href === '/' ? activePath === '/' : activePath.startsWith(n.href);
    return `<a href="${n.href}"${isActive ? ' aria-current="page"' : ''}>${n.label}</a>`;
  };
  return `<header class="nav">
  <div class="nav-inner">
    <a class="brand" href="/"><span class="dot"></span>${esc(site.name)}</a>
    <nav class="nav-links" aria-label="主导航">${NAV.map(link).join('')}</nav>
    <div class="nav-tail">
      <button class="icon-btn" data-theme-toggle type="button" aria-label="切换主题"></button>
      <details class="menu">
        <summary class="icon-btn" aria-label="打开菜单">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round"/></svg>
        </summary>
        <div class="menu-panel">${NAV.map(link).join('')}</div>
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

function layout({ title, description, currentPath, body, article = false }) {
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
<meta property="og:type" content="${article ? 'article' : 'website'}" />
<meta property="og:url" content="${site.url}${currentPath}" />
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230071e3'/%3E%3Ccircle cx='32' cy='32' r='9' fill='white'/%3E%3C/svg%3E" />
<link rel="stylesheet" href="/assets/styles.css" />
<script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t;var v=localStorage.getItem('view');if(v==='detailed')document.documentElement.dataset.view='detailed'}catch(e){}</script>
</head>
<body class="${article ? 'is-article' : ''}">
<a class="skip-link" href="#main">跳到正文</a>
${article ? '<div class="progress-bar" data-progress></div>' : ''}
${nav(currentPath)}
<main id="main">
${body}
</main>
${footer()}
<button class="icon-btn to-top" data-to-top type="button" aria-label="回到顶部">
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 19V6M6 12l6-6 6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>
</button>
<script src="/assets/app.js" defer></script>
</body>
</html>
`;
}

/* ---------------- 卡片 ---------------- */

function skillCard(skill, { detailed = true } = {}) {
  const extra = detailed
    ? `<div class="skill-detail-rows">
    ${
      skill.problem
        ? `<div class="detail-row"><span class="label">不做会怎样</span><span class="val">${esc(skill.problem)}</span></div>`
        : ''
    }
    ${
      skill.outputs?.length
        ? `<div class="detail-row"><span class="label">交付物</span><span class="val">${esc(skill.outputs[0])}${
            skill.outputs.length > 1 ? `（另有 ${skill.outputs.length - 1} 项）` : ''
          }</span></div>`
        : ''
    }
  </div>`
    : '';

  const scenario = skill.scenario?.length
    ? `<div class="detail-row"><span class="label">什么时候用</span><span class="val">${esc(skill.scenario[0])}</span></div>`
    : '';

  return `<a class="skill-card" href="/skills/${skill.name}/" data-id="${esc(skill.name)}"
     data-key="${esc([skill.name, skill.title, skill.tagline, skill.problem, ...(skill.scenario || [])].join(' ').toLowerCase())}"
     style="--hue:${skill.hue}">
  <div class="head">
    ${chipIcon(skill, 19)}
    <div style="min-width:0">
      <span class="title">${esc(skill.title)}</span>
      <span class="slug">${esc(skill.name)}</span>
    </div>
  </div>
  <p class="tagline">${esc(skill.tagline)}</p>
  <div class="skill-detail-rows">${scenario}</div>
  ${extra}
  <div class="foot">
    <span class="badge">${esc(skill.catName)}</span>
    ${skill.hasScripts ? '<span class="badge badge-accent">带脚本</span>' : ''}
  </div>
</a>`;
}

/* ---------------- 页面 ---------------- */

function pageHome(catalog, skills, workflows) {
  const { stats } = catalog;
  const byName = new Map(skills.map((s) => [s.name, s]));

  const statItems = [
    { n: stats.skills, k: '个可复用 skill' },
    { n: stats.categories, k: '个工作分类' },
    { n: stats.withScripts, k: '个带可执行脚本' },
    { n: 13, k: '个工作区提炼而来' },
  ];

  const methodCards = method
    .map(
      (m, i) => `<article class="card reveal" style="--delay:${i * 60}ms">
      <div class="tiny mono" style="margin-bottom:10px;color:var(--text-3)">${m.step}</div>
      <h3>${esc(m.title)}</h3>
      <p style="margin-top:8px">${esc(m.body)}</p>
    </article>`
    )
    .join('');

  const featured = featuredSkills
    .map((n) => byName.get(n))
    .filter(Boolean)
    .map((s) => skillCard(s))
    .join('');

  const catCards = catalog.categories
    .map((c, i) => {
      const meta = catMeta(c.id, c.name);
      const inCat = skills.filter((s) => s.catId === c.id.slice(0, 2)).slice(0, 3);
      const lis = inCat.map((s) => `<li>${esc(s.title)}</li>`).join('');
      return `<a class="card cat-card reveal" href="/skills/?cat=${encodeURIComponent(c.id)}" style="--delay:${i * 45}ms;--hue:${meta.hue}">
        <div class="top">
          ${chipIcon(meta)}
          <h3>${esc(meta.name)}</h3>
          <span class="count">${c.count}</span>
        </div>
        <ul>${lis}</ul>
      </a>`;
    })
    .join('');

  const wfCards = workflows
    .filter((w) => featuredWorkflows.includes(w.slug) || featuredWorkflows.length === 0)
    .map(
      (w, i) => `<a class="card post-card reveal" href="/workflows/${w.slug}/" style="--delay:${i * 50}ms">
      <span class="date">${esc(w.date)}</span>
      <h3>${esc(w.title)}</h3>
      <p>${esc(w.summary)}</p>
      <div class="tags">${w.tags.slice(0, 3).map((t) => `<span class="badge">${esc(t)}</span>`).join('')}</div>
    </a>`
    )
    .join('');

  const projCards = projects
    .slice(0, 4)
    .map(
      (p, i) => `<a class="card reveal" href="${site.github}/${p.repo}" target="_blank" rel="noopener" style="--delay:${i * 45}ms">
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline">
        <h3 style="font-size:1.04rem">${esc(p.name)}</h3>
        <span class="badge">${esc(p.tag)}</span>
      </div>
      <p style="margin-top:10px">${esc(p.blurb)}</p>
    </a>`
    )
    .join('');

  const body = `
<section class="hero">
  <div class="wrap">
    <div class="hero-grid">
      <div class="hero-copy">
        <span class="pill"><span class="pulse"></span>${esc(site.status)} · ${stats.skills} 个 skill 已整理</span>
        <h1>${esc(site.headline)}</h1>
        <p class="lead">${esc(site.intro)}</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="/skills/">浏览 ${stats.skills} 个 skill</a>
          <a class="btn btn-ghost" href="/workflows/">看我怎么做的</a>
        </div>
      </div>
      <div class="hero-visual" aria-hidden="true">
        ${featuredSkills
          .slice(0, 3)
          .map((n) => byName.get(n))
          .filter(Boolean)
          .map(
            (s) => `<div class="mini" style="--hue:${s.hue}">
          <div class="mini-head">${chipIcon(s, 17)}<span>${esc(s.title)}</span></div>
          <p>${esc(s.tagline)}</p>
          <div class="mini-foot"><span class="badge">${esc(s.catName)}</span>${
              s.hasScripts ? '<span class="badge badge-accent">带脚本</span>' : ''
            }</div>
        </div>`
          )
          .join('')}
      </div>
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
        <span class="eyebrow">Method</span>
        <h2>我怎么工作</h2>
        <p>先认重复，再写判据，最后才交给 Agent。</p>
      </div>
    </div>
    <div class="grid grid-3">${methodCards}</div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head">
      <div>
        <span class="eyebrow">Skills</span>
        <h2>精选 skill</h2>
        <p>每个都写清了「什么场景 → 什么问题 → 拿到什么」。点开看步骤与判据。</p>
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
        <span class="eyebrow">Categories</span>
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
        <span class="eyebrow">Notes</span>
        <h2>工作流笔记</h2>
        <p>不是教程，是「以前怎么做、现在怎么做、为什么改」。</p>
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
        <span class="eyebrow">Projects</span>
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

function pageSkills(catalog, skills) {
  const chips = [
    `<button class="chip" data-cat="all" aria-pressed="true">全部 ${skills.length}</button>`,
    ...catalog.categories.map(
      (c) =>
        `<button class="chip" data-cat="${esc(c.id.slice(0, 2))}" aria-pressed="false">${esc(
          c.id.replace(/^\d{2}-/, '')
        )} ${c.count}</button>`
    ),
  ].join('');

  const rail = catalog.categories
    .map((c) => {
      const meta = catMeta(c.id, c.name);
      return `<a href="#cat-${c.id.slice(0, 2)}"><span class="swatch" style="--hue:${meta.hue}"></span>${esc(
        meta.name
      )}<span class="n">${c.count}</span></a>`;
    })
    .join('');

  const groups = catalog.categories
    .map((c) => {
      const meta = catMeta(c.id, c.name);
      const items = skills.filter((s) => s.catId === c.id.slice(0, 2));
      return `<section class="cat-group" data-group="${esc(c.id.slice(0, 2))}" id="cat-${c.id.slice(0, 2)}">
        <div class="cat-group-head" style="--hue:${meta.hue}">
          ${chipIcon(meta, 18)}
          <h2>${esc(meta.name)}</h2>
          <span class="count">${items.length} 个</span>
        </div>
        <div class="skill-grid">${items.map((s) => skillCard(s)).join('')}</div>
      </section>`;
    })
    .join('');

  const body = `
<div class="page-head">
  <div class="wrap">
    <h1 style="font-size:clamp(2rem,4.4vw,3rem)">Skills 库</h1>
    <p class="lead" style="margin-top:16px">${catalog.stats.skills} 个可复用工作流，${catalog.stats.withScripts} 个带可执行脚本。按分类浏览，或直接搜场景。</p>
  </div>
</div>

<div class="wrap">
  <div class="toolbar">
    <label class="search">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5" stroke-linecap="round"/></svg>
      <input type="search" placeholder="搜场景、问题、名字…" aria-label="搜索 skill" data-skill-search />
      <kbd>/</kbd>
    </label>
    <div class="view-toggle" role="group" aria-label="显示密度">
      <button type="button" data-view="compact" aria-pressed="false">简洁</button>
      <button type="button" data-view="detailed" aria-pressed="true">详细</button>
    </div>
    <span class="result-count" data-count>${skills.length} / ${skills.length}</span>
  </div>

  <div class="chips chips-mobile" style="margin-bottom:24px">${chips}</div>

  <div class="skills-layout">
    <aside class="cat-rail" aria-label="分类">
      <h2>分类</h2>
      ${rail}
    </aside>
    <div data-skill-list>
      ${groups}
    </div>
  </div>

  <div class="empty" data-empty hidden style="margin-top:32px">
    没找到匹配的 skill。换个说法试试，或者<a href="/skills/" style="color:var(--accent)">清空筛选</a>。
  </div>
</div>
`;
  return layout({
    title: 'Skills 库',
    description: `${catalog.stats.skills} 个可复用工作流，按分类与场景浏览。`,
    currentPath: '/skills/',
    body,
  });
}

function extractToc(html) {
  const items = [];
  const re = /<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g;
  let m;
  while ((m = re.exec(html))) {
    items.push({ id: m[1], text: m[2].replace(/<[^>]+>/g, '').trim() });
  }
  return items;
}

function tocHtml(items) {
  if (!items.length) return '';
  return `<aside class="toc" aria-label="目录">
    <h2>本页目录</h2>
    ${items.map((i) => `<a href="#${i.id}" data-toc="${i.id}">${esc(i.text)}</a>`).join('')}
  </aside>`;
}

function pageSkillDetail(skill, skills) {
  // 去掉正文开头的大标题：页面顶部已经有标题和人类可读名
  const bodyMd = loadSkillBody(skill.path).replace(/^#\s+.+\n+/, '');
  const rendered = renderMarkdown(bodyMd);
  const toc = extractToc(rendered);
  const sameCat = skills.filter((s) => s.category === skill.category && s.name !== skill.name).slice(0, 2);

  const scenarioLi = skill.scenario?.length
    ? `<ul>${skill.scenario.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`
    : '';
  const outLi = skill.outputs?.length
    ? `<ul>${skill.outputs.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`
    : '';

  const body = `
<div class="page-head">
  <div class="wrap">
    <a class="back" href="/skills/">← 全部 skills</a>
    <div class="detail-head" style="--hue:${skill.hue}">
      ${chipIcon(skill, 28)}
      <div class="titles">
        <h1>${esc(skill.title)}</h1>
        <div class="detail-slug">${esc(skill.name)}</div>
      </div>
    </div>
    <div class="meta-line">
      <span class="badge" style="--hue:${skill.hue}">${esc(skill.catName)}</span>
      ${skill.hasScripts ? '<span class="badge badge-accent">带可执行脚本</span>' : ''}
      <span>更新于 ${esc(skill.updated)}</span>
      <a href="${site.github}/${site.skillsRepo}/blob/main/${encodeURI(skill.path)}/SKILL.md" target="_blank" rel="noopener" style="color:var(--accent)">看源文件 ↗</a>
    </div>

    <div class="summary-card">
      ${scenarioLi ? `<div class="sc-row"><span class="sc-label">什么时候用</span><span class="sc-val">${scenarioLi}</span></div>` : ''}
      ${skill.problem ? `<div class="sc-row"><span class="sc-label">不做会怎样</span><span class="sc-val">${esc(skill.problem)}</span></div>` : ''}
      ${outLi ? `<div class="sc-row"><span class="sc-label">拿到什么</span><span class="sc-val">${outLi}</span></div>` : ''}
    </div>
  </div>
</div>

<div class="wrap" style="padding-bottom:96px">
  <div class="article-layout">
    <article class="prose">${rendered}</article>
    ${tocHtml(toc)}
  </div>

  ${
    sameCat.length
      ? `<section style="margin-top:80px">
    <h2 style="font-size:1.28rem;margin-bottom:20px">同分类的其他 skill</h2>
    <div class="grid grid-2">${sameCat.map((s) => skillCard(s)).join('')}</div>
  </section>`
      : ''
  }
</div>
`;
  return layout({
    title: skill.title,
    description: skill.tagline,
    currentPath: `/skills/${skill.name}/`,
    body,
    article: true,
  });
}

function pageWorkflows(workflows) {
  const cards = workflows
    .map(
      (w, i) => `<a class="card post-card reveal" href="/workflows/${w.slug}/" style="--delay:${i * 50}ms">
      <span class="date">${esc(w.date)}</span>
      <h3>${esc(w.title)}</h3>
      <p>${esc(w.summary)}</p>
      <div class="tags">${w.tags.map((t) => `<span class="badge">${esc(t)}</span>`).join('')}</div>
    </a>`
    )
    .join('');

  const body = `
<div class="page-head">
  <div class="wrap">
    <h1 style="font-size:clamp(2rem,4.4vw,3rem)">工作流笔记</h1>
    <p class="lead" style="margin-top:16px">记下「以前怎么做、现在怎么做、为什么改」，比记结论有用。</p>
  </div>
</div>
<div class="wrap" style="padding-bottom:96px">
  <div class="grid grid-2">${cards}</div>
</div>
`;
  return layout({ title: '工作流笔记', description: '工作流改造的复盘笔记。', currentPath: '/workflows/', body });
}

function pageWorkflowDetail(w, skills) {
  const byName = new Map(skills.map((s) => [s.name, s]));
  const related = w.skills.map((n) => byName.get(n)).filter(Boolean);
  const rendered = renderMarkdown(w.body);
  const toc = extractToc(rendered);

  const body = `
<div class="page-head">
  <div class="wrap">
    <a class="back" href="/workflows/">← 全部文章</a>
    <h1 style="font-size:clamp(1.65rem,3.4vw,2.35rem);max-width:26ch;letter-spacing:-0.028em">${esc(w.title)}</h1>
    <div class="meta-line">
      <span>${esc(w.date)}</span>
      ${w.tags.map((t) => `<span class="badge">${esc(t)}</span>`).join('')}
    </div>
  </div>
</div>
<div class="wrap" style="padding-bottom:96px">
  <div class="article-layout">
    <article class="prose">${rendered}</article>
    ${tocHtml(toc)}
  </div>
  ${
    related.length
      ? `<section style="margin-top:72px">
    <h2 style="font-size:1.28rem;margin-bottom:20px">文中提到的 skill</h2>
    <div class="grid grid-2">${related.map((s) => skillCard(s)).join('')}</div>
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
    article: true,
  });
}

function pageProjects() {
  const cards = projects
    .map(
      (p, i) => `<a class="card reveal" href="${site.github}/${p.repo}" target="_blank" rel="noopener" style="--delay:${i * 45}ms">
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline">
        <h3 style="font-size:1.04rem">${esc(p.name)}</h3>
        <span class="badge">${esc(p.tag)}</span>
      </div>
      <p style="margin-top:10px">${esc(p.blurb)}</p>
      <div class="tiny mono" style="margin-top:16px">${esc(p.repo)} ↗</div>
    </a>`
    )
    .join('');

  const body = `
<div class="page-head">
  <div class="wrap">
    <h1 style="font-size:clamp(2rem,4.4vw,3rem)">项目</h1>
    <p class="lead" style="margin-top:16px">把工作流程化的工具，和沉淀下来的 skill 库。</p>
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
    <h1 style="font-size:clamp(2rem,4.4vw,3rem)">关于</h1>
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
    <h1 style="font-size:clamp(2rem,4.4vw,3rem)">页面不存在</h1>
    <p class="lead" style="margin-top:16px">链接可能变了。回首页，或者直接去 skills 库找。</p>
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
  for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(dest, f));
}

function main() {
  if (!fs.existsSync(SKILLS_DIR)) throw new Error(`找不到 skills 目录：${SKILLS_DIR}`);
  const catalog = loadCatalog();
  const meta = loadSkillMeta();
  const skills = enrich(catalog, meta);
  const workflows = loadWorkflows();

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  write('/', pageHome(catalog, skills, workflows));
  write('/skills/', pageSkills(catalog, skills));
  for (const s of skills) write(`/skills/${s.name}/`, pageSkillDetail(s, skills));
  write('/workflows/', pageWorkflows(workflows));
  for (const w of workflows) write(`/workflows/${w.slug}/`, pageWorkflowDetail(w, skills));
  write('/projects/', pageProjects());
  write('/about/', pageAbout());
  write('/404.html', page404());

  const urls = ['/', '/skills/', '/workflows/', '/projects/', '/about/']
    .concat(skills.map((s) => `/skills/${s.name}/`))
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

  console.log(`✓ 生成 ${5 + skills.length + workflows.length + 1} 个页面`);
  console.log(`  skills: ${skills.length}（${catalog.stats.categories} 类，${catalog.stats.withScripts} 带脚本）`);
  console.log(`  人话标题: ${Object.keys(meta).filter((k) => !k.startsWith('_')).length} 条`);
  console.log(`  输出: ${DIST}`);
}

main();
