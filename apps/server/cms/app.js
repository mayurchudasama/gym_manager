// Gym Manager CMS: a small single-page admin panel. No build step and no libraries.
// Everything shown is escaped by the `html` template tag unless wrapped in raw().

const root = document.getElementById('app');
const dialog = document.getElementById('dialog');
const toastBox = document.getElementById('toast');
const TOKEN_KEY = 'gymCmsToken';
let admin = null;

// ---------- helpers ----------
class Raw { constructor(value) { this.value = value; } }
const raw = value => new Raw(value);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const show = value => (value instanceof Raw ? value.value : Array.isArray(value) ? value.map(show).join('') : esc(value));
const html = (strings, ...values) => raw(strings.reduce((out, part, i) => out + part + (i < values.length ? show(values[i]) : ''), ''));

const rupee = new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR', maximumFractionDigits: 0});
const money = value => rupee.format(Number(value) || 0);
const count = new Intl.NumberFormat('en-IN');
const date = iso => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'}) : '—');
const pad = n => String(n).padStart(2, '0');
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const monthName = month => new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', {month: 'long', year: 'numeric'});
function ago(timestamp) {
  if (!timestamp) return 'Never';
  const minutes = Math.round((Date.now() - Date.parse(timestamp)) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} h ago`;
  return new Date(timestamp).toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'});
}
const title = key => String(key ?? '').replace(/[_-]/g, ' ').replace(/^\w/, c => c.toUpperCase());

const STATUS = {active: 'Active', expiring: 'Expiring', expired: 'Expired', frozen: 'Frozen', none: 'No package'};
const pill = (cls, label) => html`<span class="pill ${cls}">${label}</span>`;
const onOff = active => (active ? pill('active', 'Active') : pill('off', 'Disabled'));

function toast(message, bad = false) {
  toastBox.textContent = message;
  toastBox.classList.toggle('bad', bad);
  toastBox.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (toastBox.hidden = true), 3200);
}

// ---------- API ----------
class ApiError extends Error {
  constructor(status, data) {
    super(data?.message || (status === 0 ? 'Cannot reach the server. Is it running?' : 'Something went wrong.'));
    this.status = status;
    this.code = data?.error;
    this.fields = data?.fields || {};
  }
}

async function api(method, path, body) {
  const token = localStorage.getItem(TOKEN_KEY);
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: {'Content-Type': 'application/json', ...(token ? {Authorization: `Bearer ${token}`} : {})},
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, null);
  }
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (response.status === 401 && path !== '/api/admin/login') {
    signedOut();
    throw new ApiError(401, data);
  }
  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}

function signedOut() {
  localStorage.removeItem(TOKEN_KEY);
  admin = null;
  if (location.hash !== '#/login') location.hash = '#/login';
}

// ---------- forms and dialogs ----------
const FIELD_ERRORS = {
  required: 'Required.', tooShort: 'At least 8 characters.', tooLong: 'Too long.', invalid: 'Not valid.',
  invalidUsername: '3–40 characters: small letters, digits and . _ @ - only.', taken: 'Already used by another owner.',
  wrong: 'Wrong password.',
};

/** fields: [{name, label, type?, value?, hint?, required?, section?}] */
function fieldsHtml(fields) {
  return fields.map(f => {
    if (f.section) return html`<div class="section-title">${f.section}</div>`;
    if (f.type === 'checkbox') {
      return html`<div class="field"><label class="check"><input type="checkbox" name="${f.name}" ${raw(f.value ? 'checked' : '')}> ${f.label}</label></div>`;
    }
    return html`<div class="field">
      <label for="f-${f.name}">${f.label}${f.required ? ' *' : ''}</label>
      <input id="f-${f.name}" name="${f.name}" type="${f.type || 'text'}" value="${f.value ?? ''}" ${raw(f.required ? 'required' : '')}
        ${raw(f.autocomplete ? `autocomplete="${esc(f.autocomplete)}"` : '')} ${raw(f.max ? `maxlength="${f.max}"` : '')}>
      ${f.hint ? html`<div class="hint">${f.hint}</div>` : ''}
      <div class="error" data-error="${f.name}"></div>
    </div>`;
  });
}

function readForm(form) {
  const values = {};
  for (const element of form.elements) {
    if (!element.name) continue;
    values[element.name] = element.type === 'checkbox' ? element.checked : element.value;
  }
  return values;
}

/** Shows server errors next to their fields (field names may be "owner.username" → "ownerUsername" style aliases). */
function showErrors(form, error, aliases = {}) {
  form.querySelectorAll('[data-error]').forEach(el => (el.textContent = ''));
  const box = form.querySelector('.form-error');
  let placed = false;
  for (const [field, code] of Object.entries(error.fields || {})) {
    const target = form.querySelector(`[data-error="${aliases[field] || field}"]`);
    if (target) {
      target.textContent = FIELD_ERRORS[code] || code;
      placed = true;
    }
  }
  if (box) {
    box.hidden = placed;
    box.textContent = placed ? '' : error.message;
  }
}

function openDialog(content, mount) {
  dialog.innerHTML = show(content);
  dialog.showModal();
  dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => dialog.close()));
  mount?.(dialog);
  dialog.querySelector('input:not([type=hidden]), button.primary')?.focus();
}

/** A dialog with a form. onSubmit(values) may throw an ApiError; return false to keep the dialog open. */
function formDialog({heading, intro, fields, submit = 'Save', danger = false, aliases, onSubmit}) {
  openDialog(html`<form class="dlg" novalidate>
      <h2>${heading}</h2>
      ${intro ? html`<p class="muted">${intro}</p>` : ''}
      <div class="form-error" hidden></div>
      ${fieldsHtml(fields)}
      <div class="dlg-actions">
        <button type="button" class="btn" data-close>Cancel</button>
        <button type="submit" class="btn ${danger ? 'danger solid' : 'primary'}">${submit}</button>
      </div>
    </form>`, box => {
    const form = box.querySelector('form');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = form.querySelector('[type=submit]');
      button.disabled = true;
      try {
        if ((await onSubmit(readForm(form))) !== false && dialog.open && dialog.contains(form)) dialog.close();
      } catch (error) {
        showErrors(form, error, aliases);
      } finally {
        button.disabled = false;
      }
    });
  });
}

function confirmDialog({heading, message, submit, danger = true}) {
  return new Promise(resolve => {
    openDialog(html`<div class="dlg"><h2>${heading}</h2><p>${message}</p>
      <div class="dlg-actions"><button class="btn" data-close>Cancel</button>
      <button class="btn ${danger ? 'danger solid' : 'primary'}" data-ok>${submit}</button></div></div>`, box => {
      box.querySelector('[data-ok]').addEventListener('click', () => { resolve(true); dialog.close(); });
      dialog.addEventListener('close', () => resolve(false), {once: true});
    });
  });
}

/** Shows a new password once, with a copy button. */
function secretDialog({heading, username, password, note}) {
  openDialog(html`<div class="dlg"><h2>${heading}</h2>
    <p class="muted">${note || 'Share these with the gym owner. The password is not shown again.'}</p>
    ${username ? html`<label>Username</label><div class="secret"><code>${username}</code><button class="btn small" data-copy="${username}">Copy</button></div>` : ''}
    <label>Password</label><div class="secret"><code>${password}</code><button class="btn small" data-copy="${password}">Copy</button></div>
    <div class="dlg-actions"><button class="btn primary" data-close>Done</button></div></div>`, box => {
    box.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(button.dataset.copy); button.textContent = 'Copied'; } catch { toast('Copy failed: select and copy it by hand.', true); }
    }));
  });
}

// ---------- layout ----------
function layout(active, content) {
  root.innerHTML = show(html`<div class="shell">
    <aside class="side">
      <div class="brand"><span class="brand-mark" aria-hidden="true">GM</span> Gym Manager</div>
      <a class="nav ${active === 'dashboard' ? 'on' : ''}" href="#/">Dashboard</a>
      <a class="nav ${active === 'gyms' ? 'on' : ''}" href="#/gyms">Gyms &amp; owners</a>
      <a class="nav ${active === 'account' ? 'on' : ''}" href="#/account">My account</a>
      <div class="side-foot"><div class="who">${admin?.name || ''}<br>${admin?.email || ''}</div>
        <button class="btn ghost small" id="logout">Sign out</button></div>
    </aside>
    <main class="main" id="main">${content ?? html`<div class="loading">Loading…</div>`}</main>
  </div>`);
  document.getElementById('logout').addEventListener('click', async () => {
    try { await api('POST', '/api/admin/logout'); } catch { /* signed out anyway */ }
    signedOut();
  });
  return document.getElementById('main');
}

function failed(main, error) {
  if (error.status === 401) return;
  main.innerHTML = show(html`<div class="card"><h2>Could not load</h2><p class="muted">${error.message}</p>
    <button class="btn" id="retry">Try again</button></div>`);
  main.querySelector('#retry').addEventListener('click', route);
}

const stat = (label, value, cls = '') => html`<div class="stat ${cls}"><div class="label">${label}</div><div class="value">${value}</div></div>`;

// ---------- views ----------
function loginView() {
  root.innerHTML = show(html`<div class="login"><form class="card" novalidate>
      <div class="brand"><span class="brand-mark" aria-hidden="true">GM</span> Gym Manager CMS</div>
      <div class="form-error" hidden></div>
      ${fieldsHtml([
        {name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'username'},
        {name: 'password', label: 'Password', type: 'password', required: true, autocomplete: 'current-password'},
      ])}
      <button class="btn primary" type="submit">Sign in</button>
    </form></div>`);
  const form = root.querySelector('form');
  form.querySelector('input').focus();
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      const result = await api('POST', '/api/admin/login', readForm(form));
      localStorage.setItem(TOKEN_KEY, result.token);
      admin = result.admin;
      if (location.hash === '#/' || location.hash === '') route();
      else location.hash = '#/';
    } catch (error) {
      showErrors(form, error);
    } finally {
      button.disabled = false;
    }
  });
}

function gymRows(gyms, withOwners) {
  if (!gyms.length) return html`<tr><td class="empty" colspan="8">No gyms yet. Add the first one.</td></tr>`;
  return gyms.map(g => html`<tr class="link" data-gym="${g.id}">
    <td><strong>${g.name}</strong>${g.city ? html`<div class="small muted">${g.city}</div>` : ''}</td>
    <td>${onOff(g.isActive)}</td>
    ${withOwners ? html`<td class="num">${g.owners}</td>` : ''}
    <td class="num">${count.format(g.stats.members)}</td>
    <td class="num">${count.format(g.stats.active)}</td>
    <td class="num ${g.stats.dues ? 'due' : ''}">${money(g.stats.dues)}</td>
    <td class="num">${money(g.stats.collection)}</td>
    <td class="small">${ago(g.dataUpdatedAt)}</td>
  </tr>`);
}

function linkRows(main) {
  main.querySelectorAll('[data-gym]').forEach(row => row.addEventListener('click', () => (location.hash = `#/gyms/${row.dataset.gym}`)));
}

