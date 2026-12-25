(() => {
const C = window.CONFIG, SAVED = window.SAVED;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const peso = n => n == null ? '—' : '₱' + Math.round(n).toLocaleString('en-PH');
const margin = s => s.msrp > 0 && s.offer != null ? 1 - s.offer / s.msrp : null;
const pct = n => n == null ? '—' : (Math.round(n * 1000) / 10) + '%';
// A price cell -> whole pesos, as the sheet and the site show it. Blanks, 0, text and errors -> null.
const num = v => { const t = String(v ?? '').trim(); return /^\d+(\.\d+)?$/.test(t) && +t > 0 ? Math.round(t) : null; };
// Colour dots, picked from the colour name ("Nova 5 · Black" -> black)
const DOTS = { black: '#1c1c1f', onyx: '#1c1c1f', shadow: '#3b3b42', white: '#f1f1ef', ghost: '#e6e8ee', aqua: '#6ccfcb', lavender: '#b7a4dd', amethyst: '#9a74c9', magenta: '#d2448f',
  grey: '#8b8d93', gray: '#8b8d93', silver: '#c4c7cc', red: '#cf2f2f', orange: '#ea6a1f', yellow: '#f0c738', gold: '#c9a13b', green: '#3f9a58', matcha: '#a3bf78', sage: '#9caf88', blue: '#2f6fd0', purple: '#7a4fb5', pink: '#ec9fc0' };
const dotOf = colour => (colour.toLowerCase().match(/[a-z]+/g) || []).map(w => DOTS[w]).find(Boolean) || '#999999';

let models = [], skus = [];
const filter = { cat: null, newOnly: false, changedOnly: false, q: '', sort: '' }, sel = {};
let changes = {}, removed = [], loadedAt = null, liveOk = false, compared = false;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
let cart = store.get('ssq4cart', {});   // part no. -> quantity
const isDealer = () => !document.body.classList.contains('retail');
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2400); }

