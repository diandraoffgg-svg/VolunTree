import { coverPicker } from "./cover-picker.js?v=willow25";
import { uploadCover, bucket } from "./services/opportunity-cover.js";
import { t } from "./i18n.js";
import { categoryLabel, client, signIn } from "./data.js";
import { cleanValues, confirmSubmission, failureMessage, prepareForm } from "./form-ui.js";

const form = document.querySelector("#contribution");
const announce = prepareForm(form);
const cover = coverPicker(form);
const person = form.querySelector("#person");
const opportunity = form.querySelector("#opportunity");
const advance = form.querySelector("#advance");
const back = form.querySelector("#back");
const registration = form.querySelector("#registration");
const field = name => form.elements.namedItem(name);
const draftKey = "voluntree.contribution.oauth-draft";
let request = crypto.randomUUID();
let categoriesLoaded = false;
let personal = {};
let editingEvent = false;

function showStep(second, focus = true) {
    editingEvent = second;
    person.hidden = person.disabled = second;
    opportunity.hidden = opportunity.disabled = !second;
    back.hidden = !second;
    advance.textContent = second ? t("Submit") : t("Next Page");
    if (focus) (second ? field("title") : field("email")).focus();
}

function toggleField(name, visible) {
    const input = field(name);
    input.closest("label").hidden = !visible;
    input.disabled = !visible;
    input.required = visible;
}

function updateRegistration() {
    toggleField("country_code", field("participation_mode").value !== "online");
    const hasCost = field("funding_type").value === "partially_funded";
    toggleField("cost_amount", hasCost);
    toggleField("currency_code", hasCost);
}

async function loadCategories() {
    if (categoriesLoaded) return;
    const { data, error } = await client.from("volunteer_categories")
        .select("id,name_en,name_id").order("name_en");
    if (error) throw error;
    if (!data.length) throw new Error("missing categories");
    const select = field("category_id");
    for (const row of data) select.add(new Option(categoryLabel(row), row.id));
    categoriesLoaded = true;
}

function saveForSignIn() {
    sessionStorage.setItem(draftKey, JSON.stringify({
        request, personal, event: editingEvent ? cleanValues(form) : {},
        second: editingEvent, reselectPhoto: cover.selected
    }));
}

async function restoreAfterSignIn() {
    const raw = sessionStorage.getItem(draftKey);
    if (!raw) return;
    const draft = JSON.parse(raw);
    personal = draft.personal;
    request = draft.request;
    for (const [name, value] of Object.entries(personal)) field(name).value = value;
    if (draft.reselectPhoto) cover.reselect();
    if (draft.second) {
        await loadCategories();
        showStep(true, false);
        for (const [name, value] of Object.entries(draft.event)) field(name).value = value;
        if (draft.event.image_url) cover.checkLink();
        updateRegistration();
    }
    sessionStorage.removeItem(draftKey);
}

form.addEventListener("invalid", event => {
    if (registration.contains(event.target)) registration.open = true;
}, true);
form.addEventListener("change", updateRegistration);
back.addEventListener("click", () => { announce(""); showStep(false); });

// Preserve the current tab's entries if the visitor uses a header sign-in button.
for (const button of document.querySelectorAll("[data-auth], [data-register]")) {
    button.addEventListener("click", () => {
        if (button.textContent.trim() === t("Sign out")) return;
        if (!editingEvent) personal = cleanValues(form);
        saveForSignIn();
    }, { capture: true });
}

