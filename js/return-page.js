// OAuth still returns to the registered homepage. Remember only public routes in this tab.
const key = "vt.afterLogin";
const pages = new Set(["volunteers", "opportunity", "bookmarks", "profile", "contribute",
    "teams","passport","global-phrases","leaderboard","missions","mission-detail","quiz", "community", "share-experience", "contact"].map(page => page + ".html"));
const allowed = new Set(["q", "sort", "category", "scope", "age", "funding", "participation", "page", "type", "id", "opportunity"]);

function destination(page, query) {
    if (!pages.has(page)) return null;
    const url = new URL("../html/" + page, import.meta.url);
    if (url.origin !== location.origin) return null;
    for (const [name, value] of new URLSearchParams(query)) {
        if (allowed.has(name) && value.length <= 180) url.searchParams.append(name, value);
    }
    return url;
}

export function rememberPage() {
    try {
        sessionStorage.removeItem(key);
        const page = location.pathname.split("/").pop();
        const url = destination(page, location.search);
        if (url?.pathname === location.pathname) {
            sessionStorage.setItem(key, JSON.stringify({ page, query: url.search, time: Date.now() }));
        }
    } catch { /* Sign-in still works when tab storage is blocked. */ }
}

export function returnAfterLogin() {
    if (location.pathname !== new URL("../html/index.html", import.meta.url).pathname) return;
    try {
        const pending = JSON.parse(sessionStorage.getItem(key));
        sessionStorage.removeItem(key);
        const elapsed = Date.now() - pending?.time;
        if (!(elapsed >= 0 && elapsed < 600000)) return;
        const url = destination(pending.page, pending.query);
        if (url) location.replace(url.href);
    } catch { /* Ignore invalid or expired state. */ }
}
