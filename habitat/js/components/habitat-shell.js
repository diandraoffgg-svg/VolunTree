// Enhance the existing protected shell. The router still owns all page loads.
const shell = document.querySelector('#app-shell');
const id = document.documentElement.lang === 'id';
const t = (en, indo) => id ? indo : en;
const bar = shell.querySelector('.header-inner');
const actions = bar.querySelector('.header-actions');
const nav = shell.querySelector('.app-navigation');
const list = nav.querySelector('ul');
const mobile = matchMedia('(max-width: 990px)');
const button = (label, glyph) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hab-control';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.textContent = glyph;
    return b;
};
const menu = button(t('Toggle navigation', 'Buka atau tutup navigasi'), '☰');
nav.id = 'hab-nav';
menu.setAttribute('aria-controls', nav.id);
bar.prepend(menu);
const search = actions.querySelector('.command-trigger');
bar.insertBefore(search, actions);
const account = document.createElement('details');
account.className = 'hab-account';
const summary = document.createElement('summary');
summary.setAttribute('aria-label', t('Account menu', 'Menu akun'));
summary.append(actions.querySelector('.admin-profile'));
const logout = actions.querySelector('#logout-btn');
logout.append(document.createTextNode(t('Sign out', 'Keluar')));
account.append(summary, logout);
actions.append(account);
const tone = button(t('Toggle dark mode', 'Ganti mode gelap'), '◐');
actions.insertBefore(tone, account);
function setTone(dark) {
    document.documentElement.classList.toggle('hab-night', dark);
    tone.setAttribute('aria-pressed', String(dark));
}
try { setTone(localStorage.getItem('habitat.theme') === 'dark'); } catch { setTone(false); }
tone.onclick = () => {
    setTone(!document.documentElement.classList.contains('hab-night'));
    try { localStorage.setItem('habitat.theme', tone.getAttribute('aria-pressed') === 'true' ? 'dark' : 'light'); } catch { }
};

// Use existing links for the seven main routes and deep-link to their real subviews.
const links = new Map([...list.querySelectorAll('a')].map(a => [a.hash.slice(1), a]));
const groups = [
    [t('Overview', 'Ringkasan'), ['workspace', t('Dashboard', 'Dasbor'), 'layout-dashboard'], ['insights', t('Insights', 'Statistik'), 'chart-column']],
    [t('Management', 'Pengelolaan'), ['collections', t('Collections', 'Koleksi'), 'layers'], ['collections/volunteers', t('Opportunities', 'Kegiatan'), 'hand-heart'], ['collections/experiences', t('Community posts', 'Cerita komunitas'), 'book-open'], ['explorer/teams', t('Teams', 'Tim'), 'users']],
    [t('Moderation', 'Moderasi'), ['inbox', t('Inbox', 'Kotak masuk'), 'inbox'], ['review', t('Submissions', 'Kiriman'), 'clipboard-check'], ['explorer/missions', t('Mission reviews', 'Tinjauan misi'), 'list-checks']],
    [t('Administration', 'Administrasi'), ['explorer', t('Database explorer', 'Penjelajah data'), 'database'], ['system', t('System health', 'Kondisi sistem'), 'activity']]
];
list.replaceChildren();
for (const [heading, ...items] of groups) {
    const label = document.createElement('li');
    label.className = 'hab-group';
    label.textContent = heading;
    list.append(label);
    for (const [route, title, icon] of items) {
        const a = links.get(route) || document.createElement('a');
        a.href = '#' + route;
        a.className = 'navigation-link';
        a.dataset.route = route;
        const i = document.createElement('i');
        i.dataset.lucide = icon;
        i.setAttribute('aria-hidden', 'true');
        a.replaceChildren(i, document.createTextNode(title));
        const li = document.createElement('li');
        li.append(a);
        list.append(li);
    }
}
function markRoute() {
    const key = location.hash.slice(1) || 'workspace';
    const all = [...list.querySelectorAll('a')];
    const current = all.find(a => a.dataset.route === key) || all.find(a => a.dataset.route === key.split('/')[0]);
    for (const a of all) {
        a.classList.toggle('is-active', a === current);
        if (a === current) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
    }
}
function expand(open) {
    shell.classList.toggle('nav-open', open);
    menu.setAttribute('aria-expanded', String(open));
    nav.hidden = !open;
}
expand(!mobile.matches);
mobile.addEventListener('change', () => expand(!mobile.matches));
menu.onclick = () => { account.open = false; expand(nav.hidden); if (mobile.matches && !nav.hidden) list.querySelector('a').focus(); };
nav.addEventListener('click', e => { if (mobile.matches && e.target.closest('a')) expand(false); });
document.addEventListener('click', e => {
    if (!account.contains(e.target)) account.open = false;
    if (mobile.matches && !nav.contains(e.target) && !menu.contains(e.target)) expand(false);
    if (e.target.closest('#vt-explorer [data-tab],.collection-tab')) queueMicrotask(markRoute);
});
document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (account.open) { account.open = false; summary.focus(); }
    else if (mobile.matches && !nav.hidden) { expand(false); menu.focus(); }
});
document.addEventListener('focusin', e => {
    if (mobile.matches && !nav.contains(e.target) && e.target !== menu) expand(false);
});
window.addEventListener('hashchange', () => queueMicrotask(markRoute));
markRoute();
window.lucide?.createIcons();
