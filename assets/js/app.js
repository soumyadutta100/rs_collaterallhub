'use strict';
/* RS Collateral Hub front end. All data comes from api/*.php (JSON). Routes use plain hashes:
   #home  #product-<slug>  #clients  #upload  #outreach */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const S = {ppt:null, products:[], q:'', client:null, sub:'bro', ut:'ver', cur:null, out:null};
const today = () => new Date().toLocaleDateString('en-CA');
const fdate = s => { const d = new Date(String(s).slice(0,10) + 'T00:00:00'); return d.getDate() + ' ' + d.toLocaleString('en-GB',{month:'short'}) + ' ' + d.getFullYear(); };
const ext = n => String(n || '').split('.').pop().toLowerCase();
const bump = v => v.replace(/(\d+)\.(\d+)/, (m,a,b) => a + '.' + (+b + 1));

async function api(url, fd) {
  const r = await fetch('api/' + url, fd ? {method:'POST', headers:{'X-Requested-With':'fetch'}, body:fd} : undefined);
  let j; try { j = await r.json(); } catch { j = {ok:false, error:'Unexpected server response. Is the database imported?'}; }
  if (!j.ok) throw new Error(j.error || 'Request failed');
  return j;
}
const toast = m => { const t = $('#toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', 2800); };
const openM = (h, wide) => { const m = $('#modal'); m.className = 'modal' + (wide ? ' wide' : ''); m.innerHTML = h; $('#ov').classList.add('on'); const i = m.querySelector('input:not([type=hidden]),select'); i && i.focus(); };
const closeM = () => $('#ov').classList.remove('on');

/* ---- small HTML builders ---- */
const H = (n, v) => `<input type="hidden" name="${n}" value="${esc(v)}">`;
const F = (l, n, t = 'text', x = '') => `<label>${l}<input name="${n}" type="${t}" ${x}></label>`;
const SEL = (l, n, o) => `<label>${l}<select name="${n}">${o.map(([v,t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>`;
const FILE = (req = true) => F('File (PDF, PPT or PPTX)' + (req ? '' : ' (optional)'), 'file', 'file', 'accept=".pdf,.ppt,.pptx" ' + (req ? 'required' : ''));
const FORM = (api, action, body, ok, extra = '') => `<form data-api="${api}" ${extra}>${H('action', action)}${body}<div class="acts" style="margin-top:20px"><button class="btn pri" type="submit">${ok}</button><button class="btn" type="button" data-close>Cancel</button></div></form>`;
const modalForm = (title, html) => openM(`<p class="eyebrow">RS Collateral Hub</p><h3>${title}</h3>${html}`);
const ver = d => `<button class="pill v" data-hist="${d.document_id}" title="Version history">${esc(d.version)}</button>`;
const acts = d => `<button class="btn sm" data-prev="${d.version_id}" data-t="${esc(d.title)}" data-x="${ext(d.original_name)}">Preview</button><button class="btn sm pri" data-dl="${d.version_id}">Download</button>`;

