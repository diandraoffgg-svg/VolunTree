import { supabase } from "./supabase.js";
import { categories, phrases } from "./phrase-library.js";
import { say } from "./connect.js";

export function mountChat(team) {
    const root = document.createElement("section");
    root.className = "vt-card vt-chat";
    root.setAttribute("aria-labelledby", "chat-title");
    root.innerHTML = `
        <h2 id="chat-title">${say("Team chat", "Obrolan tim")}</h2>
        <dialog aria-labelledby="chat-guide" data-lenis-prevent>
          <h3 id="chat-guide">${say("Before your first message", "Sebelum mengirim pesan pertama")}</h3>
          <p>${say("People of different ages share this space. Be kind and respectful. No insults, racism or harassment. Keep your school, address, phone number and social accounts private. Stay in this chat and report pressure to meet or move elsewhere. If you feel unsafe, tell a trusted adult.", "Anggota tim memiliki usia yang beragam. Bersikaplah ramah dan sopan. Hindari hinaan, rasisme, dan pelecehan. Rahasiakan sekolah, alamat, nomor telepon, dan akun sosial. Laporkan ajakan yang memaksa untuk bertemu atau pindah aplikasi. Jika merasa tidak aman, beri tahu orang dewasa tepercaya.")}</p>
          <button class="vt-button" data-accept>${say("I understand", "Saya mengerti")}</button>
          <button class="vt-button secondary" data-cancel>${say("Later", "Nanti")}</button>
        </dialog>
        <button type="button" class="vt-button" data-start>${say("Open chat", "Buka obrolan")}</button>
        <div data-room hidden>
          <ol role="log" data-lenis-prevent tabindex="0" aria-labelledby="chat-title"></ol>
          <details><summary>${say("Quick phrases · Learn a language", "Ungkapan cepat · Belajar bahasa")}</summary>
            <label>${say("Category", "Kategori")}<select data-group></select></label>
            <div data-phrases></div>
          </details>
          <form>
            <label>${say("Message your team", "Pesan untuk tim")}<textarea name="message" maxlength="500" rows="2" required></textarea></label>
            <button class="vt-button">${say("Send", "Kirim")}</button>
          </form>
          <small>${say("Team only · Keep contact details private. Reports go to Habitat moderators.", "Khusus tim · Rahasiakan kontak pribadi. Laporan ditinjau moderator Habitat.")}</small>
        </div>
        <p role="status" aria-live="polite"></p>`;
    document.querySelector("#team-app .vt-hero").after(root);
    const get = selector => root.querySelector(selector);
    const form = get("form"), input = get("textarea"), log = get("ol"), status = get("[role=status]");
    const dialog = get("dialog"), start = get("[data-start]"), room = get("[data-room]");
    const group = get("[data-group]");
    const local = p => say(p.en, p.idn);
    const button = (label, handler) => {
        const item = document.createElement("button");
        item.type = "button";
        item.textContent = label;
        item.onclick = handler;
        return item;
    };
    let selected, timer, pending, signature = "";
    for (const [key, value] of Object.entries(categories)) group.add(new Option(say(value.en, value.id), key));
    group.onchange = () => {
        get("[data-phrases]").replaceChildren(...phrases.filter(p => p.category === group.value).map(p =>
            button(local(p) + " · " + say(p.idn, p.en), () => {
                if (pending) return;
                input.value = local(p);
                selected = p;
                input.focus();
            })));
    };
    group.onchange();
    input.oninput = () => { selected = null; };
    function draw(rows) {
        const key = JSON.stringify(rows);
        if (key === signature) return;
        signature = key;
        const follow = log.scrollHeight - log.clientHeight - log.scrollTop < 60;
        log.replaceChildren(...rows.map(row => {
            const li = document.createElement("li");
            const who = document.createElement("strong");
            const time = new Date(row.sent).toLocaleString(document.documentElement.lang, { dateStyle: "short", timeStyle: "short" });
            who.textContent = (row.mine ? say("You", "Kamu") : row.sender || say("Member", "Anggota")) + " · " + time;
            li.append(who);
            if (row.blocked) {
                li.append(button(say("Unblock member", "Buka blokir"), () => run("unblock", row.seq)));
                return li;
            }
            const phrase = phrases.find(p => p.id === row.phrase);
            const text = document.createElement("p");
            text.textContent = phrase ? local(phrase) : row.body;
            li.append(text);
            if (!row.mine) {
                li.append(button(say("Report", "Laporkan"), () => {
                    if (confirm(say("Send this message to Habitat for review?", "Kirim pesan ini ke Habitat untuk ditinjau?"))) run("report", row.seq);
                }), button(say("Block", "Blokir"), () => run("block", row.seq)));
            }
            return li;
        }));
        if (follow) log.scrollTop = log.scrollHeight;
    }
    async function run(action, messageId = null) {
        if (pending || !root.isConnected) return;
        clearTimeout(timer);
        if (document.hidden && action === "read") { schedule(); return; }
        pending = true;
        const sending = action === "send";
        start.disabled = true;
        const value = input.value.trim();
        if (sending) input.readOnly = true;
        get("form button").disabled = true;
        try {
            const { data, error } = await supabase.rpc("vt_team_chat", {
                p_team: String(team), action, message_id: messageId,
                message_text: sending && !selected ? value : null,
                phrase_id: sending ? selected?.id ?? null : null
            });
            if (error || !data) throw error;
            if (!root.isConnected) return;
            if (!data.accepted) {
                if (!dialog.open) dialog.showModal();
                return;
            }
            if (action === "check") { pending = false; return await run("read"); }
            dialog.close();
            room.hidden = false;
            start.hidden = true;
            if (sending) { input.value = ""; selected = null; }
            draw(data.messages);
            if (action !== "read" || status.dataset.retry) {
                status.textContent = action === "report" ? say("Report received. Thank you.", "Laporan diterima. Terima kasih.") : "";
                delete status.dataset.retry;
            }
        } catch (err) {
            dialog.close();
            if (err?.message === "Wait a moment") status.textContent = say("Wait three seconds before sending again.", "Tunggu tiga detik sebelum mengirim lagi.");
            else if (err?.message?.includes("contact details")) status.textContent = say("Remove contact details and links before sending.", "Hapus kontak dan tautan sebelum mengirim.");
            else {
                if (err?.message?.includes("membership")) { room.hidden = true; start.hidden = false; log.replaceChildren(); signature = ""; }
                status.textContent = say("Could not confirm this action. Check your connection and team membership.", "Periksa koneksi dan keanggotaan tim.");
                if (action === "read") status.dataset.retry = "1";
            }
        } finally {
            pending = false;
            start.disabled = false;
            input.readOnly = false;
            get("form button").disabled = false;
            if (!room.hidden) schedule();
        }
    }
    function schedule() {
        clearTimeout(timer);
        if (root.isConnected) timer = setTimeout(() => run("read"), 6000);
    }
    get("[data-cancel]").onclick = () => dialog.close();
    get("[data-accept]").onclick = () => run("accept");
    start.onclick = () => run("check");
    form.onsubmit = e => { e.preventDefault(); if (input.value.trim()) run("send"); };
}
