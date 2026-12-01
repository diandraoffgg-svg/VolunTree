
import {
    createElement
} from "../utils/dom.js";

import {
    formatNumber,
    formatLabel
} from "../utils/formatters.js";

const SVG_NS = "http://www.w3.org/2000/svg";

const COLORS = [
    "#193D30",
    "#72946C",
    "#B1C98B",
    "#D4A85C",
    "#7296B8",
    "#A99BC1"
];

function number(value) {
    const result = Number(value);
    return Number.isFinite(result) ? result : 0;
}

function createSVG(tag, attributes = {}) {
    const element = document.createElementNS(
        SVG_NS,
        tag
    );

    Object.entries(attributes).forEach(
        ([key, value]) => {
            element.setAttribute(key, String(value));
        }
    );

    return element;
}

/* ==========================================
   CHART CARD
   ========================================== */

export function createChartCard(
    title,
    description = ""
) {
    const card = createElement(
        "article",
        "card analytics-card"
    );

    const header = createElement(
        "header",
        "analytics-card-header"
    );

    header.append(
        createElement("h2", "", title)
    );

    if (description) {
        header.append(
            createElement(
                "p",
                "analytics-description",
                description
            )
        );
    }

    const body = createElement(
        "section",
        "analytics-card-body"
    );

    card.append(header, body);

    return { card, body };
}

/* ==========================================
   STATISTIC CARD
   ========================================== */

export function createMetricCard({
    label,
    value,
    description = ""
}) {
    const card = createElement(
        "article",
        "card analytics-metric"
    );

    card.append(
        createElement(
            "p",
            "analytics-metric-label",
            label
        ),

        createElement(
            "strong",
            "analytics-metric-value",
            value ?? "—"
        ),

        createElement(
            "p",
            "analytics-metric-description",
            description
        )
    );

    return card;
}

/* ==========================================
   HORIZONTAL BAR CHART
   ========================================== */

export function createBarChart(items = []) {
    const chart = createElement(
        "section",
        "analytics-bar-chart"
    );

    if (!items.length) {
        chart.append(
            createElement(
                "p",
                "analytics-empty",
                "No data available."
            )
        );

        return chart;
    }

    const max = Math.max(
        1,
        ...items.map(item => number(item.value))
    );

    items.forEach((item, index) => {
        const row = createElement(
            "article",
            "analytics-bar-row"
        );

        const heading = createElement(
            "section",
            "analytics-bar-heading"
        );

        const value = Math.max(
            0,
            number(item.value)
        );

        heading.append(
            createElement(
                "span",
                "",
                item.label
            ),

            createElement(
                "strong",
                "",
                formatNumber(value)
            )
        );

        const track = createElement(
            "section",
            "analytics-bar-track"
        );

        track.setAttribute(
            "aria-hidden",
            "true"
        );

        const bar = createElement(
            "span",
            "analytics-bar-fill"
        );

        bar.style.width =
            `${value / max * 100}%`;

        bar.style.backgroundColor =
            COLORS[index % COLORS.length];

        track.append(bar);
        row.append(heading, track);
        chart.append(row);
    });

    return chart;
}

/* ==========================================
   OBJECT DISTRIBUTION
   ========================================== */

export function createDistributionChart(
    data = {}
) {
    const items = Object.entries(data ?? {})
        .filter(([, value]) =>
            typeof value === "number" ||
            (
                typeof value === "string" &&
                value.trim() !== "" &&
                Number.isFinite(Number(value))
            )
        )
        .map(([key, value]) => ({
            label: formatLabel(key),
            value: number(value)
        }));

    return createBarChart(items);
}

/* ==========================================
   DONUT CHART
   ========================================== */