/* ---- shared modals ---- */
async function history(id) {
  const {document: d, versions} = await api('documents.php?id=' + id);
  openM(`<div class="mh"><div><p class="eyebrow">RS Collateral Hub / Document repository</p><h1 style="font-size:44px">Version history</h1><p class="sub" style="font-size:18px;margin-bottom:18px">${esc(d.title)}</p></div><div><button class="btn" data-close>Close ×</button></div></div>
  <div class="panel"><div style="display:flex;justify-content:space-between"><b>Published versions</b><span class="mut">Newest first</span></div><div class="stack" style="margin-top:14px">` +
  versions.map(v => `<div class="row"><div class="grow"><span class="pill v" style="cursor:default">${esc(v.version)}</span> ${v.is_current ? '<b style="color:var(--blue)">Current</b>' : ''}<div>Uploaded <b>${fdate(v.uploaded_at)}</b> by <b>${esc(v.uploaded_by)}</b></div><div class="mut">${esc(v.note)}</div></div><div class="acts"><button class="btn sm" data-prev="${v.id}" data-t="${esc(d.title + ' ' + v.version)}" data-x="${ext(v.original_name)}">Preview</button><button class="btn sm ${v.is_current ? 'pri' : ''}" data-dl="${v.id}">Download</button></div></div>`).join('') +
  `</div></div>` + FORM('documents.php', 'upload_version', H('document_id', id) + FILE() + F('Version note', 'note', 'text', 'maxlength="500" placeholder="What changed?"'), 'Upload new version (becomes ' + bump(versions[0].version) + ')', `data-reopen="hist:${id}"`));
}
function preview(v, t, x) {
  openM(`<div class="mh"><h3>${esc(t)}</h3><button class="btn" data-close>Close ×</button></div>` + (x === 'pdf'
    ? `<iframe class="pv" src="api/file.php?v=${v}" title="${esc(t)}"></iframe>`
    : `<div class="sheet">Browser preview isn't available for .${esc(x)} files. <a href="api/file.php?v=${v}&dl=1">Download the file</a> to open it.</div>`), true);
}
function details(id) {
  const c = S.cur.cs.find(x => x.component_id == id);
  openM(`<div class="mh"><div><p class="eyebrow">Component</p><h3>${esc(c.name)}</h3><p class="sub">${esc(c.category)} · ${c.page_format} · ${esc(c.version)}</p></div><button class="btn" data-close>Close ×</button></div>
  <b>Subcomponents</b><div class="stack" style="margin:10px 0 18px">${c.subs.length ? c.subs.map(s => `<div class="row"><span class="grow">${esc(s.name)}</span>${ver(s)}${acts(s)}</div>`).join('') : '<p class="sub" style="margin:0">No subcomponents yet. Add one to split this brochure into smaller sellable pieces.</p>'}</div>
  <div class="acts"><button class="btn soft" data-addsub="${id}">+ Subcomponent</button><button class="btn" data-rename="${id}">Rename</button><button class="btn" data-hist="${c.document_id}">Version history</button></div>`);
}

/* ---- views ---- */
const grid = l => l.length ? l.map(p => `<div class="pc"><div class="top"><span class="orb" style="background:var(--${p.orb})"></span><div><div class="k">Product / ${String(p.sort_order).padStart(2,'0')}</div><h3 class="pn">${esc(p.name)}</h3></div></div>
  <div class="in"><div>${p.components} components</div><div class="l"><b class="mut" style="font-weight:500">Master brochure</b>${ver(p)}<a class="btn sm" style="margin-left:auto" href="#product-${p.slug}">Open →</a></div></div></div>`).join('') : '<p class="sub">No products match that search.</p>';
const filtered = () => S.products.filter(p => p.name.toLowerCase().includes(S.q.toLowerCase()));

const home = () => `<p class="eyebrow">RS Software / Sales enablement</p><h1>Product catalog</h1><p class="sub">Find the latest brochures and components for every RS Software product.</p>
  <div class="panel"><div class="row big"><span class="fi dark">PPTX</span><div class="grow"><h3 style="display:inline">Company Final PPT</h3> ${ver(S.ppt)}<div class="mut">${esc(S.ppt.original_name)}</div></div><div class="acts"><button class="btn pri" data-dl="${S.ppt.version_id}">Download PPT</button><button class="btn" data-updppt>Update PPT</button></div></div></div>
  <div class="sech"><h2>Products</h2><span class="pill" id="pcount">${filtered().length} products</span><a class="sp" href="#clients">Client Folders →</a></div><div class="grid" id="pgrid">${grid(filtered())}</div>`;