// ---------- data ----------
// The sheet and the saved copy give the same two lists: products, in display order, and items.
// An item whose product isn't on the list gets its own card under "Other".
const key = t => String(t ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
function build({ products, items }) {
  const byName = new Map(), ids = new Set(), seen = new Set();
  const addModel = (name, p = {}) => {
    let id = key(name).replace(/[^a-z0-9]+/g, '-');
    while (ids.has(id)) id += '-2';
    ids.add(id);
    const m = { id, name: name.trim(), cat: p.cat || 'Other', tag: p.tag || '', size: p.size || '', weight: p.weight || '', specs: p.specs || [] };
    byName.set(key(name), m);
    return m;
  };
  for (const p of products) if (key(p.name) && !byName.has(key(p.name))) addModel(p.name, p);
  skus = [];
  for (const r of items) {
    const pn = String(r.pn ?? '').trim();
    if (!pn || r.hidden || seen.has(pn)) continue;   // the first visible row for a part number wins
    seen.add(pn);
    const msrp = num(r.msrp), offer = num(r.offer);
    if (msrp == null || offer == null) continue;
    const name = r.product || String(r.code || pn).replace(/^SSERIES\s+\S+\s+/i, '');
    const m = byName.get(key(name)) || addModel(name), colour = r.colour || '';
    skus.push({ pn, model: m.id, colour, hex: dotOf(colour), ean: r.ean || '', code: r.code || '', isNew: !!r.isNew, std: num(r.std), srp: num(r.srp), msrp, offer });
  }
  const used = new Set(skus.map(s => s.model));
  models = [...byName.values()].filter(m => used.has(m.id));
}

function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

// Headings on the sheet's "Website feed" tab. That tab holds everything as text, because Google
// drops cells from a column that mixes numbers and text (part numbers can be either).
const FEED = { pn: 'Part no.', product: 'Product', colour: 'Colour', std: 'Standard PL', srp: 'PL SRP', msrp: 'Promo SRP', offer: 'Promo Offer', isNew: 'NEW', hidden: 'Hide', ean: 'EAN', code: 'Item code',
  name: 'Product name', cat: 'Category', tag: 'Tagline', size: 'Size', weight: 'Weight', specs: 'Specs' };
async function loadSheet() {
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(C.sheetId)}/gviz/tq?tqx=out:csv&headers=1&gid=${encodeURIComponent(C.feedTab)}&_=${Date.now()}`;
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
  let head, rows;
  try {
    const res = await fetch(url, { cache: 'no-store', signal: stop.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    [head = [], ...rows] = parseCSV(await res.text());
  } finally { clearTimeout(timer); }
  const missing = Object.values(FEED).filter(h => !head.includes(h));
  if (missing.length) throw new Error('Not the website feed, or not shared for viewing. Missing: ' + missing.join(', '));
  const col = Object.fromEntries(Object.entries(FEED).map(([k, h]) => [k, head.indexOf(h)]));
  const get = (r, k) => (r[col[k]] || '').trim(), yes = v => v.toUpperCase() === 'TRUE';
  const items = rows.map(r => ({ ...Object.fromEntries(['pn', 'product', 'colour', 'std', 'srp', 'msrp', 'offer', 'ean', 'code'].map(k => [k, get(r, k)])), isNew: yes(get(r, 'isNew')), hidden: yes(get(r, 'hidden')) })).filter(r => r.pn);
  const products = rows.map(r => ({ ...Object.fromEntries(['name', 'cat', 'tag', 'size', 'weight'].map(k => [k, get(r, k)])), specs: get(r, 'specs').split(/[\n|]/).map(x => x.trim()).filter(Boolean) })).filter(p => p.name);
  if (!items.some(r => r.hidden || num(r.offer) != null)) throw new Error('The sheet has no items');
  return { products, items };
}

// ---------- view ----------
const cats = () => [...new Set(models.map(m => m.cat))].sort((a, b) => (a === 'Other') - (b === 'Other'));   // product order, "Other" last
const skusOf = m => skus.filter(s => s.model === m.id);
const catOf = s => (models.find(m => m.id === s.model) || {}).cat;
const imgSrc = s => 'photos/' + encodeURIComponent(s.pn) + '.webp';
const saving = s => s.std != null && s.offer != null ? s.std - s.offer : null;
const discount = s => s.srp > 0 && s.msrp != null && s.msrp < s.srp ? 1 - s.msrp / s.srp : null;   // promo SRP vs regular SRP
const nameOf = s => { const m = models.find(x => x.id === s.model); return m ? m.name + (s.colour ? ' — ' + s.colour : '') : s.pn; };
// smaller value sorts first
const SORTS = {
  'offer-asc': s => s.offer ?? 1e12,
  'offer-desc': s => -(s.offer ?? 0),
  'margin-desc': s => -(margin(s) ?? -1),
  'save-desc': s => -(saving(s) ?? -1e12),
  'msrp-asc': s => s.msrp ?? 1e12,
  'msrp-desc': s => -(s.msrp ?? 0),
  'off-desc': s => -(discount(s) ?? -1)
};
const SORT_LABELS = {
  dealer: [['', 'Sort: catalogue order'], ['offer-asc', 'Promo offer: low to high'], ['offer-desc', 'Promo offer: high to low'], ['margin-desc', 'Highest dealer margin'], ['save-desc', 'Biggest saving vs standard PL']],
  retail: [['', 'Sort: catalogue order'], ['msrp-asc', 'Promo SRP: low to high'], ['msrp-desc', 'Promo SRP: high to low'], ['off-desc', 'Biggest discount vs PL SRP']]
};
function fillSort() {
  const opts = SORT_LABELS[isDealer() ? 'dealer' : 'retail'];
  if (!opts.some(([v]) => v === filter.sort)) filter.sort = '';
  $('sort').innerHTML = opts.map(([v, l]) => `<option value="${v}"${v === filter.sort ? ' selected' : ''}>${esc(l)}</option>`).join('');
}
// Search: the exact phrase wins ("nova 5p"). If nothing has it, match every word in any order,
// first on the item's own details ("white nova 5p"), then with its model and category ("white keyboard").
let found = null;   // matching part numbers, or null when the search box is empty
function runSearch() {
  const words = filter.q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) { found = null; return; }
  const own = s => [s.pn, s.ean, s.colour, s.code].join(' ').toLowerCase();
  const all = s => { const m = models.find(x => x.id === s.model); return `${m.name} ${m.tag} ${own(s)} ${m.cat}`.toLowerCase(); };
  const hits = (text, ws) => skus.filter(s => { const t = text(s); return ws.every(w => t.includes(w)); });
  found = new Set([[all, [words.join(' ')]], [own, words], [all, words]].map(a => hits(...a)).find(r => r.length)?.map(s => s.pn));
}
// Is this item in the current view? Used by both the page and the printout, so they always match.
const inView = (m, s) => (!filter.cat || m.cat === filter.cat) && (!filter.newOnly || s.isNew) && (!filter.changedOnly || !!changes[s.pn]) && (!found || found.has(s.pn));

function render() {
  runSearch();
  // Customer view must not mention dealer margin or the dealer offer.
  const d = isDealer(), top = f => { const v = skus.map(f).filter(x => x != null); return v.length ? Math.max(...v) : null; };
  const low = f => { const v = skus.map(f).filter(Boolean); return v.length ? peso(Math.min(...v)) : '—'; };
  const mx = d ? pct(top(margin)) : top(discount) == null ? '—' : Math.floor(top(discount) * 100) + '%';
  $('h1').textContent = skus.length ? `Promotion: ${skus.length} SKU${skus.length === 1 ? '' : 's'}` + (mx === '—' ? '' : ` at up to ${mx} ${d ? 'dealer margin' : 'off'}`) : 'Nothing on promotion right now';
  $('figs').innerHTML = [[skus.length, 'promo SKUs'], [models.length, 'models in ' + cats().length + ' categories']].concat(d
    ? [[mx, 'top dealer margin'], [low(s => s.offer), 'lowest promo offer']]
    : [[mx, 'top discount vs PL SRP'], [low(s => s.msrp), 'lowest promo SRP']])
    .map(([b, s]) => `<div class="fig1"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('');
  $('cats').innerHTML = cats().map(c => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${filter.cat === c}">${esc(c)} <small>${skus.filter(s => catOf(s) === c).length}</small></button>`).join('')
    + `<button type="button" class="chip" id="newChip" aria-pressed="${filter.newOnly}">New <small>${skus.filter(s => s.isNew).length}</small></button>`
    + (Object.keys(changes).length ? `<button type="button" class="chip chg" id="chgChip" aria-pressed="${filter.changedOnly}">Changed <small>${Object.keys(changes).length}</small></button>` : '');
  const sorter = SORTS[filter.sort] || null;
  const html = cats().filter(c => !filter.cat || filter.cat === c).map(c => {
    const groups = models.filter(m => m.cat === c).map(m => {
      const list = skusOf(m).filter(s => inView(m, s));
      if (sorter) list.sort((a, b) => sorter(a) - sorter(b));
      return { m, list };
    }).filter(g => g.list.length);
    if (sorter) groups.sort((a, b) => sorter(a.list[0]) - sorter(b.list[0]));
    const cards = groups.map(g => card(g.m, g.list));
    return cards.length ? `<section class="cat"><h2>${esc(c)} <span>${cards.length} model${cards.length > 1 ? 's' : ''}</span></h2>${cards.join('')}</section>` : '';
  }).join('');
  $('list').innerHTML = html;
  $('empty').textContent = skus.length ? 'No SKU matches this view.' : 'Nothing on promotion right now.';
  $('empty').style.display = html ? 'none' : 'block';
}

const dims = m => { const d = [['Size', m.size], ['Weight', m.weight]].filter(x => x[1]); return d.length ? `<dl class="dim">${d.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''; };
function card(m, list) {
  const cur = list.find(s => s.pn === sel[m.id]) || list[0];
  const sw = list.length > 1 ? `<div class="sw" role="group" aria-label="Colourway">${list.map(s => `<button type="button" data-m="${esc(m.id)}" data-pn="${esc(s.pn)}" aria-pressed="${s === cur}" title="${esc(s.colour || s.pn)}" aria-label="${esc(s.colour || s.pn)}" style="background:${s.hex}"></button>`).join('')}</div>` : '';
  const rows = list.map(s => `<tr class="${cart[s.pn] ? 'incart' : ''}"><td class="c1"><span class="dot" style="background:${s.hex}"></span>${esc(s.colour || '—')}${s.isNew ? '<span class="nb">NEW</span>' : ''}${chgBadge(s)}</td><td class="c2">${esc(s.pn)}</td><td class="ean" data-l="EAN">${esc(s.ean || '—')}</td><td class="code">${esc(s.code)}${s.ean ? `<span class="ean2">EAN ${esc(s.ean)}</span>` : ''}</td>
    <td class="dl" data-l="Standard PL">${peso(s.std)}</td><td data-l="PL SRP">${s.srp != null && s.srp !== s.msrp ? `<span class="was">${peso(s.srp)}</span>` : peso(s.srp)}</td><td class="msrp" data-l="Promo SRP">${peso(s.msrp)}</td><td class="dl offer" data-l="Promo Offer">${peso(s.offer)}</td><td class="dl pct" data-l="Promo %">${pct(margin(s))}</td><td class="dl save" data-l="Saving vs PL">${saving(s) > 0 ? peso(saving(s)) : '—'}</td>
    <td class="rowact"><span class="qty"><button type="button" data-q="-1" data-pn="${esc(s.pn)}" aria-label="One less ${esc(s.colour || s.pn)}">−</button><input type="number" min="0" inputmode="numeric" value="${cart[s.pn] || 0}" data-qi="${esc(s.pn)}" aria-label="Quantity, ${esc(s.colour || s.pn)}"><button type="button" data-q="1" data-pn="${esc(s.pn)}" aria-label="One more ${esc(s.colour || s.pn)}">+</button></span><button type="button" class="btn sm dl" data-mc="${esc(s.pn)}">Margin</button></td></tr>`).join('');
  return `<article class="card"><div class="top"><div class="plate">${cur.isNew ? '<span class="newb">NEW</span>' : ''}<div class="ph"><img id="img-${esc(m.id)}" src="${esc(imgSrc(cur))}" alt="${esc(nameOf(cur))}" loading="lazy" decoding="async"></div>${sw}<div class="cap" id="cap-${esc(m.id)}">${esc(cur.colour)}</div></div>
  <div class="info"><h3>${esc(m.name)}</h3>${m.tag ? `<span class="tagl">${esc(m.tag)}</span>` : ''}${dims(m)}${m.specs.length ? `<button type="button" class="more" data-act="specs" aria-expanded="false">Show specs</button><ul>${m.specs.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}</div></div>
  <div class="tbl"><table class="stack"><thead><tr><th>Colour</th><th>Part no.</th><th class="ean">EAN</th><th>Item code</th><th class="dl">Standard PL</th><th>PL SRP</th><th>Promo SRP</th><th class="dl">Promo Offer</th><th class="dl">Promo %</th><th class="dl">Saving vs PL</th><th>Order</th></tr></thead><tbody>${rows}</tbody></table></div></article>`;
}

// photo missing -> placeholder
document.addEventListener('error', e => { const im = e.target; if (im.tagName === 'IMG' && im.closest('.ph') && !im.dataset.f) { im.dataset.f = 1; im.replaceWith(Object.assign(document.createElement('div'), { className: 'noimg', textContent: 'No photo yet' })); } }, true);

document.addEventListener('click', e => {
  const c = e.target.closest('.chip[data-cat]'); if (c) { filter.cat = filter.cat === c.dataset.cat ? null : c.dataset.cat; render(); return; }
  if (e.target.closest('#newChip')) { filter.newOnly = !filter.newOnly; render(); return; }
  if (e.target.closest('#chgChip')) { filter.changedOnly = !filter.changedOnly; render(); return; }
  const sw = e.target.closest('.sw button');
  if (sw) {
    sel[sw.dataset.m] = sw.dataset.pn; const s = skus.find(x => x.pn === sw.dataset.pn), im = $('img-' + sw.dataset.m);
    if (im && s) { im.src = imgSrc(s); im.alt = nameOf(s); }
    $('cap-' + sw.dataset.m).textContent = s ? s.colour : '';
    for (const o of sw.parentNode.children) o.setAttribute('aria-pressed', o === sw);
    return;
  }
  const a = e.target.closest('[data-act=specs]');
  if (a) { const o = a.closest('.card').classList.toggle('open'); a.setAttribute('aria-expanded', o); a.textContent = o ? 'Hide specs' : 'Show specs'; }
});
let qT = 0; $('q').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { filter.q = e.target.value.trim(); render(); }, 150); });
const dealer = $('dealer');
const setD = () => { document.body.classList.toggle('retail', !dealer.checked); fillSort(); try { localStorage.setItem('ssq4dealer', dealer.checked ? '1' : '0'); } catch (e) {} };
try { if (localStorage.getItem('ssq4dealer') === '0') dealer.checked = false; } catch (e) {}
dealer.addEventListener('change', setD); setD();
$('src').textContent = C.source;

