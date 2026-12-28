import { supabase } from "../../../js/supabase.js";
import { requireAdmin } from "../auth.js";

export function aiModerationStatus() {

    const panel = document.createElement("section");
    panel.className = "card";
    panel.style.cssText = "padding:24px;margin:20px 0;";

    function element(tag, text = "") {
        const node = document.createElement(tag);
        node.textContent = text;
        return node;
    }

    const heading = element(
        "h2",
        "AI Moderation Status"
    );

    const description = element(
        "p",
        "AI connection is available in test mode. Private stories still require human safety review."
    );

    const refresh = element(
        "button",
        "Load AI moderation status"
    );

    refresh.type = "button";
    refresh.className = "btn btn-outline";

    const status = element("p");
    status.setAttribute("role", "status");

    const grid = document.createElement("div");

    grid.style.cssText = `
        display:grid;
        grid-template-columns:
            repeat(auto-fit,minmax(140px,1fr));
        gap:12px;
        margin:16px 0;
    `;

    panel.append(
        heading,
        description,
        refresh,
        status,
        grid
    );

    let busy = false;

    function statistic(label, value) {

        const card = document.createElement("div");

        card.style.cssText = `
            border:1px solid rgba(120,120,120,.35);
            border-radius:12px;
            padding:16px;
        `;

        const number = element(
            "strong",
            String(value)
        );

        number.style.fontSize = "26px";

        card.append(
            element("p", label),
            number
        );

        return card;
    }

    async function load() {

        if (busy || !panel.isConnected) return;

        busy = true;
        refresh.disabled = true;

        grid.replaceChildren();

        status.textContent =
            "Loading AI moderation status...";

        try {

            await requireAdmin();

            const { data, error } =
                await supabase.rpc(
                    "vt_admin_ai_moderation_status"
                );

            if (error) throw error;

            if (
                data?.success !== true ||
                !data.summary ||
                data.processing_mode !== "preview_only" ||
                data.automatic_publication !== false ||
                data.human_review_required !== true
            ) {
                throw new Error("INVALID_RESPONSE");
            }

            if (!panel.isConnected) return;

            const fields = [

                ["Pending drafts", "pending_drafts"],

                ["Awaiting privacy clearance",
                    "awaiting_privacy"],

                ["Privacy cleared",
                    "privacy_cleared"],

                ["AI passed", "ai_passed"],

                ["AI flagged", "ai_flagged"],

                ["Needs AI review", "ai_needs_review"],

                ["AI unavailable", "ai_unavailable"],

                ["Not screened", "ai_not_screened"]

            ];

            for (const [label, key] of fields) {

                const value = data.summary[key];

                if (
                    !Number.isSafeInteger(value) ||
                    value < 0
                ) {
                    throw new Error("INVALID_STATISTIC");
                }

                grid.append(
                    statistic(label, value)
                );

            }

            status.textContent =
                "Preview only. Human review remains required.";

        } catch {

            grid.replaceChildren();

            status.textContent =
                "Unable to load AI moderation status.";

        } finally {

            busy = false;
            refresh.disabled = false;

        }

    }

    refresh.addEventListener("click", load);

    return panel;
}