async function product(slug) {
  const {product: p, master, components: cs} = await api('catalog.php?product=' + encodeURIComponent(slug));
  S.cur = {p, cs};
  return `<div class="tabs">${S.products.map(x => `<a class="${x.slug === slug ? 'on' : ''}" href="#product-${x.slug}">${esc(x.name)}</a>`).join('')}</div>
  <div class="panel"><div class="hero"><span class="orb big" style="background:var(--${p.orb})"></span><div><div class="eyebrow" style="margin:0"><a href="#home">Catalog</a> / Product collateral</div><h1 style="margin:4px 0">${esc(p.name)}</h1><p class="sub" style="margin:0">Browse the master brochure and the individual PDFs in this product.</p></div></div></div>
  <div class="row big" style="margin:24px 0"><span class="fi">PDF</span><div class="grow"><h3>Master Brochure</h3><span class="mut">Published version</span> <button class="pill v" data-hist="${master.document_id}">${esc(master.version)} • Current</button></div><div class="acts">${acts(master)}</div></div>
  <div class="panel"><div class="sech" style="margin-top:4px"><h2>Component Brochures</h2><span class="pill">${cs.length} components</span><button class="btn pri sp" data-addcomp="${p.id}">+ Add Component</button></div>
  <div class="cg">${cs.map(c => `<div class="cc"><div class="h"><div style="display:flex;gap:8px;align-items:center"><h3 class="grow" style="font-size:19px">${esc(c.name)}</h3><span class="pill">${c.page_format}</span></div><div class="mut" style="margin:8px 0">${esc(c.category)} ${ver(c)}</div>${c.subs.length ? `<div class="mut" style="font-size:13px">${c.subs.length} subcomponent${c.subs.length > 1 ? 's' : ''}</div>` : ''}</div>
  <div class="f">${acts(c)}<button class="btn sm" data-details="${c.component_id}">Details</button><button class="btn sm soft" data-addsub="${c.component_id}">+ Subcomponent</button></div></div>`).join('') || '<p class="sub">No components yet.</p>'}</div></div>`;
}

async function clients() {
  const {clients: cl} = await api('clients.php');
  if (!cl.some(c => c.id == S.client)) S.client = cl[0]?.id ?? null;
  const d = S.client ? await api('clients.php?id=' + S.client) : null;
  const items = d ? d.items : [], bro = items.filter(i => i.item_type === 'brochure'), pres = items.filter(i => i.item_type === 'presentation');
  return `<p class="eyebrow">Open internal repository / Client visits</p><div class="sech" style="margin:0 0 6px"><h1 style="margin:0">Client folders</h1><div class="acts sp"><button class="btn" data-pick>+ Pick Existing Brochure</button><button class="btn pri" data-custom>+ Upload Custom Doc</button></div></div><p class="sub">Browse visit materials, custom files, and linked catalog brochures.</p>
  <div class="cl"><div class="panel side"><div class="k" style="color:var(--blue);padding:8px 16px 0">Client folders</div><button class="new" data-newclient>+ New Client</button>${cl.map(c => `<button class="${c.id == S.client ? 'on' : ''}" data-client="${c.id}">${esc(c.name)}</button>`).join('')}</div>
  <div>${d ? `<div class="sech" style="margin-top:0"><h2 style="font-size:30px">${esc(d.client.name)}</h2><span class="k sp">Date-wise timeline · Newest first</span></div><h3 style="margin-bottom:14px">Brochures (Date-Wise)</h3><div class="stack">` +
  (bro.map(b => `<div class="row"><div style="min-width:130px"><div class="dt">${fdate(b.visit_date)}</div>${b.linked && b.product_slug ? `<a href="#product-${b.product_slug}">Open in catalog</a>` : '<span class="mut">Client file</span>'}</div><span class="pill">${ext(b.original_name).toUpperCase()}</span><span class="grow">${esc(b.title)}</span>${b.linked ? '<span class="pill ok">Linked</span>' : '<span class="pill c">Custom</span>'}${ver(b)}<div class="acts">${acts(b)}</div></div>`).join('') || '<p class="sub">No brochures yet. Pick an existing one or upload a custom doc.</p>') +
  `</div><div class="sech"><div><h3>Presentations (Date-Wise)</h3><span class="mut">Decks already shared with this client.</span></div><button class="btn pri sp" data-addpres>+ Add Presentation</button></div><div class="stack">` +
  (pres.map(b => `<div class="row"><span class="dt">${fdate(b.visit_date)}</span><span class="fi">${ext(b.original_name).toUpperCase()}</span><span class="grow">${esc(b.title)}</span><span class="pill ${b.status === 'Presented' ? 'ok' : 'c'}">${esc(b.status)}</span>${ver(b)}<div class="acts">${acts(b)}</div></div>`).join('') || '<p class="sub">No presentations yet.</p>') + '</div>' : '<p class="sub">Create your first client folder with + New Client.</p>'}</div></div>`;
}

