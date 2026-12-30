import {
    createMissionReviewDecision
} from "./mission-review-decision.js?v=final40";

import {
    createMissionEvidenceInspector
} from "./mission-evidence.js?v=final40";

import {
    explorerRead,
    clearExplorerCache
} from "../services/explorer.js";

export async function createMissionReviewPanel(ui) {

    const {
        el,
        button,
        panel,
        table,
        metrics,
        notice,
        dateLabel
    } = ui;

    const root = el("section");
    root.id = "vt-mission-review-center";

    const controls = el("div", "", "vt-toolbar");
    const content = el("section");

    content.setAttribute("aria-live", "polite");

    let status = "pending";
    let offset = 0;
    let version = 0;

    // ==========================================
    // STATUS FILTER
    // ==========================================

    const filter = el("select");

    filter.id = "vt-review-status-filter";

    filter.setAttribute(
        "aria-label",
        "Mission review status"
    );

    const statuses = [
        ["pending", "Pending review"],
        ["approved", "Approved"],
        ["revision_required", "Revision required"],
        ["rejected", "Rejected"],
        ["cancelled", "Cancelled"]
    ];

    for (const [value, label] of statuses) {

        const option = el("option", label);

        option.value = value;

        filter.append(option);
    }

    filter.value = status;

    filter.addEventListener("change", () => {

        status = filter.value;
        offset = 0;

        load();

    });

    const refresh = button(
        "Refresh reviews",
        () => {

            clearExplorerCache();

            load();

        }
    );

    controls.append(filter, refresh);

    root.append(
        el("h2", "Mission Review Center"),
        controls,
        content
    );

    // ==========================================
    // LOAD REVIEW DATA
    // ==========================================

    root.addEventListener("vt-review-saved",()=>{clearExplorerCache();load()});
    async function load(initial = false) {

        if (!initial && !root.isConnected) {
            return;
        }

        const ticket = ++version;

        content.dataset.status = "loading";

        content.replaceChildren(
            notice("Loading mission reviews...")
        );

        const current = () => (

            ticket === version &&

            (
                initial ||
                root.isConnected
            )

        );

        try {

            const data = await explorerRead(

                "vt_admin_mission_reviews",

                {
                    p_status: status,
                    p_limit: 20,
                    p_offset: offset
                }

            );

            if (!current()) return;

            if (!Array.isArray(data?.items)) {

                throw new Error(
                    "INVALID_REVIEW_QUEUE_CONTRACT"
                );

            }

            const summary = data.summary || {};

            // ==================================
            // FEATURE STATUS
            // ==================================

            const header = notice(

                data.review_enabled === true

                    ? (document.documentElement.lang==="id"?"Buka pengajuan di bawah tabel. Tinjau bukti sebelum memutuskan misi.":"Open a request below the table. Review its evidence before deciding the mission.")

                    : "Mission review is currently disabled. Existing mission completion remains available."

            );

            // ==================================
            // SUMMARY METRICS
            // ==================================

            const overview = metrics([

                ["Pending", summary.pending ?? 0],

                ["Approved", summary.approved ?? 0],

                ["Revision",
                    summary.revision_required ?? 0],

                ["Rejected", summary.rejected ?? 0]

            ]);

            // ==================================
            // REVIEW DIRECTORY
            // ==================================

            const records = table(

                [
                    "Mission",
                    "Participant",
                    "Attempt",
                    "Status",
                    "Submitted",
                    "Approval eligibility"
                ],

                data.items.map(item => [

                    item.title_id ||
                    item.title_en ||
                    "Mission",

                    item.display_name ||
                    "Participant",

                    item.attempt_number,

                    item.review_status,

                    dateLabel(item.submitted_at),

                    item.can_review === true

                        ? "Eligible"

                        : "Unavailable"

                ])

            );

            // ==================================
            // PAGINATION
            // ==================================

            const pagination = el(
                "div",
                "",
                "vt-toolbar"
            );

            const previous = button(
                "Previous",
                () => {

                    offset = Math.max(
                        0,
                        offset - 20
                    );

                    load();

                }
            );

            previous.disabled = offset === 0;

            const next = button(
                "Next",
                () => {

                    offset += 20;

                    load();

                }
            );

            next.disabled = data.has_more !== true;

            pagination.append(

                previous,

                el(
                    "span",
                    `${data.total ?? 0} records`
                ),

                next

            );

            // ==================================
            // REVIEW DETAILS
            // ==================================

            const details = el("div");

            for (const item of data.items) {

                const disclosure = el("details");
                disclosure.className="vt-request40";

                const heading = el(

                    "summary",

                    `${
                        (document.documentElement.lang==="id" ? item.title_id : item.title_en) || item.title_en || "Mission"
                    } — ${document.documentElement.lang==="id"?"Percobaan":"Attempt"} ${
                        item.attempt_number
                    }`

                );

                disclosure.append(

                    heading,

                    el("h4", "Reflection"),

                    el(
                        "p",
                        item.reflection || "Unavailable"
                    ),

                    el("h4", "Evidence summary"),

                    el(
                        "p",
                        item.evidence_summary ||
                        "Unavailable"
                    ),

                    el("h4", "Review decision"),

                    el(
                        "p",
                        item.review_reason ||
                        "No decision recorded"
                    ),

                    notice(

                        item.mission_version_matches
                            === true

                            ? "Mission version matches the submission."

                            : "Mission version changed. Approval requires further review."

                    )

                );

                disclosure.append(

                    createMissionEvidenceInspector(
                        item,
                        ui
                    )

                );

                disclosure.append(createMissionReviewDecision(item));
        disclosure.querySelectorAll(":scope > p").forEach(node=>node.translate=false);
                if (item.review_status === "pending" && item.can_review === true) {
                    function openEvidence533() {
                        if (!disclosure.open || !disclosure.isConnected) return;
                        disclosure.removeEventListener("toggle", openEvidence533);
                        const list = disclosure.querySelector(".vt-mission-evidence-inspector");
                        if (list && !list.dataset.started533) list.querySelector("button")?.click();
                    }
                    disclosure.addEventListener("toggle", openEvidence533);
                }
                details.append(disclosure);

            }

            // ==================================
            // FINAL RENDER
            // ==================================

            content.replaceChildren(

                header,

                overview,

                panel(
                    "Mission review queue",
                    [
                        records,
                        pagination
                    ]
                ),

                details

            );

            content.dataset.status = "ready";

            content.dataset.reviewEnabled =
                String(
                    data.review_enabled === true
                );

        } catch (error) {

            if (!current()) return;

            content.replaceChildren(

                notice(
                    `Mission review unavailable: ${error.message}`
                )

            );

            content.dataset.status = "error";

        }

    }

    await load(true);

    return root;
}
