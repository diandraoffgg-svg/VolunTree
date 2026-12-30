import { supabase } from "./supabase.js";

const form = document.querySelector("#private-story-form");
const status = document.querySelector("#draft-status");
const submit = form.querySelector("#vt-draft-submit, #submit-draft");
const category = form.querySelector("#vt-draft-category, #category");

// The author sees their own photo before deciding whether to attach it.
const idLanguage = document.documentElement.lang === "id";
const say = (en, id) => idLanguage ? id : en;
// The standalone editor has no navbar or preferences module.
if (!document.getElementById("vt-private-editor")) {
    document.querySelectorAll("[data-en][data-id]").forEach(node => {
        node.textContent = say(node.dataset.en, node.dataset.id);
    });
}

// Browser validation normally follows the device language.
form.addEventListener("invalid", event => {
    const field = event.target;
    const message = field.type === "checkbox"
        ? say("Please agree to the community guidelines.", "Setujui pedoman komunitas terlebih dahulu.")
        : field.tagName === "SELECT"
            ? say("Choose an option.", "Pilih salah satu opsi.")
            : say("Enter " + field.minLength + "–" + field.maxLength + " characters.",
                "Masukkan " + field.minLength + "–" + field.maxLength + " karakter.");
    field.setCustomValidity(message);
}, true);
for (const type of ["input", "change"]) {
    form.addEventListener(type, event => event.target.setCustomValidity?.(""));
}
form.addEventListener("reset", () => {
    for (const field of form.elements) field.setCustomValidity?.("");
});

const choice = document.createElement("label");
choice.style.cssText = "display:flex;align-items:center;gap:14px;padding:16px 0;line-height:1.5;cursor:pointer";
const image = new Image(48, 48);
image.alt = say("Your profile picture", "Foto profil Anda");
image.referrerPolicy = "no-referrer";
image.style.cssText = "width:48px;height:48px;object-fit:cover;border-radius:50%;flex:none";
const consent = document.createElement("input");
consent.type = "checkbox";
consent.autocomplete = "off";
consent.style.cssText = "width:20px;height:20px;flex:none;accent-color:#556f30;margin:0";
const copy = document.createElement("span");
copy.textContent = say(
    "Show this profile photo if my story is published. Readers may recognize me. Leave unchecked to stay anonymous.",
    "Tampilkan foto profil ini jika cerita saya diterbitkan. Pembaca bisa mengenali saya. Biarkan kosong agar tetap anonim."
);
choice.append(image, copy, consent);
let photoRef = null;
function clearChoice() {
    choice.remove();
    consent.checked = false;
    image.removeAttribute("src");
    photoRef = null;
}
async function previewPhoto(account, version) {
    try {
        const { getMyAvatar } = await import("./services/image-storage.service.js");
        const profile = await getMyAvatar();
        if (version !== revision || profile.id !== account || !profile.url?.startsWith("https://")) return;
        image.src = profile.url;
        await image.decode();
        if (version !== revision || owner !== account || busy || completed) return;
        photoRef = profile.avatar_path || profile.avatar_url;
        form.prepend(choice);
    } catch { /* Posting anonymously still works without a saved picture. */ }
}
let owner = null;
let requestId = null;
let revision = 0;
let busy = false;
let completed = false;

function announce(message) {
    status.textContent = message;
}

async function initialize() {
    const version = ++revision;
    clearChoice();

    form.hidden = true;
    owner = null;
    requestId = null;
    completed = false;
    busy = false;

    form.reset();
    submit.disabled = true;

    announce(say("Checking your account…", "Memeriksa akun..."));

    try {
        const { data, error } =
            await supabase.auth.getUser();

        if (version !== revision) return;

        if (error || !data?.user) {
            announce(
                say("Please sign in to VolunTree.", "Silakan login melalui website VolunTree.")
            );
            return;
        }

        const account = data.user.id;

        const age = await supabase.rpc(
            "vt_my_age_classification"
        );

        if (version !== revision) return;
        if (age.error) throw age.error;

        if (
            age.data?.profile_complete !== true ||
            !["adult", "youth"].includes(
                age.data?.age_group
            )
        ) {
            announce(
                say("Story submissions are not yet available for this account.", "Pengiriman naskah belum tersedia untuk akun ini.")
            );
            return;
        }

        const categories = await supabase
            .from("volunteer_categories")
            .select("id,name_id,name_en")
            .order(idLanguage ? "name_id" : "name_en");

        if (version !== revision) return;
        if (categories.error) throw categories.error;

        category.replaceChildren(
            new Option(say("Choose a category", "Pilih kategori"), "")
        );

        for (const item of categories.data ?? []) {
            category.append(
                new Option(
                    idLanguage ? item.name_id || item.name_en : item.name_en || item.name_id,
                    item.id
                )
            );
        }

        if (category.options.length < 2) {
            announce(say("No categories are available yet.", "Kategori belum tersedia."));
            return;
        }

        const current =
            await supabase.auth.getUser();

        if (version !== revision) return;

        if (
            current.error ||
            current.data?.user?.id !== account
        ) {
            return;
        }

        owner = account;
        requestId = crypto.randomUUID();

        announce(
            document.getElementById("vt-private-editor") ? "" : say("Only moderators can review your draft.", "Naskah hanya dapat ditinjau oleh moderator.")
        );

        form.hidden = false;
        void previewPhoto(account, version);
        submit.disabled = false;

    } catch {
        if (version !== revision) return;

        announce(
            say("The form could not load. Please reload the page.", "Form belum dapat dimuat. Muat ulang halaman.")
        );
    }
}

