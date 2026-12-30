import { supabase } from "./supabase.js";
import { say } from "./connect.js";
import { signIn } from "./data.js";
import { failureMessage } from "./form-ui.js";

const area = document.querySelector("#community-needs");
const get = sel => area.querySelector(sel);
const form = get("form"), status = get("[role=status]"), more = get("[data-more]");
const query = document.querySelector("#q");
let offset = 0, version = 0;
async function load(reset = true) {
    const current = ++version;
    if (reset) offset = 0;
    more.hidden = true;
    const { data, error } = await supabase.rpc("vt_needs", { q: query.value.trim(), skip_rows: offset });
    if (current !== version) return;
    const list = get("ul");
    if (reset) list.replaceChildren();
    if (error) {
        get("small").textContent = say("Community needs unavailable.", "Kebutuhan komunitas belum tersedia.");
        return;
    }
    for (const item of data) {
        const row = document.createElement("li");
        const title = document.createElement("h3");
        const text = document.createElement("p");
        title.textContent = item.title;
        text.textContent = item.details;
        row.append(title, text);
        list.append(row);
    }
    offset += data.length;
    get("small").textContent = offset ? "" : say("No matching requests yet.", "Belum ada permintaan yang cocok.");
    more.hidden = data.length < 6;
}
more.onclick = () => load(false);

let delay;
query.addEventListener("input", () => { clearTimeout(delay); delay = setTimeout(load, 350); });
const draftKey = "vt.needDraft";
let ticket = crypto.randomUUID();
try {
    const saved = JSON.parse(sessionStorage.getItem(draftKey));
    if (saved && Date.now() - saved.time < 600000) {
        form.elements.heading.value = saved.heading;
        form.elements.description.value = saved.description;
        ticket = saved.ticket;
        get("details").open = true;
    }
    sessionStorage.removeItem(draftKey);
} catch { }
form.onsubmit = async e => {
    e.preventDefault();
    const button = form.querySelector("button");
    status.classList.remove("received");
    if (button.disabled) return;
    const heading = form.elements.heading.value.trim(), description = form.elements.description.value.trim();
    if (heading.length < 3 || description.length < 10) {
        status.textContent = say("Add a title and at least 10 characters of detail.", "Tulis judul dan minimal 10 karakter keterangan.");
        return;
    }
    button.disabled = true;
    status.textContent = say("Sending…", "Mengirim…");
    try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!session) {
            sessionStorage.setItem(draftKey, JSON.stringify({ heading, description, ticket, time: Date.now() }));
            await signIn();
            return;
        }
        const response = await supabase.rpc("vt_need", { ticket_id: ticket, heading, description });
        if (response.error || !response.data) throw response.error;
        form.reset();
        ticket = crypto.randomUUID();
        status.classList.add("received");
        status.textContent = say("Thank you! We’ll review your community request before publishing it.", "Terima kasih! Permintaanmu akan ditinjau sebelum diterbitkan.");
        status.focus();
    } catch (err) { status.textContent = failureMessage(err); }
    finally { button.disabled = false; }
};
form.oninput = () => { status.classList.remove("received"); status.textContent = ""; };
load();