async function upload(h) {
  const head = `<p class="eyebrow">Open internal repository / Collateral operations</p><h1>Upload &amp; Outreach Log</h1><p class="sub">Publish brochures, add client visit documents, and browse outreach activity.</p>
  <div class="tabs" style="margin:0 0 16px"><a class="${h === 'upload' ? 'on' : ''}" href="#upload">Upload &amp; Version</a><a class="${h === 'outreach' ? 'on' : ''}" href="#outreach">Outreach Log</a></div>`;
  if (h === 'outreach') {
    const o = S.out = await api('outreach.php');
    return head + `<div class="sech" style="margin-top:0"><h2>Outreach activity</h2><button class="btn pri sp" data-addlog>+ Log outreach</button></div><div class="scroll"><table><thead><tr><th>Person</th><th>Client</th><th>Product / Component</th><th>Visit date</th><th>Status</th><th>Notes</th></tr></thead><tbody>` +
      (o.logs.map(l => `<tr><td>${esc(l.person_name)}</td><td><a href="#clients" data-oc="${l.client_id}">${esc(l.client_name)}</a></td><td>${esc(l.product_name || '')}${l.component_name ? ' · ' + esc(l.component_name) : ''}</td><td>${fdate(l.visit_date)}</td><td><span class="pill ${{Visited:'ok','Follow-up':'c',Closed:'v'}[l.status] || ''}" style="cursor:default">${esc(l.status)}</span></td><td class="mut">${esc(l.notes)}</td></tr>`).join('') || '<tr><td colspan="6" class="mut">No outreach logged yet.</td></tr>') + '</tbody></table></div>';
  }
  const [{docs}, {clients: cl}] = await Promise.all([api('catalog.php?docs=1'), api('clients.php')]);
  const note = F('Version note', 'note', 'text', 'maxlength="500" placeholder="Add a release note"'), clOpts = cl.map(c => [c.id, c.name]);
  const subs = [['bro','Brochures & visit PDFs'], ['ppt','Company Final PPT'], ['pres','Client Presentation']];
  let body;
  if (S.sub === 'bro') {
    const chips = [['new','Master/Component Brochure'], ['ver','New Version'], ['visit','Client Visit Doc']].map(([k,l]) => `<button type="button" class="btn ${S.ut === k ? 'on' : ''}" data-ut="${k}">${S.ut === k ? '✓ ' : ''}${l}</button>`).join('');
    const f = S.ut === 'ver' ? FORM('documents.php', 'upload_version', SEL('Document', 'document_id', docs.map(d => [d.id, d.label])) + FILE() + note, 'Save PDF')
      : S.ut === 'new' ? FORM('catalog.php', 'add_component', SEL('Product', 'product_id', S.products.map(p => [p.id, p.name])) + F('Component name', 'name', 'text', 'required maxlength="150"') + F('Category', 'category', 'text', 'maxlength="80" value="General"') + SEL('Format', 'page_format', [['1-Page','1-Page'], ['2-Page','2-Page']]) + FILE(false), 'Save PDF')
      : FORM('clients.php', 'add_item', H('item_type', 'brochure') + H('mode', 'upload') + SEL('Client', 'client_id', clOpts) + F('Document name', 'title', 'text', 'required maxlength="200"') + F('Visit date', 'visit_date', 'date', `required value="${today()}"`) + FILE(), 'Save PDF');
    body = `<div class="k" style="margin-top:8px">Upload type</div><div class="opts" style="margin:8px 0 4px">${chips}</div>${f}`;
  } else if (S.sub === 'ppt') {
    body = `<p>Current deck: ${ver(S.ppt)} becomes <b>${bump(S.ppt.version)}</b></p>` + FORM('documents.php', 'upload_version', H('document_id', S.ppt.document_id) + FILE() + note, 'Save PPT');
  } else {
    body = FORM('clients.php', 'add_item', H('item_type', 'presentation') + H('mode', 'upload') + SEL('Client', 'client_id', clOpts) + F('Presentation name', 'title', 'text', 'required maxlength="200"') + F('Date', 'visit_date', 'date', `required value="${today()}"`) + SEL('Status', 'status', [['Presented','Presented'], ['Draft','Draft']]) + FILE(), 'Save PPT');
  }
  return head + `<div class="tabs" style="margin-top:0">${subs.map(([k,l]) => `<button class="${S.sub === k ? 'on' : ''}" data-sub="${k}" style="color:var(--blue)">${l}</button>`).join('')}</div>
  <div class="panel" style="max-width:900px;padding:26px"><h2>Upload a ${S.sub === 'bro' ? 'PDF' : 'deck'}</h2>${body}<p class="mut" style="margin:18px 0 0">Open to everyone in the internal repository. PDF, PPT or PPTX, up to 25 MB.</p></div>`;
}

