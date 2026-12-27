import { t } from "./i18n.js";
import { categoryLabel, client, connectNavigation, readCategories, signIn } from "./data.js";
import { bucket, formats, maxBytes } from "./story-media.js";

import { audience, editorTools, myCode, say, inviteError } from './circles.js';

document.querySelector('.story-editor h1').textContent = say('Share your story','Bagikan ceritamu');
document.querySelector('.story-editor > p').textContent = say(
    'Share a volunteering experience for moderation.',
    'Bagikan pengalaman relawan untuk ditinjau.');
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

/* ==========================================
   VOLUNTREE COMMUNITY ACCESS
   Stage 53B.3E
   ========================================== */

async function showAccessRequest(account, version) {

    const current = () =>
        owner === account &&
        revision === version;

    const message = (en, id) => {
        if (current()) announce(say(en, id));
    };

    function checkMembership() {

        if (!current()) return;

        offer(
            say(
                "Refresh access status",
                "Perbarui status akses"
            ),
            () => {
                if (current()) {
                    return openEditor(account);
                }
            }
        );
    }

    async function verifySession() {

        if (!current()) {
            throw new Error("SESSION_CHANGED");
        }

        const { data, error } =
            await client.auth.getUser();

        if (
            error ||
            data?.user?.id !== account ||
            !current()
        ) {
            throw new Error("SESSION_CHANGED");
        }
    }

    function renderStatus(requestStatus) {

        if (!current()) return;

        form.hidden = true;

        switch (requestStatus) {

            case "not_requested":

                message(
                    "Request community access for review. Age verification is required before posting. Do not send identity documents.",
                    "Ajukan akses komunitas untuk ditinjau. Verifikasi usia diperlukan sebelum mengirim cerita. Jangan kirim dokumen identitas."
                );

                offer(
                    say(
                        "Request community access",
                        "Ajukan akses komunitas"
                    ),
                    submitRequest
                );

                break;

            case "pending":

                message(
                    "Your access request has been submitted and is pending review. Posting remains restricted until verification is completed.",
                    "Pengajuan akses berhasil dikirim dan menunggu peninjauan. Pengiriman cerita masih dibatasi hingga verifikasi selesai."
                );

                checkMembership();
                break;

            case "under_review":

                message(
                    "Your request is being reviewed. Community posting remains restricted.",
                    "Pengajuanmu sedang ditinjau. Pengiriman cerita masih dibatasi."
                );

                checkMembership();
                break;

            case "closed":

                message(
                    "Your request has been closed. Check your membership status or contact an authorized reviewer for assistance.",
                    "Pengajuan telah ditutup. Periksa status keanggotaan atau hubungi petugas berwenang untuk mendapatkan bantuan."
                );

                checkMembership();
                break;

            default:

                message(
                    "Access status is unavailable.",
                    "Status akses tidak tersedia."
                );

                checkMembership();
        }
    }

    async function submitRequest() {

        if (!current()) return;

        form.hidden = true;

        message(
            "Submitting access request...",
            "Mengirim pengajuan akses..."
        );

        try {

            await verifySession();

            const { data, error } = await client.rpc(
                "vt_request_community_access",
                {}
            );

            if (!current()) return;

            await verifySession();

            if (error) {

                const detail = String(error.message || "");

                if (detail.includes(
                    "VALID_AGE_PROFILE_REQUIRED"
                )) {

                    message(
                        "A valid age profile is required. Review your saved profile information.",
                        "Profil usia yang valid diperlukan. Periksa informasi profil yang tersimpan."
                    );

                    checkMembership();
                    return;
                }

                if (detail.includes(
                    "MEMBERSHIP_SUSPENDED"
                )) {

                    message(
                        "Community access is restricted. Contact an authorized reviewer.",
                        "Akses komunitas dibatasi. Hubungi petugas berwenang."
                    );

                    checkMembership();
                    return;
                }

                if (detail.includes(
                    "MEMBERSHIP_ALREADY_ACTIVE"
                )) {

                    if (current()) {
                        await openEditor(account);
                    }

                    return;
                }

                throw error;
            }

            if (
                !data ||
                typeof data.request_id !== "string" ||
                data.verification_granted !== false ||
                ![
                    "pending",
                    "under_review",
                    "closed"
                ].includes(data.status)
            ) {
                throw new Error(
                    "INVALID_REQUEST_RESPONSE"
                );
            }

            renderStatus(data.status);

        } catch {

            if (!current()) return;

            message(
                "The request could not be confirmed. Refresh your access status before trying again.",
                "Pengajuan belum dapat dikonfirmasi. Perbarui status akses sebelum mencoba kembali."
            );

            checkMembership();
        }
    }

    form.hidden = true;
    action.hidden = true;

    message(
        "Checking community access...",
        "Memeriksa akses komunitas..."
    );

    try {

        await verifySession();

        const { data, error } = await client.rpc(
            "vt_my_access_request",
            {}
        );

        if (!current()) return;

        if (error) throw error;

        await verifySession();

        if (
            !data ||
            typeof data.has_request !== "boolean"
        ) {
            throw new Error(
                "INVALID_STATUS_RESPONSE"
            );
        }

        if (data.has_request === false) {

            if (data.status !== "not_requested") {
                throw new Error(
                    "INVALID_REQUEST_STATUS"
                );
            }

            renderStatus("not_requested");

        } else {

            if (
                typeof data.request_id !== "string" ||
                ![
                    "pending",
                    "under_review",
                    "closed"
                ].includes(data.status)
            ) {
                throw new Error(
                    "INVALID_REQUEST_STATUS"
                );
            }

            renderStatus(data.status);
        }

    } catch {

        if (!current()) return;

        message(
            "Community access could not be checked. Please try again.",
            "Akses komunitas gagal diperiksa. Silakan coba kembali."
        );

        checkMembership();
    }
}

async function previewByline(account, version) {
    try {
        const { getMyAvatar } = await import("./services/image-storage.service.js");
        const profile = await getMyAvatar();
        if (version !== revision || account !== profile.id || !profile.url?.startsWith("https://")) return;
        const img = new Image(42,42);
        img.referrerPolicy = "no-referrer";
        img.alt = say("Your profile picture","Foto profil Anda");
        img.style.cssText="border-radius:50%;object-fit:cover;margin-inline-end:12px;vertical-align:middle";
        img.src = profile.url;
        await img.decode();
        if (version === revision) document.getElementById("circle-editor").prepend(img);
    } catch { /* Optional preview. */ }
}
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
        if (!['adult','youth'].includes(band)) {
            announce(say('Posting requires a verified age group. Please do not send ID documents.',
                'Kelompok usiamu perlu diverifikasi dulu. Jangan kirim dokumen identitas.'));
            await showAccessRequest(account, version);
            return;
        }
        classic = true;
        document.getElementById('circle-editor').textContent = say('Share a moderated story without personal contact details or invitations.', 'Bagikan cerita yang dimoderasi tanpa kontak pribadi atau undangan.');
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
        void previewByline(account,version);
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
        const api = await import("./experience.js?v=willow29");
        if (!['adult','youth'].includes(await audience())) throw new Error('Verification required');
        if (revision !== version) return;
        const image = await uploadPhoto(account, photo.files[0]);
        if (revision !== version) return;
        await api.submitExperience({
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
