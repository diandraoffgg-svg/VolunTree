import { supabase } from "./supabase.js";
import { categories, phrases } from "./phrase-library.js";
import { say } from "./connect.js";

const language = document.documentElement.lang === "id" ? "id" : "en";
const phraseText = phrase => say(phrase.en, phrase.idn);

export function mountChat(team) {
    const root = document.createElement("section");
    root.className = "vt-card vt-chat";
    root.setAttribute("aria-labelledby","chat-title");
    root.innerHTML = `
        <h2 id="chat-title">${say("Team quick chat","Obrolan tim")}</h2>
        <p>${say("Keep everyone welcome. Leave insults, racism and harassment out of the conversation. Protect personal details and enjoy chatting!", "Buat semua orang merasa diterima. Hindari hinaan, rasisme, dan pelecehan. Jaga data pribadi dan selamat mengobrol!")}</p>
        <button type="button" class="vt-button" data-start>${say("I agree · Open chat","Saya setuju · Buka obrolan")}</button>
        <div hidden>
            <ol role="log" data-lenis-prevent tabindex="0" aria-labelledby="chat-title"></ol>
            <form>
                <label>${say("Category","Kategori")}<select name="group"></select></label>
                <label>${say("Phrase","Ungkapan")}<select name="phrase"></select></label>
                <button class="vt-button">${say("Send","Kirim")}</button>
            </form>
            <p role="status"></p>
        </div>`;
    document.querySelector("#team-app .vt-hero").after(root);
    const form = root.querySelector("form");
    const {group, phrase} = form.elements;
    const log = root.querySelector("ol");
    const status = root.querySelector("[role=status]");
    for (const [key,value] of Object.entries(categories)) group.add(new Option(value[language],key));
    group.onchange = () => phrase.replaceChildren(...phrases.filter(p => p.category === group.value)
        .map(p => new Option(phraseText(p),p.id)));
    group.onchange();
    let timer, busy = false, last = "";
    async function sync(send = null) {
        clearTimeout(timer);
        if (!root.isConnected) return;
        if (busy || document.hidden) return schedule();
        busy = true;
        form.querySelector("button").disabled = true;
        try {
            const {data,error} = await supabase.rpc("vt_quickchat",{p_team:String(team),p_phrase:send});
            if (error) throw error;
            const signature = data.map(row => row.seq).join(",");
            if (signature !== last) {
                const follow = send || log.scrollHeight - log.clientHeight - log.scrollTop < 30;
                log.replaceChildren(...data.map(row => {
                    const li = document.createElement("li");
                    const who = document.createElement("strong");
                    const time = new Date(row.sent).toLocaleTimeString(language,{hour:"2-digit",minute:"2-digit"});
                    who.textContent = (row.mine ? say("You","Kamu") : row.sender || say("Member","Anggota")) + " · " + time;
                    li.append(who, phraseText(phrases.find(p => p.id === row.phrase)));
                    return li;
                }));
                if (follow) log.scrollTop = log.scrollHeight;
                last = signature;
            }
            status.textContent = data.length ? "" : say("Start the conversation.","Mulai obrolan.");
        } catch (error) {
            log.replaceChildren();
            last = "";
            status.textContent = error?.message === "Wait a moment" ? say("Wait 3 seconds between messages.","Beri jeda 3 detik.") :
                say("Chat unavailable. Check your connection and team membership.","Periksa koneksi dan keanggotaan tim.");
        } finally {
            busy = false;
            form.querySelector("button").disabled = false;
            schedule();
        }
    }
    function schedule() { timer = setTimeout(() => sync(), 10000); }
    form.onsubmit = e => { e.preventDefault(); if (!busy) sync(Number(phrase.value)); };
    root.querySelector("[data-start]").onclick = e => {
        e.target.hidden = true;
        root.querySelector("div").hidden = false;
        group.focus();
        sync();
    };
}