/* ---- router ---- */
function nav(h) {
  const ph = h.startsWith('product-');
  $('#nav').innerHTML = `<button class="chip" data-hist="${S.ppt.document_id}">Company PPT ${esc(S.ppt.version)}</button>` +
    (h === 'home' ? `<label class="search" style="margin:0"><span aria-hidden="true">⌕</span><input id="q" placeholder="Search products" aria-label="Search products" value="${esc(S.q)}"></label>` : `<a class="nl" href="#home">‹ Home</a>`) +
    `<a class="nl ${ph ? 'on' : ''}" href="#home">Catalog</a><a class="nl ${h === 'clients' ? 'on' : ''}" href="#clients">Client Folders</a><a class="btn pri" href="#upload">+ Upload PDF</a>`;
  $('#fprod').innerHTML = S.products.map(p => `<a href="#product-${p.slug}"><span class="dot" style="background:var(--${p.orb})"></span>${esc(p.name.replace(/[™®]/g, ''))}</a>`).join('');
}
async function render() {
  const h = location.hash.slice(1) || 'home';
  try {
    const c = await api('catalog.php'); S.products = c.products; S.ppt = c.ppt;
    nav(h);
    $('#view').innerHTML = h.startsWith('product-') ? await product(h.slice(8)) : h === 'clients' ? await clients() : (h === 'upload' || h === 'outreach') ? await upload(h) : home();
  } catch (e) {
    $('#view').innerHTML = `<div class="panel" style="margin-top:40px"><h3>Something went wrong</h3><p class="sub" style="margin:8px 0 16px">${esc(e.message)}</p><a class="btn" href="#home">Back to Home</a></div>`;
  }
}
window.addEventListener('hashchange', () => { render(); scrollTo(0, 0); });

/* ---- events ---- */
document.addEventListener('input', e => {
  if (e.target.id !== 'q') return;
  S.q = e.target.value; $('#pgrid').innerHTML = grid(filtered()); $('#pcount').textContent = filtered().length + ' products';
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('form[data-api]'); if (!f) return;
  e.preventDefault();
  const b = f.querySelector('[type=submit]'); b.disabled = true;
  try {
    const r = await api(f.dataset.api, new FormData(f));
    toast(r.message || 'Saved'); closeM();
    if (r.id) S.client = r.id;
    await render();
    const [k, id] = (f.dataset.reopen || '').split(':');
    if (k === 'hist') history(id); if (k === 'details') details(id);
  } catch (err) { toast(err.message); } finally { b.disabled = false; }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeM(); });
