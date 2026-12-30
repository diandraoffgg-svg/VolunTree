import { isID53 as isID531 } from "../habitat-id53.js";
import { ui53 } from "../habitat-id53.js";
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
    ["overview", ui53("Overview")],
    ["missions", ui53("Missions")],
    ["students", ui53("Students")],
    ["teams", ui53("Teams")],
    ["memberships", ui53("Memberships")],
    ["community", ui53("Community")],
    ["reports", ui53("Reports")],
    ["activity", ui53("Activity")],
    ["performance", ui53("Performance")]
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
    if (typeof value === "boolean") return value ? ui53("Yes") : ui53("No");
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
        return el("p", ui53("No records available."), "vt-empty");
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
        el("h1", ui53("Explorer Administration")),
        el("p", "Choose a section to review activity.")
    );

    const toolbar = el("nav", "", "vt-toolbar");

    toolbar.setAttribute(
        "aria-label", ui53("Explorer modules")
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

    const refresh = button(ui53("Refresh"), () => {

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

        content.replaceChildren(notice(ui53("Loading...")));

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
                        [ui53("Profiles"), s.total_profiles],
                        [ui53("Students"), s.total_students],
                        [ui53("Missions"), s.published_missions],
                        ["Submissions", s.total_submissions],
                        [ui53("Available XP"), s.available_points],
                        [ui53("Awarded XP"), s.total_awarded_points],
                        [ui53("Stamps"), s.earned_stamps],
                        [ui53("Teams"), s.total_teams],
                        ["Opportunities",
                            data.general.volunteers?.active_approved],
                        [ui53("Verified members"),
                            data.community.verified_members]
                    ]),

                    panel(ui53("Mission activity"), [

                        table(
                            [ui53("Indicator"), ui53("Value")],
                            [
                                [ui53("Completed"), s.completed_submissions],
                                [ui53("In progress"), s.in_progress_submissions],
                                [ui53("Discussions"),
                                    data.community.discussions_enabled
                                        ? ui53("ON") : ui53("OFF")]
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
                            ? ui53("Discussion activation requires review.")
                            : ui53("Community discussions are disabled.")
                    ),

                    metrics([
                        [ui53("Memberships"), data.total_memberships],
                        [ui53("Verified"), data.verified_members],
                        [ui53("Youth"), data.youth_members],
                        [ui53("Adult"), data.adult_members],
                        [ui53("Comments"), data.total_comments],
                        [ui53("Reports"), data.total_reports],
                        [ui53("Pending reports"), data.pending_reports],
                        [ui53("Blocks"), data.total_blocks]
                    ]),

                    panel(ui53("Community safety"), [
                        notice(ui53("Read-only administrative access."))
                    ])
                ];

            } else if (tab === "performance") {

                await explorerModules.performance();

                const m = getExplorerMetrics();

                output = [

                    metrics([
                        [ui53("Data requests"), m.network_requests],
                        [ui53("Authorization requests"),
                            m.authorization_requests],
                        [ui53("Cache hits"), m.cache_hits],
                        [ui53("Deduplicated"), m.deduplicated_requests],
                        [ui53("Average RPC"), `${m.average_rpc_ms ?? "—"} ms`],
                        [ui53("Failures"), m.failed_requests]
                    ]),

                    panel(ui53("RPC performance"), [

                        table(
                            ["RPC", ui53("Duration"), ui53("Result")],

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
                        title: ui53("Mission directory"),
                        headers: [
                            ui53("Mission"), "Status", ui53("Points"), ui53("Duration")
                        ],
                        map: item => [
                            item.title_id || item.title_en || item.slug,
                            item.status,
                            item.points,
                            item.estimated_minutes
                        ]
                    },

                    students: {
                        title: ui53("Student progress"),
                        headers: [
                            ui53("Student"), ui53("Completed"), ui53("In progress"),
                            ui53("Points"), ui53("Stamps")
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
                        title: ui53("Team administration"),
                        headers: [ui53("Team"), ui53("Members"), ui53("Points"), ui53("Active")],
                        map: item => [
                            item.name,
                            item.member_count,
                            item.total_points,
                            item.is_active
                        ]
                    },

                    reports: {
                        title: ui53("Community reports"),
                        headers: [ui53("Post"), ui53("Reason"), "Status", ui53("Date")],
                        map: item => [
                            item.post_title,
                            item.reason,
                            item.status,
                            dateLabel(item.reported_at)
                        ]
                    },

                    activity: {
                        title: ui53("Administrative activity"),
                        headers: [ui53("Module"), ui53("Action"), ui53("Date")],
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
                        [(isID531 ? "Total data" : "Total records"), data.total],
                        [(isID531 ? "Data yang ditampilkan" : "Visible records"), rows(data).length]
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