export function createDonutChart(items = []) {
    const wrapper = createElement(
        "section",
        "analytics-donut-layout"
    );

    const values = items.map(item => ({
        ...item,
        value: Math.max(0, number(item.value))
    }));

    const total = values.reduce(
        (sum, item) => sum + item.value,
        0
    );

    const donut = createElement(
        "section",
        "analytics-donut"
    );

    let current = 0;

    const segments = [];

    values.forEach((item, index) => {
        if (!total || !item.value) return;

        const start = current;

        current += item.value / total * 100;

        const color =
            COLORS[index % COLORS.length];

        segments.push(
            `${color} ${start}% ${current}%`
        );
    });

    donut.style.background = total
        ? `conic-gradient(${segments.join(",")})`
        : "var(--border, #D5DDD2)";

    donut.setAttribute(
        "aria-hidden",
        "true"
    );

    const center = createElement(
        "section",
        "analytics-donut-center"
    );

    center.append(
        createElement(
            "strong",
            "",
            formatNumber(total)
        ),

        createElement(
            "span",
            "",
            "Total"
        )
    );

    donut.append(center);

    const legend = createElement(
        "section",
        "analytics-legend"
    );

    values.forEach((item, index) => {
        const row = createElement(
            "section",
            "analytics-legend-row"
        );

        const dot = createElement(
            "span",
            "analytics-legend-dot"
        );

        dot.style.backgroundColor =
            COLORS[index % COLORS.length];

        const percentage = total
            ? item.value / total * 100
            : 0;

        row.append(
            dot,

            createElement(
                "span",
                "",
                item.label
            ),

            createElement(
                "strong",
                "",
                `${formatNumber(item.value)} (${percentage.toFixed(1)}%)`
            )
        );

        legend.append(row);
    });

    wrapper.append(donut, legend);

    return wrapper;
}

/* ==========================================
   PROGRESS INDICATOR
   ========================================== */

export function createProgressIndicator(
    value,
    label
) {
    const percentage = Math.min(
        100,
        Math.max(0, number(value))
    );

    const wrapper = createElement(
        "section",
        "analytics-progress"
    );

    const heading = createElement(
        "section",
        "analytics-progress-heading"
    );

    heading.append(
        createElement(
            "span",
            "",
            label
        ),

        createElement(
            "strong",
            "",
            `${percentage.toFixed(1)}%`
        )
    );

    const track = createElement(
        "section",
        "analytics-progress-track"
    );

    track.setAttribute(
        "role",
        "progressbar"
    );

    track.setAttribute("aria-label", label);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute(
        "aria-valuenow",
        String(percentage)
    );

    const fill = createElement(
        "span",
        "analytics-progress-fill"
    );

    fill.style.width = `${percentage}%`;

    track.append(fill);
    wrapper.append(heading, track);

    return wrapper;
}

/* ==========================================
   SVG TIME SERIES CHART
   ========================================== */