form.addEventListener("submit", async event => {
    event.preventDefault();

    if (
        busy ||
        completed ||
        !owner ||
        !requestId ||
        !form.reportValidity()
    ) return;

    const version = revision;
    const account = owner;

    const title = form
        .querySelector("#vt-draft-title, #title").value.trim();

    const content = form
        .querySelector("#vt-draft-content, textarea#content").value.trim();

    const postType = form
        .querySelector("#vt-draft-post-type, #post-type").value;

    const categoryId = category.value;

    if (
        title.length < 5 ||
        title.length > 120 ||
        content.length < 30 ||
        content.length > 2000
    ) {
        announce(say("Use 5–120 characters for the title and 30–2,000 for the story.", "Periksa panjang judul dan isi naskah."));
        return;
    }

    const contactPattern =
        /https?:\/\/|www\.|[\w.%+-]+@[\w.-]+\.[a-z]{2,}|\+?\d[\d ()-]{7,}\d/i;

    if (contactPattern.test(title + " " + content)) {
        announce(
            say("Remove contact details and links from your story.", "Hapus informasi kontak dan tautan dari naskah.")
        );
        return;
    }

    busy = true;
    submit.disabled = true;

    const controls = Array.from(form.elements);
    controls.forEach(control => control.disabled = true);

    announce(say("Submitting your draft privately…", "Mengirim naskah secara privat..."));

    try {
        const current =
            await supabase.auth.getUser();

        if (version !== revision) return;

        if (
            current.error ||
            current.data?.user?.id !== account
        ) {
            throw new Error("SESSION_CHANGED");
        }

        const { data, error } = await supabase.rpc(
            consent.checked && photoRef ? "vt_submit_story_draft_29" : "vt_submit_story_draft",
            {
                p_request_id: requestId,
                ...(consent.checked && photoRef ? { p_photo_ref: photoRef } : {}),
                p_title: title,
                p_content: content,
                p_post_type: postType,
                p_category_id: categoryId
            }
        );

        if (version !== revision) return;
        if (error) throw error;
        if (
            data?.rejected === true &&
            data?.code === "CONTENT_POLICY_VIOLATION" &&
            data?.published === false
        ) {
            throw new Error("CONTENT_POLICY_VIOLATION");
        }


        if (
            data?.success !== true ||
            data?.published !== false ||
            typeof data?.draft_id !== "string"
        ) {
            throw new Error("INVALID_RESPONSE");
        }

        completed = true;
        clearChoice();

        form.reset();
        form.hidden = true;

        announce(
            say("Thank you! Moderators received your draft privately. It has not been published.", "Naskah diterima secara privat. Naskah belum dipublikasikan.")
        );

    } catch (error) {
        if (version !== revision) return;

        const message = String(error?.message ?? "");

        if (message.includes("PHOTO_CHANGED")) {
            announce(say("Your picture changed. Reload before submitting.", "Foto berubah. Muat ulang sebelum mengirim."));
        } else if (consent.checked && ["PGRST202", "42883"].includes(error?.code)) {
            announce(say("Photo sharing needs the Community 29 SQL update. You can still submit anonymously.", "Fitur foto perlu pembaruan SQL Community 29. Anda tetap bisa mengirim secara anonim."));
        } else if (message.includes("DUPLICATE_EXPERIENCE")) {

            announce(
                say("You have already submitted this story. Please share a different experience.", "Cerita ini sudah pernah dikirim. Silakan bagikan pengalaman baru yang berbeda dari pengalaman sebelumnya.")
            );

        } else if (message.includes("CONTENT_POLICY_VIOLATION")) {

            announce(
                say("Your draft may violate the VolunTree community guidelines. Please review and revise it before submitting again.", "Naskah tidak dapat dikirim karena terdeteksi berpotensi melanggar pedoman komunitas VolunTree. Silakan periksa dan perbaiki isi naskah.")
            );

        } else if (message.includes("DAILY_LIMIT_REACHED")) {
            announce(say("You have reached the daily submission limit.", "Batas pengiriman harian tercapai."));
        } else if (
            message.includes("PENDING_LIMIT_REACHED")
        ) {
            announce(say("You have too many drafts awaiting review. Please wait before submitting another.", "Antrean naskah akun ini sudah penuh."));
        } else if (
            message.includes("PERSONAL_CONTACT_NOT_ALLOWED")
        ) {
            announce(say("Remove contact details from your story.", "Hapus informasi kontak dari naskah."));
        } else if (
            message.includes("MEMBERSHIP_SUSPENDED")
        ) {
            announce(say("Submissions are unavailable for this account.", "Pengiriman tidak tersedia untuk akun ini."));
        } else {
            announce(
                say("We could not confirm your submission. Please try again.", "Pengiriman belum dapat dikonfirmasi. Silakan coba kembali.")
            );
        }

    } finally {
        if (version === revision) {
            busy = false;

            controls.forEach(control => {
                control.disabled = completed;
            });
        }
    }
});

