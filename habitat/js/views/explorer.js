import {
    explorerModules,
    explorerRead,
    getExplorerMetrics,
    clearExplorerCache,
    requireExplorerAdmin
} from "../services/explorer.js";

import {
    createMembershipView
} from "./memberships.js";

import {
    createMissionReviewPanel
} from "./mission-reviews.js?v=final40";

// VT_NATIVE_TEAM_VERIFICATION_V1
import {
    createTeamVerificationPanel
} from "./team-verification-panel.js";

const tabs = [
    ["overview", "Overview"],
    ["missions", "Missions"],
    ["students", "Students"],
    ["teams", "Teams"],
    ["memberships", "Memberships"],
    ["community", "Community"],
    ["reports", "Reports"],
    ["activity", "Activity"],
    ["performance", "Performance"]
];

function el(tag, text, className) {

    const node = document.createElement(tag);

    if (text !== undefined && text !== null) {
        node.textContent = String(text);
    }

    if (className) node.className = className;

    return node;
}

function button(text, action) {

    const node = el("button", text);

    node.type = "button";
    node.addEventListener("click", action);

    return node;
}

function format(value) {

    if (value === null || value === undefined) return "—";
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (typeof value === "object") return "—";

    return String(value);
}

function dateLabel(value) {

    if (!value) return "—";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "—" : date.toLocaleString("id-ID");
}

function notice(text) {
    return el("div", text, "vt-notice");
}

function panel(title, children = []) {

    const node = el("section", "", "vt-panel");

    node.append(el("h3", title), ...children);

    return node;
}

function metrics(items) {

    const grid = el("div", "", "vt-grid");

    for (const [label, value] of items) {

        const card = el("div", "", "vt-metric");

        card.append(
            el("span", label),
            el("strong", format(value))
        );

        grid.append(card);
    }

    return grid;
}

function table(headers, records) {

    if (!records.length) {
        return el("p", "No records available.", "vt-empty");
    }

    const wrapper = el("div", "", "vt-table-wrap");
    const result = el("table", "", "vt-table");

    const head = el("thead");
    const header = el("tr");

    for (const name of headers) {

        const cell = el("th", name);
        cell.scope = "col";

        header.append(cell);
    }

    head.append(header);

    const body = el("tbody");

    for (const record of records) {

        const row = el("tr");

        for (const value of record) {

            const cell = el("td");

            if (value instanceof Node) {
                cell.append(value);
            } else {
                cell.textContent = format(value);
            }

            row.append(cell);
        }

        body.append(row);
    }

    result.append(head, body);
    wrapper.append(result);

    return wrapper;
}

function rows(data) {

    if (!Array.isArray(data?.items)) {
        throw new Error("INVALID_ITEMS_CONTRACT");
    }

    return data.items;
}

const ui = {
    el, button, table, panel,
    metrics, notice, dateLabel
};