async function dashboardView() {
  const main = layout('dashboard');
  try {
    const d = await api('GET', '/api/admin/dashboard');
    const t = d.totals;
    main.innerHTML = show(html`
      <div class="head"><div><h1>Dashboard</h1><div class="sub muted">${date(d.today)} · totals of active gyms</div></div>
        <button class="btn primary" id="add">Add gym</button></div>
      <div class="stats">
        ${stat(`Collection, ${monthName(d.month)}`, money(t.collection), 'dark')}
        ${stat('Pending dues', money(t.dues), t.dues ? 'warn' : '')}
        ${stat('Active members', count.format(t.activeMembers))}
        ${stat('Ending in 3 days', count.format(t.expiring), t.expiring ? 'warn' : '')}
        ${stat('Expired, not renewed', count.format(t.expired))}
        ${stat('New joins this month', count.format(t.newJoins))}
        ${stat('Gyms', `${t.activeGyms} / ${t.gyms}`)}
        ${stat('Gym owners', count.format(t.owners))}
      </div>
      <div class="card"><h2>Gyms</h2><div class="table-wrap"><table>
        <thead><tr><th>Gym</th><th>Status</th><th class="num">Members</th><th class="num">Active</th><th class="num">Dues</th>
          <th class="num">Collection</th><th>Last change</th></tr></thead>
        <tbody>${gymRows(d.gyms, false)}</tbody></table></div></div>`);
    main.querySelector('#add').addEventListener('click', addGym);
    linkRows(main);
  } catch (error) {
    failed(main, error);
  }
}

