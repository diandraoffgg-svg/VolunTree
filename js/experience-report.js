import { client } from "./data.js";
import { say } from "./circles.js";

const reasons = [
    ["violence", "Violence or threats", "Kekerasan atau ancaman"],
    ["bullying", "Bullying", "Perundungan"],
    ["hate", "Hate or discrimination", "Ujaran kebencian atau diskriminasi"],
    ["inappropriate_content", "Inappropriate content", "Konten tidak pantas"],
    ["spam", "Spam or scams", "Spam atau penipuan"],
    ["privacy", "Privacy violation", "Pelanggaran privasi"],
    ["dangerous_activity", "Dangerous activity", "Aktivitas berbahaya"],
    ["other", "Other", "Lainnya"]
];

function element(tag, text = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
}

function button(text) {
    const node = element("button", text);
    node.type = "button";
    node.className = "story-link";
    return node;
}

function validId(value) {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function createExperienceReport(post) {

    const wrapper = document.createElement("div");

    wrapper.className = "experience-report";

    wrapper.style.cssText =
        "display:block;margin-top:12px;";

    if (!validId(post?.id)) {
        return wrapper;
    }

    const trigger = button(
        say("Report experience", "Laporkan cerita")
    );

    trigger.style.cssText = `
        background:transparent;
        border:0;
        color:inherit;
        font:inherit;
        text-decoration:underline;
        cursor:pointer;
        padding:6px 0;
    `;

    trigger.setAttribute("aria-expanded", "false");

    const panel = document.createElement("section");

    panel.hidden = true;

    panel.style.cssText = `
        margin-top:12px;
        padding:18px;
        border:1px solid rgba(120,120,120,.4);
        border-radius:16px;
    `;

    const heading = element(
        "h3",
        say("Report this experience", "Laporkan pengalaman ini")
    );

    const introduction = element(
        "p",
        say(
            "Reports are private and reviewed by moderators.",
            "Laporan bersifat privat dan akan diperiksa moderator."
        )
    );

    const reasonLabel = element("label");

    reasonLabel.append(
        element(
            "span",
            say("Reason", "Alasan laporan")
        )
    );

    const reason = document.createElement("select");

    reason.required = true;

    reason.style.cssText = `
        display:block;
        width:100%;
        margin:8px 0 16px;
        padding:12px;
        border-radius:10px;
        font:inherit;
        color:inherit;
        background:transparent;
        border:1px solid currentColor;
    `;

    reason.append(
        new Option(
            say("Choose a reason", "Pilih alasan"),
            ""
        )
    );

    for (const [value, en, id] of reasons) {

        const option = new Option(
            say(en, id),
            value
        );

        option.style.color = "#203421";
        option.style.background = "#faf9f3";

        reason.append(option);
    }

    reasonLabel.append(reason);

    const detailsLabel = element("label");

    detailsLabel.append(
        element(
            "span",
            say(
                "Additional details (optional)",
                "Keterangan tambahan (opsional)"
            )
        )
    );

    const details = document.createElement("textarea");

    details.rows = 3;
    details.maxLength = 500;

    details.placeholder = say(
        "Explain the issue without including personal information.",
        "Jelaskan masalah tanpa menyertakan informasi pribadi."
    );

    details.style.cssText = `
        display:block;
        width:100%;
        box-sizing:border-box;
        padding:12px;
        margin-top:8px;
        border-radius:10px;
        color:inherit;
        background:transparent;
        border:1px solid currentColor;
        font:inherit;
        resize:vertical;
    `;

    detailsLabel.append(details);

    const status = element("p");

    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const submit = button(
        say("Submit report", "Kirim laporan")
    );

    submit.className = "ink-button";

    const cancel = button(
        say("Cancel", "Batal")
    );

    const actions = document.createElement("div");

    actions.style.cssText =
        "display:flex;gap:16px;flex-wrap:wrap;margin-top:14px;";

    actions.append(submit, cancel);

    let busy = false;
    let completed = false;
    let owner = null;

    function announce(en, id) {
        status.textContent = say(en, id);
    }

    function lock(value) {

        busy = value;

        submit.disabled = value || completed;
        cancel.disabled = value;
        reason.disabled = value || completed;
        details.disabled = value || completed;
        trigger.disabled = value || completed;
    }

    function setOpen(value) {
        panel.hidden = !value;

        trigger.setAttribute(
            "aria-expanded",
            String(value)
        );

        if (value) reason.focus();
    }

    trigger.addEventListener("click", async () => {

        if (busy || completed) return;

        if (!panel.hidden) {
            setOpen(false);
            return;
        }

        lock(true);

        try {

            if (!client) {
                throw new Error("CLIENT_UNAVAILABLE");
            }

            const { data, error } =
                await client.auth.getUser();

            if (!wrapper.isConnected) return;

            setOpen(true);

            if (error || !data?.user) {

                owner = null;

                announce(
                    "Sign in to report this experience.",
                    "Silakan login untuk melaporkan cerita."
                );

                return;
            }

            owner = data.user.id;

            announce(
                "Select a report reason.",
                "Pilih alasan laporan."
            );

        } catch {

            setOpen(true);

            announce(
                "Unable to check your account.",
                "Akun belum dapat diperiksa."
            );

        } finally {
            lock(false);
            submit.disabled = !owner || completed;
        }
    });

    cancel.addEventListener("click", () => {

        if (busy) return;

        reason.value = "";
        details.value = "";
        status.textContent = "";

        setOpen(false);
        trigger.focus();
    });

    submit.addEventListener("click", async () => {

        if (busy || completed || !owner) return;

        const selectedReason = reason.value;
        const notes = details.value.trim();
        const account = owner;

        if (!reasons.some(
            item => item[0] === selectedReason
        )) {

            announce(
                "Choose a report reason.",
                "Pilih alasan laporan terlebih dahulu."
            );

            reason.focus();
            return;
        }

        if (notes.length > 500) {

            announce(
                "Details must not exceed 500 characters.",
                "Keterangan maksimal 500 karakter."
            );

            return;
        }

        if (
            selectedReason === "other" &&
            notes.length < 10
        ) {

            announce(
                "Enter at least 10 characters of details.",
                "Masukkan keterangan minimal 10 karakter."
            );

            details.focus();
            return;
        }

        lock(true);

        announce(
            "Submitting report...",
            "Mengirim laporan..."
        );

        try {

            const current =
                await client.auth.getUser();

            if (!wrapper.isConnected) return;

            if (
                current.error ||
                current.data?.user?.id !== account
            ) {
                throw new Error("SESSION_CHANGED");
            }

            const { data, error } =
                await client.rpc(
                    "vt_report_experience",
                    {
                        p_post_id: post.id,
                        p_reason: selectedReason,
                        p_details: notes || null
                    }
                );

            if (!wrapper.isConnected) return;

            if (error) throw error;

            if (
                data?.success !== true ||
                typeof data?.duplicate !== "boolean"
            ) {
                throw new Error("INVALID_RESPONSE");
            }

            completed = true;

            announce(
                data.duplicate
                    ? "You have already reported this experience."
                    : "Report received. Thank you for helping keep the community safe.",

                data.duplicate
                    ? "Kamu sudah pernah melaporkan cerita ini."
                    : "Laporan diterima. Terima kasih telah membantu menjaga keamanan komunitas."
            );

            reasonLabel.hidden = true;
            detailsLabel.hidden = true;
            actions.hidden = true;

            details.value = "";

            trigger.textContent = say(
                "Reported",
                "Sudah dilaporkan"
            );

        } catch (error) {

            if (!wrapper.isConnected) return;

            const message = String(
                error?.message ?? ""
            );

            if (
                message.includes("POST_NOT_AVAILABLE")
            ) {

                announce(
                    "This experience is no longer available.",
                    "Cerita ini sudah tidak tersedia."
                );

            } else if (
                message.includes("REPORT_LIMIT_REACHED")
            ) {

                announce(
                    "Your daily report limit has been reached.",
                    "Batas laporan harian telah tercapai."
                );

            } else if (
                message.includes("SESSION_CHANGED") ||
                message.includes("AUTHENTICATION_REQUIRED")
            ) {

                owner = null;

                announce(
                    "Your account session has changed. Reload the page.",
                    "Sesi akun berubah. Muat ulang halaman."
                );

            } else {

                announce(
                    "Unable to confirm your report. Please try again.",
                    "Laporan belum dapat dikonfirmasi. Silakan coba kembali."
                );
            }

        } finally {

            lock(false);
            submit.disabled = !owner || completed;

        }
    });

    panel.append(
        heading,
        introduction,
        reasonLabel,
        detailsLabel,
        status,
        actions
    );

    wrapper.append(trigger, panel);

    return wrapper;
}