export async function renderExplorer(initialTab) {

    const main = document.getElementById("main-content");

    if (!main) {
        throw new Error("MAIN_CONTENT_NOT_FOUND");
    }

    const root = el("section");
    root.id = "vt-explorer";

    const hero = el("header", "", "vt-hero");

    hero.append(
        el("p", "VOLUNTREE / HABITAT"),
        el("h1", "Explorer Administration"),
        el("p", "Choose a section to review activity.")
    );

    const toolbar = el("nav", "", "vt-toolbar");

    toolbar.setAttribute(
        "aria-label", "Explorer modules"
    );

    const content = el("section");
    content.id = "vt-explorer-content";
    content.setAttribute("aria-live", "polite");

    let activeTab = "overview";
    let version = 0;

    for (const [id, label] of tabs) {

        const control = button(label, () => {
            const hash = "#explorer/" + id;
            if (location.hash!==hash) history.replaceState(null,"",hash);
            render(id);
        });

        control.dataset.tab = id;

        toolbar.append(control);
    }

    const refresh = button("Refresh", () => {

        clearExplorerCache();

        render(activeTab);
    });

    refresh.id = "vt-explorer-refresh";

    toolbar.append(refresh);
    root.append(hero, toolbar, content);

    main.replaceChildren(root);

    async function render(tab) {

        const ticket = ++version;

        activeTab = tab;

        content.dataset.tab = tab;
        content.dataset.status = "loading";

        content.replaceChildren(notice("Loading..."));

        for (const control of toolbar.querySelectorAll(
            "button[data-tab]"
        )) {

            const active = control.dataset.tab === tab;

            control.classList.toggle("active", active);

            control.setAttribute(
                "aria-pressed", String(active)
            );
        }

        const current = () => (
            ticket === version &&
            root.isConnected &&
            location.hash.split("/")[0] === "#explorer"
        );

        try {

            await requireExplorerAdmin();

            if (!current()) return;

            let output = [];

            if (tab === "overview") {

                const data = await explorerModules.overview();

                const s = data.explorer.summary;

                output = [

                    metrics([
                        ["Profiles", s.total_profiles],
                        ["Students", s.total_students],
                        ["Missions", s.published_missions],
                        ["Submissions", s.total_submissions],
                        ["Available XP", s.available_points],
                        ["Awarded XP", s.total_awarded_points],
                        ["Stamps", s.earned_stamps],
                        ["Teams", s.total_teams],
                        ["Opportunities",
                            data.general.volunteers?.active_approved],
                        ["Verified members",
                            data.community.verified_members]
                    ]),

                    panel("Mission activity", [

                        table(
                            ["Indicator", "Value"],
                            [
                                ["Completed", s.completed_submissions],
                                ["In progress", s.in_progress_submissions],
                                ["Discussions",
                                    data.community.discussions_enabled
                                        ? "ON" : "OFF"]
                            ]
                        )
                    ])
                ];

            } else if (tab === "memberships") {

                const membership = createMembershipView(ui);

                if (!current()) return;

                content.replaceChildren(membership.element);

                await membership.start();

                if (current()) {
                    content.dataset.status =
                        membership.element.querySelector(
                            "[data-status]"
                        )?.dataset.status || "ready";
                }

                return;

            } else if (tab === "community") {

                const data = await explorerModules.community();

                output = [

                    notice(
                        data.discussions_enabled
                            ? "Discussion activation requires review."
                            : "Community discussions are disabled."
                    ),

                    metrics([
                        ["Memberships", data.total_memberships],
                        ["Verified", data.verified_members],
                        ["Youth", data.youth_members],
                        ["Adult", data.adult_members],
                        ["Comments", data.total_comments],
                        ["Reports", data.total_reports],
                        ["Pending reports", data.pending_reports],
                        ["Blocks", data.total_blocks]
                    ]),

                    panel("Community safety", [
                        notice("Read-only administrative access.")
                    ])
                ];

            } else if (tab === "performance") {

                await explorerModules.performance();

                const m = getExplorerMetrics();

                output = [

                    metrics([
                        ["Data requests", m.network_requests],
                        ["Authorization requests",
                            m.authorization_requests],
                        ["Cache hits", m.cache_hits],
                        ["Deduplicated", m.deduplicated_requests],
                        ["Average RPC", `${m.average_rpc_ms ?? "—"} ms`],
                        ["Failures", m.failed_requests]
                    ]),

                    panel("RPC performance", [

                        table(
                            ["RPC", "Duration", "Result"],

                            m.samples.slice(-20).map(item => [
                                item.rpc,
                                `${item.duration_ms} ms`,
                                item.result
                            ])
                        )
                    ])
                ];

            } else {

                const definitions = {

                    missions: {
                        title: "Mission directory",
                        headers: [
                            "Mission", "Status", "Points", "Duration"
                        ],
                        map: item => [
                            item.title_id || item.title_en || item.slug,
                            item.status,
                            item.points,
                            item.estimated_minutes
                        ]
                    },

                    students: {
                        title: "Student progress",
                        headers: [
                            "Student", "Completed", "In progress",
                            "Points", "Stamps"
                        ],
                        map: item => [
                            item.display_name,
                            item.completed_missions,
                            item.in_progress_missions,
                            item.total_points,
                            item.earned_stamps
                        ]
                    },

                    teams: {
                        title: "Team administration",
                        headers: ["Team", "Members", "Points", "Active"],
                        map: item => [
                            item.name,
                            item.member_count,
                            item.total_points,
                            item.is_active
                        ]
                    },

                    reports: {
                        title: "Community reports",
                        headers: ["Post", "Reason", "Status", "Date"],
                        map: item => [
                            item.post_title,
                            item.reason,
                            item.status,
                            dateLabel(item.reported_at)
                        ]
                    },

                    activity: {
                        title: "Administrative activity",
                        headers: ["Module", "Action", "Date"],
                        map: item => [
                            item.module,
                            item.action,
                            dateLabel(item.created_at)
                        ]
                    }
                };

                const definition = definitions[tab];

                if (!definition) {
                    throw new Error("UNKNOWN_MODULE");
                }

                const data = await explorerModules[tab]();

                output = [

                    metrics([
                        ["Total records", data.total],
                        ["Visible records", rows(data).length]
                    ]),

                    panel(definition.title, [

                        table(
                            definition.headers,
                            rows(data).map(definition.map)
                        )
                    ])
                ];
            }

                        if (tab === "missions") {

                if (!current()) return;

                try {

                    const reviewPanel =
                        await createMissionReviewPanel(ui);

                    if (!current()) return;

                    output.unshift(reviewPanel);

                } catch (error) {

                    output.push(

                        notice(
                            `Mission Review Center unavailable: ${error.message}`
                        )

                    );

                }
        }

            if (!current()) return;

            if (tab === "teams") {

                output.push(
                    createTeamVerificationPanel(
                        ui,
                        current
                    )
                );
            }

            content.replaceChildren(...output);
            content.dataset.status = "ready";

        } catch (error) {

            if (!current()) return;

            content.replaceChildren(
                notice(`Explorer error: ${error.message}`)
            );

            content.dataset.status = "error";
        }
    }

    await render(tabs.some(([name]) => name===initialTab) ? initialTab : "overview");
}