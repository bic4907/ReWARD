/* Paired rollouts (static/data/pairs.json, tools/site/build_pair_strips.py): selected pairs from the
   paired collection, drawn with the Blender renders. Rounds of 12 cards (fewer on narrow screens): the instruction is typed, both
   maps play their rollout keyframes (one WebP strip per method: initial, keyframes, final), then the
   final values and the closer method are shown. */
(function () {
  var card = document.getElementById('fpCard'); if (!card) return;
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PER = 12, TYPE_MS = 22, STAGGER = 90, PLAY = 2200, HOLD = 5000, SRC = 'static/renders/pairs/';
  var GAME = { dungeon: 'Dungeon', doom: 'Doom', pokemon: 'Pokémon', sokoban: 'Sokoban', zelda: 'Zelda' };
  var FEAT = { region: 'regions', path_length: 'path length', interactable: 'interactables', hazard: 'hazards', collectable: 'collectables' };
  var MS = ['VIPCGRL', 'ReWARD'];
  function $(id) { return document.getElementById(id); }
  function h(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function n0(v) { return Math.round(v); }

  var D = null, NF = 14, round = 0, timers = [], inView = false, started = false, gen = 0, imgs = {};
  var grid = $('fpGrid'), cells = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function clear() { timers.forEach(clearTimeout); timers = []; }
  function url(p, m) { return SRC + p.id + '_' + m.toLowerCase() + '.webp'; }
  function load(u) {
    if (!imgs[u]) imgs[u] = new Promise(function (ok) { var im = new Image(); im.onload = im.onerror = function () { ok(); }; im.src = u; });
    return imgs[u];
  }
  // cards per round follow the grid's columns (2 rows each), so phones get a short section: 4 / 6 / 8 / 12
  var MQ = [[480, 4], [700, 6], [1100, 8]];
  function perNow() { for (var i = 0; i < MQ.length; i++) if (matchMedia('(max-width: ' + MQ[i][0] + 'px)').matches) return MQ[i][1]; return 12; }
  PER = perNow();
  function batch(r) {  // PER cards, wrapping past the end so the last round is full
    var L = D.pairs.length, n = Math.ceil(L / PER), out = []; r = ((r % n) + n) % n;
    for (var i = 0; i < Math.min(PER, L); i++) out.push(D.pairs[(r * PER + i) % L]);
    return out;
  }
  function preload(ps) { return Promise.all([].concat.apply([], ps.map(function (p) { return MS.map(function (m) { return load(url(p, m)); }); }))); }
  function winner(p) { var er = Math.abs(p.target - p.ReWARD), ev = Math.abs(p.target - p.VIPCGRL); return er < ev ? 'ReWARD' : ev < er ? 'VIPCGRL' : 'tie'; }

  function build() {
    grid.innerHTML = ''; cells = [];
    for (var i = 0; i < PER; i++) {
      var c = h('div', 'fp'); c.setAttribute('role', 'listitem');
      var ins = h('div', 'fp-in'); ins.appendChild(h('span', 'prompt', '>'));
      var tx = h('span', 'fp-txt'); tx.setAttribute('aria-hidden', 'true'); ins.appendChild(tx); ins.appendChild(h('span', 'fp-caret'));
      var full = h('span', 'sr-only'); ins.appendChild(full);
      c.appendChild(ins);
      var maps = h('div', 'fp-maps'), figs = {};
      MS.forEach(function (m) {
        var f = h('figure', m === 'ReWARD' ? 'r' : 'v');
        var im = h('div', 'fp-im'); im.setAttribute('role', 'img'); f.appendChild(im);
        var cap = h('figcaption'); cap.appendChild(h('span', 'm', m)); cap.appendChild(h('b', 'val'));
        f.appendChild(cap); maps.appendChild(f); figs[m] = { f: f, im: im, val: cap.querySelector('.val') };
      });
      c.appendChild(maps);
      var res = h('div', 'fp-res'); res.appendChild(h('span', 'tg')); res.appendChild(h('span', 'badge'));
      c.appendChild(res);
      grid.appendChild(c);
      cells.push({ el: c, tx: tx, full: full, figs: figs, tg: res.querySelector('.tg'), badge: res.querySelector('.badge') });
    }
  }
  function frame(F, k) { F.im.style.backgroundPosition = (NF > 1 ? 100 * k / (NF - 1) : 0) + '% 0'; }
  function fill(cell, p) {
    cell.p = p;
    cell.el.className = 'fp g-' + p.game;
    cell.tx.textContent = ''; cell.full.textContent = p.instruction;
    cell.tg.textContent = 'target ' + n0(p.target); cell.tg.title = 'target: ' + n0(p.target) + ' ' + FEAT[p.task];
    cell.badge.textContent = '';
    MS.forEach(function (m) {
      var F = cell.figs[m]; F.f.className = m === 'ReWARD' ? 'r' : 'v'; F.val.textContent = '';
      F.im.style.backgroundImage = 'url("' + url(p, m) + '")'; frame(F, 0);
      F.im.setAttribute('aria-label', m + ' map, ' + GAME[p.game]);
    });
  }
  function result(cell) {
    var p = cell.p, w = winner(p);
    MS.forEach(function (m) {
      var F = cell.figs[m]; frame(F, NF - 1); F.val.textContent = n0(p[m]);
      F.f.classList.add(w === 'tie' ? 'tie' : (w === m ? 'won' : 'lost'));
    });
    cell.el.classList.add('done', 'w-' + w);
    cell.badge.textContent = w === 'tie' ? 'tie' : w;
  }
  function typeIn(cell, my, then) {
    var s = cell.p.instruction, i = 0;
    cell.el.classList.add('typing');
    (function step() {
      if (my !== gen) return;
      i++; cell.tx.textContent = s.slice(0, i);
      if (i < s.length) later(step, TYPE_MS);
      else { cell.el.classList.remove('typing'); cell.el.classList.add('typed'); then(); }
    })();
  }
  function playRound() {
    clear(); var my = ++gen, ps = batch(round);
    grid.classList.add('swap');
    preload(ps).then(function () {
      if (my !== gen) return;
      later(function () {
        ps.forEach(function (p, i) { fill(cells[i], p); });
        cells.forEach(function (c, i) { c.el.hidden = i >= ps.length; });
        grid.classList.remove('swap');
        round++; preload(batch(round));
        if (REDUCED) { cells.forEach(function (c) { if (!c.p) return; c.el.classList.add('typed'); c.tx.textContent = c.p.instruction; result(c); }); return; }
        var ended = 0;
        ps.forEach(function (p, i) {
          var c = cells[i];
          later(function () {
            typeIn(c, my, function () {
              var t0 = performance.now();
              (function tick(now) {
                if (my !== gen) return;
                var u = Math.min(1, (now - t0) / PLAY), k = Math.min(NF - 2, Math.floor(u * (NF - 1)));
                MS.forEach(function (m) { frame(c.figs[m], k); });
                if (u < 1) requestAnimationFrame(tick);
                else { result(c); if (++ended === ps.length) later(next, HOLD); }
              })(t0);
            });
          }, 250 + i * STAGGER);
        });
      }, 320);
    });
  }
  function next() { if (inView) playRound(); else started = false; }

  $('fpNext').addEventListener('click', function () { playRound(); });
  if (!REDUCED) $('fpNext').hidden = true;

  fetch('static/data/pairs.json?v=20261223a').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    D = d; NF = d.frames || 14; build();
    var io = new IntersectionObserver(function (es) {
      inView = es[0].isIntersecting;
      if (inView && !started) { started = true; playRound(); }
    }, { threshold: 0.15 });
    io.observe(card);
    var rt = null;
    window.addEventListener('resize', function () {  // crossing a breakpoint: rebuild with the new card count
      clearTimeout(rt); rt = setTimeout(function () {
        var n = perNow(); if (n === PER) return;
        round = Math.floor(round * PER / n); PER = n; build(); if (started) playRound();
      }, 200);
    });
  }).catch(function () { $('fpFoot').textContent = 'Could not load the paired rollouts. Reload the page to try again.'; });
})();
