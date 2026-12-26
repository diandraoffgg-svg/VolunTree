import { t } from "./i18n.js";
import { categoryLabel, client, connectNavigation, readCategories, signIn } from "./data.js";
import { bucket, formats, maxBytes } from "./story-media.js";

import { audience, editorTools, myCode, say, inviteError } from './circles.js';

document.querySelector('.story-editor h1').textContent = say('Start a conversation','Mulai obrolan');
document.querySelector('.story-editor > p').textContent = say(
    'Tell your story, ask for advice or invite volunteers to work together.',
    'Ceritakan pengalamanmu, minta saran, atau ajak relawan lain berkolaborasi.');
const form = document.getElementById("story-form");
const fields = document.getElementById("editor-fields");
const action = document.getElementById("editor-action");
const status = document.getElementById("editor-status");
const preview = document.getElementById("preview");
const photo = form.elements.namedItem("photo");
let owner;
let classic = false;
let revision = 0;
let requestId;
let upload = null;
let previewURL = "";
let submitted = false;
const announce = message => { status.textContent = message; };
connectNavigation(announce);

function offer(label, handler) {
    action.hidden = false;
    action.textContent = label;
    action.onclick = async () => {
        action.disabled = true;
        try { await handler(); }
        catch { announce(t("The action could not be completed. Please try again.")); }
        finally { action.disabled = false; }
    };
}

function updatePreview() {
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = "";
    upload = null;
    preview.hidden = true;
    const file = photo.files[0];
    let error = "";
    if (file && !formats.has(file.type)) error = t("Choose a JPG, PNG or WebP image.");
    else if (file && (!file.size || file.size > maxBytes)) error = t("Choose a nonempty image up to 5 MB.");
    photo.setCustomValidity(error);
    if (error) return photo.reportValidity();
    if (file) {
        previewURL = URL.createObjectURL(file);
        preview.querySelector("img").src = previewURL;
        preview.hidden = false;
    }
}

photo.addEventListener("change", updatePreview);
document.getElementById("clear-photo").addEventListener("click", () => {
    photo.value = "";
    updatePreview();
    photo.focus();
});

async function openEditor(account) {
    const version = ++revision;
    form.hidden = true;
    action.hidden = true;
    if (!account) {
        announce(t("Sign in to share your volunteering experience."));
        offer(t("Sign in with Google"), signIn);
        return;
    }
    try {
        const band = await audience();
        if (version !== revision) return;
        if (band === 'unverified' || band === 'guest') {
            announce(say('Posting requires a verified age group. Please do not send ID documents.',
                'Kelompok usiamu perlu diverifikasi dulu. Jangan kirim dokumen identitas.'));
            offer(say('Ask about access','Tanya soal akses'),()=>{location.href='./contact.html';});
            return;
        }
        classic = band === 'classic';
        if (classic) document.getElementById('circle-editor').replaceChildren();
        else editorTools(band);
        const categories = await readCategories();
        if (version !== revision) return;
        if (!categories.length) throw new Error(t("No categories available"));
        const options = categories.map(category => {
            const item = document.createElement("li");
            const label = document.createElement("label");
            label.className = "choice";
            const radio = document.createElement("input");
            radio.type = "radio";
            radio.name = "category_id";
            radio.value = category.id;
            radio.required = true;
            label.append(radio, document.createTextNode(categoryLabel(category)));
            item.append(label);
            return item;
        });
        document.getElementById("tag-options").replaceChildren(...options);
        announce("");
        fields.disabled = false;
        form.hidden = false;
    } catch {
        if (version !== revision) return;
        announce(t("Volunteer categories could not be loaded."));
        offer(t("Try again"), () => openEditor(account));
    }
}

async function uploadPhoto(account, file) {
    if (!file) return null;
    const store = client.storage.from(bucket);
    if (!upload) {
        const path = account + "/" + crypto.randomUUID() + "." + formats.get(file.type);
        upload = { path, url: null };
    }
    const selected = upload;
    if (!selected.url) {
        const { error } = await store.upload(selected.path, file, { contentType: file.type, upsert: false });
        // A retry after an interrupted response can find the same immutable object.
        if (error && !["Duplicate","ResourceAlreadyExists","KeyAlreadyExists"].includes(error.error || error.code)) throw error;
        selected.url = store.getPublicUrl(selected.path).data.publicUrl;
    }
    return selected.url;
}

form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!owner || submitted || fields.disabled) return;
    const data = new FormData(form);
    const values = Object.fromEntries(data);
    const account = owner;
    const version = revision;
    if (!values.title.trim() || !values.content.trim()) {
        announce(t("Enter a title and a paragraph before submitting."));
        return;
    }
    fields.disabled = true;
    announce(t("Submitting for review…"));
    try {
        const api = await import("./experience.js");
        const code = classic ? null : await myCode(form.elements.share_code);
        if (revision !== version) return;
        const image = await uploadPhoto(account, photo.files[0]);
        if (revision !== version) return;
        await api.submitExperience({
            circle_tags: classic ? undefined : data.getAll('topics'), circle_invite: code,
            title: values.title, content: values.content, category_id: values.category_id,
            post_type: values.post_type, image_url: image
        }, requestId, account);
        if (revision !== version) return;
        submitted = true;
        status.classList.add("received");
        form.reset();
        updatePreview();
        form.hidden = true;
        announce(t("Submitted for review. Your story will appear in the community after approval."));
        offer(t("Back to community"), () => { location.href = "./community.html"; });
        action.focus();
    } catch (error) {
        if (revision === version) announce(error.message === 'invalid_invite' ? inviteError : t("We couldn’t confirm submission. Your entries are still here. Please try again."));
    } finally {
        if (revision === version) fields.disabled = false;
    }
});

if (!client) {
    announce(t("Connect VolunTree’s Supabase client to submit a story."));
} else {
    client.auth.onAuthStateChange((_event, session) => {
        const account = session?.user?.id ?? null;
        if (account === owner) return;
        owner = account;
        ++revision;
        form.hidden = true;
        action.hidden = true;
        form.reset();
        updatePreview();
        requestId = crypto.randomUUID();
        submitted = false;
        setTimeout(() => { if (owner === account) openEditor(account); }, 0);
    });
}
