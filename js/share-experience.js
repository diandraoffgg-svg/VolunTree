import { client, connectNavigation, readCategories, signIn } from "./data.js";
import { bucket, formats, maxBytes } from "./story-media.js";

const form = document.getElementById("story-form");
const fields = document.getElementById("editor-fields");
const action = document.getElementById("editor-action");
const status = document.getElementById("editor-status");
const preview = document.getElementById("preview");
const photo = form.elements.namedItem("photo");
let owner;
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
        catch { announce("The action could not be completed. Please try again."); }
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
    if (file && !formats.has(file.type)) error = "Choose a JPG, PNG or WebP image.";
    else if (file && (!file.size || file.size > maxBytes)) error = "Choose a nonempty image up to 5 MB.";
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
        announce("Sign in to share your volunteering experience.");
        offer("Sign in with Google", signIn);
        return;
    }
    try {
        const categories = await readCategories();
        if (version !== revision) return;
        if (!categories.length) throw new Error("No categories available");
        const options = categories.map(category => {
            const item = document.createElement("li");
            const label = document.createElement("label");
            label.className = "choice";
            const radio = document.createElement("input");
            radio.type = "radio";
            radio.name = "category_id";
            radio.value = category.id;
            radio.required = true;
            label.append(radio, document.createTextNode(category.name_en));
            item.append(label);
            return item;
        });
        document.getElementById("tag-options").replaceChildren(...options);
        announce("");
        fields.disabled = false;
        form.hidden = false;
    } catch {
        if (version !== revision) return;
        announce("Volunteer categories could not be loaded.");
        offer("Try again", () => openEditor(account));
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
    const values = Object.fromEntries(new FormData(form));
    const account = owner;
    const version = revision;
    if (!values.title.trim() || !values.content.trim()) {
        announce("Enter a title and a paragraph before submitting.");
        return;
    }
    fields.disabled = true;
    announce("Submitting for review…");
    try {
        const api = await import("./experience.js");
        const image = await uploadPhoto(account, photo.files[0]);
        if (revision !== version) return;
        await api.submitExperience({
            title: values.title, content: values.content, category_id: values.category_id,
            post_type: values.post_type, image_url: image
        }, requestId, account);
        if (revision !== version) return;
        submitted = true;
        form.reset();
        updatePreview();
        form.hidden = true;
        announce("Submitted for review. Your story will appear in the community after approval.");
        offer("Back to community", () => { location.href = "./community.html"; });
        action.focus();
    } catch {
        if (revision === version) announce("We couldn’t confirm submission. Your entries are still here. Please try again.");
    } finally {
        if (revision === version) fields.disabled = false;
    }
});

if (!client) {
    announce("Connect VolunTree’s Supabase client to submit a story.");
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