// The existing RPC creates the pending listing first. Retrying only sends the file.
const say = (en, id) => document.documentElement.lang === "id" ? id : en;
function problem(error) {
    const reason = String(error?.message || "");
    const code = String(error?.statusCode || error?.status || "");
    if (/bucket not found/i.test(reason)) return "BUCKET · " + say("Run Batch 26 in the connected project.", "Jalankan Batch 26 di proyek yang terhubung.");
    if (/session|jwt/i.test(reason) || code === "401") return "AUTH · " + say("Sign in with the original account.", "Masuk dengan akun semula.");
    if (/policy|permission|security|unauthorized/i.test(reason) || code === "403") return "RLS · " + say("Check Batch 26 and that the listing is still pending.", "Periksa Batch 26 dan status pengajuan.");
    if (/duplicate|already exists/i.test(reason) || code === "409") return "EXISTS · " + say("A different photo already exists. Check Habitat.", "Foto lain sudah ada. Periksa Habitat.");
    if (/mime|size|limit/i.test(reason)) return "FORMAT · " + say("Check the bucket’s WebP and size settings.", "Periksa pengaturan WebP dan batas ukuran.");
    return (/^\d{3}$/.test(code) ? code : "UPLOAD") + " · " + say("Upload unconfirmed. Check the connection and retry.", "Unggahan belum terkonfirmasi. Periksa koneksi dan coba lagi.");
}
async function sendFile(id, owner, image) {
    let timer;
    try {
        const upload = async () => {
            const { data, error } = await client.auth.getUser();
            if (error || data?.user?.id !== owner) throw new Error("Session changed");
            await uploadCover(client, id, image);
        };
        await Promise.race([upload(), new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("Timeout")), 30000);
        })]);
    } finally { clearTimeout(timer); }
}
async function attachPhoto(id, owner, image) {
    const panel = document.createElement("section");
    panel.className = "form-card received";
    const title = document.createElement("h2");
    title.textContent = t("Submitted for review");
    title.tabIndex = -1;
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    const controls = document.createElement("footer");
    controls.className = "form-actions";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = t("Retry photo upload");
    const link = document.createElement("a");
    link.href = "./volunteers.html";
    link.textContent = t("Browse opportunities");
    controls.append(retry, link);
    panel.append(title, status, controls);
    form.replaceWith(panel);
    title.focus();

    async function send() {
        retry.disabled = true;
        controls.hidden = true;
        status.textContent = t("Uploading photo…");
        try {
            await sendFile(id, owner, image);
            status.textContent = t("Photo uploaded. Your opportunity and photo will appear after approval.");
            retry.remove();
            retry.removeEventListener("click", send);
        } catch (error) {
            status.textContent = problem(error) + " " + t("Your opportunity was submitted. We could not confirm the photo upload. Retry here while the listing is pending. Do not submit the form again.");
        } finally {
            controls.hidden = false;
            retry.disabled = false;
        }
    }
    retry.addEventListener("click", send);
    await send();
}

