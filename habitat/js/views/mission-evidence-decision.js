const t533 = (en, id) => document.documentElement.lang === "id" ? id : en;
import { supabase } from "../../../js/supabase.js";

// VT_EVIDENCE_DECISION_V1

// Keep disabled until authenticated image delivery,
// ownership isolation and review runtime are tested.
const LIVE_DECISIONS_ENABLED = true;

const UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function el(tag, text = "", className = "") {

    const node = document.createElement(tag);

    node.textContent = text;

    if (className) {
        node.className = className;
    }

    return node;
}

export function createEvidenceDecision(record) {

    const root = el(
        "section",
        "",
        "vt-evidence-decision"
    );

    root.style.marginTop = "16px";

    root.append(
        el("h4", "Evidence decision")
    );

    const status = el(
        "p",
        "",
        "vt-muted"
    );

    status.setAttribute("role", "status");

    root.append(status);

    if (!UUID.test(record?.id || "")) {

        status.textContent =
            "Invalid evidence reference.";

        return root;
    }

    if (record.review_status !== "pending") {

        status.textContent =
            "Evidence decision already recorded.";

        return root;
    }

    const rules = [

        "I have inspected the evidence image.",

        "The evidence does not expose faces, contact details, school identifiers or other sensitive personal information.",

        "The evidence is relevant to the mission and suitable for review."

    ];

    const checks = rules.map(text => {

        const label = el("label");

        label.style.cssText =
            "display:flex;gap:8px;align-items:flex-start;margin:8px 0";

        const checkbox =
            document.createElement("input");

        checkbox.type = "checkbox";

        label.append(
            checkbox,
            el("span", text)
        );

        root.append(label);

        return checkbox;
    });

    const actions = el("div");

    actions.style.cssText =
        "display:flex;gap:8px;flex-wrap:wrap;margin:12px 0";

    const accept = el(
        "button",
        "Accept evidence",
        "vt-button"
    );

    const reject = el(
        "button",
        "Reject evidence",
        "vt-button"
    );

    accept.type = "button";
    reject.type = "button";

    actions.append(accept, reject);

    root.append(actions);

    const notice = el(

        "p",

        "Evidence decisions do not approve missions or award XP.",

        "vt-muted"

    );

    root.append(notice);

    let busy = false;
    let finished = false;

    function previewReady() {
        const img = root.parentElement?.querySelector(
            ".vt-evidence-preview img"
        );

        return Boolean(
            img &&
            !img.hidden &&
            img.dataset.reviewReady === "yes" &&
            img.complete &&
            img.naturalWidth > 0 &&
            img.getAttribute("src")?.startsWith("blob:")
        );
    }

    function refresh() {

        const allowed =
            LIVE_DECISIONS_ENABLED &&
            !busy &&
            !finished;

        accept.disabled =

            !allowed || !previewReady() ||

            !checks.every(
                item => item.checked
            );

        const ready = previewReady();
        reject.disabled = !allowed || !ready;
        if (!busy && !finished && LIVE_DECISIONS_ENABLED)
            status.textContent = ready ? "" : (document.documentElement.lang === "id" ? "Buka gambar untuk memulai pemeriksaan." : "Open the image to start the review.");

        checks.forEach(item => {

            if (!ready) item.checked = false;
            item.disabled = !allowed || !ready;

        });
    }

    if (!LIVE_DECISIONS_ENABLED) {

        status.textContent =

            "Preparation mode. Decisions are locked until secure preview and authorization tests are complete.";

    }

    async function decide(decision) {

        if (

            !LIVE_DECISIONS_ENABLED ||

            busy ||

            finished ||

            !root.isConnected ||

            !previewReady() ||
            !["accepted", "rejected"]
                .includes(decision)

        ) return;

        const privacyChecked =
            checks.every(
                item => item.checked
            );

        if (

            decision === "accepted" &&

            (!privacyChecked || !previewReady())

        ) return;

        const confirmed = window.confirm(

            decision === "accepted"

                ? t533("Accept this evidence? This does not award XP.", "Terima bukti ini? Langkah ini belum memberikan XP.")

                : t533("Reject this evidence?", "Tolak bukti ini?")

        );

        if (!confirmed) return;

        busy = true;

        refresh();

        status.textContent =
            "Submitting evidence decision...";

        try {

            const { data: auth, error: authError } =
                await supabase.auth.getUser();

            if (

                authError ||

                !auth?.user?.id ||

                !root.isConnected

            ) {

                throw new Error("LOGIN_REQUIRED");

            }

            const actor = auth.user.id;
            if (!previewReady()) throw Error("PREVIEW_CLOSED");

            const { data, error } =
                await supabase.rpc(

                    "vt_admin_review_mission_evidence",

                    {

                        p_evidence_id: record.id,

                        p_action: decision,

                        p_privacy_confirmed:

                            decision === "accepted"

                                ? privacyChecked

                                : false

                    }

                );

            if (!root.isConnected) return;

            if (error) throw error;

            if (

                data?.success !== true ||

                data.evidence_id !== record.id ||

                data.review_status !== decision ||

                data.mission_approved !== false ||

                data.points_awarded !== 0 ||

                (

                    decision === "accepted" &&

                    data.privacy_checked !== true

                )

            ) {

                throw new Error(
                    "UNCONFIRMED_DECISION"
                );

            }

            const confirmation =
                await supabase.auth.getUser();

            if (

                confirmation.error ||

                confirmation.data?.user?.id !== actor ||

                !root.isConnected

            ) {

                throw new Error(
                    "SESSION_CHANGED"
                );

            }

            finished = true;

            status.textContent =

                t533("Evidence saved. Updating the list…", "Keputusan bukti tersimpan. Memperbarui daftar…");
            root.dispatchEvent(new CustomEvent("vt-evidence-saved", { bubbles: true }));

        } catch (error) {
            console.error("VT_EVIDENCE_DECISION_ERROR", error);

            // Do not automatically retry a decision
            // whose server-side outcome is uncertain.
            finished = true;

            status.textContent =

                t533("Decision could not be confirmed. Refresh the evidence list before attempting another decision.", "Keputusan belum terkonfirmasi. Perbarui daftar bukti sebelum mencoba lagi.");

        } finally {

            busy = false;

            refresh();

        }
    }

    checks.forEach(item => {

        item.addEventListener(
            "change",
            refresh
        );

    });

    accept.addEventListener(
        "click",
        () => decide("accepted")
    );

    reject.addEventListener(
        "click",
        () => decide("rejected")
    );

    root.addEventListener("vt-preview-change", refresh);

    refresh();

    return root;
}
