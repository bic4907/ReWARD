(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, parent, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function css(v) { return getComputedStyle(root).getPropertyValue(v).trim(); }
  var DATA_V = '20261224a';  // bump when static/data/*.json changes, so browsers don't reuse a stale copy
  function getJSON(u) { return fetch(u + (u.indexOf('?') < 0 ? '?v=' : '&v=') + DATA_V).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  // Lazy init: run fn once when the element nears the viewport (or immediately without IO / when printing).
  function whenNear(node, fn) {
    var done = false; function go() { if (!done) { done = true; fn(); } }
    if (!node || !('IntersectionObserver' in window)) return go();
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); go(); } }, { rootMargin: '600px 0px' });
    io.observe(node); addEventListener('beforeprint', go);
  }
  // Run fn once the first time a <details> opens.
  function onOpen(d, fn) {
    if (!d) return;
    var done = false; function go() { if (!done && d.open) { done = true; fn(); } }
    d.addEventListener('toggle', go); go();
  }

  /* ---------- theme ---------- */
  var themeListeners = [];
  $('themeBtn').addEventListener('click', function () {
    var cur = root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('reward-theme', next); } catch (e) {}
    themeListeners.forEach(function (f) { f(); });
  });
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { themeListeners.forEach(function (f) { f(); }); });

  /* ---------- section nav: current-section select (mobile) + aria-current (desktop) ---------- */
  (function () {
    var sel = $('navSel'); if (!sel) return;
    var ids = ['top', 'problem', 'method', 'scaling', 'demo', 'paper', 'bibtex'];
    function group(id) { var g = 'top'; Array.prototype.forEach.call(sel.options, function (o) { if ((o.getAttribute('data-sec') || o.value).split(' ').indexOf(id) >= 0) g = o.value; }); return g; }
    var links = document.querySelectorAll('.navlinks a, .chapters a');
    sel.addEventListener('change', function () {
      var v = sel.value, t = v === 'top' ? null : $(v);
      if (t) t.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' }); else scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
      if (history.replaceState) history.replaceState(null, '', v === 'top' ? location.pathname + location.search : '#' + v);
    });
    var ticking = false;
    function update() {
      ticking = false;
      var cur = 'top', y = 90;
      ids.forEach(function (id) { var e = id !== 'top' && $(id); if (e && e.getBoundingClientRect().top <= y) cur = id; });
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = ids[ids.length - 1];
      var gcur = group(cur);
      if (sel.value !== gcur) sel.value = gcur;
      links.forEach(function (a) { var on = a.getAttribute('href') === '#' + gcur; if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); a.classList.toggle('on', on); });
    }
    addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  })();

  /* ---------- hero background video: play only when visible, never with reduced motion ---------- */
  (function () {
    var v = $('heroBg'); if (!v) return;
    if (REDUCED) { v.removeAttribute('autoplay'); v.pause(); return; }
    v.muted = true;
    function play() { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) play(); else v.pause(); }); }).observe(v);
    else play();
  })();


  /* ---------- math ---------- */
  // KaTeX is fetched only when a <details> holding equations is first opened.
  var katexP = null;
  function loadKatex() {
    if (window.katex) return Promise.resolve();
    if (katexP) return katexP;
    var base = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/';
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base + 'katex.min.css'; document.head.appendChild(l);
    katexP = new Promise(function (ok, bad) { var sc = document.createElement('script'); sc.src = base + 'katex.min.js'; sc.onload = ok; sc.onerror = function () { katexP = null; bad(); }; document.head.appendChild(sc); });
    return katexP;
  }
  function renderMath(scope) {
    loadKatex().then(function () {
      scope.querySelectorAll('[data-tex]').forEach(function (e) {
        try { katex.render(e.getAttribute('data-tex'), e, { displayMode: true, throwOnError: false }); } catch (x) { e.textContent = e.getAttribute('data-tex'); }
      });
    }, function () { scope.querySelectorAll('[data-tex]').forEach(function (e) { e.textContent = e.getAttribute('data-tex'); }); });
  }
  document.querySelectorAll('details').forEach(function (d) { if (d.querySelector('[data-tex]')) onOpen(d, function () { renderMath(d); }); });
  // Inline math: <span class="tx" data-texi="LaTeX">HTML fallback</span>. The fallback shows until KaTeX
  // arrives (and stays if it cannot load). Captions and labels written later by scripts are picked up
  // by the observer, so call sites only need to emit the span.
  function renderInline(scope) {
    var els = scope.querySelectorAll ? scope.querySelectorAll('[data-texi]:not([data-done])') : [];
    if (scope.matches && scope.matches('[data-texi]:not([data-done])')) els = [scope].concat([].slice.call(els));
    if (!els.length || !window.katex) return;
    [].forEach.call(els, function (e) {
      try { katex.render(e.getAttribute('data-texi'), e, { displayMode: false, throwOnError: false }); e.setAttribute('data-done', ''); } catch (x) {}
    });
  }
  if (document.querySelector('[data-texi]')) loadKatex().then(function () {
    renderInline(document);
    if ('MutationObserver' in window) new MutationObserver(function (ms) {
      ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (nd) { if (nd.nodeType === 1) renderInline(nd); }); });
    }).observe(document.body, { childList: true, subtree: true });
  }, function () {});
  // Deep links to a collapsed analysis open it; printing opens everything.
  function openHash() { var t = location.hash && document.getElementById(location.hash.slice(1)); if (t && t.tagName === 'DETAILS' && !t.open) { t.open = true; t.scrollIntoView(); } }
  openHash(); addEventListener('hashchange', openHash);
  addEventListener('beforeprint', function () { document.querySelectorAll('details.opt, details.res-details').forEach(function (d) { d.open = true; }); });

  /* ---------- shared ---------- */
  var GAME = { doom: 'Doom', dungeon: 'Dungeon', pokemon: 'Pokémon', sokoban: 'Sokoban', zelda: 'Zelda' };
  function gcol(g) { return 'var(--g-' + g + ')'; }

  /* ---------- qualitative data (Target/Result read from the paper's figure overlays) ---------- */
  // QV[method][game][task] = [[target,result] low, mid, high]
  var QV = {
    reward: {
      doom: { collectable_count: [[0,0],[2,2],[9,9]], hazard_count: [[0,0],[3,5],[7,7]], interactable_count: [[0,0],[2,2],[8,7]], path_length: [[22,22],[32,30],[41,41]], region: [[1,1],[2,2],[4,4]] },
      dungeon: { collectable_count: [[6,6],[11,11],[17,17]], path_length: [[15,21],[35,31],[60,51]], region: [[1,1],[4,4],[24,10]] },
      pokemon: { collectable_count: [[0,0],[2,2],[9,8]], hazard_count: [[2,9],[50,50],[104,104]], path_length: [[15,20],[22,22],[33,34]], region: [[1,1],[3,3],[5,5]] },
      sokoban: { interactable_count: [[2,4],[7,7],[11,11]] },
      zelda: { hazard_count: [[4,4],[11,11],[24,24]], interactable_count: [[4,4],[10,10],[30,30]] }
    },
    vipcgrl: {
      doom: { collectable_count: [[0,6],[2,6],[9,12]], hazard_count: [[0,8],[3,14],[7,23]], interactable_count: [[0,5],[2,6],[8,16]], path_length: [[22,29],[32,28],[41,28]], region: [[1,2],[2,1],[4,1]] },
      dungeon: { collectable_count: [[6,15],[11,1],[17,7]], path_length: [[15,22],[35,30],[60,29]], region: [[1,1],[4,3],[24,5]] },
      pokemon: { collectable_count: [[0,14],[2,14],[9,16]], hazard_count: [[2,12],[50,15],[104,34]], path_length: [[15,21],[22,28],[33,24]], region: [[1,5],[3,1],[5,1]] },
      sokoban: { interactable_count: [[2,16],[7,33],[11,29]] },
      zelda: { hazard_count: [[4,14],[11,24],[24,51]], interactable_count: [[4,0],[10,5],[30,7]] }
    }
  };


  /* ---------- problem: descriptor strip (path length targets) ---------- */
  (function () {
    var host = $('strip'), W = 460, H = 132, L = 78, R = 84, xmax = 64; // right margin holds the “lengthy” labels
    var sv = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Target path lengths for minimal, traversable and lengthy in Doom, Dungeon and Pokémon' }, host);
    function x(v) { return L + v / xmax * (W - L - R); }
    [0, 20, 40, 60].forEach(function (t) {
      el('line', { x1: x(t), x2: x(t), y1: 8, y2: H - 22, class: 'ch-grid' }, sv);
      el('text', { x: x(t), y: H - 6, 'text-anchor': 'middle', class: 'ch-tick' }, sv, t);
    });
    var rows = ['pokemon', 'doom', 'dungeon'];
    var vals = rows.map(function (gm) { return QV.reward[gm].path_length.map(function (p) { return p[0]; }); });
    // animation: every descriptor starts at one shared position (the "same word"), then slides to its domain's own target
    var shared = [0, 1, 2].map(function (j) { return vals.reduce(function (a, v) { return a + v[j]; }, 0) / vals.length; });
    rows.forEach(function (gm, i) {
      var y = 24 + i * 34, v = vals[i];
      el('text', { x: L - 10, y: y + 4, 'text-anchor': 'end', class: 'ch-label' }, sv, GAME[gm]);
      el('line', { x1: x(v[0]), x2: x(v[2]), y1: y, y2: y, class: 'sl', style: 'stroke:' + gcol(gm) + ';stroke-width:2' }, sv);
      ['minimal', 'traversable', 'lengthy'].forEach(function (w, j) {
        el('circle', { cx: x(v[j]), cy: y, r: j === 2 ? 6 : 4.5, class: 'sd', style: 'fill:' + (j === 2 ? gcol(gm) : 'var(--surface)') + ';stroke:' + gcol(gm) + ';stroke-width:2;--dx:' + (x(shared[j]) - x(v[j])).toFixed(1) + 'px;--d:' + (0.15 * i + 0.05 * j).toFixed(2) + 's' }, sv);
        if (j === 2) { el('text', { x: x(v[j]) + 10, y: y + 4, 'text-anchor': 'start', class: 'ch-tick slab', style: 'fill:var(--text)' }, sv, '“lengthy” ' + v[j]); }
      });
    });
    document.querySelectorAll('.gap .dots').forEach(function (h) {
      var n = +h.getAttribute('data-n'), on = +h.getAttribute('data-on');
      var row = Array.prototype.indexOf.call(h.parentNode.parentNode.children, h.parentNode), isNew = n !== on;
      var MAPS = { doom: 24, pokemon: 24, sokoban: 24, zelda: 24, dungeon: 90 };
      var gm = (h.getAttribute('data-g') || (h.parentNode.className.match(/\bg-(\w+)/) || [])[1]), g = MAPS[gm] ? gm : null;
      for (var k = 0; k < n; k++) {
        var c = document.createElement('i'); c.className = k < on ? 'on' : 'off';
        if (g) { // faint real map behind each square (sprite atlas: 10 columns of 48px thumbnails)
          var cnt = MAPS[g], idx = k % cnt, rows = Math.ceil(cnt / 10);
          c.style.setProperty('--map', 'url("' + new URL('static/img/maps_' + g + '.webp?v=2', location.href).href + '")');
          c.style.backgroundSize = '1000% ' + rows * 100 + '%';
          c.style.backgroundPosition = (idx % 10) / 9 * 100 + '% ' + (rows > 1 ? Math.floor(idx / 10) / (rows - 1) * 100 : 0) + '%';
        }
        var d = !isNew ? 0.12 * row + 0.014 * k : k < on ? 1.15 + 0.16 * k : 1.6 + 0.006 * (k - on);
        c.style.setProperty('--d', d.toFixed(3) + 's'); h.appendChild(c);
      }
    });
    // play the problem-section animation once it scrolls into view
    document.querySelectorAll('.gap-lr, .gap-sem').forEach(function (box) {
      if (REDUCED || !('IntersectionObserver' in window)) { box.classList.add('play'); return; }
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { box.classList.add('play'); io.disconnect(); } }, { threshold: 0.35 });
      io.observe(box);
    });
    var d = $('dots100');
    if (d) for (var i = 0; i < 100; i++) { var c = document.createElement('i'); if (i < 3) c.className = 'on'; d.appendChild(c); }
  })();

  /* ---------- method card 1: real ReWARD embedding (3D t-SNE), auto-rotating ---------- */
  (function () {
    var cv = $('toyCv'); if (!cv) return;
    var ctx = cv.getContext('2d'), box = $('mAlign'), D = null, vis = false, raf = null, t0 = null;
    var W = cv.width, H = cv.height, ELEV = 0.45, ORDER = ['doom', 'pokemon', 'sokoban', 'dungeon', 'zelda'];
    function hexA(c, a) { // css color (hex or var) -> rgba via a probe
      var p = document.createElement('i'); p.style.color = c; document.body.appendChild(p);
      var m = getComputedStyle(p).color.match(/[\d.]+/g); p.remove();
      return 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',' + a + ')';
    }
    var COL = {};
    function colors() { ORDER.forEach(function (g) { COL[g] = [0.25, 0.45, 0.65, 0.85, 1].map(function (a) { return hexA(gcol(g), a); }); COL[g].solid = hexA(gcol(g), 1); }); COL.ink = hexA('var(--text)', 1); COL.bg = hexA('var(--surface-2)', 1); COL.card = hexA('var(--surface)', 0.94); }
    function proj(v, az) {
      var x = v[0] * Math.cos(az) - v[1] * Math.sin(az), y = v[0] * Math.sin(az) + v[1] * Math.cos(az), z = v[2];
      var y2 = y * Math.cos(ELEV) - z * Math.sin(ELEV), z2 = y * Math.sin(ELEV) + z * Math.cos(ELEV);
      var s = Math.min(W, H) / 31;
      return [W / 2 + x * s, H / 2 + 18 - z2 * s, y2];
    }
    function draw(az, grow) {
      ctx.clearRect(0, 0, W, H);
      var pts = D.points.map(function (p) { var q = proj(mix(p.on, p.off), az); return { x: q[0], y: q[1], d: q[2], p: p }; });
      pts.sort(function (a, b) { return b.d - a.d; });
      pts.forEach(function (o) {
        var p = o.p, c = COL[p.game][Math.min(4, p.bin >> 1)], r = 4.2 + (o.d < 0 ? 0.6 : 0);
        ctx.fillStyle = c;
        if (p.seen) { ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, 6.283); ctx.fill(); }
        else { star(o.x, o.y, r * 1.6); }
      });
      var foc = grow >= 1 ? FOCUS : null, ends = null;
      ORDER.filter(function (g) { return g !== foc; }).concat(foc ? [foc] : []).forEach(function (g) {
        ctx.globalAlpha = foc && g !== foc ? 0.32 : 1;
        var a = D.arrows[g], A0 = proj(mix(a.on[0], a.off[0]), az), A1 = proj(mix(a.on[1], a.off[1]), az), k = Math.max(.05, grow);
        if (g === foc) ends = [A0, A1];
        var seg = [A0, [A0[0] + (A1[0] - A0[0]) * k, A0[1] + (A1[1] - A0[1]) * k]];
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        [[9, COL.bg], [5, COL[g].solid]].forEach(function (st) {
          ctx.strokeStyle = st[1]; ctx.lineWidth = st[0]; ctx.beginPath();
          seg.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.stroke();
        });
        var a = seg[seg.length - 2], e = seg[seg.length - 1], ang = Math.atan2(e[1] - a[1], e[0] - a[0]);
        ctx.fillStyle = COL[g].solid; ctx.strokeStyle = COL.bg; ctx.lineWidth = 2.5; ctx.beginPath();
        ctx.moveTo(e[0] + Math.cos(ang) * 16, e[1] + Math.sin(ang) * 16);
        ctx.lineTo(e[0] + Math.cos(ang + 2.5) * 15, e[1] + Math.sin(ang + 2.5) * 15);
        ctx.lineTo(e[0] + Math.cos(ang - 2.5) * 15, e[1] + Math.sin(ang - 2.5) * 15); ctx.closePath(); ctx.stroke(); ctx.fill();
      });
      ctx.globalAlpha = 1;
      if (ends) {  // what the focused arrow means: a real short-path instruction at its tail, a long-path one at its head
        var ex = D.examples[foc], dx = ends[1][0] - ends[0][0], dy = ends[1][1] - ends[0][1], L = Math.hypot(dx, dy) || 1;
        var r0 = label(ends[0], -dx / L, -dy / L, ex.lo, foc, null);
        label(ends[1], dx / L, dy / L, ex.hi, foc, r0);
      }
    }
    function label(P, ux, uy, ex, g, avoid) {
      var cw = cv.getBoundingClientRect().width || W, k = W / cw, sm = cw < 420 ? 0.84 : 1;
      var f1 = Math.round(11.5 * sm * k), f2 = Math.round(10.5 * sm * k), pad = 6 * sm * k;
      ctx.font = '500 ' + f1 + 'px Inter, system-ui, sans-serif';
      var t1 = '\u201c' + ex.text + '\u201d', w1 = ctx.measureText(t1).width;
      ctx.font = '600 ' + f2 + 'px "JetBrains Mono", ui-monospace, monospace';
      var t2 = 'path length ' + ex.value, w2 = ctx.measureText(t2).width;
      var bw = Math.max(w1, w2) + pad * 2, bh = f1 + f2 + pad * 2.4, gap = 26;
      var cx = P[0] + ux * (gap + bw / 2), cy = P[1] + uy * (gap + bh / 2);
      var x = Math.max(4, Math.min(W - bw - 4, cx - bw / 2)), y = Math.max(4, Math.min(H - bh - 4, cy - bh / 2));
      if (avoid && x < avoid.x + avoid.w + 6 && avoid.x < x + bw + 6 && y < avoid.y + avoid.h + 6 && avoid.y < y + bh + 6) {
        // overlaps the other label: move this one above or below it, whichever side has room
        var below = avoid.y + avoid.h + 8, above = avoid.y - bh - 8;
        y = (uy >= 0 ? below + bh <= H - 4 : above < 4) ? below : above;
        y = Math.max(4, Math.min(H - bh - 4, y));
      }
      ctx.fillStyle = COL.card; ctx.strokeStyle = COL[g].solid; ctx.lineWidth = 2;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, bw, bh, 8 * k); else ctx.rect(x, y, bw, bh); ctx.fill(); ctx.stroke();
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      ctx.fillStyle = COL.ink; ctx.font = '500 ' + f1 + 'px Inter, system-ui, sans-serif'; ctx.fillText(t1, x + pad, y + pad);
      ctx.fillStyle = COL[g].solid; ctx.font = '600 ' + f2 + 'px "JetBrains Mono", ui-monospace, monospace'; ctx.fillText(t2, x + pad, y + pad + f1 * 1.25);
      return { x: x, y: y, w: bw, h: bh };
    }
    function star(x, y, r) {
      ctx.beginPath();
      for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    }
    // alignment on/off: MIX 0 = trained with the direction loss (ON), 1 = same encoder trained without it (OFF)
    var AZ0 = -3.07, PERIOD = 30000, GROW = 1800, MORPH = 1400, HOLD_ON = 3200, HOLD_OFF = 3200;
    // drag to rotate (mouse: both axes; touch: horizontal only, so vertical swipes still scroll the page)
    var azUser = 0, sway = 0, lastTs = null, drag = null;
    var FOCUS = 'dungeon', FOC_ORDER = ['dungeon', 'doom', 'pokemon', 'sokoban', 'zelda'], FOC_MS = 2300;
    function curAz() { return AZ0 + azUser + Math.sin(sway / PERIOD * 2 * Math.PI) * 0.4; }
    var MIX = 0, mFrom = 0, mTo = 0, mT0 = null, auto = true, nextAt = null, COS = { on: 0, off: 0 };
    var tog = $('toyTog');
    function mix(a, b) { return MIX <= 0 ? a : MIX >= 1 ? b : [a[0] + (b[0] - a[0]) * MIX, a[1] + (b[1] - a[1]) * MIX, a[2] + (b[2] - a[2]) * MIX]; }
    function ease(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function arrowsOf(key) {  // per domain: centroid of its lowest target bin -> centroid of its highest
      var by = {};
      D.points.forEach(function (p) { (by[p.game] = by[p.game] || []).push(p); });
      var out = {};
      ORDER.forEach(function (g) {
        var ps = by[g], lo = Infinity, hi = -Infinity;
        ps.forEach(function (p) { lo = Math.min(lo, p.bin); hi = Math.max(hi, p.bin); });
        function cen(b) { var c = [0, 0, 0], n = 0; ps.forEach(function (p) { if (p.bin === b) { c[0] += p[key][0]; c[1] += p[key][1]; c[2] += p[key][2]; n++; } }); return c.map(function (v) { return v / n; }); }
        out[g] = [cen(lo), cen(hi)];
      });
      return out;
    }
    function examplesOf(P, xyz) {  // per domain: the instruction nearest the centroid of its lowest / highest target bin
      function short(t) {
        return t.replace(/^(This \S+ level has|For an? \S+ map,|Within \S+,|In \S+,|Playing \S+,)\s*/, '')
          .replace(/^the map has\s+/, '').replace(/\.$/, '');
      }
      var out = {};
      ORDER.forEach(function (g) {
        var idx = []; P.forEach(function (p, i) { if (p.game === g) idx.push(i); });
        var lo = Infinity, hi = -Infinity; idx.forEach(function (i) { lo = Math.min(lo, P[i].bin); hi = Math.max(hi, P[i].bin); });
        function pick(b) {
          var ii = idx.filter(function (i) { return P[i].bin === b; }), c = [0, 0, 0];
          ii.forEach(function (i) { for (var j = 0; j < 3; j++) c[j] += xyz[i][j] / ii.length; });
          var best = ii[0], bd = Infinity;
          ii.forEach(function (i) { var dd = Math.hypot(xyz[i][0] - c[0], xyz[i][1] - c[1], xyz[i][2] - c[2]); if (dd < bd) { bd = dd; best = i; } });
          return { text: short(P[best].text), value: Math.round(P[best].condition) };
        }
        out[g] = { lo: pick(lo), hi: pick(hi) };
      });
      return out;
    }
    function meanCos(A) {
      var V = ORDER.map(function (g) { return [0, 1, 2].map(function (i) { return A[g][1][i] - A[g][0][i]; }); });
      var sum = 0, cnt = 0, nrm = function (v) { return Math.hypot(v[0], v[1], v[2]); };
      for (var i = 0; i < V.length; i++) for (var j = i + 1; j < V.length; j++) { sum += (V[i][0] * V[j][0] + V[i][1] * V[j][1] + V[i][2] * V[j][2]) / nrm(V[i]) / nrm(V[j]); cnt++; }
      return sum / cnt;
    }
    function readout() {
      $('toyCos').textContent = (COS.on + (COS.off - COS.on) * MIX).toFixed(2);
      box.classList.toggle('emb-off', mTo === 1);
      window.dispatchEvent(new CustomEvent('reward:align', { detail: { mix: MIX, off: mTo === 1 } }));  // card 2's error panel follows
    }
    function setState(off, instant) {
      mFrom = MIX; mTo = off ? 1 : 0; mT0 = null;
      if (instant) { MIX = mTo; }
      tog.setAttribute('aria-pressed', off ? 'false' : 'true');
      tog.querySelector('b').textContent = off ? 'OFF' : 'ON';
      cv.setAttribute('aria-label', off ? LBL_OFF : LBL_ON);
      readout();
    }
    var LBL_ON = cv.getAttribute('aria-label'), LBL_OFF = '3D t-SNE of the same 1,153 path-length instructions from an encoder trained without the direction loss. Each domain’s arrow from short-path to long-path instructions points its own way.';
    function tick(ts) {
      if (t0 == null) t0 = ts;
      var t = ts - t0;
      if (mT0 == null && MIX !== mTo) mT0 = ts;
      if (mT0 != null) { var k = Math.min(1, (ts - mT0) / MORPH); MIX = mFrom + (mTo - mFrom) * ease(k); if (k >= 1) { MIX = mTo; mT0 = null; } readout(); }
      if (auto && t > GROW) {
        if (nextAt == null) nextAt = ts + HOLD_ON;
        if (ts >= nextAt && mT0 == null) { setState(mTo === 0); nextAt = ts + MORPH + (mTo === 1 ? HOLD_OFF : HOLD_ON); }
      }
      if (t > GROW) FOCUS = FOC_ORDER[Math.floor((t - GROW) / FOC_MS) % FOC_ORDER.length];
      if (lastTs != null && !drag) sway += ts - lastTs;
      lastTs = ts;
      draw(curAz(), Math.min(1, t / GROW));
      raf = vis ? requestAnimationFrame(tick) : null;
    }
    Promise.all([getJSON('static/data/embedding.json'), getJSON('static/data/embedding_align.json')]).then(function (r) {
      var d = r[0], al = r[1];
      D = { points: d.points.map(function (p, i) { return { on: al.on[i], off: al.off[i], game: p.game, bin: p.bin, seen: p.seen }; }) };
      var Aon = arrowsOf('on'), Aoff = arrowsOf('off');
      D.examples = examplesOf(d.points, al.on);
      D.arrows = {}; ORDER.forEach(function (g) { D.arrows[g] = { on: Aon[g], off: Aoff[g] }; });
      COS.on = meanCos(Aon); COS.off = meanCos(Aoff); readout();
      $('toyLegend').innerHTML = ORDER.map(function (g) { return '<span><span class="gdot g-' + g + '"></span>' + GAME[g] + (d.unseen_games.indexOf(g) >= 0 ? ' ☆' : '') + '</span>'; }).join('');
      colors();
      tog.hidden = false;
      cv.addEventListener('pointerdown', function (e) {
        if (e.button > 0) return;
        drag = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' };
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
        cv.classList.add('dragging');
      });
      cv.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var k = 920 / cv.getBoundingClientRect().width;  // canvas px per css px
        azUser -= (e.clientX - drag.x) * k * 0.006;
        if (!drag.touch) ELEV = Math.max(0.02, Math.min(1.4, ELEV + (e.clientY - drag.y) * k * 0.005));
        drag.x = e.clientX; drag.y = e.clientY;
        if (nextAt != null) nextAt = Math.max(nextAt, performance.now() + 2500);  // hold the on/off loop while rotating
        if (!raf) draw(curAz(), 1);
      });
      function endDrag() { drag = null; cv.classList.remove('dragging'); }
      cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
      tog.addEventListener('click', function () {
        setState(mTo === 0, REDUCED);  // manual flip; the on/off loop keeps going from here
        if (!REDUCED && raf) nextAt = performance.now() + MORPH + (mTo === 1 ? HOLD_OFF : HOLD_ON) + 2000;
        if (REDUCED || !raf) draw(curAz(), 1);
      });
      if (REDUCED) { draw(AZ0, 1); return; }
      draw(AZ0, 0);
      if ('IntersectionObserver' in window) {
        // keep the on/off loop running while either this card or card 2 (whose error panel follows it) is on screen
        var shown = new Set(), io = new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) shown.add(e.target); else shown.delete(e.target); });
          vis = shown.size > 0; if (vis && !raf) raf = requestAnimationFrame(tick);
        }, { threshold: .2 });
        io.observe(box); if ($('mReward')) io.observe($('mReward'));
      }
      else { vis = true; raf = requestAnimationFrame(tick); }
      // theme switch: recolor
      new MutationObserver(function () { colors(); if (!raf) draw(curAz(), 1); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }).catch(function () { cv.hidden = true; });
  })();

  /* ---------- method card 2: predicted reward drives a real rollout (autoplay) ---------- */
  (function () {
    var stage = $('rpStage'); if (!stage) return;
    var box = $('mReward'), img = $('rpImg'), D = null, vis = false, timer = null, started = false;
    function setVal(v, prev) {
      var lo = D.lo, hi = D.hi, pct = function (x) { return ((x - lo) / (hi - lo) * 100).toFixed(1) + '%'; };
      $('rpVal').textContent = Math.round(v);
      $('rpFill').style.width = pct(v);
      var r = $('rpR');
      if (prev == null || v === prev) { r.textContent = ''; r.className = 'rp-r'; return; }
      var good = Math.abs(D.target - v) < Math.abs(D.target - prev);
      r.textContent = good ? '+ reward' : '− reward'; r.className = 'rp-r ' + (good ? 'pos' : 'neg');
      void r.offsetWidth; r.classList.add('pop');
    }
    function reset() {
      stage.classList.remove('s1', 's2', 's3', 'done');
      img.src = D.frames[0].src; setVal(D.frames[0].v, null);
    }
    function run() {
      if (!vis || !D) { started = false; return; }
      started = true; reset();
      var steps = [[250, 's1'], [950, 's2'], [1650, 's3']];
      steps.forEach(function (x) { setTimeout(function () { stage.classList.add(x[1]); }, x[0]); });
      var k = 0, n = D.frames.length;
      setTimeout(function play() {
        k++;
        if (k >= n) { stage.classList.add('done'); timer = setTimeout(run, 2600); return; }
        img.src = D.frames[k].src; setVal(D.frames[k].v, D.frames[k - 1].v);
        timer = setTimeout(play, 95);
      }, 2300);
    }
    getJSON('static/data/method_demo.json').then(function (d) {
      D = d;
      var vs = d.frames.map(function (f) { return f.v; }).concat([d.target]);
      D.lo = Math.max(0, Math.min.apply(null, vs) - 6); D.hi = Math.max.apply(null, vs) + 6;
      $('rpInstr').textContent = '“' + d.instruction + '”';
      $('rpGoal').style.left = ((d.target - D.lo) / (D.hi - D.lo) * 100).toFixed(1) + '%';
      $('rpGoalT').textContent = 'target ' + d.target; $('rpGoalT').style.left = $('rpGoal').style.left; $('rpMin').textContent = D.lo;
      d.frames.forEach(function (f) { var im = new Image(); im.src = f.src; });
      reset();
      if (REDUCED) { stage.classList.add('s1', 's2', 's3', 'done'); var L = d.frames[d.frames.length - 1]; img.src = L.src; setVal(L.v, null); return; }
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; if (vis && !started) run(); }, { threshold: .3 }).observe(box);
      else { vis = true; run(); }
    }).catch(function () { stage.hidden = true; });
  })();

  /* ---------- method card 2, top: decoder's predicted target for held-out instructions, synced with card 1's toggle ---------- */
  (function () {
    var wrap = $('rpErr'); if (!wrap) return;
    var LO = 0, HI = 50, E = null, k = 0, mix = 0, off = false, swapT = null, ends = [].slice.call(wrap.querySelectorAll('.re-ends span'));
    function X(v) { return Math.max(0, Math.min(100, (v - LO) / (HI - LO) * 100)); }
    function show() {
      var ex = E.examples[k];
      $('reQ').textContent = '\u201c' + ex.text + '\u201d';
      $('reTgt').style.left = $('reTl').style.left = X(ex.target) + '%';
      $('reTl').textContent = 'true target ' + Math.round(ex.target);
    }
    function set() {
      var ex = E.examples[k], v = ex.on + (ex.off - ex.on) * mix, x = X(v), t = X(ex.target), g = $('reGap');
      $('rePin').style.left = $('rePl').style.left = x + '%';
      $('rePl').textContent = 'predicted ' + Math.round(v);
      var pr = $('rePl').getBoundingClientRect();  // hide an axis end label while the predicted label sits on it
      ends.forEach(function (e) { e.style.visibility = ''; var r = e.getBoundingClientRect(); e.style.visibility = (pr.width && r.right + 4 > pr.left && r.left - 4 < pr.right) ? 'hidden' : ''; });
      g.style.left = Math.min(x, t) + '%'; g.style.width = Math.abs(x - t) + '%';
      $('reMiss').innerHTML = 'off by <b>' + Math.abs(v - ex.target).toFixed(1) + '</b><span class="re-unit"> tiles</span>';
      wrap.classList.toggle('re-off', off);
      $('reState').querySelector('b').textContent = off ? 'OFF' : 'ON';
    }
    getJSON('static/data/reward_examples.json').then(function (d) {
      E = d;
      if ($('reN')) $('reN').textContent = d.n;
      if ($('reFrac')) $('reFrac').textContent = Math.round(d.closer_frac * 100) + '%';
      var tog = $('toyTog'); off = !!tog && tog.getAttribute('aria-pressed') === 'false'; mix = off ? 1 : 0;
      wrap.hidden = false; show(); set();
      window.addEventListener('reward:align', function (e) {
        mix = e.detail.mix; off = e.detail.off; set();
        // once fully OFF, fade to the next example so each one is seen far first, then pulled in when alignment turns on
        if (off && mix >= 1 && !swapT && E.examples.length > 1) swapT = setTimeout(function () {
          if (!off) { swapT = null; return; }  // toggled back on before the swap: keep the current example
          wrap.classList.add('re-swap');
          setTimeout(function () { k = (k + 1) % E.examples.length; show(); set(); wrap.classList.remove('re-swap'); swapT = null; }, 320);
        }, 900);
      });
      $('reState').addEventListener('click', function () { if (tog) tog.click(); });
    }).catch(function () { wrap.hidden = true; });
  })();



  /* levels explorer: runs only when its section is on the page */



  /* ---------- scaling curves: five domains side by side, drawn together ---------- */
  (function () {
    var row = $('scRow'), card = $('scCard'); if (!row) return;
    function px(x) { return x <= 0.03 ? x / 0.03 * 0.18 : 0.18 + (x - 0.03) / 0.97 * 0.82; }
    function panel(D, g) {
      var W = 230, H = 180, L = 34, Rm = 10, T = 14, B = 24;
      var fig = document.createElement('figure'); fig.className = 'sc-p';
      fig.innerHTML = '<figcaption><span class="gdot g-' + g + '"></span>' + GAME[g] + '</figcaption>';
      var rw = D.series.reward || [], vp = D.series.vipcgrl || [], nd = D.series.reward_no_dir || [];
      var all = []; rw.concat(vp, nd).forEach(function (p) { all.push(p.mean - p.std, p.mean + p.std); });
      var y0 = Math.floor((Math.min.apply(null, all) - .005) * 50) / 50, y1 = Math.ceil((Math.max.apply(null, all) + .005) * 50) / 50;
      var sv = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': GAME[g] + ': VIPCGRL ' + vp[vp.length - 1].mean.toFixed(2) + ' at 3% (stops), ReWARD ' + rw[rw.length - 1].mean.toFixed(2) + ' at 100% of target data' }, fig);
      function X(x) { return L + px(x) * (W - L - Rm); } function Y(y) { return T + (1 - (y - y0) / (y1 - y0)) * (H - T - B); }
      el('rect', { x: X(0), y: T, width: X(.03) - X(0), height: H - T - B, class: 'sc-lab' }, sv);
      // predicted-reward region: swept in as the lines cross the 3% wall (timed from the drawn polyline below)
      var pred = el('rect', { x: X(.03), y: T, width: X(1) - X(.03), height: H - T - B, class: 'sc-pred' }, sv);
      var predT = el('text', { x: X(.03) + 5, y: T + 10, class: 'sc-predt' }, sv, 'predicted rewards →');
      [y0, (y0 + y1) / 2, y1].forEach(function (v, i) {
        el('line', { x1: L, x2: W - Rm, y1: Y(v), y2: Y(v), class: 'ch-grid' }, sv);
        if (i !== 1) el('text', { x: L - 5, y: Y(v) + 3.5, 'text-anchor': 'end', class: 'ch-tick sc-t' }, sv, v.toFixed(2));
      });
      el('line', { x1: L, x2: W - Rm, y1: H - B, y2: H - B, class: 'ch-axis' }, sv);
      [[0, '0'], [.03, '3%'], [1, '100%']].forEach(function (t) { el('text', { x: X(t[0]), y: H - B + 14, 'text-anchor': t[0] === 1 ? 'end' : t[0] === 0 ? 'start' : 'middle', class: 'ch-tick sc-t' }, sv, t[1]); });
      // ReWARD band + line
      var band = rw.map(function (p) { return X(p.x) + ',' + Y(p.mean + p.std); }).concat(rw.slice().reverse().map(function (p) { return X(p.x) + ',' + Y(p.mean - p.std); }));
      el('polygon', { points: band.join(' '), class: 'sc-band' }, sv);
      el('polyline', { points: vp.map(function (p) { return X(p.x) + ',' + Y(p.mean); }).join(' '), class: 'sc-vp', pathLength: 1 }, sv);
      el('polyline', { points: nd.map(function (p) { return X(p.x) + ',' + Y(p.mean); }).join(' '), class: 'sc-nd', pathLength: 1 }, sv);
      if (nd.length) { var ne = nd[nd.length - 1]; el('circle', { cx: X(ne.x), cy: Y(ne.mean), r: 3, class: 'sc-nend' }, sv); }
      el('polyline', { points: rw.map(function (p) { return X(p.x) + ',' + Y(p.mean); }).join(' '), class: 'sc-rw', pathLength: 1 }, sv);
      // timing: lines draw linearly in path length, so a point's arrival time = start + DUR * (length so far / total)
      var DUR = 2.4;
      function fracs(P) { var L0 = 0, acc = [0]; for (var i = 1; i < P.length; i++) { L0 += Math.hypot(X(P[i].x) - X(P[i - 1].x), Y(P[i].mean) - Y(P[i - 1].mean)); acc.push(L0); } return acc.map(function (v) { return L0 ? v / L0 : 0; }); }
      function ripples(P, start, cls) {
        var f = fracs(P);
        P.forEach(function (p, i) { if (p.x <= 0.03) return;
          el('circle', { cx: X(p.x), cy: Y(p.mean), r: 4, class: 'sc-rip ' + cls, style: '--d:' + (start + DUR * f[i]).toFixed(2) + 's' }, sv); });
        var k = P.findIndex(function (p) { return p.x >= 0.03; }); return start + DUR * (k >= 0 ? f[k] : 0);
      }
      var cross = nd.length ? ripples(nd, 0.2, 'nd') : 0.6;
      if (rw.length) ripples(rw, 3.0, 'rw');
      pred.style.setProperty('--ps', cross.toFixed(2) + 's'); pred.style.setProperty('--pd', (2.6 - cross).toFixed(2) + 's');
      predT.style.setProperty('--ps', cross.toFixed(2) + 's');
      // the wall VIPCGRL hits
      var wx = X(.03), ve = vp[vp.length - 1];
      el('line', { x1: wx, x2: wx, y1: T, y2: H - B, class: 'sc-wall' }, sv);
      var x = el('g', { class: 'sc-x', transform: 'translate(' + wx + ',' + Y(ve.mean) + ')' }, sv);
      el('circle', { r: 7 }, x); el('path', { d: 'M-3 -3L3 3M3 -3L-3 3' }, x);
      var re = rw[rw.length - 1];
      el('circle', { cx: X(re.x), cy: Y(re.mean), r: 3.5, class: 'sc-end' }, sv);
      el('text', { x: X(re.x) - 6, y: Y(re.mean) - 8, 'text-anchor': 'end', class: 'sc-val' }, sv, re.mean.toFixed(2));
      return fig;
    }
    function load() {
      getJSON('static/data/scaling.json').then(function (d) {
        row.innerHTML = '';
        d.panel_order.forEach(function (g) { row.appendChild(panel(d.domains[g], g)); });
        var tb = $('scTable');
        if (tb) getJSON('static/data/main_results.json').then(function (M) {
          // paper numbers only: zero-shot table (appendix) and few-shot table (main paper), unseen-domain Progress
          var SER = ['VLM-RM', 'IPCGRL', 'MIPCGRL', 'VIPCGRL', 'ReWARD (−L_dir)', 'ReWARD'];
          var COLS = [['zeroshot', 'Zero-shot<br><small>no target labels</small>'], ['fewshot', 'Few-shot<br><small>3% target labels</small>']];
          var name = function (m) { return m.replace('(−L_dir)', '(<span class="tx" data-texi="-\\mathcal{L}_{\\mathrm{dir}}">−L<sub>dir</sub></span>)'); };
          var cell = function (t, m, g) {
            var r = M[t].rows.filter(function (q) { return q.method === m; })[0], v = r && r.values[g + '_unseen'];
            if (!v) return '<td class="nr" title="not reported in the paper">—</td>';
            var txt = v.mean.toFixed(3) + '<small>±' + v.std.toFixed(v.std < 0.01 && v.std > 0 ? 3 : 2) + '</small>' + (v.sig ? '<sup>' + v.sig + '</sup>' : '');
            return '<td>' + (v.best ? '<b>' + txt + '</b>' : v.second ? '<u>' + txt + '</u>' : txt) + '</td>';
          };
          var h = '<thead><tr><th scope="col">Held-out domain</th><th scope="col">Method</th>' + COLS.map(function (c) { return '<th scope="col">' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>';
          d.panel_order.forEach(function (g) {
            SER.forEach(function (m, i) {
              h += '<tr' + (m === 'ReWARD' ? ' class="ours"' : '') + '>' + (i === 0 ? '<th scope="rowgroup" rowspan="' + SER.length + '"><span class="gdot g-' + g + '"></span> ' + GAME[g] + '</th>' : '') + '<th scope="row">' + name(m) + '</th>';
              COLS.forEach(function (c) { h += cell(c[0], m, g); });
              h += '</tr>';
            });
          });
          tb.innerHTML = h + '</tbody>';
          var cap = $('scTableNote'); if (cap) cap.hidden = false;
        }).catch(function () { tb.innerHTML = '<caption>Table data could not be loaded.</caption>'; });
        if (REDUCED || !('IntersectionObserver' in window)) { card.classList.add('play'); return; }
        // replay every LOOP ms while the card is on screen (no-alignment line, then ReWARD; ~5.7 s, then holds)
        var LOOP = 9500, timer = null;
        function replay() { card.classList.remove('play'); void card.offsetWidth; card.classList.add('play'); }
        new IntersectionObserver(function (es) {
          if (es[0].isIntersecting) { if (!timer) { replay(); timer = setInterval(replay, LOOP); } }
          else if (timer) { clearInterval(timer); timer = null; }
        }, { threshold: .45 }).observe(card);
      }).catch(function () { row.innerHTML = '<p class="note">Scaling data could not be loaded.</p>'; });
    }
    whenNear(row, load);
  })();


  /* ---------- bibtex ---------- */
  $('copyBib').addEventListener('click', function () {
    var btn = this, txt = $('bibText').textContent;
    function done() { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 1500); }
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, function () {});
  });

  /* ---------- reveal ---------- */
  // Progressive enhancement: content is visible without JS, in print and for reduced motion.
  var els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !REDUCED && !(window.matchMedia && matchMedia('print').matches)) {
    root.classList.add('js-reveal');
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.remove('pending'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (x) { if (x.getBoundingClientRect().top > innerHeight) { x.classList.add('pending'); io.observe(x); } });
    addEventListener('beforeprint', function () { els.forEach(function (x) { x.classList.remove('pending'); }); });
  }
})();
