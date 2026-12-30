import { isID53 as isID531 } from "../habitat-id53.js";
const category531 = c => isID531 ? c?.name_id ?? c?.name_en : c?.name_en ?? c?.name_id;

import { supabase } from "../../../js/supabase.js";

const format = new Intl.NumberFormat((isID531 ? "id-ID" : "en-US"), {
    maximumFractionDigits: 2
});

function node(tag, className, value) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (value !== undefined) {
        element.textContent = String(value);
    }

    return element;
}

/* ==========================================
   FETCH QUIZ ANALYTICS
   ========================================== */

export async function getQuizAnalytics() {

    const { data, error } = await supabase.rpc(
        "get_admin_quiz_analytics"
    );

    if (error) throw error;

    const result = typeof data === "string"
        ? JSON.parse(data)
        : data;

    if (
        !result ||
        !Array.isArray(result.category_distribution)
    ) {
        throw new Error(
            "Invalid quiz analytics response."
        );
    }

    return result;
}

/* ==========================================
   RENDER ANALYTICS DATA
   ========================================== */

function renderData(panel, data) {

    const metrics = node("div", "qa-metrics");

    const categories = data.category_distribution;

    const recommended = categories.find(
        category => category.category_slug ===
            data.most_recommended_category
    );

    const items = [
        [
            (isID531 ? "Total hasil" : "Total results"),
            format.format(data.total_results)
        ],
        [
            (isID531 ? "Peserta unik" : "Unique participants"),
            format.format(data.unique_participants)
        ],
        [
            (isID531 ? "30 hari terakhir" : "Last 30 days"),
            format.format(data.last_30_days)
        ],
        [
            (isID531 ? "Terbanyak direkomendasikan" : "Most recommended"),
            category531(recommended) ?? "—"
        ]
    ];

    for (const [label, value] of items) {

        const tile = node("div", "qa-metric");

        tile.append(
            node("span", "qa-label", label),
            node("strong", "qa-value", value)
        );

        metrics.append(tile);
    }

    panel.append(metrics);

    panel.append(
        node(
            "h3",
            "qa-subtitle",
            (isID531 ? "Distribusi rekomendasi" : "Recommendation distribution")
        )
    );

    for (const category of categories) {

        const row = node("div", "qa-category");

        const info = node(
            "div",
            "qa-category-info"
        );

        const percent = Math.max(
            0,
            Math.min(
                100,
                Number(category.percentage) || 0
            )
        );

        info.append(
            node("span", "", category531(category)),

            node(
                "span",
                "qa-label",
                format.format(category.total_results) +
                " · " +
                format.format(percent) +
                "%"
            )
        );

        const bar = node(
            "progress",
            "qa-progress"
        );

        bar.max = 100;
        bar.value = percent;

        bar.setAttribute(
            "aria-label",
            category531(category)
        );

        row.append(info, bar);

        panel.append(row);
    }

    if (Number(data.total_results) === 0) {

        panel.append(
            node(
                "p",
                "qa-label",
                (isID531 ? "Belum ada peserta yang menyelesaikan kuis." : "No participants have completed the quiz yet.")
            )
        );
    }
}

/* ==========================================
   MAIN QUIZ ANALYTICS COMPONENT
   ========================================== */

export async function renderQuizAnalytics(container) {

    if (!(container instanceof HTMLElement)) {

        throw new TypeError(
            "Quiz Analytics container not found."
        );
    }

    const section = node(
        "section",
        "qa-card"
    );

    section.append(
        node(
            "h2",
            "qa-title",
            (isID531 ? "Statistik kuis" : "Quiz Analytics")
        )
    );

    const panel = node("div", "qa-body");

    panel.setAttribute("aria-live", "polite");

    panel.textContent = (isID531 ? "Memuat statistik kuis…" : "Loading quiz statistics…");

    section.append(panel);

    container.replaceChildren(section);

    try {

        const data = await getQuizAnalytics();

        panel.replaceChildren();

        renderData(panel, data);

        return data;

    } catch (error) {

        console.error("Quiz Analytics:", error);

        panel.textContent =
            (isID531 ? "Statistik kuis gagal dimuat." : "Unable to load quiz statistics.");

        const retry = node(
            "button",
            "qa-retry",
            (isID531 ? "Coba lagi" : "Try again")
        );

        retry.type = "button";

        retry.addEventListener("click", () => {

            void renderQuizAnalytics(container);

        });

        panel.append(retry);

        return null;
    }
}
