import { supabase } from "./supabase.js";

const id = document.documentElement.lang === "id";
export const say = (en, indo) => id ? indo : en;
const menu = document.querySelector("[data-menu]");
const panel = document.querySelector("#nav-list");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
if (menu && panel) new MutationObserver(() => {
    if (menu.ariaExpanded !== "true" || motion.matches) return;
    window.gsap?.fromTo(panel, { y: -8, opacity: .6 }, { y: 0, opacity: 1, duration: .23, overwrite: true, clearProps: "opacity,transform" });
}).observe(menu, { attributeFilter: ["aria-expanded"] });
document.addEventListener("focusin", event => {
    if (!event.target.closest(".navbar") && menu?.ariaExpanded === "true") menu.click();
});
for (const link of document.querySelectorAll(".navbar a")) {
    if (link.pathname === location.pathname && !link.hash) link.setAttribute("aria-current", "page");
}
const passport = document.querySelector("#edit-passport");
const safety = document.querySelector("#vt-safety");
const gate = document.querySelector("#vt-check");
const editor = document.querySelector("#vt-editor");
// Public forms and catalog do not depend on Connect enrollment.
const publicPage = /\/(index|contact|contribute|volunteers|opportunity|community)\.html$/.test(location.pathname);
let identity;
let revision = 0;

// Dismiss only this informational banner, scoped to the account and tab.
const noticeKey = "vt.safetyDismissed";
function dismissed(user) {
    try { return sessionStorage.getItem(noticeKey) === user.id; }
    catch { return false; }
}
if (safety) {
    // Keep translation updates on the message so they cannot erase the button.
    const message = document.createElement("span");
    for (const lang of ["en", "id"]) {
        message.dataset[lang] = safety.dataset[lang];
        delete safety.dataset[lang];
    }
    message.textContent = say(message.dataset.en, message.dataset.id);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "notice-close";
    close.setAttribute("aria-label", say("Dismiss safety notice", "Tutup pemberitahuan keamanan"));
    close.textContent = "×";
    close.addEventListener("click", () => {
        safety.hidden = true;
        try { sessionStorage.setItem(noticeKey, identity); } catch { /* Page-only dismissal. */ }
        document.querySelector(".vt-nav .brand")?.focus({ preventScroll: true });
        window.ScrollTrigger?.refresh();
    });
    safety.replaceChildren(message, close);
}
const lock = () => {
    if (!publicPage && gate && !gate.open) {
        gate.showModal();
        setTimeout(() => gate.classList.add("vt-wait"), 300);
    }
};
if (gate) gate.oncancel = event => event.preventDefault();
if (gate) gate.querySelector("button").onclick = () => location.reload();
if (gate) gate.querySelector("[data-exit]").onclick = async () => {
    await supabase.auth.signOut({ scope: "local" });
    location.replace("./index.html");
};
if (passport) {
    editor.oncancel = event => {
        if (editor.dataset.setup) event.preventDefault();
    };
    passport.onclick = () => editor.showModal();
    editor.querySelector("[data-close]").onclick = () => editor.close();
}
async function check(user, version) {
    if (!user) {
        gate?.close();
        editor?.close();
        if (safety) safety.hidden = true;
        if (passport) passport.hidden = true;
        return;
    }
    if (publicPage) {
        if (safety) safety.hidden = dismissed(user);
        return;
    }
    lock();
    try {
        const { data, error } = await supabase.rpc("vt_setup");
        if (version !== revision) return;
        if (error || !data) throw error;
        if (!data.birthday && !passport) {
            try { sessionStorage.setItem("vt.setupReturn", location.pathname + location.search); } catch { /* Continue without a return link. */ }
            location.replace("./passport.html");
            return;
        }
        if (safety) safety.hidden = data.minor === false || dismissed(user);
        if (passport) {
            passport.hidden = false;
            editor.querySelector("#birthday").value = data.birthday || "";
            editor.querySelector("[data-close]").hidden = !data.birthday;
            if (!data.birthday) editor.dataset.setup = "required";
            else delete editor.dataset.setup;
            await import("./profile.js");
            if (version !== revision) return;
            gate?.close();
            if (!data.birthday || location.hash === "#edit") editor.showModal();
        } else gate?.close();
    } catch {
        if (version !== revision) return;
        gate.querySelector("p").textContent = say("Profile check unavailable. Check your connection or ask the site owner to install the Connect migration.", "Profil belum bisa diperiksa. Periksa koneksi atau minta pengelola memasang migrasi Connect.");
        gate.querySelector("button").hidden = false;
    }
}
supabase.auth.onAuthStateChange((event, session) => {
    const next = session?.user?.id ?? null;
    if (identity === next) return;
    if (identity && next !== identity) {
        try { sessionStorage.removeItem(noticeKey); } catch { /* Storage unavailable. */ }
        lock();
        return location.reload();
    }
    identity = next;
    const version = ++revision;
    if (next) lock();
    setTimeout(() => { if (version === revision) check(session?.user, version); }, 0);
});
window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