async function gymsView() {
  const main = layout('gyms');
  try {
    const gyms = await api('GET', '/api/admin/gyms');
    main.innerHTML = show(html`
      <div class="head"><div><h1>Gyms &amp; owners</h1><div class="sub muted">${gyms.length} gyms</div></div>
        <div class="row"><input class="search" id="q" type="search" placeholder="Search gym or city" aria-label="Search gyms">
        <button class="btn primary" id="add">Add gym</button></div></div>
      <div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Gym</th><th>Status</th><th class="num">Owners</th><th class="num">Members</th><th class="num">Active</th>
          <th class="num">Dues</th><th class="num">Collection</th><th>Last change</th></tr></thead>
        <tbody id="rows">${gymRows(gyms, true)}</tbody></table></div></div>`);
    main.querySelector('#add').addEventListener('click', addGym);
    main.querySelector('#q').addEventListener('input', event => {
      const q = event.target.value.trim().toLowerCase();
      const list = gyms.filter(g => `${g.name} ${g.city || ''}`.toLowerCase().includes(q));
      main.querySelector('#rows').innerHTML = show(gymRows(list, true));
      linkRows(main);
    });
    linkRows(main);
  } catch (error) {
    failed(main, error);
  }
}

function addGym() {
  formDialog({
    heading: 'Add gym',
    intro: 'The owner signs in to the app with this username and password.',
    fields: [
      {name: 'name', label: 'Gym name', required: true, max: 120},
      {name: 'city', label: 'City', max: 80},
      {name: 'phone', label: 'Phone', type: 'tel', max: 20},
      {section: 'Owner login'},
      {name: 'ownerName', label: 'Owner name', required: true, max: 120},
      {name: 'username', label: 'Username', required: true, max: 40, hint: 'A mobile number works too. Small letters, digits, . _ @ -'},
      {name: 'password', label: 'Password', type: 'password', autocomplete: 'new-password', hint: 'Leave empty to create one automatically.'},
    ],
    submit: 'Add gym',
    onSubmit: async v => {
      // Gym and owner both send "name": check both here so each error lands on its own field.
      const missing = {...(v.name.trim() ? {} : {name: 'required'}), ...(v.ownerName.trim() ? {} : {ownerName: 'required'})};
      if (Object.keys(missing).length) throw {message: 'Please check the form.', fields: missing};
      const result = await api('POST', '/api/admin/gyms', {
        name: v.name, city: v.city, phone: v.phone,
        owner: {name: v.ownerName, username: v.username, password: v.password},
      });
      dialog.close();
      if (result.password) secretDialog({heading: 'Gym added', username: result.owner.username, password: result.password});
      else toast('Gym added.');
      location.hash = `#/gyms/${result.gym.id}`;
      return false;
    },
  });
}

