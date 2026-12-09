
import { supabase } from "../../../js/supabase.js";

const format = new Intl.NumberFormat("id-ID", {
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
            "Total hasil",
            format.format(data.total_results)
        ],
        [
            "Peserta unik",
            format.format(data.unique_participants)
        ],
        [
            "30 hari terakhir",
            format.format(data.last_30_days)
        ],
        [
            "Terbanyak direkomendasikan",
            recommended?.name_id ?? "—"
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
            "Distribusi rekomendasi"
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
            node("span", "", category.name_id),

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
            category.name_id
        );

        row.append(info, bar);

        panel.append(row);
    }

    if (Number(data.total_results) === 0) {

        panel.append(
            node(
                "p",
                "qa-label",
                "Belum ada peserta yang menyelesaikan quiz."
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
            "Quiz Analytics"
        )
    );

    const panel = node("div", "qa-body");

    panel.setAttribute("aria-live", "polite");

    panel.textContent = "Memuat statistik quiz…";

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
            "Statistik quiz gagal dimuat.";

        const retry = node(
            "button",
            "qa-retry",
            "Coba lagi"
        );

        retry.type = "button";

        retry.addEventListener("click", () => {

            void renderQuizAnalytics(container);

        });

        panel.append(retry);

        return null;
    }
}