supabase.auth.onAuthStateChange((event, session) => {
    if (
        event === "SIGNED_OUT" ||
        (owner && session?.user?.id !== owner)
    ) {
        ++revision;
        clearChoice();
        owner = null;
        requestId = null;
        form.reset();
        form.hidden = true;
        submit.disabled = true;

        announce(say("Your session changed. Reload the page.", "Sesi akun berubah. Muat ulang halaman."));
    }
});

initialize();


// Stage 54G.1.1 - Submission feedback.
(() => {

    const form = document.querySelector(
        "#private-story-form"
    );

    const originalStatus = document.querySelector(
        "#draft-status"
    );

    const submit = form?.querySelector(
        "#vt-draft-submit, #submit-draft"
    );

    if (!form || !originalStatus || !submit) {
        return;
    }

    const style = document.createElement("style");

    style.textContent = `
        .vt-submission-notice {
            margin:16px 0;
            padding:14px 16px;
            border:1px solid #b99b62;
            border-radius:12px;
            color:#72501b;
            background:#fff4dc;
            font-size:14px;
            line-height:1.6;
        }

        #vt-submission-feedback {
            margin:14px 0;
            padding:14px 16px;
            border-radius:12px;
            font-size:14px;
            line-height:1.6;
            overflow-wrap:anywhere;
        }

        #vt-submission-feedback[hidden] {
            display:none !important;
        }

        #vt-submission-feedback[data-state="error"] {
            color:#842929;
            background:#fff0ee;
            border:1px solid #d69b96;
        }

        #vt-submission-feedback[data-state="success"] {
            color:#285c37;
            background:#eaf5e8;
            border:1px solid #9fbd9c;
        }

        #vt-submission-feedback[data-state="loading"],
        #vt-submission-feedback[data-state="info"] {
            color:#34516a;
            background:#edf4fa;
            border:1px solid #b0c6d9;
        }
    `;

    document.head.append(style);

    const notice = document.createElement("aside");

    notice.className = "vt-submission-notice";

    const title = document.createElement("strong");

    title.textContent =
        say("Share a different experience", "Bagikan pengalaman yang berbeda");

    const description = document.createElement("p");

    description.style.margin = "6px 0 0";

    description.textContent =
        say("Please share a new story. You can write about the same topic or category, but the text must be different from earlier submissions.", "Pastikan isi cerita tidak sama dengan naskah yang pernah kamu kirim sebelumnya. Kamu tetap boleh membagikan pengalaman baru dengan kategori atau topik yang sama.");

    notice.append(title, description);

    const feedback = document.createElement("div");

    feedback.id = "vt-submission-feedback";
    feedback.hidden = true;

    if (!form.querySelector("#vt-originality")) submit.before(notice);
    submit.before(feedback);

    function classify(message) {

        if (/berhasil|diterima|received|successfully/i.test(message)) {
            return "success";
        }

        if (/mengirim|memproses|submitting|processing/i.test(message)) {
            return "loading";
        }

        if (
            /already submitted|remove contact|may violate|limit|too many|unavailable|could not|use 5|picture changed|photo sharing|periksa|antrean|sudah pernah|hapus|ditolak|gagal|tidak dapat|belum dapat|batas|tercapai|melanggar|perbaiki|ditangguhkan|required|failed|invalid/i
                .test(message)
        ) {
            return "error";
        }

        return "info";
    }

    function syncFeedback() {

        const message =
            originalStatus.textContent.trim();

        if (!message || form.hidden) {

            feedback.hidden = true;
            feedback.textContent = "";

            return;
        }

        feedback.dataset.state =
            classify(message);

        feedback.textContent = message;
        feedback.hidden = false;

        if (
            feedback.dataset.state === "error" &&
            feedback.isConnected
        ) {

            feedback.scrollIntoView({
                behavior: "smooth",
                block: "nearest"
            });

        }
    }

    const statusObserver = new MutationObserver(
        syncFeedback
    );

    statusObserver.observe(
        originalStatus,
        {
            childList: true,
            characterData: true,
            subtree: true
        }
    );

    const formObserver = new MutationObserver(
        syncFeedback
    );

    formObserver.observe(form, {
        attributes: true,
        attributeFilter: ["hidden"]
    });

    form.addEventListener(
        "submit",
        () => {

            if (!form.checkValidity()) return;

            feedback.dataset.state = "loading";

            feedback.textContent =
                say("Checking and submitting your draft…", "Memeriksa dan mengirim naskah...");

            feedback.hidden = false;

        },
        true
    );

    syncFeedback();

})();
