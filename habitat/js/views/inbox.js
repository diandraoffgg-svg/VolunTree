const copy29 = (en, id) => document.documentElement.lang === "id" ? id : en;
import { supabase } from "../../../js/supabase.js";
import { createElement, createButton } from "../utils/dom.js";

export function inbox(initial = "feedback") {
    const section = createElement("section", "vt-inbox");

    const toolbar = createElement("div", "vt-inbox-tools");
    const select = document.createElement("select");
    select.setAttribute("aria-label", copy29("Review queue", "Antrean tinjauan"));
    for (const [key, label] of Object.entries({ feedback: copy29("Private feedback", "Pesan kontak"), reports: copy29("Team chat reports", "Laporan obrolan tim") }))
        select.add(new Option(label, key));
    if (initial === "reports") select.value = "reports";
    const rows = createElement("div", "vt-inbox-rows");
    const status = createElement("p");
    status.role = "status";
    const refresh = createButton(copy29("Refresh", "Perbarui")), next = createButton(copy29("Next", "Berikutnya")), previous = createButton(copy29("Previous", "Sebelumnya"));
    toolbar.append(select, refresh);
    const pagination = createElement("div", "hab-pagination");
    pagination.append(previous, next);
    section.append(createElement("h2", "", copy29("Community inbox", "Pesan dan laporan")), toolbar, status, rows, pagination);
    let page = 0, busy = false;
    async function load(decision = "list", item_id = null) {
        if (busy) return;
        busy = true;
        status.textContent = copy29("Checking inbox…", "Memeriksa kotak masuk…");
        section.querySelectorAll("button,select").forEach(el => el.disabled = true);
        const kind = select.value;
        rows.replaceChildren();
        try {
            const { data, error } = await supabase.rpc("vt_inbox29", { kind, decision, item_id, skip_rows: page * 20 });
            if (error || !Array.isArray(data)) throw error;
            if (decision !== "list" && page > 0 && !data.length) {
                page--; busy = false; return await load();
            }
            rows.replaceChildren();
            status.textContent = data.length ? copy29("Page ", "Halaman ") + (page + 1) : copy29("No items on this page.", "Tidak ada pesan di halaman ini.");
            for (const item of data) {
                const row = createElement("article");
                row.append(createElement("small", "", new Date(item.created_at).toLocaleString()),
                    createElement("h3", "", item.title), createElement("p", "", item.details));
                row.querySelectorAll("h3,p").forEach(n => n.translate = false);
                const actions =
                    kind === "reports" ? { hide: copy29("Hide message", "Sembunyikan pesan"), done: copy29("Dismiss report", "Tutup laporan") } : { done: copy29("Mark handled", "Tandai ditangani") };
                for (const [action, label] of Object.entries(actions)) {
                    const button = createButton(label);
                    button.onclick = () => { if (confirm(button.textContent + "?")) load(action, item.id); };
                    row.append(button);
                }
                rows.append(row);
            }
            next.hidden = data.length < 20;
        } catch { status.textContent = copy29("Inbox unavailable. Check admin access and the repair SQL.", "Kotak masuk tidak tersedia. Periksa akses admin dan SQL perbaikan."); }
        finally {
            section.querySelectorAll("button,select").forEach(el => el.disabled = false);
            previous.disabled = page === 0;
            busy = false;
        }
    }
    select.onchange = () => { page = 0; load(); };
    refresh.onclick = () => load();
    previous.onclick = () => { page--; load(); };
    next.onclick = () => { page++; load(); };
    load();
    return section;
}

