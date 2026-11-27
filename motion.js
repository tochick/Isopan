// Animaciones e interacciones de la interfaz de Isopan.
// - Revelado circular inicial, entrada escalonada y aparición al hacer scroll.
// - Contadores tipo cuentakilómetros, barras y anillos que se rellenan.
// - Brillo suave bajo el puntero en las tarjetas.
// - Indicador de la barra lateral que se desliza, barra de progreso de lectura.
// - Paleta de comandos (Ctrl+K) para saltar a cualquier página, línea o tema.
// La app vuelve a pintar todo el HTML en cada cambio de estado, así que las
// animaciones de entrada solo se disparan al entrar en una página (o justo
// después, si llegan datos mientras la entrada sigue en curso).
(function () {
  const ENTER_WINDOW = 900; // ms en los que un nuevo pintado continúa la entrada
  const STAGGER = 55; // ms entre bloques
  let lastRoute = null;
  let enterAt = 0;
  let revealed = false;
  let lastActiveTop = null;
  let observer = null;
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Elementos que entran escalonados: hijos directos de main y bloques destacados.
  const BLOCK_SELECTOR = [
    '.main > *:not(.footer-note)',
    '.stat-grid > *', '.news-grid > *', '.zone-list > *', '.line-grid > *', '.area-grid > *',
    '.office-hub > *', '.home-company > *', '.suggestions-layout > *', '.test-filter-list > *',
    '.line-home-grid > *', '.production-layout > *', '.lesson-list > *', '.admin-list > *', '.issue-list > *',
    '.learning-areas > *', '.quality-area-grid > *'
  ].join(',');

  // Números que se cuentan al entrar.
  const COUNT_SELECTOR = '[data-count], .result-number, .issue-count, .test-filter strong, .summary-item strong';

  /* ---------- Títulos ---------- */
  function accentTitle(root) {
    // Última palabra del título principal en cursiva con serif, como acento.
    const h1 = root.querySelector('.page-head h1');
    if (!h1 || h1.querySelector('.accent')) return;
    const node = [...h1.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim());
    if (!node) return;
    const match = node.textContent.match(/^([\s\S]*?)(\S+?)([.,!]?\s*)$/);
    if (!match || match[2].length < 3) return;
    const em = document.createElement('em');
    em.className = 'accent';
    em.textContent = match[2];
    const frag = document.createDocumentFragment();
    if (match[1]) frag.append(match[1]);
    frag.append(em);
    if (match[3]) frag.append(match[3]);
    node.replaceWith(frag);
  }

  /* ---------- Entrada y scroll ---------- */
  function runInside(el, delay) {
    counters(el, -delay);
    fills(el, -delay);
  }

  function stagger(root, elapsed) {
    observer?.disconnect();
    const fold = window.innerHeight * 0.92;
    const waiting = [];
    let i = 0;
    for (const el of root.querySelectorAll(BLOCK_SELECTOR)) {
      const insideWaiting = el.parentElement?.closest('.motion-wait');
      if (insideWaiting || el.getBoundingClientRect().top > fold) {
        // Fuera de pantalla: aparecerá al hacer scroll.
        el.classList.add('motion-wait');
        const index = [...el.parentElement.children].indexOf(el);
        el.style.setProperty('--motion-delay', Math.min(index, 6) * 70 + 'ms');
        if (!insideWaiting) waiting.push(el);
        continue;
      }
      el.style.setProperty('--motion-delay', (i * STAGGER - elapsed) + 'ms');
      el.classList.add('motion-in');
      i = Math.min(i + 1, 14);
    }
    if (!waiting.length || !('IntersectionObserver' in window)) {
      for (const el of root.querySelectorAll('.motion-wait')) el.classList.replace('motion-wait', 'motion-in');
      return;
    }
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        observer.unobserve(el);
        for (const item of [el, ...el.querySelectorAll('.motion-wait')]) item.classList.replace('motion-wait', 'motion-in');
        runInside(el, 150);
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    for (const el of waiting) observer.observe(el);
  }

  /* ---------- Contadores, barras y anillos ---------- */
  function odometer(el, delay) {
    const raw = el.dataset.count ?? el.firstChild?.textContent ?? '';
    const text = String(raw).trim();
    if (!/^\d{1,6}$/.test(text)) return;
    if (el.dataset.count === undefined && el.childNodes.length > 1 && !el.classList.contains('result-number')) return;
    if (el.querySelector('.odo')) return;
    const firstNode = el.firstChild;
    const wrap = document.createElement('span');
    wrap.className = 'odo';
    wrap.setAttribute('aria-hidden', 'true');
    [...text].forEach((digit, index) => {
      const col = document.createElement('span');
      col.className = 'odo-col';
      const strip = document.createElement('span');
      strip.className = 'odo-strip';
      // Dos vueltas para que ruede con más recorrido.
      for (const d of '01234567890123456789') { const s = document.createElement('span'); s.textContent = d; strip.append(s); }
      strip.style.setProperty('--odo-to', 10 + Number(digit));
      strip.style.setProperty('--odo-delay', (delay + index * 70) + 'ms');
      col.append(strip);
      wrap.append(col);
    });
    const label = document.createElement('span');
    label.className = 'odo-label';
    label.textContent = text;
    if (el.dataset.count !== undefined) { el.textContent = ''; el.append(wrap, label); }
    else { firstNode.replaceWith(wrap, label); }
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('run')));
    // Al terminar vuelve a ser texto normal (evita que ruede de nuevo si cambia el tamaño).
    setTimeout(() => { if (wrap.isConnected) { label.remove(); wrap.replaceWith(text); } }, Math.max(0, delay) + text.length * 70 + 1700);
  }

  function counters(root, elapsed) {
    let i = 0;
    for (const el of root.querySelectorAll(COUNT_SELECTOR)) {
      if (el.closest('.sidebar, .motion-wait')) continue;
      odometer(el, Math.max(0, 250 + i * 90 - elapsed));
      i++;
    }
  }

  function fills(root, elapsed) {
    for (const el of root.querySelectorAll('[data-fill]')) {
      if (el.closest('.motion-wait') || el.dataset.filled) continue;
      el.dataset.filled = '1';
      el.style.setProperty('--fill-delay', Math.max(0, 300 - elapsed) + 'ms');
      el.classList.add('fill-start');
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('fill-start')));
    }
  }

  /* ---------- Revelado inicial ---------- */
  function reveal(app) {
    if (revealed) return;
    revealed = true;
    app.classList.add('motion-reveal');
    setTimeout(() => app.classList.remove('motion-reveal'), 1300);
  }

  /* ---------- Indicador deslizante de la barra lateral ---------- */
  function slideIndicator(app) {
    const active = app.querySelector('.sidebar .nav-link.active');
    const sidebar = app.querySelector('.sidebar');
    if (!active || !sidebar) { lastActiveTop = null; return; }
    const top = active.offsetTop;
    if (lastActiveTop !== null && lastActiveTop !== top && window.matchMedia('(min-width: 901px)').matches) {
      const pill = document.createElement('span');
      pill.className = 'nav-pill';
      pill.style.top = lastActiveTop + 'px';
      pill.style.left = active.offsetLeft + 'px';
      sidebar.append(pill);
      active.classList.add('nav-arriving');
      requestAnimationFrame(() => requestAnimationFrame(() => { pill.style.top = top + 'px'; }));
      setTimeout(() => { pill.remove(); active.classList.remove('nav-arriving'); }, 480);
    }
    lastActiveTop = top;
  }

  /* ---------- Efectos de puntero ---------- */
  function pointerEffects(root) {
    root.addEventListener('pointermove', event => {
      const card = event.target.closest?.('.panel, .area-card, .zone-row, .line-card, .stat-card, .office-hub-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((event.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      card.style.setProperty('--my', ((event.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    }, { passive: true });
  }

  function scrollProgress() {
    const bar = document.createElement('div');
    bar.className = 'scroll-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.append(bar);
    let ticking = false;
    const update = () => {
      ticking = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 40 ? Math.min(1, window.scrollY / max) : 0;
      bar.style.transform = `scaleX(${p})`;
      bar.classList.toggle('on', p > 0.005 && !!document.querySelector('.app-shell'));
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return update;
  }

  /* ---------- Tooltip de la barra lateral compacta ---------- */
  function tooltips() {
    const tip = document.createElement('div');
    tip.id = 'motion-tip';
    tip.setAttribute('role', 'presentation');
    document.body.append(tip);
    const rail = () => window.matchMedia('(min-width: 901px)').matches;
    const show = link => {
      if (!rail()) return;
      const r = link.getBoundingClientRect();
      tip.textContent = link.dataset.tip;
      tip.style.top = (r.top + r.height / 2) + 'px';
      tip.style.left = (r.right + 16) + 'px';
      tip.classList.add('show');
    };
    const hide = () => tip.classList.remove('show');
    document.addEventListener('pointerover', e => { const l = e.target.closest?.('.sidebar [data-tip]'); l ? show(l) : hide(); });
    document.addEventListener('focusin', e => { const l = e.target.closest?.('.sidebar [data-tip]'); l ? show(l) : hide(); });
    document.addEventListener('scroll', hide, true);
    window.addEventListener('hashchange', hide);
  }

  /* ---------- Paleta de comandos (Ctrl+K) ---------- */
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function paletteItems() {
    const items = [];
    const seen = new Set();
    const add = (group, label, hint, run, keywords = '') => {
      const key = group + label + hint;
      if (seen.has(key)) return;
      seen.add(key);
      items.push({ group, label, hint, run, text: norm(label + ' ' + hint + ' ' + keywords) });
    };
    const go = path => () => { location.hash = '#/' + path; };
    for (const link of document.querySelectorAll('.sidebar a.nav-link')) {
      add('Páginas', link.dataset.tip || link.textContent.trim(), 'Ir a la sección', go(link.getAttribute('href').replace(/^#\//, '')));
    }
    const areas = typeof AREAS !== 'undefined' ? AREAS : [];
    for (const a of areas) {
      add('Producción', a.name, 'Área de producción', go('produccion/' + a.id));
      for (const line of a.lines) {
        const name = line === 'Única' ? a.name : `${a.name} · Línea ${line}`;
        add('Producción', name, 'Preparar un cambio', go(`produccion/${a.id}/${encodeURIComponent(line)}/cambio`), 'cambio referencia receta');
        add('Calidad', name, 'Controles de calidad', go(`calidad/${a.id}/${encodeURIComponent(line)}`), 'control calidad foto');
      }
    }
    const lessons = typeof LESSONS !== 'undefined' ? LESSONS : [];
    lessons.forEach((lesson, index) => {
      add('Aprendizaje', lesson.title, lesson.group ? lesson.group.charAt(0) + lesson.group.slice(1).toLowerCase() : 'Tema', () => {
        const open = () => {
          if (typeof state === 'undefined' || typeof render !== 'function') return;
          state.learningArea = typeof lessonArea === 'function' ? lessonArea(lesson) : null;
          state.lesson = index;
          render();
        };
        if (location.hash === '#/aprendizaje') open();
        else { window.addEventListener('hashchange', () => setTimeout(open), { once: true }); location.hash = '#/aprendizaje'; }
      }, lesson.text || '');
    });
    add('Acciones', 'Cambiar modo claro / oscuro', 'Tema de la interfaz', () => document.querySelector('[data-theme-toggle]')?.click(), 'oscuro claro tema dark');
    add('Acciones', 'Volver arriba', 'Desplazarse al inicio de la página', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    return items;
  }

  function palette() {
    const root = document.createElement('div');
    root.className = 'cmdk';
    root.hidden = true;
    root.innerHTML = `<div class="cmdk-backdrop" data-cmdk-close></div><div class="cmdk-dialog" role="dialog" aria-modal="true" aria-label="Buscar en el portal"><div class="cmdk-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="text" role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-autocomplete="list" placeholder="Busca una página, línea o tema…" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><div class="cmdk-list" id="cmdk-list" role="listbox"></div><div class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> moverse</span><span><kbd>↵</kbd> abrir</span><span><kbd>Ctrl</kbd><kbd>K</kbd> abrir o cerrar</span></div></div>`;
    document.body.append(root);
    const input = root.querySelector('input');
    const list = root.querySelector('.cmdk-list');
    let items = [], shown = [], selected = 0, lastFocus = null;

    const draw = () => {
      const q = norm(input.value.trim());
      const terms = q.split(/\s+/).filter(Boolean);
      shown = items.filter(item => terms.every(t => item.text.includes(t)))
        .sort((a, b) => (terms.length ? (norm(b.label).startsWith(terms[0]) - norm(a.label).startsWith(terms[0])) : 0))
        .slice(0, 60);
      if (!q) shown = shown.filter(item => item.group !== 'Aprendizaje' && item.group !== 'Calidad').concat(items.filter(item => item.group === 'Aprendizaje').slice(0, 4));
      selected = Math.min(selected, Math.max(0, shown.length - 1));
      let html = '', group = '';
      shown.forEach((item, i) => {
        if (item.group !== group) { group = item.group; html += `<div class="cmdk-group">${group}</div>`; }
        html += `<div class="cmdk-item${i === selected ? ' selected' : ''}" role="option" id="cmdk-${i}" aria-selected="${i === selected}" data-index="${i}" style="--i:${Math.min(i, 12)}"><span class="cmdk-label"></span><small></small><span class="cmdk-enter" aria-hidden="true">↵</span></div>`;
      });
      list.innerHTML = html || '<div class="cmdk-empty">Sin resultados. Prueba con otra palabra.</div>';
      list.querySelectorAll('.cmdk-item').forEach(el => {
        const item = shown[el.dataset.index];
        el.querySelector('.cmdk-label').textContent = item.label;
        el.querySelector('small').textContent = item.hint;
      });
      input.setAttribute('aria-activedescendant', shown.length ? 'cmdk-' + selected : '');
    };
    const select = i => {
      selected = (i + shown.length) % Math.max(shown.length, 1);
      list.querySelectorAll('.cmdk-item').forEach(el => {
        const on = Number(el.dataset.index) === selected;
        el.classList.toggle('selected', on);
        el.setAttribute('aria-selected', on);
        if (on) el.scrollIntoView({ block: 'nearest' });
      });
      input.setAttribute('aria-activedescendant', 'cmdk-' + selected);
    };
    const open = () => {
      if (!document.querySelector('.app-shell') || !root.hidden) return;
      lastFocus = document.activeElement;
      items = paletteItems();
      input.value = '';
      selected = 0;
      draw();
      root.hidden = false;
      requestAnimationFrame(() => root.classList.add('open'));
      input.focus();
    };
    const close = (restore = true) => {
      if (root.hidden) return;
      root.classList.remove('open');
      setTimeout(() => { root.hidden = true; }, 180);
      if (restore) lastFocus?.focus?.();
    };
    const run = i => { const item = shown[i]; if (!item) return; close(false); item.run(); };

    input.addEventListener('input', () => { selected = 0; draw(); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); select(selected + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); select(selected - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); run(selected); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') e.preventDefault();
    });
    list.addEventListener('pointermove', e => { const el = e.target.closest('.cmdk-item'); if (el && Number(el.dataset.index) !== selected) select(Number(el.dataset.index)); });
    list.addEventListener('click', e => { const el = e.target.closest('.cmdk-item'); if (el) run(Number(el.dataset.index)); });
    root.addEventListener('click', e => { if (e.target.closest('[data-cmdk-close]')) close(); });
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); root.hidden ? open() : close(); }
      else if (e.key === '/' && root.hidden && !e.target.closest?.('input, textarea, select, [contenteditable]')) { e.preventDefault(); open(); }
    });
    document.addEventListener('click', e => { if (e.target.closest?.('[data-cmdk]')) { e.preventDefault(); open(); } });
  }

  /* ---------- Integración con render() ---------- */
  let ready = false, updateProgress = null;
  function setup(app) {
    ready = true;
    pointerEffects(app);
    tooltips();
    palette();
    updateProgress = scrollProgress();
    // Reloj de la portada, útil en las pantallas de planta.
    const fmt = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
    setInterval(() => { for (const el of document.querySelectorAll('[data-clock]')) el.textContent = fmt.format(new Date()); }, 15000);
  }

  function afterRender(route) {
    const app = document.getElementById('app');
    if (!app || !app.querySelector) return;
    if (!ready) setup(app);
    const shell = app.querySelector('.app-shell');
    if (!shell) {
      revealed = false; lastRoute = null; lastActiveTop = null;
      updateProgress?.();
      return;
    }
    accentTitle(app);
    if (reduce()) { lastRoute = route; return; }
    const now = performance.now();
    if (route !== lastRoute) {
      const first = lastRoute === null;
      lastRoute = route;
      enterAt = now;
      if (first) reveal(app);
      else window.scrollTo?.({ top: 0, behavior: 'instant' });
    }
    slideIndicator(app);
    requestAnimationFrame(() => updateProgress?.());
    const elapsed = now - enterAt;
    if (elapsed > ENTER_WINDOW) return;
    const offset = elapsed + (app.classList.contains('motion-reveal') ? -380 : 0);
    stagger(app, offset);
    counters(app, offset);
    fills(app, offset);
  }

  window.IsopanMotion = { afterRender };
})();