// ---------- order builder ----------
function setQty(pn, q) {
  q = Math.max(0, Math.min(9999, Math.round(Number(q) || 0)));
  if (q) cart[pn] = q; else delete cart[pn];
  store.set('ssq4cart', cart);
  document.querySelectorAll(`[data-qi="${CSS.escape(pn)}"]`).forEach(i => { i.value = q; i.closest('tr').classList.toggle('incart', !!q); });
  updateCart();
}
function cartLines() {
  return Object.entries(cart).map(([pn, qty]) => ({ s: skus.find(x => x.pn === pn), pn, qty }));
}
function cartTotals() {
  const t = { units: 0, offer: 0, std: 0, msrp: 0, missing: 0 };
  for (const { s, qty } of cartLines()) {
    if (!s) { t.missing++; continue; }
    t.units += qty; t.offer += qty * (s.offer || 0); t.std += qty * (s.std || s.offer || 0); t.msrp += qty * (s.msrp || 0);
  }
  return t;
}
function updateCart() {
  const t = cartTotals(), on = t.units > 0;
  $('cartbar').classList.toggle('on', on); document.body.classList.toggle('hascart', on);
  $('cbTotal').textContent = peso(isDealer() ? t.offer : t.msrp);
  $('cbInfo').textContent = `${t.units} unit${t.units === 1 ? '' : 's'} · ${isDealer() ? 'at promo offer' : 'at promo SRP'}`;
  if ($('dCart').open) renderCart();
}
function renderCart() {
  const t = cartTotals(), d = isDealer();
  const k = d
    ? [['Units', t.units], ['Total at promo offer', peso(t.offer)], ['Saving vs standard PL', peso(t.std - t.offer), 'good'], ['Value at promo SRP', peso(t.msrp)], ['Gross profit at promo SRP', `${peso(t.msrp - t.offer)} · ${t.msrp ? pct(1 - t.offer / t.msrp) : '—'}`, 'good']]
    : [['Units', t.units], ['Total at promo SRP', peso(t.msrp)]];
  $('cartKpis').innerHTML = k.map(([a, b, c]) => `<div class="kpi ${c || ''}"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('');
  const lines = cartLines();
  $('cartLines').innerHTML = lines.length
    ? `<thead><tr><th>Item</th><th>Qty</th><th>${d ? 'Promo offer' : 'Promo SRP'}</th><th>Line total</th></tr></thead><tbody>` + lines.map(({ s, pn, qty }) => s
      ? `<tr><td>${esc(nameOf(s))}<br><small class="ref">${esc(pn)}</small></td><td><span class="qty"><button type="button" data-q="-1" data-pn="${esc(pn)}" aria-label="One less">−</button><input type="number" min="0" inputmode="numeric" value="${qty}" data-qi="${esc(pn)}" aria-label="Quantity"><button type="button" data-q="1" data-pn="${esc(pn)}" aria-label="One more">+</button></span></td><td>${peso(d ? s.offer : s.msrp)}</td><td>${peso(qty * (d ? s.offer : s.msrp))}</td></tr>`
      : `<tr><td colspan="3">Part ${esc(pn)} is no longer on the promotion</td><td><button type="button" class="btn sm" data-rm="${esc(pn)}">Remove</button></td></tr>`).join('')
      + `<tr class="tot"><td>Total</td><td>${t.units}</td><td></td><td>${peso(d ? t.offer : t.msrp)}</td></tr></tbody>`
    : '<tbody><tr><td>No items yet. Use + on any product to add it.</td></tr></tbody>';
}
function quoteText() {
  const d = isDealer(), t = cartTotals(), note = $('cartNote').value.trim();
  const head = `SteelSeries promo ${d ? 'order' : 'quote'} · ${new Date().toLocaleDateString('en-PH', { dateStyle: 'medium' })}` + (note ? `\n${note}` : '');
  const body = cartLines().filter(l => l.s).map(({ s, qty }) => { const p = d ? s.offer : s.msrp; return `${qty} × ${nameOf(s)} (${s.pn}) @ ${peso(p)} = ${peso(qty * p)}`; }).join('\n');
  const foot = `Total: ${t.units} unit${t.units === 1 ? '' : 's'}, ${peso(d ? t.offer : t.msrp)}` + (d ? `\nSaving vs standard PL: ${peso(t.std - t.offer)}` : '');
  return `${head}\n\n${body}\n\n${foot}`;
}
async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); toast('Copied. Paste it into Messenger, Viber or email.'); }
  catch (e) { const ta = Object.assign(document.createElement('textarea'), { value: txt }); document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('Copied.'); }
}
$('openCart').addEventListener('click', () => { renderCart(); $('dCart').showModal(); });
$('cartCopy').addEventListener('click', () => copyText(quoteText()));
$('cartShare').addEventListener('click', async () => {
  if (navigator.share) { try { await navigator.share({ title: 'SteelSeries order', text: quoteText() }); } catch (e) {} }
  else copyText(quoteText());
});
$('cartCsv').addEventListener('click', () => {
  const d = isDealer(), q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Part no.', 'EAN', 'Item', 'Item code', 'Qty', d ? 'Promo offer' : 'Promo SRP', 'Line total'].concat(d ? ['Standard PL', 'Promo SRP'] : []);
  const rows = cartLines().filter(l => l.s).map(({ s, qty }) => { const p = d ? s.offer : s.msrp; return [s.pn, s.ean, nameOf(s), s.code, qty, p, qty * p].concat(d ? [s.std, s.msrp] : []); });
  const csv = '\ufeff' + [head, ...rows].map(r => r.map(q).join(',')).join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: `steelseries-${d ? 'order' : 'quote'}-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a); a.click(); a.remove();
});
$('cartClear').addEventListener('click', () => { if (confirm('Clear every item from this order?')) { Object.keys(cart).forEach(pn => setQty(pn, 0)); renderCart(); } });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-q]'); if (b) { setQty(b.dataset.pn, (cart[b.dataset.pn] || 0) + Number(b.dataset.q)); return; }
  const r = e.target.closest('[data-rm]'); if (r) { setQty(r.dataset.rm, 0); renderCart(); return; }
  const m = e.target.closest('[data-mc]'); if (m) { openMc(m.dataset.mc); return; }
  const c = e.target.closest('[data-close]'); if (c) c.closest('dialog').close();
});
document.addEventListener('change', e => { const i = e.target.closest('[data-qi]'); if (i) setQty(i.dataset.qi, i.value); });
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

