/* Creative matrix view: angles down the side, formats across the top, one cell per
   pairing. Click a cell to plan it, click again to mark it done, click once more to
   clear it. Ticket IDs and a note can be attached to any cell. Everything is saved in
   board settings (settings.matrix), so the team shares one matrix. */
window.JawdaMatrixView = (function () {
  'use strict';
  const M = window.JawdaMatrix;
  const STATES = ['', 'planned', 'done'];
  const STATE_LABEL = { '': 'Not started', planned: 'Planned', done: 'Done' };
  let ctx = null;
  let ui = { family: '', onlySuggested: false, axis: 'formats', open: null };
  try { ui = Object.assign(ui, JSON.parse(localStorage.getItem('jawda-matrix-ui') || '{}')); } catch (e) { /* ignore */ }
  ui.open = null;
  ui.axis = 'formats'; // columns are formats; the personas an angle targets sit on the angle row
  // Columns: personas or formats. Each has a code, a name and a one-line description.
  function cols() { return ui.axis === 'personas' ? M.personas : M.formats; }
  function colDesc(c) { return ui.axis === 'personas' ? c.motivator : c.desc; }
  function colShortName(p) { return p.name.split(',')[0].replace(/\s*\(.*\)$/, ''); }
  function colShort(c) { return ui.axis === 'personas' ? c.name.split(',')[0].replace(/\s*\(.*\)$/, '') : c.name; }
  function suggested(a, code) { return (ui.axis === 'personas' ? a.personas : a.formats_codes).indexOf(code) >= 0; }
  function axisLabel() { return ui.axis === 'personas' ? 'personas' : 'formats'; }

  function cells() { return ctx.state.settings.matrix.cells; }
  function key(a, p) { return a + '|' + p; }
  function cell(a, p) { return cells()[key(a, p)] || null; }
  function remember() { localStorage.setItem('jawda-matrix-ui', JSON.stringify({ family: ui.family, onlySuggested: ui.onlySuggested, axis: ui.axis })); }

  function setCell(a, p, patch) {
    const k = key(a, p);
    const cur = cells()[k] || { state: '', ids: '', note: '' };
    const next = Object.assign({}, cur, patch, { by: ctx.me || cur.by || '', at: new Date().toISOString() });
    if (!next.state && !next.ids && !next.note) delete cells()[k]; else cells()[k] = next;
    ctx.save();
  }
  function cycle(a, p) {
    const cur = cell(a, p); const i = STATES.indexOf(cur ? cur.state : '');
    setCell(a, p, { state: STATES[(i + 1) % STATES.length] });
  }

  function angles() {
    return M.angles.filter(function (x) { return !ui.family || x.family === ui.family; });
  }
  function counts(list) {
    let done = 0, planned = 0, sug = 0;
    list.forEach(function (a) {
      cols().forEach(function (p) {
        const c = cell(a.code, p.code);
        if (c && c.state === 'done') done++; else if (c && c.state === 'planned') planned++;
        if (suggested(a, p.code)) sug++;
      });
    });
    return { done: done, planned: planned, suggested: sug };
  }
  function rowDone(a) { return cols().filter(function (p) { const c = cell(a.code, p.code); return c && c.state === 'done'; }).length; }
  function colDone(p) { return angles().filter(function (a) { const c = cell(a.code, p.code); return c && c.state === 'done'; }).length; }
  function ticketChips(ids) {
    const esc = ctx.esc;
    return String(ids || '').split(/[\s,]+/).filter(Boolean).map(function (id) {
      const n = id.replace(/\D/g, ''); const card = n && ctx.cardById(n);
      return '<button type="button" class="chip tkt' + (card ? '' : ' missing') + '" data-open-card="' + esc(n) + '" title="' + esc(card ? ctx.buildName(card) : 'No ticket #' + n + ' on the board') + '">#' + esc(n || id) + '</button>';
    }).join('');
  }

  function render(c) {
    ctx = c;
    const esc = ctx.esc;
    const list = angles();
    const tot = counts(list);
    const totalCells = list.length * cols().length;
    const root = ctx.root;

    let html = '<div class="mx-head">' +
      '<div class="mx-title"><h2>Creative matrix</h2><p>' + list.length + ' angles x ' + cols().length + ' formats. Each angle names the personas it is written for (hover a name for who she is). Click a cell: once to plan, twice to mark done, three times to clear. Dots mark the formats the research suggests.</p></div>' +
      '<div class="mx-stats"><div class="stat"><span class="stat-v">' + tot.done + '</span><span class="stat-l">done</span></div><div class="stat"><span class="stat-v">' + tot.planned + '</span><span class="stat-l">planned</span></div><div class="stat"><span class="stat-v">' + tot.suggested + '</span><span class="stat-l">suggested</span></div><div class="stat"><span class="stat-v">' + totalCells + '</span><span class="stat-l">cells</span></div></div>' +
      '</div>' +
      '<div class="mx-tools">' +
      '<select id="mxFamily"><option value="">All families</option>' + M.families.map(function (f) { return '<option' + (f === ui.family ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select>' +
      '<label class="mx-check"><input type="checkbox" id="mxOnly"' + (ui.onlySuggested ? ' checked' : '') + '> Only suggested pairings</label>' +
      '<span class="mx-legend"><span class="mx-k planned"></span> Planned <span class="mx-k done"></span> Done <span class="mx-k dot"></span> Suggested</span>' +
      '<button class="btn small" id="mxPersonas" type="button">Persona key</button><button class="btn small" id="mxFormats" type="button">Format key</button>' +
      '</div>';

    html += '<div class="mx-scroll"><table class="mx"><thead><tr><th class="mx-corner">Angle</th>';
    cols().forEach(function (p) {
      html += '<th class="mx-p" title="' + esc(p.name + ': ' + colDesc(p)) + '"><span class="mx-pcode">' + esc(p.code) + '</span><span class="mx-pname">' + esc(colShort(p)) + '</span><span class="mx-pn">' + colDone(p) + '</span></th>';
    });
    html += '<th class="mx-rowtotal">Done</th></tr></thead><tbody>';

    let lastFam = '';
    list.forEach(function (a) {
      if (a.family !== lastFam) {
        lastFam = a.family;
        html += '<tr class="mx-fam"><td colspan="' + (cols().length + 2) + '">' + esc(a.family) + '</td></tr>';
      }
      html += '<tr data-angle="' + a.code + '"><th class="mx-a"><div class="mx-a-in"><span class="mx-code">' + a.code + '</span><div class="mx-a-body"><span class="mx-name">' + esc(a.angle) + '</span>' +
        '<span class="mx-personas-row">' + a.personas.map(function (pc) { const per = M.personas.find(function (x) { return x.code === pc; }); return '<button type="button" class="chip persona" data-persona="' + esc(pc) + '" aria-label="' + esc(per ? per.name : pc) + '">' + esc(per ? colShortName(per) : pc) + '</button>'; }).join('') + '</span>' +
        '<span class="mx-meta" title="' + esc(a.motivator + '. ' + a.formats) + '">' + esc(a.motivator) + '</span>' +
        '<span class="mx-links"><button type="button" class="mx-more" data-more="' + a.code + '">Details</button></span></div></div></th>';
      cols().forEach(function (p) {
        const c = cell(a.code, p.code);
        const st = c ? c.state : '';
        const sug = suggested(a, p.code);
        if (ui.onlySuggested && !sug && !st) { html += '<td class="mx-c off"></td>'; return; }
        const ids = c && c.ids ? String(c.ids).split(/[\s,]+/).filter(Boolean) : [];
        html += '<td class="mx-c ' + (st || 'none') + (sug ? ' sug' : '') + '" data-a="' + a.code + '" data-p="' + p.code + '" tabindex="0" title="' + esc(a.code + ' x ' + p.code + ': ' + STATE_LABEL[st] + (ids.length ? ', #' + ids.join(' #') : '') + (c && c.note ? '. ' + c.note : '')) + '">' +
          '<span class="mx-mark">' + (st === 'done' ? '&#10003;' : st === 'planned' ? '&#9675;' : '') + '</span>' +
          (ids.length ? '<span class="mx-ids">' + esc(ids.map(function (x) { return '#' + x.replace(/\D/g, ''); }).join(' ')) + '</span>' : '') +
          (c && c.note && !ids.length ? '<span class="mx-ids">&#8230;</span>' : '') +
          '<button type="button" class="mx-edit" data-edit-a="' + a.code + '" data-edit-p="' + p.code + '" title="Ticket IDs and note" aria-label="Edit cell">&#9998;</button></td>';
      });
      html += '<td class="mx-rowtotal"><b>' + rowDone(a) + '</b><span>/' + (ui.axis === 'personas' ? a.personas : a.formats_codes).length + '</span></td></tr>';
    });
    html += '</tbody></table></div>';

    html += '<div class="mx-pop" id="mxPop" hidden></div>';
    root.innerHTML = html;
    bind();
  }

  function bind() {
    const root = ctx.root; const $ = function (s) { return root.querySelector(s); };
    $('#mxFamily').onchange = function (e) { ui.family = e.target.value; remember(); render(ctx); };
    $('#mxOnly').onchange = function (e) { ui.onlySuggested = e.target.checked; remember(); render(ctx); };
    $('#mxPersonas').onclick = openPersonas; $('#mxFormats').onclick = openFormats;
    root.querySelectorAll('td.mx-c[data-a]').forEach(function (td) {
      td.onclick = function (e) {
        if (e.target.closest('.mx-edit') || e.target.closest('[data-open-card]')) return;
        cycle(td.dataset.a, td.dataset.p); render(ctx);
      };
      td.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycle(td.dataset.a, td.dataset.p); render(ctx); } };
    });
    root.querySelectorAll('.mx-edit').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); openCellPop(b.dataset.editA, b.dataset.editP, b); }; });
    root.querySelectorAll('[data-more]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); openAnglePop(b.dataset.more, b); }; });
    bindPersonaTips(root);
    document.addEventListener('click', closePopOnOutside);
  }
  function closePopOnOutside(e) {
    const pop = ctx && ctx.root.querySelector('#mxPop'); if (!pop || pop.hidden) return;
    if (!pop.contains(e.target) && !e.target.closest('.mx-edit') && !e.target.closest('[data-more]')) pop.hidden = true;
  }
  // The popover is fixed to the viewport so the scrolling grid never clips it.
  function place(pop, anchor) {
    const r = anchor.getBoundingClientRect();
    pop.hidden = false;
    const w = pop.offsetWidth; const h = pop.offsetHeight;
    let left = Math.min(r.left, window.innerWidth - w - 12); if (left < 12) left = 12;
    let top = r.bottom + 6;
    if (top + h > window.innerHeight - 12) top = Math.max(12, r.top - h - 6);
    if (top + h > window.innerHeight - 12) top = Math.max(12, window.innerHeight - h - 12);
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
  }
  function openCellPop(a, p, anchor) {
    const esc = ctx.esc; const pop = ctx.root.querySelector('#mxPop');
    const ang = M.angles.find(function (x) { return x.code === a; }); const per = cols().find(function (x) { return x.code === p; });
    const c = cell(a, p) || { state: '', ids: '', note: '' };
    pop.innerHTML = '<div class="mx-pop-h"><b>' + esc(a) + ' x ' + esc(p) + '</b><span>' + esc(ang.angle) + ' as ' + esc(colShort(per)) + '</span><button type="button" class="btn quiet small" id="mxPopClose">Close</button></div>' +
      '<div class="mx-states">' + STATES.map(function (s) { return '<button type="button" data-st="' + s + '" class="' + (s === c.state ? 'on ' : '') + (s || 'none') + '">' + STATE_LABEL[s] + '</button>'; }).join('') + '</div>' +
      '<div class="field"><label for="mxIds">Ticket IDs <span style="color:var(--muted)">(from the board, e.g. 1177 1180)</span></label><input id="mxIds" value="' + esc(c.ids || '') + '" placeholder="1177" inputmode="numeric"><div class="mx-chips">' + ticketChips(c.ids) + '</div></div>' +
      '<div class="field"><label for="mxNote">Note</label><textarea id="mxNote" rows="2" placeholder="Hook used, result, what to change">' + esc(c.note || '') + '</textarea></div>' +
      (c.at ? '<p class="hint">Updated ' + esc(new Date(c.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) + (c.by ? ' by ' + esc(c.by) : '') + '</p>' : '') +
      '<div class="mx-pop-f"><button type="button" class="btn primary small" id="mxPopSave">Save</button></div>';
    place(pop, anchor);
    pop.querySelector('#mxPopClose').onclick = function () { pop.hidden = true; };
    pop.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { pop.querySelectorAll('[data-st]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    pop.querySelector('#mxIds').oninput = function (e) { pop.querySelector('.mx-chips').innerHTML = ticketChips(e.target.value); bindChips(pop); };
    bindChips(pop);
    pop.querySelector('#mxPopSave').onclick = function () {
      const st = pop.querySelector('[data-st].on'); const ids = pop.querySelector('#mxIds').value.trim(); const note = pop.querySelector('#mxNote').value.trim();
      setCell(a, p, { state: st ? st.dataset.st : '', ids: ids, note: note });
      pop.hidden = true; render(ctx); ctx.toast(a + ' x ' + p + ' saved');
    };
    pop.querySelector('#mxIds').focus();
  }
  function bindChips(pop) {
    pop.querySelectorAll('[data-open-card]').forEach(function (b) { b.onclick = function () { if (ctx.cardById(b.dataset.openCard)) ctx.openCard(b.dataset.openCard); }; });
  }
  function openAnglePop(code, anchor) {
    const esc = ctx.esc; const pop = ctx.root.querySelector('#mxPop');
    const a = M.angles.find(function (x) { return x.code === code; });
    const used = Object.keys(cells()).filter(function (k) { return k.indexOf(code + '|') === 0; }).map(function (k) { return cells()[k].ids; }).filter(Boolean).join(' ');
    pop.innerHTML = '<div class="mx-pop-h"><b>' + esc(a.code) + '</b><span>' + esc(a.angle) + '</span><button type="button" class="btn quiet small" id="mxPopClose">Close</button></div>' +
      '<dl class="mx-dl">' +
      '<dt>Family</dt><dd>' + esc(a.family) + '</dd>' +
      '<dt>Motivator</dt><dd>' + esc(a.motivator) + '</dd>' +
      '<dt>Barrier it answers</dt><dd>' + esc(a.barrier) + '</dd>' +
      '<dt>Suggested personas</dt><dd>' + a.personas.map(function (p) { const per = M.personas.find(function (x) { return x.code === p; }); return '<span class="chip" title="' + esc(per ? per.name : '') + '">' + esc(p) + '</span>'; }).join(' ') + '</dd>' +
      '<dt>Suggested formats</dt><dd>' + a.formats_codes.map(function (f) { const fm = M.formats.find(function (x) { return x.code === f; }); return '<span class="chip" title="' + esc(fm ? fm.desc : '') + '">' + esc(fm ? fm.name : f) + '</span>'; }).join(' ') + '</dd>' +
      '<dt>Best formats</dt><dd>' + esc(a.formats) + '</dd>' +
      '<dt>Production</dt><dd>' + esc(a.production) + '</dd>' +
      '<dt>Hook / note</dt><dd>' + esc(a.hook) + '</dd>' +
      '<dt>Reference</dt><dd><a href="' + esc(a.exampleUrl) + '" target="_blank" rel="noopener">' + esc(a.exampleLabel) + '</a><br><span class="hint">' + esc(a.source) + '</span></dd>' +
      '<dt>Status at research (Oct 2026)</dt><dd>' + esc(a.status) + '</dd>' +
      (used ? '<dt>Tickets on the matrix</dt><dd><div class="mx-chips">' + ticketChips(used) + '</div></dd>' : '') +
      '</dl>';
    place(pop, anchor);
    pop.querySelector('#mxPopClose').onclick = function () { pop.hidden = true; };
    bindChips(pop);
  }
  function openPersonas() {
    const esc = ctx.esc; const pop = ctx.root.querySelector('#mxPop');
    pop.innerHTML = '<div class="mx-pop-h"><b>Persona key</b><span>who each column is for</span><button type="button" class="btn quiet small" id="mxPopClose">Close</button></div>' +
      '<table class="mx-personas"><tr><th></th><th>Persona</th><th>Core motivator</th><th>Main barrier</th><th>Hook language</th></tr>' +
      M.personas.map(function (p) { return '<tr><td><b>' + esc(p.code) + '</b></td><td>' + esc(p.name) + '</td><td>' + esc(p.motivator) + '</td><td>' + esc(p.barrier) + '</td><td>' + esc(p.hooks) + '</td></tr>'; }).join('') + '</table>';
    place(pop, ctx.root.querySelector('#mxPersonas'));
    pop.classList.add('wide');
    pop.querySelector('#mxPopClose').onclick = function () { pop.hidden = true; pop.classList.remove('wide'); };
  }

  // Persona chips: a hover (or tap, on touch) card with who she is and what lands.
  function bindPersonaTips(root) {
    let tip = root.querySelector('#mxTip');
    if (!tip) { tip = document.createElement('div'); tip.id = 'mxTip'; tip.className = 'mx-tip'; tip.hidden = true; root.appendChild(tip); }
    let hideT = null;
    const show = function (chip) {
      const per = M.personas.find(function (x) { return x.code === chip.dataset.persona; }); if (!per) return;
      const esc = ctx.esc;
      tip.innerHTML = '<b>' + esc(per.name) + '</b><dl><dt>Wants</dt><dd>' + esc(per.motivator) + '</dd><dt>Barrier</dt><dd>' + esc(per.barrier) + '</dd><dt>What lands</dt><dd>' + esc(per.hooks) + '</dd></dl>';
      clearTimeout(hideT); tip.hidden = false;
      const r = chip.getBoundingClientRect(); const w = tip.offsetWidth; const h = tip.offsetHeight;
      let left = Math.min(r.left, window.innerWidth - w - 12); if (left < 12) left = 12;
      let top = r.bottom + 6; if (top + h > window.innerHeight - 12) top = Math.max(12, r.top - h - 6);
      tip.style.left = left + 'px'; tip.style.top = top + 'px';
    };
    const hide = function () { hideT = setTimeout(function () { tip.hidden = true; }, 120); };
    root.querySelectorAll('.chip.persona').forEach(function (chip) {
      chip.onmouseenter = function () { show(chip); };
      chip.onmouseleave = hide;
      chip.onfocus = function () { show(chip); };
      chip.onblur = hide;
      chip.onclick = function (e) { e.stopPropagation(); if (tip.hidden) show(chip); else tip.hidden = true; };
    });
    tip.onmouseenter = function () { clearTimeout(hideT); };
    tip.onmouseleave = hide;
  }
  function openFormats() {
    const esc = ctx.esc; const pop = ctx.root.querySelector('#mxPop');
    pop.innerHTML = '<div class="mx-pop-h"><b>Format key</b><span>what each column means</span><button type="button" class="btn quiet small" id="mxPopClose">Close</button></div>' +
      '<table class="mx-personas"><tr><th></th><th>Format</th><th>Kind</th><th>Covers</th></tr>' +
      M.formats.map(function (f) { return '<tr><td><b>' + esc(f.code) + '</b></td><td>' + esc(f.name) + '</td><td>' + esc(f.kind) + '</td><td>' + esc(f.desc) + '</td></tr>'; }).join('') + '</table>';
    place(pop, ctx.root.querySelector('#mxPersonas'));
    pop.classList.add('wide');
    pop.querySelector('#mxPopClose').onclick = function () { pop.hidden = true; pop.classList.remove('wide'); };
  }

  return { render: render };
})();
