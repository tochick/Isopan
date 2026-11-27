// Animaciones de interfaz: revelado inicial, entrada escalonada de contenido,
// contadores tipo cuentakilómetros y relleno de barras y anillos.
// La app vuelve a pintar todo el HTML en cada cambio de estado, así que las
// animaciones solo se disparan al entrar en una página (o justo después, si
// llegan datos mientras la entrada sigue en curso).
(function () {
  const ENTER_WINDOW = 900; // ms en los que un nuevo pintado continúa la entrada
  const STAGGER = 55; // ms entre bloques
  let lastRoute = null;
  let enterAt = 0;
  let revealed = false;
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Elementos que entran escalonados: hijos directos de main y bloques destacados.
  const BLOCK_SELECTOR = [
    '.main > *:not(.footer-note)',
    '.stat-grid > *', '.news-grid > *', '.zone-list > *', '.line-grid > *', '.area-grid > *',
    '.office-hub > *', '.home-company > *', '.suggestions-layout > *', '.test-filter-list > *',
    '.line-home-grid > *', '.production-layout > *', '.lesson-list > *', '.admin-list > *', '.issue-list > *'
  ].join(',');

  // Números que se cuentan al entrar.
  const COUNT_SELECTOR = '[data-count], .result-number, .issue-count, .test-filter strong, .summary-item strong';

  function accentTitle(root) {
    // Última palabra del título principal en cursiva con serif, como acento.
    const h1 = root.querySelector('.page-head h1');
    if (!h1 || h1.querySelector('.accent')) return;
    const node = [...h1.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim());
    if (!node) return;
    const text = node.textContent;
    const match = text.match(/^([\s\S]*?)(\S+?)([.,!]?\s*)$/);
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

  function stagger(root, elapsed) {
    const blocks = root.querySelectorAll(BLOCK_SELECTOR);
    let i = 0;
    for (const el of blocks) {
      el.style.setProperty('--motion-delay', (i * STAGGER - elapsed) + 'ms');
      el.classList.add('motion-in');
      i = Math.min(i + 1, 14);
    }
  }

  function odometer(el, delay) {
    const raw = el.dataset.count ?? el.firstChild?.textContent ?? '';
    const text = String(raw).trim();
    if (!/^\d{1,6}$/.test(text)) return;
    if (el.dataset.count === undefined && el.childNodes.length > 1 && !el.classList.contains('result-number')) return;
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
      const target = 10 + Number(digit);
      strip.style.setProperty('--odo-to', target);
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
  }

  function counters(root, elapsed) {
    let i = 0;
    for (const el of root.querySelectorAll(COUNT_SELECTOR)) {
      if (el.closest('.sidebar')) continue;
      odometer(el, Math.max(0, 250 + i * 90 - elapsed));
      i++;
    }
  }

  function fills(root, elapsed) {
    // Barras y anillos parten de cero y se rellenan.
    for (const el of root.querySelectorAll('[data-fill]')) {
      el.style.setProperty('--fill-delay', Math.max(0, 300 - elapsed) + 'ms');
      el.classList.add('fill-start');
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('fill-start')));
    }
  }

  function reveal(app) {
    if (revealed) return;
    revealed = true;
    app.classList.add('motion-reveal');
    setTimeout(() => app.classList.remove('motion-reveal'), 1300);
  }

  function spotlight(root) {
    // Brillo que sigue al puntero en las tarjetas de cristal.
    root.addEventListener('pointermove', event => {
      const card = event.target.closest?.('.panel, .area-card, .zone-row, .line-card, .stat-card, .office-hub-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((event.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      card.style.setProperty('--my', ((event.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    }, { passive: true });
  }

  // Tooltip para la barra lateral compacta (la barra recorta su desbordamiento).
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

  let spotlightReady = false;
  function afterRender(route) {
    const app = document.getElementById('app');
    if (!app || !app.querySelector) return;
    const shell = app.querySelector('.app-shell');
    if (!shell) { revealed = false; lastRoute = null; return; }
    if (!spotlightReady) { spotlight(app); tooltips(); spotlightReady = true; }
    accentTitle(app);
    if (reduce()) { lastRoute = route; return; }
    const now = performance.now();
    if (route !== lastRoute) {
      const first = lastRoute === null;
      lastRoute = route;
      enterAt = now;
      if (first) reveal(app);
      else window.scrollTo?.({ top: 0 });
    }
    const elapsed = now - enterAt;
    if (elapsed > ENTER_WINDOW) return;
    const offset = elapsed + (app.classList.contains('motion-reveal') ? -380 : 0);
    stagger(app, offset);
    counters(app, offset);
    fills(app, offset);
  }

  window.IsopanMotion = { afterRender };
})();
