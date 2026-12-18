/* Jawda Ads Board: data model, sheet formulas, CSV import and export.
   No framework. Everything here is plain functions on plain objects. */

window.JawdaData = (function () {
  'use strict';
  // The board that is open (Meta or TikTok). See js/platform.js.
  const P = window.JawdaPlatform;

  // Default pipeline. Sheet column A values (Published, In progress, Awaiting creative,
  // Rejected) are kept; the others are the hand-off stages between team members.
  const DEFAULT_STATUSES = [
    { key: 'backlog', label: 'Backlog', hint: 'Ideas and angles not yet briefed' },
    { key: 'brief-prepared', label: 'Brief prepared', hint: 'Brief written, waiting on content' },
    { key: 'awaiting-creative', label: 'Awaiting creative', hint: 'With studio, agency or editor' },
    { key: 'awaiting-approval', label: 'Awaiting approval', hint: 'Awaiting approval for creative' },
    { key: 'creative-ready', label: 'Creative ready', hint: 'Asset delivered, needs copy' },
    { key: 'in-progress', label: 'In progress', hint: 'Copy, links and Canva being built' },
    { key: 'approved', label: 'Approved', hint: 'Awaiting publishing' },
    { key: 'published', label: 'Published', hint: 'Live in Ads Manager' },
    { key: 'rejected', label: 'Rejected', hint: 'Not going ahead', collapsed: true }
  ];

  // The first ID a fresh board hands out. Later IDs are the highest on the board plus one.
  const FIRST_ID = P.firstId;

  // Option sets seeded from the Vol. 3 tab. All are editable in Settings and
  // every select also accepts a typed value.
  const DEFAULT_OPTIONS = P.options;


  const DEFAULT_TEAM = ['Anisah', 'Alamin'];

  // Hand-off checklist on every ticket. Each step is one person's job done.
  const CHECKLIST = [
    { key: 'brief', label: 'Brief written' },
    { key: 'creative', label: 'Creative delivered' },
    { key: 'copy', label: 'Copy written' },
    { key: 'links', label: 'Links and Canva checked' },
    { key: 'approved', label: 'Approved' }
  ];

  // Copy fields for this platform, with their character guidance (js/platform.js).
  const COPY_FIELDS = P.copyFields;
  const COPY_KEYS = COPY_FIELDS.map(function (f) { return f.key; });
  const EXTRA_KEYS = P.extraFields.map(function (f) { return f.key; });

  // Field definitions. `sheet` is the exact header used in the Vol. 3 tab so
  // import and export round-trip cleanly.
  const FIELDS = [
    { key: 'status', sheet: 'Approved?', type: 'status' },
    { key: 'brief', sheet: 'Brief', type: 'text' },
    { key: 'launchDate', sheet: 'Launch Date', type: 'date' },
    { key: 'id', sheet: 'ID', type: 'id' },
    { key: 'angle', sheet: 'Angle', type: 'option', options: 'angle' },
    { key: 'funnel', sheet: 'Funnel', type: 'option', options: 'funnel' },
    { key: 'product', sheet: 'Product', type: 'option', options: 'product' },
    { key: 'creativeType', sheet: 'Creative Type', type: 'option', options: 'creativeType' },
    { key: 'formatType', sheet: 'Format Type', type: 'option', options: 'formatType' },
    { key: 'ai', sheet: 'AI / Non-AI', type: 'option', options: 'ai' },
    { key: 'name', sheet: 'Name', type: 'computed' },
    { key: 'inspirationLink', sheet: 'Inspiration Link', type: 'url' },
    { key: 'description', sheet: 'Description', type: 'text' },
    { key: 'landingPage', sheet: 'Landing Page Link', type: 'url' },
    { key: 'utm', sheet: P.utmSheet, aliases: P.utmAliases, type: 'computed' }
  ].concat(COPY_FIELDS.map(function (f) { return { key: f.key, sheet: f.sheet, aliases: f.aliases, type: 'copy' }; })).concat([
    { key: 'canvaLandscape', sheet: 'Creative Canva 1920  1080', type: 'url' },
    { key: 'canvaSquare', sheet: 'Creative Canva 1080  1080', type: 'url' },
    { key: 'learnings', sheet: 'Learnings', type: 'text' },
    { key: 'briefPreparedDate', sheet: 'Brief Prepared Date', type: 'date' },
    { key: 'creativeReadyDate', sheet: 'Creative Ready Date', type: 'date' }
  ]);

  // Extra columns the board adds on export (after the sheet's own columns).
  const EXTRA_EXPORT = [
    { key: 'owner', sheet: 'Owner' },
    { key: 'dueDate', sheet: 'Due Date' },
    { key: 'notes', sheet: 'Board Notes' }
  ].concat(P.extraFields.map(function (f) { return { key: f.key, sheet: f.sheet }; }));

  function newCard(id, status) {
    const now = new Date().toISOString();
    const card = {
      id: String(id),
      status: status || 'backlog',
      launchDate: '', angle: '', funnel: '', product: '', creativeType: '', formatType: '', ai: '',
      brief: '', nameOverride: '', inspirationLink: '', description: '', landingPage: '', utmOverride: '',
      canvaLandscape: '', canvaSquare: '', learnings: '',
      briefPreparedDate: '', creativeReadyDate: '',
      owner: '', dueDate: '', notes: '', stageDates: {},
      checklist: { brief: false, creative: false, copy: false, links: false, approved: false },
      comments: [], activity: [{ at: now, text: 'Ticket created' }],
      order: Date.now(), createdAt: now, updatedAt: now
    };
    COPY_KEYS.concat(EXTRA_KEYS).forEach(function (k) { card[k] = ''; });
    return card;
  }

  // Sheet formula: "#1141: Mid / SILIBI / Lantern Sleeve Top / Lifestyle / Video / Non-AI"
  function buildName(card) {
    if (card.nameOverride && card.nameOverride.trim()) return card.nameOverride.trim();
    const parts = [card.funnel, card.angle, card.product, card.creativeType, card.formatType, card.ai]
      .map(function (p) { return (p || '').trim(); }).filter(Boolean);
    return '#' + card.id + (parts.length ? ': ' + parts.join(' / ') : '');
  }

  function slug(s) {
    return String(s || '').toLowerCase().replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }

  // TikTok tab pattern: source is always tiktok, then creative type, product, format and the
  // ad number, each as a plain slug ("Influencer / UGC" becomes influencer_ugc).
  function buildTikTokUtm(card, landing) {
    const join = landing.indexOf('?') >= 0 ? '&' : '?';
    return landing + join + 'utm_source=tiktok&utm_medium=' + slug(card.creativeType) +
      '&utm_campaign=' + slug(card.product) + '&utm_content=' + slug(card.formatType) +
      '&utm_term=' + slug(card.id);
  }

  // Sheet formula for the tracking link (the Triple Whale pattern on Meta).
  function buildUtm(card) {
    if (card.utmOverride && card.utmOverride.trim()) return card.utmOverride.trim();
    const landing = (card.landingPage || '').trim();
    if (!landing) return '';
    if (P.utm === 'tiktok') return buildTikTokUtm(card, landing);
    const content = [card.id, card.funnel, card.angle, card.product, card.creativeType, card.formatType]
      .map(slug).filter(Boolean).join('_');
    const join = landing.indexOf('?') >= 0 ? '&' : '?';
    return landing + join +
      'utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_term={{adset.name}}' +
      '&utm_content=' + content + '&fbadid={{ad.id}}';
  }

  function nextId(cards) {
    let max = 0;
    cards.forEach(function (c) { const n = parseInt(c.id, 10); if (!isNaN(n) && n > max) max = n; });
    return String(max ? max + 1 : FIRST_ID);
  }

  // The three dated columns in the sheet, read from the stage dates first.
  function sheetDate(card, key) {
    const map = { briefPreparedDate: 'brief-prepared', creativeReadyDate: 'creative-ready', launchDate: 'published' };
    return (card.stageDates && card.stageDates[map[key]]) || card[key] || '';
  }

  // Dates: the sheet uses "4 May 26"; the board stores ISO (YYYY-MM-DD).
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function parseDate(s) {
    s = String(s || '').trim();
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    let m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{2,4})$/);
    if (m) {
      const mi = MONTHS.indexOf(m[2].toLowerCase().slice(0, 3));
      if (mi >= 0) {
        let y = parseInt(m[3], 10); if (y < 100) y += 2000;
        return y + '-' + String(mi + 1).padStart(2, '0') + '-' + m[1].padStart(2, '0');
      }
    }
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (m) {
      let y = parseInt(m[3], 10); if (y < 100) y += 2000;
      return y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    }
    const d = new Date(s);
    return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
  }
  function formatDate(iso, style) {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
    if (style === 'sheet') return d.getDate() + ' ' + mon + ' ' + String(d.getFullYear()).slice(2);
    return d.getDate() + ' ' + mon;
  }

  // RFC 4180 CSV parser (handles quoted commas and newlines).
  function parseCsv(text) {
    const rows = []; let row = []; let field = ''; let q = false;
    text = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
        else field += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += ch;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ''; }); });
  }
  function csvCell(v) {
    v = v == null ? '' : String(v);
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }

  function statusKeyFor(label, statuses) {
    const l = String(label || '').trim().toLowerCase();
    if (!l) return null;
    const hit = statuses.find(function (s) { return s.label.toLowerCase() === l || s.key === l; });
    return hit ? hit.key : null;
  }

  // Import rows exported from the Vol. 3 tab. Finds the header row by its "ID"
  // column, maps by header text, creates any unknown column A status as a new
  // pipeline stage, and merges into existing tickets by ID.
  function importCsv(text, state) {
    const rows = parseCsv(text);
    const hi = rows.findIndex(function (r) { return r.map(function (c) { return c.trim(); }).indexOf('ID') >= 0; });
    if (hi < 0) throw new Error('Could not find a header row with an "ID" column.');
    const header = rows[hi].map(function (h) { return h.trim().replace(/\s+/g, ' '); });
    const col = {};
    FIELDS.concat(EXTRA_EXPORT).forEach(function (f) {
      const names = [f.sheet].concat(f.aliases || []).map(function (n) { return n.replace(/\s+/g, ' ').toLowerCase(); });
      const idx = header.findIndex(function (h) { return names.indexOf(h.toLowerCase()) >= 0; });
      if (idx >= 0) col[f.key] = idx;
    });
    if (col.id === undefined) throw new Error('No ID column found.');

    const statuses = state.settings.statuses.slice();
    const byId = {}; state.cards.forEach(function (c) { byId[c.id] = c; });
    const result = { created: 0, updated: 0, skipped: 0, newStatuses: [] };
    const now = new Date().toISOString();

    for (let r = hi + 1; r < rows.length; r++) {
      const row = rows[r];
      const rawId = (row[col.id] || '').trim().replace(/^#/, '');
      if (!/^\d+$/.test(rawId)) { result.skipped++; continue; }
      const get = function (k) { return col[k] === undefined ? '' : (row[col[k]] || '').trim(); };

      let statusLabel = get('status');
      let key = statusKeyFor(statusLabel, statuses);
      if (!key && statusLabel) {
        key = slug(statusLabel).replace(/_/g, '-');
        const insertAt = Math.max(0, statuses.findIndex(function (s) { return s.key === 'published'; }));
        statuses.splice(insertAt, 0, { key: key, label: statusLabel, hint: 'Imported from sheet' });
        result.newStatuses.push(statusLabel);
      }
      if (!key) key = 'backlog';

      const existing = byId[rawId];
      const card = existing || newCard(rawId, key);
      card.status = key;
      ['brief', 'angle', 'funnel', 'product', 'creativeType', 'formatType', 'ai', 'inspirationLink', 'description',
        'landingPage'].concat(COPY_KEYS, ['canvaLandscape',
        'canvaSquare', 'learnings', 'owner', 'notes'], EXTRA_KEYS).forEach(function (k) {
          const v = get(k); if (v) card[k] = v;
        });
      ['launchDate', 'briefPreparedDate', 'creativeReadyDate', 'dueDate'].forEach(function (k) {
        const v = parseDate(get(k)); if (v) card[k] = v;
      });
      card.stageDates = card.stageDates || {};
      if (card.briefPreparedDate && !card.stageDates['brief-prepared']) card.stageDates['brief-prepared'] = card.briefPreparedDate;
      if (card.creativeReadyDate && !card.stageDates['creative-ready']) card.stageDates['creative-ready'] = card.creativeReadyDate;
      if (card.launchDate && !card.stageDates['published']) card.stageDates['published'] = card.launchDate;
      // Keep a name or UTM from the sheet only if it differs from what the formula would build.
      const sheetName = get('name'); if (sheetName && sheetName !== buildName(Object.assign({}, card, { nameOverride: '' }))) card.nameOverride = sheetName;
      const sheetUtm = get('utm'); if (/^https?:\/\//i.test(sheetUtm) && sheetUtm !== buildUtm(Object.assign({}, card, { utmOverride: '' }))) card.utmOverride = sheetUtm;
      if (key === 'published') { card.checklist.brief = card.checklist.creative = card.checklist.copy = card.checklist.links = card.checklist.approved = true; }
      card.updatedAt = now;
      if (existing) result.updated++; else { card.activity.push({ at: now, text: 'Imported from sheet' }); state.cards.push(card); byId[rawId] = card; result.created++; }
    }
    // Learn any new option values so the dropdowns stay in step with the sheet.
    const opts = state.settings.options;
    state.cards.forEach(function (c) {
      [['angle', 'angle'], ['funnel', 'funnel'], ['product', 'product'], ['creativeType', 'creativeType'],
        ['formatType', 'formatType'], ['ai', 'ai']].forEach(function (p) {
          const v = c[p[0]]; if (v && opts[p[1]].indexOf(v) < 0) opts[p[1]].push(v);
        });
    });
    state.settings.statuses = statuses;
    return result;
  }

  function exportCsv(state) {
    const statuses = state.settings.statuses;
    const labelFor = function (k) { const s = statuses.find(function (x) { return x.key === k; }); return s ? s.label : k; };
    const cols = FIELDS.concat(EXTRA_EXPORT);
    const lines = [cols.map(function (c) { return csvCell(c.sheet); }).join(',')];
    const cards = state.cards.slice().sort(function (a, b) { return parseInt(a.id, 10) - parseInt(b.id, 10); });
    cards.forEach(function (c) {
      lines.push(cols.map(function (f) {
        switch (f.key) {
          case 'status': return csvCell(labelFor(c.status));
          case 'id': return csvCell('#' + c.id);
          case 'name': return csvCell(buildName(c));
          case 'utm': return csvCell(buildUtm(c));
          case 'launchDate': case 'briefPreparedDate': case 'creativeReadyDate':
            return csvCell(formatDate(sheetDate(c, f.key), 'sheet'));
          case 'dueDate': return csvCell(formatDate(c[f.key], 'sheet'));
          default: return csvCell(c[f.key]);
        }
      }).join(','));
    });
    return lines.join('\n');
  }

  // Ad performance from an Ads Manager ad-level export. One record per ticket ID, split into
  // the platform's segments (Core and EU on Meta, VSA and Manual on TikTok; see js/platform.js).
  // Several rows for one ID and segment are combined: spend and purchases summed, ROAS and CPA
  // recomputed from the totals, and the rate (FTIR or CTR) weighted by impressions.
  const M = P.metrics;
  const SEGMENTS = M.segments.map(function (s) { return s.key; });
  const RATE = M.rate.key;
  function num(v) { v = String(v == null ? '' : v).replace(/[£$,\s%]/g, ''); if (v === '' || v === '-') return null; const n = parseFloat(v); return isNaN(n) ? null : n; }
  function importMetrics(text, state, by, win) {
    const rows = parseCsv(text);
    const hi = rows.findIndex(function (r) { return r.some(function (c) { return /^ad name$/i.test(c.trim()); }); });
    if (hi < 0) throw new Error(M.noName);
    const header = rows[hi].map(function (h) { return h.trim(); });
    const col = {};
    Object.keys(M.columns).forEach(function (k) {
      // Patterns are tried in order, so the most specific header wins.
      for (let p = 0; p < M.columns[k].length && col[k] === undefined; p++) {
        const i = header.findIndex(function (h) { return M.columns[k][p].test(h); });
        if (i >= 0) col[k] = i;
      }
    });
    if (col.spend === undefined) throw new Error(M.noSpend);
    const ids = {}; state.cards.forEach(function (c) { ids[c.id] = true; });
    const acc = {}; const res = { matched: 0, unmatched: [], window: '' };
    let from = '', to = '';
    for (let r = hi + 1; r < rows.length; r++) {
      const row = rows[r]; const name = (row[col.name] || '').trim(); if (!name) continue;
      const m = name.match(/^#?\s*(\d{3,5})\b/);
      if (!m || !ids[m[1]]) { res.unmatched.push(name); continue; }
      const id = m[1];
      const seg = M.segmentOf(name, col.campaign === undefined ? '' : (row[col.campaign] || ''));
      const get = function (k) { return col[k] === undefined ? null : num(row[col[k]]); };
      const a = acc[id] || (acc[id] = {});
      const c = a[seg] || (a[seg] = { spend: 0, revenue: 0, purchases: 0, impressions: 0, clicks: 0, hasClicks: false, rateW: 0, rateN: 0, adId: '' });
      const spend = get('spend') || 0, imp = get('impressions') || 0;
      c.spend += spend; c.purchases += get('purchases') || 0; c.impressions += imp;
      const clicks = get('clicks'); if (clicks != null) { c.clicks += clicks; c.hasClicks = true; }
      const rev = get('revenue'); const roas = get('roas');
      c.revenue += rev != null ? rev : (roas != null ? roas * spend : 0);
      let rate = get('rate');
      if (rate != null) { if (M.rate.percentColumn) rate = rate / 100; const w = imp || spend || 1; c.rateW += rate * w; c.rateN += w; }
      if (col.adId !== undefined && row[col.adId] && !c.adId) c.adId = String(row[col.adId]).trim();
      let f = col.from !== undefined ? parseDate(row[col.from]) : ''; let t = col.to !== undefined ? parseDate(row[col.to]) : '';
      if (col.day !== undefined) { const d = parseDate(row[col.day]); if (d) { f = f || d; t = t || d; } }
      if (f && (!from || f < from)) from = f; if (t && (!to || t > to)) to = t;
    }
    // An export with no dates in it takes the window typed in the upload panel.
    if (!from && win && win.from) from = win.from;
    if (!to && win && win.to) to = win.to;
    const finish = function (c) {
      if (!c) return null;
      const out = {
        spend: c.spend,
        roas: c.spend > 0 && c.revenue > 0 ? c.revenue / c.spend : null,
        cpa: c.purchases > 0 ? c.spend / c.purchases : null
      };
      out[RATE] = M.rate.fromClicks && c.hasClicks && c.impressions > 0 ? c.clicks / c.impressions : (c.rateN ? c.rateW / c.rateN : null);
      out.purchases = c.purchases; out.impressions = c.impressions; out.adId = c.adId;
      return out;
    };
    const byId = {};
    Object.keys(acc).forEach(function (id) {
      const rec = {}; SEGMENTS.forEach(function (k) { rec[k] = finish(acc[id][k]); });
      byId[id] = rec; res.matched++;
    });
    // The export describes one reporting window, so it replaces whatever was there before.
    state.settings.metrics = { byId: byId, from: from, to: to, updatedAt: new Date().toISOString(), updatedBy: by || '', ads: rows.length - hi - 1 };
    res.window = from && to ? formatDate(from) + ' to ' + formatDate(to) : '';
    res.from = from; res.to = to;
    return res;
  }
  function hasMetrics(m) { return !!m && SEGMENTS.some(function (k) { return !!m[k]; }); }
  // Combined figure across the segments, used for sorting.
  function combined(m) {
    if (!m) return null;
    const parts = SEGMENTS.map(function (k) { return m[k]; }).filter(Boolean); if (!parts.length) return null;
    const spend = parts.reduce(function (t, x) { return t + (x.spend || 0); }, 0);
    const purchases = parts.reduce(function (t, x) { return t + (x.purchases || 0); }, 0);
    const revenue = parts.reduce(function (t, x) { return t + ((x.roas || 0) * (x.spend || 0)); }, 0);
    const impW = parts.reduce(function (t, x) { return t + (x[RATE] != null ? (x.impressions || x.spend || 1) : 0); }, 0);
    const rate = impW ? parts.reduce(function (t, x) { return t + (x[RATE] != null ? x[RATE] * (x.impressions || x.spend || 1) : 0); }, 0) / impW : null;
    const out = { spend: spend, roas: spend > 0 && revenue > 0 ? revenue / spend : null, cpa: purchases > 0 ? spend / purchases : null };
    out[RATE] = rate;
    return out;
  }
  function money(n) { return n == null ? '' : '£' + (n >= 1000 ? Math.round(n).toLocaleString('en-GB') : n >= 100 ? Math.round(n) : n.toFixed(2)); }

  function defaultSettings() {
    return {
      boardName: P.boardName,
      statuses: JSON.parse(JSON.stringify(DEFAULT_STATUSES)),
      options: JSON.parse(JSON.stringify(DEFAULT_OPTIONS)),
      team: DEFAULT_TEAM.slice(),
      collapsed: {},
      shoots: [],
      metrics: null
    };
  }

  return {
    DEFAULT_STATUSES: DEFAULT_STATUSES, DEFAULT_OPTIONS: DEFAULT_OPTIONS, DEFAULT_TEAM: DEFAULT_TEAM,
    CHECKLIST: CHECKLIST, COPY_FIELDS: COPY_FIELDS, COPY_KEYS: COPY_KEYS, EXTRA_KEYS: EXTRA_KEYS, FIELDS: FIELDS, FIRST_ID: FIRST_ID, sheetDate: sheetDate,
    newCard: newCard, buildName: buildName, buildUtm: buildUtm, slug: slug, nextId: nextId,
    parseDate: parseDate, formatDate: formatDate, parseCsv: parseCsv, importCsv: importCsv,
    exportCsv: exportCsv, defaultSettings: defaultSettings,
    importMetrics: importMetrics, combined: combined, hasMetrics: hasMetrics, money: money
  };
})();
