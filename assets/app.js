/* 交互：主题、导航收窄、错峰进场、skills 即时搜索与筛选 */

(() => {
  'use strict';

  /* ---------- 主题 ---------- */
  const root = document.documentElement;
  const stored = localStorage.getItem('theme');
  if (stored === 'light' || stored === 'dark') root.dataset.theme = stored;

  const themeBtn = document.querySelector('[data-theme-toggle]');
  if (themeBtn) {
    const sync = () => {
      const isDark = root.dataset.theme
        ? root.dataset.theme === 'dark'
        : matchMedia('(prefers-color-scheme: dark)').matches;
      themeBtn.setAttribute('aria-label', isDark ? '切换到浅色' : '切换到深色');
      themeBtn.innerHTML = isDark
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" stroke-linecap="round"/></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20.5 14.3A8.6 8.6 0 0 1 9.7 3.5a8.5 8.5 0 1 0 10.8 10.8Z" stroke-linejoin="round"/></svg>';
    };
    sync();
    themeBtn.addEventListener('click', () => {
      const isDark = root.dataset.theme
        ? root.dataset.theme === 'dark'
        : matchMedia('(prefers-color-scheme: dark)').matches;
      const next = isDark ? 'light' : 'dark';
      root.dataset.theme = next;
      localStorage.setItem('theme', next);
      sync();
    });
  }

  /* ---------- 导航滚动状态 ---------- */
  const nav = document.querySelector('.nav');
  if (nav) {
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- 错峰进场 ---------- */
  const reveals = [...document.querySelectorAll('.reveal')];
  if (reveals.length) {
    if (!('IntersectionObserver' in window)) {
      reveals.forEach((el) => el.classList.add('is-in'));
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            if (!e.isIntersecting) return;
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          });
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
      );
      reveals.forEach((el, i) => {
        el.style.setProperty('--delay', `${Math.min(i, 8) * 45}ms`);
        io.observe(el);
      });
    }
  }

  /* ---------- skills 搜索 + 分类筛选 ---------- */
  const list = document.querySelector('[data-skill-list]');
  const dataEl = document.getElementById('skills-data');
  if (list && dataEl) {
    let items = [];
    try {
      items = JSON.parse(dataEl.textContent);
    } catch (err) {
      return;
    }

    const input = document.querySelector('[data-skill-search]');
    const chips = [...document.querySelectorAll('[data-cat]')];
    const countEl = document.querySelector('[data-count]');
    const emptyEl = document.querySelector('[data-empty]');
    const active = { cat: 'all', q: '' };

    const haystack = (s) =>
      [s.name, s.description, s.problem, ...(s.scenario || []), ...(s.outputs || []), s.categoryName]
        .join(' ')
        .toLowerCase();

    items.forEach((s) => {
      s._hay = haystack(s);
    });

    const norm = (v) => (v || '').trim().toLowerCase();

    const render = () => {
      const q = norm(active.q);
      const terms = q ? q.split(/\s+/).filter(Boolean) : [];
      let shown = 0;

      items.forEach((s) => {
        const catOk = active.cat === 'all' || s.categoryId === active.cat;
        const qOk = terms.every((t) => s._hay.includes(t));
        const card = list.querySelector(`[data-id="${s.name}"]`);
        if (!card) return;
        const visible = catOk && qOk;
        card.hidden = !visible;
        if (visible) shown++;
      });

      if (countEl) countEl.textContent = `${shown} / ${items.length}`;
      if (emptyEl) emptyEl.hidden = shown !== 0;

      // 搜索时把没有命中的分类卡片也收起来（列表页）
      document.querySelectorAll('[data-group]').forEach((g) => {
        const hasVisible = [...g.querySelectorAll('[data-id]')].some((c) => !c.hidden);
        g.hidden = !hasVisible;
      });
    };

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        active.cat = chip.dataset.cat;
        chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
        render();
      });
    });

    if (input) {
      let t;
      input.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => {
          active.q = input.value;
          render();
        }, 60);
      });
      addEventListener('keydown', (e) => {
        if (e.key === '/' && document.activeElement !== input) {
          e.preventDefault();
          input.focus();
        }
        if (e.key === 'Escape' && document.activeElement === input) {
          input.value = '';
          active.q = '';
          render();
          input.blur();
        }
      });
    }

    render();
  }
})();
