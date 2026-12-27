import { supabase } from "./supabase.js";

const form = document.querySelector("#private-story-form");
const status = document.querySelector("#draft-status");
const submit = form.querySelector("#vt-draft-submit, #submit-draft");
const category = form.querySelector("#vt-draft-category, #category");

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

    form.hidden = true;
    owner = null;
    requestId = null;
    completed = false;
    busy = false;

    form.reset();
    submit.disabled = true;

    announce("Memeriksa akun...");

    try {
        const { data, error } =
            await supabase.auth.getUser();

        if (version !== revision) return;

        if (error || !data?.user) {
            announce(
                "Silakan login melalui website VolunTree."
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
                "Pengiriman naskah belum tersedia untuk akun ini."
            );
            return;
        }

        const categories = await supabase
            .from("volunteer_categories")
            .select("id,name_id,name_en")
            .order("name_id");

        if (version !== revision) return;
        if (categories.error) throw categories.error;

        category.replaceChildren(
            new Option("Pilih kategori", "")
        );

        for (const item of categories.data ?? []) {
            category.append(
                new Option(
                    item.name_id || item.name_en,
                    item.id
                )
            );
        }

        if (category.options.length < 2) {
            announce("Kategori belum tersedia.");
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
            "Naskah hanya dapat ditinjau oleh moderator."
        );

        form.hidden = false;
        submit.disabled = false;

    } catch {
        if (version !== revision) return;

        announce(
            "Form belum dapat dimuat. Muat ulang halaman."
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
        announce("Periksa panjang judul dan isi naskah.");
        return;
    }

    const contactPattern =
        /https?:\/\/|www\.|[\w.%+-]+@[\w.-]+\.[a-z]{2,}|\+?\d[\d ()-]{7,}\d/i;

    if (contactPattern.test(title + " " + content)) {
        announce(
            "Hapus informasi kontak dan tautan dari naskah."
        );
        return;
    }

    busy = true;
    submit.disabled = true;

    const controls = Array.from(form.elements);
    controls.forEach(control => control.disabled = true);

    announce("Mengirim naskah secara privat...");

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
            "vt_submit_story_draft",
            {
                p_request_id: requestId,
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

        form.reset();
        form.hidden = true;

        announce(
            "Naskah diterima secara privat. " +
            "Naskah belum dipublikasikan."
        );

    } catch (error) {
        if (version !== revision) return;

        const message = String(error?.message ?? "");

        if (message.includes("DUPLICATE_EXPERIENCE")) {

            announce(
                "Experience sudah pernah dikirim. " +
                "Silakan bagikan pengalaman baru " +
                "yang berbeda dari pengalaman sebelumnya."
            );

        } else if (message.includes("CONTENT_POLICY_VIOLATION")) {

            announce(
                "Naskah tidak dapat dikirim karena " +
                "terdeteksi berpotensi melanggar " +
                "pedoman komunitas VolunTree. " +
                "Silakan periksa dan perbaiki isi naskah."
            );

        } else if (message.includes("DAILY_LIMIT_REACHED")) {
            announce("Batas pengiriman harian tercapai.");
        } else if (
            message.includes("PENDING_LIMIT_REACHED")
        ) {
            announce("Antrean naskah akun ini sudah penuh.");
        } else if (
            message.includes("PERSONAL_CONTACT_NOT_ALLOWED")
        ) {
            announce("Hapus informasi kontak dari naskah.");
        } else if (
            message.includes("MEMBERSHIP_SUSPENDED")
        ) {
            announce("Pengiriman tidak tersedia untuk akun ini.");
        } else {
            announce(
                "Pengiriman belum dapat dikonfirmasi. " +
                "Silakan coba kembali."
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
        owner = null;
        requestId = null;
        form.reset();
        form.hidden = true;
        submit.disabled = true;

        announce("Sesi akun berubah. Muat ulang halaman.");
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
        "Bagikan pengalaman yang berbeda";

    const description = document.createElement("p");

    description.style.margin = "6px 0 0";

    description.textContent =
        "Pastikan isi Experience tidak sama dengan " +
        "naskah yang pernah kamu kirim sebelumnya. " +
        "Kamu tetap boleh membagikan pengalaman baru " +
        "dengan kategori atau topik yang sama.";

    notice.append(title, description);

    const feedback = document.createElement("div");

    feedback.id = "vt-submission-feedback";
    feedback.hidden = true;

    submit.before(notice, feedback);

    function classify(message) {

        if (/berhasil|diterima|received|successfully/i.test(message)) {
            return "success";
        }

        if (/mengirim|memproses|submitting|processing/i.test(message)) {
            return "loading";
        }

        if (
            /sudah pernah|hapus|ditolak|gagal|tidak dapat|belum dapat|batas|tercapai|melanggar|perbaiki|ditangguhkan|required|failed|invalid/i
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
                "Memeriksa dan mengirim naskah...";

            feedback.hidden = false;

        },
        true
    );

    syncFeedback();

})();
