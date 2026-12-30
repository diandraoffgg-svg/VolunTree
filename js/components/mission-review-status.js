import {
    getMyMissionReview
} from "../services/mission-review.service.js";

const COPY = {

    en: {

        title: "Mission Review",

        disabled: "Mission review is currently unavailable.",

        not_started: "Start this mission first.",

        not_submitted: "No review has been submitted.",

        pending: "Waiting for an independent reviewer.",

        approved: "Mission review approved.",

        revision_required: "Revision required.",

        rejected: "This review has been closed without approval.",

        cancelled: "Previous review cancelled.",

        unknown: "Review status unavailable.",

        loading: "Loading review status...",

        points: "XP awarded",

        feedback: "Review feedback",

        refresh: "Refresh status",

        error: "Unable to load review status."

    },

    id: {

        title: "Verifikasi Misi",

        disabled: "Verifikasi misi belum tersedia.",

        not_started: "Mulai misi terlebih dahulu.",

        not_submitted: "Belum ada pengajuan verifikasi.",

        pending: "Menunggu pemeriksaan independen.",

        approved: "Verifikasi misi disetujui.",

        revision_required: "Perbaikan diperlukan.",

        rejected: "Verifikasi ditutup tanpa persetujuan.",

        cancelled: "Pengajuan sebelumnya dibatalkan.",

        unknown: "Status verifikasi tidak tersedia.",

        loading: "Memuat status verifikasi...",

        points: "XP diperoleh",

        feedback: "Masukan pemeriksa",

        refresh: "Perbarui status",

        error: "Status verifikasi gagal dimuat."

    }

};

function el(tag, text = "", className = "") {

    const node = document.createElement(tag);

    node.textContent = String(text ?? "");

    if (className) {
        node.className = className;
    }

    return node;

}

export function renderMissionReviewStatus(
    data,
    language = "en"
) {

    const t = COPY[
        language === "id" ? "id" : "en"
    ];

    const body = el(
        "div",
        "",
        "vt-review-status-body"
    );

    const status =
        typeof data?.review_status === "string"
            ? data.review_status
            : "unknown";

    const supported = [

        "not_started",

        "not_submitted",

        "pending",

        "approved",

        "revision_required",

        "rejected",

        "cancelled"

    ];

    const label = supported.includes(status)

        ? t[status]

        : t.unknown;

    const rewarded =

        status === "approved" &&

        data?.submission_status === "completed" &&

        Number.isSafeInteger(data?.points_awarded) &&

        data.points_awarded >= 0;

    const xp = rewarded
        ? data.points_awarded
        : 0;

    const statusText = el(
        "p",
        label,
        "vt-notice"
    );

    statusText.dataset.reviewStatus = status;

    const reward = el(
        "p",
        `${t.points}: ${xp}`,
        "vt-review-reward"
    );

    reward.dataset.awardedPoints = String(xp);

    body.append(
        statusText,
        reward
    );

    if (data?.review_enabled !== true) {

        body.append(

            el(
                "p",
                t.disabled,
                "vt-muted"
            )

        );

    }

    if (
        typeof data?.review_reason === "string" &&
        data.review_reason.trim()
    ) {

        body.append(

            el("h3", t.feedback),

            el(
                "p",
                data.review_reason,
                "vt-review-feedback"
            )

        );

    }

    return body;

}

export function createMissionReviewStatus({

    missionId,

    language =
    document.documentElement.lang,

    loadStatus =
    getMyMissionReview

} = {}) {

    const lang =
        language === "id" ? "id" : "en";

    const t = COPY[lang];

    const root = el(
        "section",
        "",
        "vt-card vt-mission-review-status"
    );

    const content = el("div");

    content.setAttribute(
        "aria-live",
        "polite"
    );

    const refresh = el(
        "button",
        t.refresh,
        "vt-button secondary"
    );

    refresh.type = "button";

    let generation = 0;

    let disposed = false;

    async function load() {

        if (disposed) return;

        const ticket = ++generation;

        root.dataset.status = "loading";

        root.setAttribute(
            "aria-busy",
            "true"
        );

        refresh.disabled = true;

        content.replaceChildren(
            el("p", t.loading)
        );

        try {

            const result =
                await loadStatus(missionId);

            if (
                disposed ||
                ticket !== generation
            ) return;

            content.replaceChildren(

                renderMissionReviewStatus(
                    result,
                    lang
                )

            );

            root.dataset.status = "ready";

            root.dataset.reviewEnabled =
                String(
                    result.review_enabled === true
                );

        } catch {

            if (
                disposed ||
                ticket !== generation
            ) return;

            content.replaceChildren(
                el("p", t.error)
            );

            root.dataset.status = "error";

            delete root.dataset.reviewEnabled;

        } finally {

            if (
                !disposed &&
                ticket === generation
            ) {

                root.setAttribute(
                    "aria-busy",
                    "false"
                );

                refresh.disabled = false;

            }

        }

    }

    refresh.addEventListener(
        "click",
        load
    );

    root.append(

        el("h2", t.title),

        content,

        refresh

    );

    function destroy() {

        disposed = true;

        generation++;

        refresh.removeEventListener(
            "click",
            load
        );

        content.replaceChildren();

        root.remove();

    }

    return {

        element: root,

        load,

        destroy

    };

}