const GYM_TABS = [
  ['overview', 'Overview'], ['owners', 'Owners'], ['members', 'Members'], ['payments', 'Payments'], ['expenses', 'Expenses'], ['packages', 'Packages'],
];

async function gymView(id, tab) {
  const main = layout('gyms');
  let gym;
  try {
    gym = await api('GET', `/api/admin/gyms/${id}`);
  } catch (error) {
    return failed(main, error);
  }
  main.innerHTML = show(html`
    <a class="crumb" href="#/gyms">← Gyms</a>
    <div class="head"><div><h1>${gym.name}</h1>
      <div class="sub muted">${[gym.city, gym.phone].filter(Boolean).join(' · ') || 'No city or phone'} · ${raw(show(onOff(gym.isActive)))}</div></div>
      <div class="row">
        <button class="btn" id="edit">Edit</button>
        <button class="btn" id="toggle">${gym.isActive ? 'Disable' : 'Enable'}</button>
      </div></div>
    <nav class="tabs">${GYM_TABS.map(([key, label]) => html`<a class="tab ${key === tab ? 'on' : ''}" href="#/gyms/${gym.id}/${key}">${label}</a>`)}</nav>
    <div id="tab"><div class="loading">Loading…</div></div>`);
  main.querySelector('#edit').addEventListener('click', () => editGym(gym));
  main.querySelector('#toggle').addEventListener('click', () => toggleGym(gym));
  const box = main.querySelector('#tab');
  const views = {overview: overviewTab, owners: ownersTab, members: membersTab, payments: paymentsTab, expenses: expensesTab, packages: packagesTab};
  try {
    await (views[tab] || overviewTab)(box, gym);
  } catch (error) {
    failed(box, error);
  }
}