document.addEventListener('click', async e => {
  if (e.target.id === 'ov') return closeM();
  const t = e.target.closest('[data-hist],[data-hist-ppt],[data-prev],[data-dl],[data-details],[data-addcomp],[data-addsub],[data-rename],[data-updppt],[data-client],[data-newclient],[data-pick],[data-custom],[data-addpres],[data-addlog],[data-sub],[data-ut],[data-close],[data-oc]');
  if (!t) return;
  const D = t.dataset, has = k => k in D;
  try {
    if (has('close')) return closeM();
    if (has('histPpt')) { e.preventDefault(); return history(S.ppt.document_id); }
    if (D.hist) return history(D.hist);
    if (D.prev) return preview(D.prev, D.t, D.x);
    if (D.dl) { location.href = 'api/file.php?v=' + D.dl + '&dl=1'; return; }   // swap for real URLs by uploading real files
    if (D.details) return details(D.details);
    if (D.addcomp) return modalForm('Add component', FORM('catalog.php', 'add_component', H('product_id', D.addcomp) + F('Component name', 'name', 'text', 'required maxlength="150"') + F('Category', 'category', 'text', 'maxlength="80" value="General"') + SEL('Format', 'page_format', [['1-Page','1-Page'], ['2-Page','2-Page']]) + FILE(false), 'Add component'));
    if (D.addsub) return modalForm('Add subcomponent', FORM('catalog.php', 'add_subcomponent', H('component_id', D.addsub) + F('Subcomponent name', 'name', 'text', 'required maxlength="150"') + FILE(false), 'Add subcomponent', `data-reopen="details:${D.addsub}"`));
    if (D.rename) { const c = S.cur.cs.find(x => x.component_id == D.rename); return modalForm('Rename component', FORM('catalog.php', 'rename_component', H('component_id', D.rename) + F('New name', 'name', 'text', `required maxlength="150" value="${esc(c.name)}"`), 'Save name', `data-reopen="details:${D.rename}"`)); }
    if (has('updppt')) return modalForm('Update Company Final PPT', FORM('documents.php', 'upload_version', H('document_id', S.ppt.document_id) + FILE() + F('Version note', 'note', 'text', 'maxlength="500"'), 'Publish ' + bump(S.ppt.version)));
    if (D.client) { S.client = +D.client; return render(); }
    if (has('newclient')) return modalForm('New client folder', FORM('clients.php', 'new_client', F('Client name', 'name', 'text', 'required maxlength="150"'), 'Create folder'));
    if (has('pick')) { const {docs} = await api('catalog.php?docs=1'); return modalForm('Pick existing brochure', FORM('clients.php', 'add_item', H('item_type', 'brochure') + H('mode', 'link') + H('client_id', S.client) + SEL('Catalog brochure', 'document_id', docs.map(d => [d.id, d.label])) + F('Date', 'visit_date', 'date', `required value="${today()}"`), 'Link brochure')); }
    if (has('custom')) return modalForm('Upload custom doc', FORM('clients.php', 'add_item', H('item_type', 'brochure') + H('mode', 'upload') + H('client_id', S.client) + F('Document name', 'title', 'text', 'required maxlength="200"') + F('Date', 'visit_date', 'date', `required value="${today()}"`) + FILE(), 'Save document'));
    if (has('addpres')) return modalForm('Add presentation', FORM('clients.php', 'add_item', H('item_type', 'presentation') + H('mode', 'upload') + H('client_id', S.client) + F('Presentation name', 'title', 'text', 'required maxlength="200"') + F('Date', 'visit_date', 'date', `required value="${today()}"`) + SEL('Status', 'status', [['Presented','Presented'], ['Draft','Draft']]) + FILE(), 'Add presentation'));
    if (has('addlog')) { const o = S.out; return modalForm('Log outreach', FORM('outreach.php', 'add_log', F('Person name', 'person_name', 'text', 'required maxlength="120"') + SEL('Client', 'client_id', o.clients.map(c => [c.id, c.name])) + SEL('Product / Component', 'target', o.targets.map(x => [x.v, x.label])) + F('Visit date', 'visit_date', 'date', `required value="${today()}"`) + SEL('Status', 'status', o.statuses.map(s => [s, s])) + F('Notes', 'notes', 'text', 'maxlength="500"'), 'Save log')); }
    if (D.sub) { S.sub = D.sub; return render(); }
    if (D.ut) { S.ut = D.ut; return render(); }
    if (D.oc) S.client = +D.oc;   // link continues to #clients
  } catch (err) { toast(err.message); }
});
render();
