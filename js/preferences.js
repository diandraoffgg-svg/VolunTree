import { t, translatePage } from "./i18n.js";
translatePage();
document.querySelectorAll("[data-en][data-id]").forEach(node => {
    node.textContent = node.dataset[document.documentElement.lang === "id" ? "id" : "en"];
});
const root = document.documentElement;
const indonesian = root.lang === 'id';
const theme = document.querySelector('[data-theme-button]');
const language = document.querySelector('[data-language-button]');
const menu = document.querySelector('[data-menu]');
const links = document.querySelector('.nav-links');
const header = document.querySelector('header.site-header');

if (header) {
    const syncHeader = () => {
        header.toggleAttribute('data-scrolled', window.scrollY > 0);
        if (menu?.getAttribute('aria-expanded') === 'true') fitMenu();
    };
    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });
    window.addEventListener('pageshow', syncHeader);
}

if (language && indonesian) language.textContent = 'EN';

function remember(key, value) {
    try { localStorage.setItem('vt.' + key, value); } catch { /* Storage may be disabled. */ }
}

function applyTheme(value) {
    root.dataset.theme = value;
    if (!theme) return;
    const dark = value === 'dark';
    theme.title = dark ? t('Light mode') : t('Dark mode');
    theme.setAttribute('aria-label', theme.title);
    theme.querySelector('span').className = 'vt-contrast';
}

applyTheme(root.dataset.theme);
theme?.addEventListener('click', () => {
    applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
    remember('theme', root.dataset.theme);
});

language?.addEventListener('click', () => {
    const change = new Event('before-language-change', { cancelable: true });
    if (!window.dispatchEvent(change)) return;
    remember('language', indonesian ? 'en' : 'id');
    location.reload();
});

function fitMenu() {
    const bottom = menu.closest('nav').getBoundingClientRect().bottom;
    links.style.setProperty('--menu-offset', Math.ceil(bottom) + 'px');
}

window.addEventListener('resize', () => {
    if (menu?.getAttribute('aria-expanded') === 'true') fitMenu();
});

function setMenu(open) {
    if (open) fitMenu();
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? t('Close menu') : t('Open menu'));
    links.classList.toggle('is-open', open);
}

menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
links.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menu.focus();
    }
});
document.addEventListener('click', event => {
    if (!event.target.closest('.navbar')) setMenu(false);
});
window.addEventListener('storage', event => {
    if (event.key === 'vt.theme' && event.newValue) applyTheme(event.newValue);
});
window.addEventListener('pageshow', event => {
    if (event.persisted) {
        try {
            applyTheme(localStorage.getItem('vt.theme') || root.dataset.theme);
            if ((localStorage.getItem('vt.language') || root.lang) !== root.lang) location.reload();
        } catch { }
    }
});