function editGym(gym) {
  formDialog({
    heading: 'Edit gym',
    fields: [
      {name: 'name', label: 'Gym name', required: true, value: gym.name, max: 120},
      {name: 'city', label: 'City', value: gym.city, max: 80},
      {name: 'phone', label: 'Phone', type: 'tel', value: gym.phone, max: 20},
    ],
    onSubmit: async v => {
      await api('PUT', `/api/admin/gyms/${gym.id}`, v);
      toast('Saved.');
      route();
    },
  });
}

async function toggleGym(gym) {
  if (gym.isActive) {
    const ok = await confirmDialog({
      heading: `Disable ${gym.name}?`,
      message: 'Its owners are signed out of the app and cannot sign in. The data stays on the server.',
      submit: 'Disable',
    });
    if (!ok) return;
  }
  try {
    await api('PUT', `/api/admin/gyms/${gym.id}`, {isActive: !gym.isActive});
    toast(gym.isActive ? 'Gym disabled.' : 'Gym enabled.');
    route();
  } catch (error) {
    toast(error.message, true);
  }
}

function overviewTab(box, gym) {
  const s = gym.stats;
  box.innerHTML = show(html`
    <div class="stats">
      ${stat(`Collection, ${monthName(s.month)}`, money(s.collection), 'dark')}
      ${stat('Expenses this month', money(s.expenses))}
      ${stat('Net profit', money(s.profit))}
      ${stat('Pending dues', money(s.dues), s.dues ? 'warn' : '')}
      ${stat('Members', count.format(s.members))}
      ${stat('Active', count.format(s.active))}
      ${stat('Ending in 3 days', count.format(s.expiring), s.expiring ? 'warn' : '')}
      ${stat('Expired', count.format(s.expired))}
    </div>
    <div class="card"><h2>Gym data</h2><dl class="kv">
      <dt>Last change</dt><dd>${ago(gym.dataUpdatedAt)}</dd>
      <dt>Owners</dt><dd>${gym.ownerList.map(o => o.name).join(', ') || 'None'}</dd>
      <dt>Added on</dt><dd>${date(gym.createdAt)}</dd>
    </dl>
    <p class="small muted">The app works live on this server: every change the owner makes is saved here at once. A file uploaded here replaces the gym's data, and the app shows it straight away.</p>
    <div class="row"><button class="btn" id="download">Download data file</button>
      <button class="btn" id="upload">Upload data file…</button><input type="file" id="file" accept=".json,application/json" hidden></div></div>
    <div class="card"><h2>Danger zone</h2><p class="muted small">Deleting removes the gym, its owners and all its data. This cannot be undone, so download the data file first.</p>
      <button class="btn danger" id="delete">Delete gym…</button></div>`);
  box.querySelector('#download').addEventListener('click', () => downloadData(gym));
  const file = box.querySelector('#file');
  box.querySelector('#upload').addEventListener('click', () => file.click());
  file.addEventListener('change', () => file.files[0] && uploadData(gym, file.files[0]).finally(() => (file.value = '')));
  box.querySelector('#delete').addEventListener('click', () => formDialog({
    heading: `Delete ${gym.name}?`,
    intro: 'This cannot be undone. Type the gym name to confirm.',
    fields: [{name: 'confirmName', label: 'Gym name', required: true}],
    submit: 'Delete forever',
    danger: true,
    onSubmit: async v => {
      await api('DELETE', `/api/admin/gyms/${gym.id}`, v);
      toast('Gym deleted.');
      location.hash = '#/gyms';
    },
  }));
}

