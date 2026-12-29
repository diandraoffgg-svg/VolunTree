import { supabase } from "../../../js/supabase.js";

// VT_RAPID_MISSION_DECISION_V1
const LIVE_MISSION_DECISIONS = true;

const UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function el(tag, text = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
}

export function createMissionReviewDecision(item) {
    const root = el("section");
    root.className = "vt-mission-review-decision";
    root.style.marginTop = "20px";

    root.append(el("h4", "Mission decision"));

    const status = el("p");
    status.setAttribute("role", "status");

    root.append(status);

    if (!UUID.test(item?.request_id || "")) {
        status.textContent = "Invalid review reference.";
        return root;
    }

    if (item.review_status !== "pending") {
        status.textContent =
            "This review is no longer pending.";
        return root;
    }

    const points = Number(item.possible_points);

    const reward = el(
        "p",
        Number.isFinite(points) && points >= 0
            ? (document.documentElement.lang==="id"?`Potensi penghargaan: ${points} XP`:`Possible reward: ${points} XP`)
            : "Reward determined by the server."
    );

    root.append(reward);

    const reasonLabel = el(
        "label",
        "Moderator decision reason"
    );

    const reason = el("textarea");
    reason.rows = 3;
    reason.minLength = 10;
    reason.maxLength = 500;
    reason.placeholder =
        document.documentElement.lang==="id"?"Jelaskan alasan keputusan ini.":"Explain the reason for this decision.";

    reason.style.cssText =
        "display:block;width:100%;margin:8px 0";

    reasonLabel.append(reason);
    root.append(reasonLabel);

    const confirmation = el("label");

    const checked = el("input");
    checked.type = "checkbox";

    confirmation.append(
        checked,
        el(
            "span",
            " I have reviewed the mission requirements and evidence."
        )
    );

    root.append(confirmation);

    const actions = el("div");

    actions.style.cssText =
        "display:flex;gap:8px;flex-wrap:wrap;margin:12px 0";

    const decisions = [
        ["approved", "Approve mission"],
        ["revision_required", "Request revision"],
        ["rejected", "Reject mission"]
    ];

    let busy = false;
    let finished = false;

    const buttons = decisions.map(([decision, label]) => {
        const button = el("button", label);

        button.type = "button";
        button.className = "vt-button";

        button.addEventListener(
            "click",
            () => submit(decision)
        );

        actions.append(button);

        return button;
    });

    root.append(actions);

    function eligible() {
        const length = reason.value.trim().length;

        return (
            LIVE_MISSION_DECISIONS &&
            item.can_review === true &&
            checked.checked &&
            length >= 10 &&
            length <= 500 &&
            !busy &&
            !finished &&
            root.isConnected
        );
    }

    function refresh() {
        buttons.forEach(button => {
            button.disabled = !eligible();
        });

        reason.disabled = busy || finished;
        checked.disabled = busy || finished;
    }

    async function submit(decision) {
        if (!eligible()) return;

        if (!decisions.some(([value]) =>
            value === decision
        )) return;

        if (!window.confirm(
            "Submit this mission decision?"
        )) return;

        busy = true;
        refresh();

        status.textContent =
            "Submitting decision...";

        try {
            const auth =
                await supabase.auth.getUser();

            if (
                auth.error ||
                !auth.data?.user ||
                !root.isConnected
            ) {
                throw new Error("LOGIN_REQUIRED");
            }

            const { data, error } =
                await supabase.rpc(
                    "vt_decide_mission_review",
                    {
                        p_request_id: item.request_id,
                        p_action: decision,
                        p_reason: reason.value.trim()
                    }
                );

            if (error || data?.success !== true) {
                throw new Error("DECISION_UNCONFIRMED");
            }

            finished = true;

            status.textContent =
                "Decision submitted. Refresh the review list to confirm the final result.";
            root.dispatchEvent(new CustomEvent("vt-review-saved",{bubbles:true}));

        } catch {
            finished = true;

            status.textContent =
                "Decision could not be confirmed. Refresh the review list before retrying.";

        } finally {
            busy = false;
            refresh();
        }
    }

    reason.addEventListener("input", refresh);
    checked.addEventListener("change", refresh);

    status.textContent =
        LIVE_MISSION_DECISIONS && item.can_review===true
        ? (document.documentElement.lang==="id"?"Tinjau bukti, lalu tulis alasan sepanjang 10–500 karakter.":"Review evidence, then enter a reason of 10–500 characters.")
        : (document.documentElement.lang==="id"?"Keputusan belum tersedia untuk akun atau pengajuan ini.":"This account or request is not eligible for a decision.");

    refresh();

    return root;
}