// ---------- margin checker ----------
const mcNum = id => { const v = parseFloat($(id).value); return Number.isFinite(v) ? v : null; };
function openMc(pn) {
  $('mcSku').innerHTML = cats().map(c => `<optgroup label="${esc(c)}">` + models.filter(m => m.cat === c).flatMap(m => skusOf(m)).map(s => `<option value="${esc(s.pn)}">${esc(nameOf(s))} · ${esc(s.pn)}</option>`).join('') + '</optgroup>').join('');
  if (pn && skus.some(s => s.pn === pn)) $('mcSku').value = pn;
  mcPick(); $('dMc').showModal();
}
function mcPick() {
  const s = skus.find(x => x.pn === $('mcSku').value); if (!s) return;
  $('mcCost').value = s.offer ?? ''; $('mcPrice').value = s.msrp ?? '';
  $('mcRef').textContent = `Standard PL ${peso(s.std)} · PL SRP ${peso(s.srp)} · Promo SRP ${peso(s.msrp)} · Promo offer ${peso(s.offer)}`;
  mcCalc();
}
function mcCalc() {
  const s = skus.find(x => x.pn === $('mcSku').value); if (!s) return;
  const price = mcNum('mcPrice'), cost = mcNum('mcCost'), qty = Math.max(1, Math.round(mcNum('mcQty') || 1)), tgt = mcNum('mcTarget');
  const k = [], flags = [];
  if (price != null && cost != null && price > 0) {
    const pr = price - cost, mg = pr / price, mu = cost > 0 ? pr / cost : null;
    k.push(['Profit per unit', peso(pr), pr >= 0 ? 'good' : 'bad'], ['Margin', pct(mg), mg >= 0 ? 'good' : 'bad'], ['Markup on cost', pct(mu)], [`Profit on ${qty}`, peso(pr * qty), pr >= 0 ? 'good' : 'bad']);
    if (pr < 0) flags.push(['bad', `Selling at a loss of ${peso(-pr)} per unit.`]);
    if (s.msrp && price < s.msrp) flags.push(['warn', `${peso(s.msrp - price)} below the promo SRP of ${peso(s.msrp)}. Check SteelSeries pricing rules before quoting this price.`]);
    else if (s.msrp && price >= s.msrp) flags.push(['ok', price === s.msrp ? 'At the promo SRP.' : `${peso(price - s.msrp)} above the promo SRP.`]);
  }
  if (tgt != null && cost != null && tgt >= 0 && tgt < 100) {
    const need = Math.ceil(cost / (1 - tgt / 100));
    k.push([`Price for ${tgt}% margin`, peso(need)]);
    if (s.msrp && need < s.msrp) flags.push(['ok', `A ${tgt}% margin is possible while staying at or above the promo SRP (sell at ${peso(s.msrp)} for ${pct(1 - cost / s.msrp)}).`]);
  }
  $('mcKpis').innerHTML = k.map(([a, b, c]) => `<div class="kpi ${c || ''}"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('');
  $('mcFlags').innerHTML = flags.map(([c, t]) => `<div class="flag ${c}">${esc(t)}</div>`).join('');
  if (cost != null) {
    const pts = [['Promo SRP', s.msrp], ['PL SRP', s.srp], ...[10, 15, 20, 25, 30].map(p => [`${p}% margin`, Math.ceil(cost / (1 - p / 100))])].filter(p => p[1]).sort((a, b) => a[1] - b[1]);
    $('mcLadder').innerHTML = '<thead><tr><th>Price point</th><th>Price</th><th>Profit / unit</th><th>Margin</th></tr></thead><tbody>'
      + pts.map(([l, p]) => `<tr class="${p === price ? 'hit' : ''}"><td>${esc(l)}</td><td>${peso(p)}</td><td>${peso(p - cost)}</td><td>${pct((p - cost) / p)}</td></tr>`).join('') + '</tbody>';
  } else $('mcLadder').innerHTML = '';
}
$('openMc').addEventListener('click', () => openMc());
$('mcSku').addEventListener('change', mcPick);
['mcPrice', 'mcCost', 'mcQty', 'mcTarget'].forEach(id => $(id).addEventListener('input', mcCalc));
$('sort').addEventListener('change', e => { filter.sort = e.target.value; render(); });
dealer.addEventListener('change', updateCart);

// ---------- price-change alert ----------
// Each device remembers the prices it last saw. When the prices differ on a later visit, it says what changed.
const FIELDS = [['offer', 'Promo offer', true], ['msrp', 'Promo SRP', false], ['std', 'Standard PL', true], ['srp', 'PL SRP', false]];
const snapOf = () => ({ at: new Date().toISOString(), prices: Object.fromEntries(skus.map(s => [s.pn, FIELDS.map(([f]) => s[f] ?? null)])), names: Object.fromEntries(skus.map(s => [s.pn, nameOf(s)])) });
function diffPrices(prev) {
  changes = {}; removed = [];
  for (const s of skus) {
    const old = prev.prices[s.pn];
    if (!old) { changes[s.pn] = { added: true, f: [] }; continue; }
    const f = FIELDS.map(([k, label, dl], i) => ({ k, label, dl, was: old[i], now: s[k] ?? null })).filter(x => x.was !== x.now && (x.was != null || x.now != null));
    if (f.length) changes[s.pn] = { added: false, f };
  }
  for (const pn of Object.keys(prev.prices)) if (!skus.some(s => s.pn === pn)) removed.push({ pn, name: prev.names?.[pn] || pn });
}
const seenFields = c => c.f.filter(x => isDealer() || !x.dl);
function arrow(x) { if (x.was == null || x.now == null) return ''; const d = x.now - x.was; return `<span class="${d < 0 ? 'dn' : 'up'}">${d < 0 ? '▼' : '▲'} ${peso(Math.abs(d))}</span>`; }
function chgBadge(s) {
  const c = changes[s.pn]; if (!c) return '';
  if (c.added) return '<span class="cb">NEW TO PROMO</span>';
  const f = seenFields(c); if (!f.length) return '';
  return f.map(x => `<span class="cb" title="${esc(x.label)} was ${esc(peso(x.was))}">${esc(x.label)} ${arrow(x)}</span>`).join('');
}
function renderAlert(prevAt) {
  const el = $('alert'), list = Object.entries(changes).map(([pn, c]) => ({ s: skus.find(x => x.pn === pn), c })).filter(({ c }) => c.added || seenFields(c).length);
  if (!list.length && !removed.length) { el.hidden = true; return; }
  const since = new Date(prevAt).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
  const items = list.map(({ s, c }) => `<li><b>${esc(nameOf(s))}</b> <small>${esc(s.pn)}</small>: ${c.added ? 'added to the promotion' : seenFields(c).map(x => `${esc(x.label)} ${esc(peso(x.was))} → ${esc(peso(x.now))} ${arrow(x)}`).join('; ')}</li>`)
    .concat(removed.map(r => `<li><b>${esc(r.name)}</b> <small>${esc(r.pn)}</small>: no longer on the promotion</li>`));
  el.innerHTML = `<div class="alhead"><h2>${items.length} price update${items.length === 1 ? '' : 's'} since your last visit</h2><span>Last seen ${esc(since)}</span></div><ul>${items.join('')}</ul>
    <div class="dlgact"><button type="button" class="btn" id="alShow">Show only changed items</button><button type="button" class="btn pri" id="alSeen">Got it, mark as seen</button></div>`;
  el.hidden = false;
}
function checkChanges() {
  compared = true;
  const prev = store.get('ssq4seen', null);
  if (!prev || !prev.prices) { store.set('ssq4seen', snapOf()); return; }   // first visit: remember, nothing to compare
  diffPrices(prev);
  if (!Object.keys(changes).length && !removed.length) store.set('ssq4seen', snapOf());
  render(); renderAlert(prev.at);
}
document.addEventListener('click', e => {
  if (e.target.closest('#alSeen')) { store.set('ssq4seen', snapOf()); changes = {}; removed = []; filter.changedOnly = false; $('alert').hidden = true; render(); toast('Prices marked as seen.'); }
  if (e.target.closest('#alShow')) { filter.changedOnly = true; filter.cat = null; render(); $('list').scrollIntoView({ behavior: 'smooth' }); }
});
dealer.addEventListener('change', () => { render(); if (compared) renderAlert((store.get('ssq4seen', {}) || {}).at); });

// ---------- printable pricelist ----------
function buildPrint() {
  const d = isDealer();
  const cols = ['Part no.', 'EAN', 'Product', 'Colour'].concat(d ? ['Standard PL'] : [], ['PL SRP', 'Promo SRP'], d ? ['Promo Offer', 'Promo %'] : []);
  let n = 0;
  const body = cats().map(c => {
    const rows = models.filter(m => m.cat === c).flatMap(m => skusOf(m).filter(s => inView(m, s)).map(s => {
      n++;
      const cells = [s.pn, s.ean || '—', m.name + (s.isNew ? ' (NEW)' : ''), s.colour || '—'].concat(d ? [peso(s.std)] : [], [peso(s.srp), peso(s.msrp)], d ? [peso(s.offer), pct(margin(s))] : []);
      return `<tr class="${changes[s.pn] ? 'pchg' : ''}">${cells.map((v, i) => `<td class="${i > 3 ? 'n' : ''}">${esc(v)}</td>`).join('')}</tr>`;
    }));
    return rows.length ? `<tr class="pcat"><th colspan="${cols.length}">${esc(c)}</th></tr>${rows.join('')}` : '';
  }).join('');
  const asOf = liveOk ? loadedAt.toLocaleString('en-PH', { dateStyle: 'long', timeStyle: 'short' }) : SAVED.asOf;
  const narrowed = filter.cat || filter.newOnly || filter.changedOnly || filter.q;
  $('printSheet').innerHTML = `<header><div><h1>SteelSeries ${d ? 'dealer pricelist' : 'price list'}</h1>
    <p>${n} item${n === 1 ? '' : 's'}${narrowed ? ' (filtered view)' : ''} · Prices in Philippine pesos · Prices as of ${esc(asOf)}</p></div></header>
    <table><thead><tr>${cols.map((c, i) => `<th class="${i > 3 ? 'n' : ''}">${esc(c)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>
    <p class="pfoot">${d ? 'Promo Offer is the dealer price during the promotion; Promo % is the dealer margin on the promo SRP. ' : ''}${Object.keys(changes).length ? 'Shaded rows changed since your last visit. ' : ''}Prices subject to change; confirm before ordering.${d ? ` Source: ${esc(C.source)}.` : ''}</p>`;
}
$('printBtn').addEventListener('click', () => { buildPrint(); window.print(); });
window.addEventListener('beforeprint', buildPrint);

// ---------- start ----------
// Show the saved copy at once, then the live prices. After that, check the sheet again when
// someone comes back to the page, and every few minutes while it stays open.
let shown = '', tried = 0, busy = false;
async function refresh() {
  if (busy) return;
  busy = true;
  try {
    const data = await loadSheet(), text = JSON.stringify(data);
    liveOk = true; loadedAt = new Date();
    if (text !== shown) { shown = text; build(data); render(); updateCart(); checkChanges(); }
    $('note').textContent = 'Live prices, checked ' + loadedAt.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) + '.';
  } catch (err) {
    console.warn('Live prices not loaded:', err);
    if (!liveOk) $('note').textContent = `Showing saved prices from ${SAVED.asOf}. The live prices could not be loaded.`;
  }
  busy = false; tried = Date.now();
  document.body.classList.remove('loading');
}
build(SAVED); render(); updateCart();
if (!C.sheetId) { $('note').textContent = `Prices as of ${SAVED.asOf}.`; checkChanges(); }
else {
  document.body.classList.add('loading');
  refresh();
  const again = ms => { if (tried && document.visibilityState === 'visible' && Date.now() - tried > ms) refresh(); };
  document.addEventListener('visibilitychange', () => again(15e3));
  window.addEventListener('focus', () => again(15e3));
  setInterval(() => again(5 * 60e3), 60e3);
}
})();
