/* 交互：主题、显示密度、搜索筛选、阅读进度、目录高亮、回到顶部 */

(() => {
  'use strict';

  const root = document.documentElement;

  /* ---------- 主题 ---------- */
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

  /* ---------- 显示密度（简洁 / 详细） ---------- */
  const viewBtns = [...document.querySelectorAll('[data-view]')];
  if (viewBtns.length) {
    const apply = (mode) => {
      if (mode === 'detailed') root.dataset.view = 'detailed';
      else delete root.dataset.view;
      viewBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === mode)));
      localStorage.setItem('view', mode);
    };
    apply(localStorage.getItem('view') === 'detailed' ? 'detailed' : 'compact');
    viewBtns.forEach((b) => b.addEventListener('click', () => apply(b.dataset.view)));
  }

  /* ---------- 导航滚动状态 + 回到顶部 ---------- */
  const nav = document.querySelector('.nav');
  const toTop = document.querySelector('[data-to-top]');
  const progress = document.querySelector('[data-progress]');

  const onScroll = () => {
    const y = window.scrollY;
    if (nav) nav.classList.toggle('is-scrolled', y > 8);
    if (toTop) toTop.classList.toggle('is-visible', y > 700);
    if (progress) {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = `scaleX(${h > 0 ? Math.min(y / h, 1) : 0})`;
    }
  };

  onScroll();
  addEventListener('scroll', onScroll, { passive: true });

  if (toTop) {
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }

  /* ---------- 目录高亮 ---------- */
  const tocLinks = [...document.querySelectorAll('[data-toc]')];
  if (tocLinks.length) {
    const headings = tocLinks
      .map((a) => document.getElementById(a.dataset.toc))
      .filter(Boolean);

    const setActive = (id) => {
      tocLinks.forEach((a) => a.classList.toggle('is-active', a.dataset.toc === id));
    };

    if (headings.length && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible.length) setActive(visible[0].target.id);
        },
        { rootMargin: '-96px 0px -60% 0px', threshold: [0, 1] }
      );
      headings.forEach((h) => io.observe(h));
    }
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

  /* ---------- 搜索 + 分类筛选 ---------- */
  const list = document.querySelector('[data-skill-list]');
  if (list) {
    const input = document.querySelector('[data-skill-search]');
    const chips = [...document.querySelectorAll('[data-cat]')];
    const countEl = document.querySelector('[data-count]');
    const emptyEl = document.querySelector('[data-empty]');
    const cards = [...list.querySelectorAll('[data-id]')];
    const groups = [...list.querySelectorAll('[data-group]')];
    const active = { cat: 'all', q: '' };
    const total = cards.length;

    const render = () => {
      const terms = active.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
      let shown = 0;

      cards.forEach((card) => {
        const group = card.closest('[data-group]');
        const catOk = active.cat === 'all' || (group && group.dataset.group === active.cat);
        const hay = card.dataset.key || '';
        const qOk = terms.every((t) => hay.includes(t));
        const visible = catOk && qOk;
        card.hidden = !visible;
        if (visible) shown++;
      });

      groups.forEach((g) => {
        g.hidden = ![...g.querySelectorAll('[data-id]')].some((c) => !c.hidden);
      });

      if (countEl) countEl.textContent = `${shown} / ${total}`;
      if (emptyEl) emptyEl.hidden = shown !== 0;
    };

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        active.cat = chip.dataset.cat;
        chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
        render();
      });
    });

    // 从首页分类卡跳进来时带上 ?cat=04
    const catParam = new URLSearchParams(location.search).get('cat');
    if (catParam) {
      const match = chips.find((c) => c.dataset.cat === catParam.slice(0, 2));
      if (match) match.click();
    }

    if (input) {
      let timer;
      input.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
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