export function renderInbox(container, route) {
    const tab532 = route?.segments?.[0];
    const id = document.documentElement.lang === "id";
    const t = (en, indo) => id ? indo : en;
    const progress = createElement("section", "vt-inbox");
    const list = createElement("div", "progress29");
    const refresh = createButton(t("Refresh totals", "Perbarui jumlah"), "btn btn-outline");
    const teams = Object.assign(createElement("a", "btn btn-outline", t("Team verification", "Verifikasi tim")), { href: "./team-activities.html" });
    progress.append(createElement("h2", "", t("Individual missions", "Misi individu")),
        createElement("p", "", t("Started includes completed missions. Team activities are tracked separately.", "Jumlah mulai mencakup misi yang selesai. Kegiatan tim dicatat terpisah.")), refresh, teams, list);
    const verify = verificationQueue34(t);
    const feedback = inbox(tab532);
    const shortcuts = createElement("div", "vt-shortcuts");
    const cards = [verify, feedback, progress];
    function selectTab(i) {
        cards.forEach((card, j) => {
            card.hidden = j !== i;
            const tab = shortcuts.children[j];
            tab.setAttribute("aria-pressed", String(i === j));
        });
    }
    const choices = [t("Membership", "Keanggotaan"), t("Contact & reports", "Kontak & laporan"), t("Progress", "Progres")];
    choices.forEach((label, i) => {
        const tab = createButton(label, "btn");
        tab.onclick = () => selectTab(i);
        shortcuts.append(tab);
    });
    for (const [href, label] of [["#explorer/missions", t("Review missions", "Tinjau misi")], ["./team-activities.html", t("Review teams", "Tinjau tim")]]) {
        const a = Object.assign(createElement("a", "btn btn-outline", label), { href });
        shortcuts.append(a);
    }
    selectTab(tab532 === "membership" ? 0 : 1);
    container.replaceChildren(createElement("h1", "", t("Inbox & progress", "Kotak masuk dan progres")), shortcuts, ...cards);
    async function load() {
        refresh.disabled = true;
        list.textContent = t(copy29("Loading...", "Memuat..."), "Memuat...");
        try {
            const { data, error } = await supabase.rpc("vt_progress29");
            if (error || !Array.isArray(data)) throw error;
            list.replaceChildren();
            if (!data.length) list.textContent = t("No published missions.", "Belum ada misi terbit.");
            for (const m of data) {
                const row = createElement("article");
                row.translate = false;
                row.append(createElement("strong", "", (id ? m.title_id : m.title_en) || m.slug),
                    createElement("p", "", id ? m.started + " mulai · " + m.completed + " selesai" : m.started + " started · " + m.completed + " completed"));
                row.append(createElement("small", "", String(Math.max(0, m.started - m.completed)) + t(" in progress", " sedang berjalan")));
                list.append(row);
            }
        } catch { list.textContent = t("Unable to read progress. Check admin access and SQL.", "Gagal membaca progres. Periksa akses admin dan SQL.") }
        finally { refresh.disabled = false }
    }
    refresh.onclick = load;
    load();
}