async function downloadData(gym) {
  try {
    const data = await api('GET', `/api/admin/gyms/${gym.id}/data`);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], {type: 'application/json'}));
    link.download = `gym-${gym.name.replace(/[^\w-]+/g, '-').toLowerCase()}-${data.createdOn}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch (error) {
    toast(error.message, true);
  }
}

async function uploadData(gym, file) {
  let data;
  try {
    data = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
  } catch {
    return toast('This file is not a Gym Manager backup.', true);
  }
  const members = data?.tables?.members?.length ?? 0;
  const payments = data?.tables?.payments?.length ?? 0;
  const ok = await confirmDialog({
    heading: 'Replace all gym data?',
    message: `${file.name}: ${members} members, ${payments} payments. Everything ${gym.name} has on the server now is replaced, and the app shows the new data straight away.`,
    submit: 'Replace',
  });
  if (!ok) return;
  try {
    await api('PUT', `/api/admin/gyms/${gym.id}/data`, data);
    toast('Data uploaded.');
    route();
  } catch (error) {
    toast(error.message, true);
  }
}

async function ownersTab(box, gym) {
  const owners = await api('GET', `/api/admin/gyms/${gym.id}/owners`);
  box.innerHTML = show(html`<div class="card">
    <div class="head"><h2>Owner logins</h2><button class="btn primary" id="add">Add owner</button></div>
    <div class="table-wrap"><table><thead><tr><th>Name</th><th>Username</th><th>Status</th><th>Last sign-in</th><th></th></tr></thead><tbody>
    ${owners.length ? owners.map(o => html`<tr>
      <td><strong>${o.name}</strong></td><td>${o.username}</td><td>${onOff(o.isActive)}</td><td class="small">${ago(o.lastLoginAt)}</td>
      <td class="num"><div class="row">
        <button class="btn small" data-act="edit" data-id="${o.id}">Edit</button>
        <button class="btn small" data-act="password" data-id="${o.id}">Reset password</button>
        <button class="btn small" data-act="toggle" data-id="${o.id}">${o.isActive ? 'Disable' : 'Enable'}</button>
        <button class="btn small danger" data-act="delete" data-id="${o.id}">Delete</button>
      </div></td></tr>`) : html`<tr><td class="empty" colspan="5">No owner can sign in to this gym yet.</td></tr>`}
    </tbody></table></div></div>`);
  box.querySelector('#add').addEventListener('click', () => formDialog({
    heading: 'Add owner',
    intro: `Another login for ${gym.name}, for example a partner or manager.`,
    fields: [
      {name: 'name', label: 'Name', required: true, max: 120},
      {name: 'username', label: 'Username', required: true, max: 40, hint: 'A mobile number works too.'},
      {name: 'password', label: 'Password', type: 'password', autocomplete: 'new-password', hint: 'Leave empty to create one automatically.'},
    ],
    submit: 'Add owner',
    onSubmit: async v => {
      const result = await api('POST', `/api/admin/gyms/${gym.id}/owners`, v);
      dialog.close();
      if (result.password) secretDialog({heading: 'Owner added', username: result.owner.username, password: result.password});
      else toast('Owner added.');
      route();
      return false;
    },
  }));
  box.querySelectorAll('[data-act]').forEach(button => button.addEventListener('click', async () => {
    const owner = owners.find(o => o.id === Number(button.dataset.id));
    try {
      if (button.dataset.act === 'edit') {
        formDialog({
          heading: 'Edit owner',
          intro: 'Changing the username signs the owner out of the app.',
          fields: [
            {name: 'name', label: 'Name', required: true, value: owner.name, max: 120},
            {name: 'username', label: 'Username', required: true, value: owner.username, max: 40},
          ],
          onSubmit: async v => { await api('PUT', `/api/admin/owners/${owner.id}`, v); toast('Saved.'); route(); },
        });
      } else if (button.dataset.act === 'password') {
        formDialog({
          heading: `New password for ${owner.name}`,
          intro: 'The owner is signed out of the app and signs in again with the new password. The gym data is not changed.',
          fields: [{name: 'password', label: 'New password', type: 'password', autocomplete: 'new-password', hint: 'Leave empty to create one automatically.'}],
          submit: 'Change password',
          onSubmit: async v => {
            const result = await api('POST', `/api/admin/owners/${owner.id}/password`, v);
            dialog.close();
            if (result.password) secretDialog({heading: 'Password changed', username: owner.username, password: result.password});
            else toast('Password changed.');
            return false;
          },
        });
      } else if (button.dataset.act === 'toggle') {
        if (owner.isActive && !(await confirmDialog({heading: `Disable ${owner.name}?`, message: 'They are signed out of the app and cannot sign in until enabled again.', submit: 'Disable'}))) return;
        await api('PUT', `/api/admin/owners/${owner.id}`, {isActive: !owner.isActive});
        toast(owner.isActive ? 'Owner disabled.' : 'Owner enabled.');
        route();
      } else if (button.dataset.act === 'delete') {
        if (!(await confirmDialog({heading: `Delete ${owner.name}?`, message: 'This login is removed. The gym and its data stay.', submit: 'Delete'}))) return;
        await api('DELETE', `/api/admin/owners/${owner.id}`);
        toast('Owner deleted.');
        route();
      }
    } catch (error) {
      toast(error.message, true);
    }
  }));
}

const MEMBER_FILTERS = [['all', 'All'], ['active', 'Active'], ['expiring', 'Expiring'], ['expired', 'Expired'], ['frozen', 'Frozen'], ['dues', 'With dues'], ['archived', 'Archived']];

async function membersTab(box, gym) {
  const members = await api('GET', `/api/admin/gyms/${gym.id}/members`);
  box.innerHTML = show(html`<div class="card">
    <div class="head"><h2>Members</h2><div class="row">
      <select id="filter" class="month" aria-label="Filter">${MEMBER_FILTERS.map(([k, l]) => html`<option value="${k}">${l}</option>`)}</select>
      <input id="q" class="search" type="search" placeholder="Search name or mobile" aria-label="Search members"></div></div>
    <div class="table-wrap"><table><thead><tr><th>Name</th><th>Mobile</th><th>Package</th><th>Ends</th><th>Status</th><th class="num">Due</th></tr></thead>
    <tbody id="rows"></tbody></table></div></div>`);
  const draw = () => {
    const q = box.querySelector('#q').value.trim().toLowerCase();
    const filter = box.querySelector('#filter').value;
    const list = members.filter(m => {
      if (filter === 'archived') { if (!m.archived) return false; } else if (m.archived) return false;
      if (filter === 'dues' && !m.due) return false;
      if (['active', 'expiring', 'expired', 'frozen'].includes(filter) && m.status !== filter) return false;
      return !q || m.name.toLowerCase().includes(q) || m.mobile.includes(q);
    });
    const due = list.reduce((sum, m) => sum + m.due, 0);
    box.querySelector('#rows').innerHTML = show(list.length ? [
      ...list.map(m => html`<tr><td><strong>${m.name}</strong><div class="small muted">${m.gender === 'F' ? 'Female' : 'Male'} · joined ${date(m.joinedOn)}</div></td>
        <td>${m.mobile}</td><td>${m.packageLabel || '—'}</td><td>${date(m.endDate)}</td>
        <td>${m.archived ? pill('archived', 'Archived') : pill(m.status, STATUS[m.status])}</td>
        <td class="num ${m.due ? 'due' : ''}">${m.due ? money(m.due) : '—'}</td></tr>`),
      html`<tr class="total"><td colspan="5">${list.length} members</td><td class="num">${money(due)}</td></tr>`,
    ] : html`<tr><td class="empty" colspan="6">No members here.</td></tr>`);
  };
  box.querySelector('#q').addEventListener('input', draw);
  box.querySelector('#filter').addEventListener('change', draw);
  draw();
}

function monthPicker(box, month, onChange) {
  const input = box.querySelector('#month');
  input.value = month;
  input.max = thisMonth();
  input.addEventListener('change', () => input.value && onChange(input.value));
}

async function paymentsTab(box, gym, month = thisMonth()) {
  const payments = await api('GET', `/api/admin/gyms/${gym.id}/payments?month=${month}`);
  const total = payments.reduce((sum, p) => sum + p.amount, 0);
  box.innerHTML = show(html`<div class="card">
    <div class="head"><h2>Payments received</h2><input id="month" class="month" type="month" aria-label="Month"></div>
    <div class="table-wrap"><table><thead><tr><th>Date</th><th>Member</th><th>Package</th><th>Mode</th><th>Note</th><th class="num">Amount</th></tr></thead><tbody>
    ${payments.length ? [
      ...payments.map(p => html`<tr><td>${date(p.paidOn)}</td><td>${p.memberName || '—'}</td><td>${p.packageLabel}</td>
        <td>${String(p.mode).toUpperCase()}</td><td class="small muted">${p.note || ''}</td><td class="num">${money(p.amount)}</td></tr>`),
      html`<tr class="total"><td colspan="5">${payments.length} payments in ${monthName(month)}</td><td class="num">${money(total)}</td></tr>`,
    ] : html`<tr><td class="empty" colspan="6">No payments in ${monthName(month)}.</td></tr>`}
    </tbody></table></div></div>`);
  monthPicker(box, month, value => paymentsTab(box, gym, value).catch(error => failed(box, error)));
}

async function expensesTab(box, gym, month = thisMonth()) {
  const expenses = await api('GET', `/api/admin/gyms/${gym.id}/expenses?month=${month}`);
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  box.innerHTML = show(html`<div class="card">
    <div class="head"><h2>Expenses</h2><input id="month" class="month" type="month" aria-label="Month"></div>
    <div class="table-wrap"><table><thead><tr><th>Date</th><th>Category</th><th>Title</th><th>Mode</th><th class="num">Amount</th></tr></thead><tbody>
    ${expenses.length ? [
      ...expenses.map(e => html`<tr><td>${date(e.spentOn)}</td><td>${title(e.category)}</td><td>${e.title || title(e.category)}</td>
        <td>${String(e.mode).toUpperCase()}</td><td class="num">${money(e.amount)}</td></tr>`),
      html`<tr class="total"><td colspan="4">${expenses.length} expenses in ${monthName(month)}</td><td class="num">${money(total)}</td></tr>`,
    ] : html`<tr><td class="empty" colspan="5">No expenses in ${monthName(month)}.</td></tr>`}
    </tbody></table></div></div>`);
  monthPicker(box, month, value => expensesTab(box, gym, value).catch(error => failed(box, error)));
}

async function packagesTab(box, gym) {
  const packages = await api('GET', `/api/admin/gyms/${gym.id}/packages`);
  box.innerHTML = show(html`<div class="card"><h2>Packages</h2>
    <p class="small muted">Fees in effect today. The owner adds and changes packages in the app.</p>
    <div class="table-wrap"><table><thead><tr><th>Package</th><th class="num">Months</th><th class="num">Fee (men)</th><th class="num">Fee (women)</th><th class="num">Sold</th><th>Status</th></tr></thead><tbody>
    ${packages.length ? packages.map(p => html`<tr><td><strong>${p.label}</strong></td><td class="num">${p.months}</td>
      <td class="num">${p.feeMale === null ? '—' : money(p.feeMale)}</td><td class="num">${p.feeFemale === null ? '—' : money(p.feeFemale)}</td>
      <td class="num">${p.sold}</td><td>${p.active ? pill('active', 'On sale') : pill('archived', 'Deleted')}</td></tr>`)
      : html`<tr><td class="empty" colspan="6">No data from the app yet.</td></tr>`}
    </tbody></table></div></div>`);
}

function accountView() {
  const main = layout('account', html`
    <div class="head"><h1>My account</h1></div>
    <div class="card"><h2>Profile</h2><dl class="kv"><dt>Name</dt><dd>${admin.name}</dd><dt>Email</dt><dd>${admin.email}</dd></dl></div>
    <div class="card"><h2>Change password</h2><form id="pw" novalidate>
      <div class="form-error" hidden></div>
      ${fieldsHtml([
        {name: 'currentPassword', label: 'Current password', type: 'password', required: true, autocomplete: 'current-password'},
        {name: 'newPassword', label: 'New password', type: 'password', required: true, autocomplete: 'new-password', hint: 'At least 8 characters.'},
      ])}
      <button class="btn primary" type="submit">Change password</button></form></div>`);
  const form = main.querySelector('#pw');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    try {
      const result = await api('PUT', '/api/admin/me/password', readForm(form));
      localStorage.setItem(TOKEN_KEY, result.token);
      form.reset();
      showErrors(form, {fields: {}});
      toast('Password changed. Other sessions were signed out.');
    } catch (error) {
      showErrors(form, error);
    }
  });
}

// ---------- router ----------
async function route() {
  if (dialog.open) dialog.close();
  const path = location.hash.replace(/^#/, '') || '/';
  if (!localStorage.getItem(TOKEN_KEY)) return loginView();
  if (path === '/login') { location.hash = '#/'; return; }
  if (!admin) {
    try {
      admin = await api('GET', '/api/admin/me');
    } catch (error) {
      if (error.status === 401) return;
      root.innerHTML = show(html`<div class="login"><div class="card"><h2>Cannot reach the server</h2><p class="muted">${error.message}</p>
        <button class="btn primary" id="retry">Try again</button></div></div>`);
      return root.querySelector('#retry').addEventListener('click', route);
    }
  }
  const gym = path.match(/^\/gyms\/(\d+)(?:\/(\w+))?$/);
  if (gym) return gymView(gym[1], gym[2] || 'overview');
  if (path === '/gyms') return gymsView();
  if (path === '/account') return accountView();
  return dashboardView();
}

window.addEventListener('hashchange', route);
route();
