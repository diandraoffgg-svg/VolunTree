import { supabase } from "../../../js/supabase.js";
import { requireAdmin } from "../auth.js";

export function moderationAnalytics() {

    const panel = document.createElement("section");

    panel.className = "card";

    panel.style.cssText =
        "padding:24px;margin:20px 0;";

    function element(tag, text = "") {

        const node = document.createElement(tag);
        node.textContent = text;

        return node;
    }

    const heading = element(
        "h2",
        "Automatic Moderation Analytics"
    );

    const description = element(
        "p",
        "Privacy-preserving statistics from automatic content screening."
    );

    const refresh = element(
        "button",
        "Load moderation analytics"
    );

    refresh.type = "button";
    refresh.className = "btn btn-outline";

    const status = element("p");

    status.setAttribute("role", "status");

    const content = document.createElement("div");

    content.style.cssText =
        "display:grid;gap:20px;margin-top:20px;";

    panel.append(
        heading,
        description,
        refresh,
        status,
        content
    );

    let busy = false;

    function createSummary(summary) {

        const grid = document.createElement("div");

        grid.style.cssText = `
            display:grid;
            grid-template-columns:
                repeat(auto-fit,minmax(130px,1fr));
            gap:12px;
        `;

        const values = [

            ["Total rejections", summary.total_rejections],
            ["Last 24 hours", summary.last_24_hours],
            ["Last 7 days", summary.last_7_days],
            ["Last 30 days", summary.last_30_days]

        ];

        for (const [label, value] of values) {

            const card = document.createElement("div");

            card.style.cssText = `
                padding:16px;
                border:1px solid rgba(120,120,120,.35);
                border-radius:12px;
            `;

            const count = element(
                "strong",
                String(Number(value) || 0)
            );

            count.style.fontSize = "28px";

            card.append(
                element("p", label),
                count
            );

            grid.append(card);
        }

        return grid;
    }

    function createDistribution(
        title,
        rows,
        labelKey
    ) {

        const section = document.createElement("section");

        section.append(
            element("h3", title)
        );

        if (!rows.length) {

            section.append(
                element("p", "No recorded data.")
            );

            return section;
        }

        const maximum = Math.max(
            1,
            ...rows.map(row => Number(row.total) || 0)
        );

        for (const row of rows) {

            const item = document.createElement("div");

            item.style.margin = "12px 0";

            const label = String(
                row[labelKey] || "Unknown"
            ).replaceAll("_", " ");

            const total = Math.max(
                0,
                Number(row.total) || 0
            );

            const text = element(
                "p",
                label + ": " + total
            );

            const track = document.createElement("div");

            track.style.cssText = `
                height:8px;
                background:rgba(120,120,120,.2);
                border-radius:6px;
                overflow:hidden;
            `;

            const bar = document.createElement("div");

            bar.style.cssText = `
                height:100%;
                background:#64865c;
                border-radius:6px;
            `;

            bar.style.width =
                Math.min(
                    100,
                    total / maximum * 100
                ) + "%";

            track.append(bar);

            item.append(text, track);

            section.append(item);
        }

        return section;
    }

    async function load() {

        if (busy || !panel.isConnected) return;

        busy = true;
        refresh.disabled = true;

        content.replaceChildren();

        status.textContent =
            "Loading moderation analytics...";

        try {

            await requireAdmin();

            const { data, error } =
                await supabase.rpc(
                    "vt_admin_moderation_analytics"
                );

            if (error) throw error;

            if (
                data?.success !== true ||
                !data.summary ||
                !Array.isArray(data.categories) ||
                !Array.isArray(data.daily) ||
                !Array.isArray(data.engines)
            ) {

                throw new Error("INVALID_RESPONSE");

            }

            if (!panel.isConnected) return;

            content.append(

                createSummary(data.summary),

                createDistribution(
                    "Detected categories",
                    data.categories,
                    "category"
                ),

                createDistribution(
                    "Daily rejections",
                    data.daily,
                    "date"
                ),

                createDistribution(
                    "Engine versions",
                    data.engines,
                    "engine_version"
                )

            );

            status.textContent =
                "Moderation analytics loaded.";

        } catch {

            content.replaceChildren();

            status.textContent =
                "Unable to load moderation analytics.";

        } finally {

            busy = false;
            refresh.disabled = false;

        }
    }

    refresh.addEventListener("click", load);

    return panel;
}
