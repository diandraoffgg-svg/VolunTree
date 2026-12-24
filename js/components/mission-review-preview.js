
import {

    renderMissionReviewStatus

} from "./mission-review-status.js";

export function createMissionReviewPreview(

    language = "en"

) {

    const id = language === "id";

    const root = document.createElement("section");

    root.className = "vt-card vt-review-preview";

    root.dataset.preview = "true";

    const title = document.createElement("h2");

    title.textContent = id

        ? "Pratinjau Verifikasi Misi"

        : "Mission Review Preview";

    const notice = document.createElement("p");

    notice.className = "vt-notice";

    notice.textContent = id

        ? "Simulasi antarmuka. Tidak ada pengajuan, persetujuan, XP, atau perubahan database."

        : "Interface simulation only. No submission, approval, XP, or database changes.";

    const label = document.createElement("label");

    label.textContent = id

        ? "Status simulasi"

        : "Simulated status";

    const select = document.createElement("select");

    const statuses = [

        ["not_started", "Not started", "Belum dimulai"],

        ["not_submitted", "Not submitted", "Belum diajukan"],

        ["pending", "Pending", "Menunggu"],

        ["revision_required", "Revision", "Perlu perbaikan"],

        ["approved", "Approved", "Disetujui"],

        ["rejected", "Rejected", "Ditolak"],

        ["cancelled", "Cancelled", "Dibatalkan"]

    ];

    for (const [value, en, indonesian] of statuses) {

        const option = document.createElement("option");

        option.value = value;

        option.textContent = id
            ? indonesian
            : en;

        select.append(option);

    }

    label.append(select);

    const content = document.createElement("div");

    content.setAttribute(
        "aria-live",
        "polite"
    );

    function render() {

        const approved =
            select.value === "approved";

        content.replaceChildren(

            renderMissionReviewStatus({

                review_enabled: false,

                review_status: select.value,

                submission_status:

                    approved

                        ? "completed"

                        : "in_progress",

                points_awarded: 0

            }, language)

        );

    }

    select.addEventListener("change", render);

    root.append(
        title,
        notice,
        label,
        content
    );

    render();

    return {

        element: root,

        destroy() {

            select.removeEventListener(
                "change",
                render
            );

            root.remove();

        }

    };

}