form.addEventListener("submit", async () => {
    if (advance.disabled) return;
    if (!client) return announce(t("The submission service is unavailable. Please try again later."));
    advance.disabled = back.disabled = true;
    try {
        if (!editingEvent) {
            personal = cleanValues(form);
            announce(t("Loading volunteer categories…"));
            await loadCategories();
            showStep(true);
            announce("");
            return;
        }

        if (!cover.ready) {
            form.querySelector(field("image_url").value ? "#cover-url" : "#cover-file").focus();
            announce(form.querySelector("#cover-status").textContent);
            return;
        }
        opportunity.inert = true;
        const image = cover.image;
        const { data, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        if (!data.session) {
            saveForSignIn();
            announce(t("Opening Google sign-in. You can review and submit when you return."));
            await signIn();
            return;
        }

        const event = cleanValues(form);
        event.minimum_age = Number(event.minimum_age);
        event.start_date ||= null;
        event.cost_amount = event.cost_amount ? Number(event.cost_amount) : 0;
        event.country_code = event.country_code?.toUpperCase() || null;
        event.currency_code = event.currency_code?.toUpperCase() || null;
        announce(t("Submitting for review…"));
        const linked = Boolean(event.image_url);
        if (linked) event.image_url = new URL(event.image_url).href;
        else delete event.image_url;
        const rpc = linked ? "vt_submit_cover_url_v25" : "submit_voluntree_form";
        const { data: id, error } = await client.rpc(rpc, {
            p_request: request, p_person: personal, p_event: event
        });
        if (linked && error?.code === "PGRST202") {
            announce(document.documentElement.lang === "id" ? "Pembaruan SQL URL gambar belum terpasang. Pilih berkas atau hubungi admin." : "Image URL support is missing in Supabase. Choose a file or ask the admin to install the SQL update.");
            return;
        }
        if (error || !id) throw error || new Error("Missing submission ID");
        try { sessionStorage.removeItem(draftKey); } catch { /* Submission already accepted. */ }
        cover.reset();
        if (image) {
            await attachPhoto(id, data.session.user.id, image);
            return;
        }
        confirmSubmission(form, t("Submitted for review"),
            (document.documentElement.lang === "id" ? "Terima kasih! Tim kami akan meninjau kegiatanmu sebelum diterbitkan." : "Thank you! We’ll review your opportunity before publishing it."),
            "./volunteers.html", t("Browse opportunities"));
    } catch (error) {
        announce(editingEvent ? failureMessage(error) : t("Categories could not be loaded. Select Next Page to retry."));
    } finally {
        opportunity.inert = false;
        advance.disabled = back.disabled = false;
    }
});

if (client) {
    advance.disabled = true;
    try {
        await restoreAfterSignIn();
    } catch {
        announce(t("Your draft could not be restored completely. Check your entries before continuing."));
    } finally {
        advance.disabled = false;
    }
}

// This optional repair panel never resubmits the contribution or exposes someone else's listings.
async function recoverPhotos() {
    const { data } = await client.auth.getSession();
    const owner = data?.session?.user?.id;
    if (!owner) return;
    const { data: rows, error } = await client.rpc("vt_missing_covers_26");
    if (error || !Array.isArray(rows) || !rows.length || !form.isConnected) return;
    const box = document.createElement("details");
    box.id = "recover-cover";
    box.innerHTML = `<summary>${say("Add a photo to a pending submission", "Tambahkan foto ke pengajuan tertunda")}</summary>
       <fieldset><label>${say("Pending opportunity", "Kegiatan tertunda")}<select></select></label>
       <label>${say("Choose photo · JPG, PNG or WebP up to 5 MB", "Pilih foto · JPG, PNG, atau WebP hingga 5 MB")}<input type="file" accept="image/jpeg,image/png,image/webp"></label>
       <button type="button" class="btn btn-primary" disabled>${say("Attach photo", "Lampirkan foto")}</button></fieldset>
       <p role="status"></p>`;
    const select = box.querySelector("select"), input = box.querySelector("input");
    const button = box.querySelector("button"), result = box.querySelector("p");
    for (const row of rows) select.add(new Option(row.title + " · " + row.id.slice(0, 8), row.id));
    input.onchange = () => { button.disabled = !input.files.length; result.textContent = ""; };
    button.onclick = async () => {
        const photo = input.files[0], key = select.value;
        if (!photo || !key) return;
        const group = box.querySelector("fieldset");
        group.disabled = true;
        advance.disabled = true;
        result.textContent = t("Uploading photo…");
        try {
            const { prepareImage } = await import("./services/image-storage.service.js");
            const image = await prepareImage(photo, bucket);
            if (image.type !== "image/webp") throw new Error("MIME");
            await sendFile(key, owner, image);
            result.textContent = t("Photo uploaded. Your opportunity and photo will appear after approval.");
            select.remove(select.selectedIndex);
            input.value = "";
            button.disabled = true;
            group.hidden = !select.length;
        } catch (error) {
            result.textContent = /image|jpeg|webp/i.test(error.message || "") ? t("Choose a valid JPG, PNG or WebP up to 5 MB, or remove the photo.") : problem(error);
        } finally {
            group.disabled = false;
            advance.disabled = false;
        }
    };
    person.prepend(box);
    box.addEventListener("keydown", e => {
        if (e.key === "Enter" && e.target === input) e.stopPropagation();
    });
}
if (client) recoverPhotos().catch(() => { /* Standard submissions remain available. */ });