export function createLineChart(
    records = [],
    series = []
) {
    const wrapper = createElement(
        "section",
        "analytics-line-wrapper"
    );

    if (!records.length || !series.length) {
        wrapper.append(
            createElement(
                "p",
                "analytics-empty",
                "No activity data available."
            )
        );

        return wrapper;
    }

    const width = 760;
    const height = 300;

    const padding = {
        top: 20,
        right: 24,
        bottom: 42,
        left: 44
    };

    const plotWidth =
        width - padding.left - padding.right;

    const plotHeight =
        height - padding.top - padding.bottom;

    const maximum = Math.max(
        1,
        ...records.flatMap(record =>
            series.map(item =>
                number(record[item.key])
            )
        )
    );

    const yMax = Math.ceil(maximum / 4) * 4;

    const x = index =>
        padding.left +
        (
            records.length === 1
                ? plotWidth / 2
                : index /
                  (records.length - 1) *
                  plotWidth
        );

    const y = value =>
        padding.top +
        plotHeight -
        number(value) / yMax * plotHeight;

    const svg = createSVG("svg", {
        viewBox: `0 0 ${width} ${height}`,
        class: "analytics-line-chart",
        role: "img",
        "aria-label":
            "Daily activity over the selected period"
    });

    const description = createSVG("desc");

    description.textContent = series
        .map(item => item.label)
        .join(", ");

    svg.append(description);

    /* Horizontal grid lines */

    for (let index = 0; index <= 4; index++) {
        const value = yMax / 4 * index;
        const position = y(value);

        svg.append(
            createSVG("line", {
                x1: padding.left,
                x2: width - padding.right,
                y1: position,
                y2: position,
                stroke: "#D5DDD2",
                "stroke-width": 1
            })
        );

        const label = createSVG("text", {
            x: padding.left - 10,
            y: position + 4,
            "text-anchor": "end",
            class: "analytics-axis-label"
        });

        label.textContent = formatNumber(value);

        svg.append(label);
    }

    /* Date labels */

    const labelCount = Math.min(
        5,
        records.length
    );

    const indices = new Set();

    for (
        let index = 0;
        index < labelCount;
        index++
    ) {
        indices.add(
            labelCount === 1
                ? 0
                : Math.round(
                    index *
                    (records.length - 1) /
                    (labelCount - 1)
                )
        );
    }

    indices.forEach(index => {
        const label = createSVG("text", {
            x: x(index),
            y: height - 14,
            "text-anchor":
                records.length === 1
                    ? "middle"
                    : index === 0
                        ? "start"
                        : index === records.length - 1
                            ? "end"
                            : "middle",
            class: "analytics-axis-label"
        });

        label.textContent =
            String(records[index].date ?? "")
                .slice(5);

        svg.append(label);
    });

    /* Draw each series */

    series.forEach((item, seriesIndex) => {
        const color =
            COLORS[seriesIndex % COLORS.length];

        const points = records.map(
            (record, index) =>
                `${x(index)},${y(record[item.key])}`
        ).join(" ");

        svg.append(
            createSVG("polyline", {
                points,
                fill: "none",
                stroke: color,
                "stroke-width": 2.5,
                "stroke-linecap": "round",
                "stroke-linejoin": "round",
                "vector-effect": "non-scaling-stroke"
            })
        );

        if (records.length === 1) {
            svg.append(
                createSVG("circle", {
                    cx: x(0),
                    cy: y(records[0][item.key]),
                    r: 4,
                    fill: color
                })
            );
        }
    });

    const legend = createElement(
        "section",
        "analytics-line-legend"
    );

    series.forEach((item, index) => {
        const entry = createElement(
            "section",
            "analytics-line-legend-item"
        );

        const dot = createElement(
            "span",
            "analytics-legend-dot"
        );

        dot.style.backgroundColor =
            COLORS[index % COLORS.length];

        const total = records.reduce(
            (sum, record) =>
                sum + number(record[item.key]),
            0
        );

        entry.append(
            dot,

            createElement(
                "span",
                "",
                `${item.label}: ${formatNumber(total)}`
            )
        );

        legend.append(entry);
    });

    wrapper.append(svg, legend);

    /* Accessible data table */

    const details = createElement(
        "details",
        "analytics-chart-data"
    );

    details.append(
        createElement(
            "summary",
            "",
            "View daily data"
        )
    );

    const tableWrapper = createElement(
        "section",
        "data-table-wrapper"
    );

    const table = createElement(
        "table",
        "data-table"
    );

    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");

    ["Date", ...series.map(item => item.label)]
        .forEach(label => {
            const th = createElement("th", "", label);
            th.scope = "col";
            headerRow.append(th);
        });

    thead.append(headerRow);

    const tbody = document.createElement("tbody");

    records.forEach(record => {
        const row = document.createElement("tr");

        row.append(
            createElement("td", "", record.date)
        );

        series.forEach(item => {
            row.append(
                createElement(
                    "td",
                    "",
                    formatNumber(
                        number(record[item.key])
                    )
                )
            );
        });

        tbody.append(row);
    });

    table.append(thead, tbody);
    tableWrapper.append(table);
    details.append(tableWrapper);
    wrapper.append(details);

    return wrapper;
}