export function verificationQueue34(t) {
    const root = createElement("section", "vt-inbox");
    const mk = (tag, label = "") => createElement(tag, "", label);
    const state = mk("p"), rows = mk("div"), filter = mk("select");
    let offset = 0, busy = false, more = false;
    const btn = label => createButton(label, "btn btn-outline");
    const prev = btn(t("Previous", "Sebelumnya")), next = btn(t("Next", "Berikutnya")), refresh = btn(t("Refresh", "Perbarui"));
    filter.setAttribute("aria-label", t("Verification status", "Status verifikasi"));
    for (const [key, label] of [["pending", t("Pending", "Menunggu")], ["under_review", t("Under review", "Ditinjau")], ["closed", t("Closed", "Ditutup")]]) filter.add(new Option(label, key));
    state.role = "status";
    root.append(mk("h2", t("Membership verification", "Verifikasi keanggotaan")), mk("p", t("Match the request code with the member. Confirm the age group independently. Keep documents and contact details out of the notes.", "Cocokkan kode permintaan dengan anggota. Pastikan kelompok usia secara independen. Jangan masukkan dokumen atau kontak pribadi ke catatan.")), filter, refresh, state, rows, prev, next);
    function lock(on) {
        busy = on;
        root.querySelectorAll("button,select,input,textarea").forEach(n => n.disabled = on);
        prev.disabled = on || offset === 0; next.disabled = on || !more;
    }
    function card(item) {
        const row = mk("article"); row.style.cssText = "padding:16px;margin:12px 0;border:1px solid #78967855;border-radius:14px;display:grid;gap:9px";
        const title = mk("strong", (item.display_name || t("Member", "Anggota")) + " · #" + item.request_id.slice(0, 8));
        title.translate = false;
        row.append(title, mk("small", new Date(item.updated_at || item.created_at).toLocaleString()));
        const ageLabels = { youth: t("Youth (13–17)", "Remaja (13–17)"), adult: t("Adult (18+)", "Dewasa (18+)"), restricted: t("Under 13", "Di bawah 13"), unknown: t("Unknown", "Tidak diketahui") };
        row.append(mk("p", t("Declared age group: ", "Kelompok usia deklaratif: ") + (ageLabels[item.declared_age_group] || ageLabels.unknown)), mk("small", t("Self-reported; not independent proof. Do not approve without legitimate independent confirmation.", "Deklarasi pengguna; bukan bukti independen. Jangan setujui tanpa konfirmasi independen yang sah.")));
        if (item.status === "closed") return row;
        if (!["youth", "adult"].includes(item.declared_age_group)) { row.append(mk("p", t("Age review unavailable or ineligible.", "Peninjauan usia belum tersedia atau tidak memenuhi syarat."))); return row; }
        if (!item.age_profile_available) { row.append(mk("p", t("Passport incomplete", "Paspor belum lengkap"))); return row }
        const band = mk("select"), reason = mk("textarea"), check = mk("input"), label = mk("label");
        band.add(new Option(t("Choose confirmed group", "Pilih kelompok yang terkonfirmasi"), ""));
        band.add(new Option(t("Youth · 13–17", "Remaja · 13–17"), "youth")); band.add(new Option(t("Adult · 18+", "Dewasa · 18+"), "adult"));
        band.setAttribute("aria-label", band.options[0].text);
        reason.maxLength = 500; reason.placeholder = t("Review note (5–500 characters)", "Catatan peninjauan (5–500 karakter)");
        reason.setAttribute("aria-label", reason.placeholder);
        check.type = "checkbox";
        label.append(check, document.createTextNode(t(" I independently verified this member’s age group.", " Saya sudah memverifikasi kelompok usia anggota ini secara independen.")));
        const approve = btn(t("Approve membership", "Setujui keanggotaan")), msg = mk("p");
        msg.role = "status";
        approve.onclick = async () => {
            if (busy) return;
            if (!check.checked || band.value !== item.declared_age_group || reason.value.trim().length < 5) { msg.textContent = t("Complete all three fields.", "Lengkapi ketiga isian."); return }
            if (!confirm(t("Approve this request?", "Setujui permintaan ini?") + " #" + item.request_id.slice(0, 8) + " · " + band.value)) return;
            lock(true);
            try {
                const { data, error } = await supabase.rpc("vt_verify_request34", { p_request: item.request_id, p_band: band.value, p_reason: reason.value.trim(), p_checked: true });
                if (error || data?.success !== true) throw error;
                row.replaceChildren(title, mk("p", t("Approved and logged.", "Disetujui dan dicatat.")));
                state.textContent = t("Refresh to update the queue.", "Perbarui untuk memuat antrean terbaru.");
            } catch (e) {
                msg.textContent = /self/i.test(e?.message || "") ? t("Another admin must verify this request.", "Permintaan ini perlu diverifikasi oleh admin lain.") :
                    /mismatch|invalid_age/i.test(e?.message || "") ? t("Age confirmation does not match. Review the profile.", "Konfirmasi usia tidak cocok. Periksa profil.") :
                        t("Not confirmed. Refresh before retrying.", "Belum terkonfirmasi. Perbarui sebelum mencoba lagi.");
            } finally { lock(false) }
        };
        row.append(band, reason, label, approve, msg);
        return row;
    }
    async function load() {
        if (busy) return;
        lock(true); rows.replaceChildren(); state.textContent = t("Loading…", "Memuat…");
        try {
            const { data, error } = await supabase.rpc("vt_admin_access_requests", { p_status: filter.value, p_limit: 10, p_offset: offset });
            if (error || !Array.isArray(data?.items)) throw error;
            more = data.has_more === true;
            state.textContent = data.items.length ? t("Requests", "Permintaan") + " · " + data.total : t("Queue empty", "Antrean kosong");
            for (const item of data.items) rows.append(card(item));
        } catch { more = false; state.textContent = t("Check admin access.", "Periksa akses admin.") }
        finally { lock(false) }
    }
    filter.onchange = () => { offset = 0; load() }; prev.onclick = () => { offset = Math.max(0, offset - 10); load() }; next.onclick = () => { offset += 10; load() }; refresh.onclick = load;
    load(); return root;
}
