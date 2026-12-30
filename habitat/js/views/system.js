import { ui53 } from "../habitat-id53.js";
import { connectHealth } from "../services/connect-health.js";

import {
    getSystemHealth,
    getActivityPage
} from "../services/system.js";

import {
    createChartCard,
    createMetricCard,
    createProgressIndicator
} from "../components/charts.js";

import {
    openInspector,
    createRecordDetails
} from "../components/inspector.js";

import {
    createElement,
    createButton,
    createIcon,
    showLoading,
    showError,
    refreshIcons
} from "../utils/dom.js";

import {
    formatNumber,
    formatLabel,
    formatDateTime
} from "../utils/formatters.js";

/* ==========================================
   HEALTH CHECK COMPONENT
   ========================================== */

function createHealthCheck(label, passed) {
    const row = createElement(
        "article",
        "system-check"
    );

    const known = typeof passed === "boolean";

    const icon = createIcon(
        !known
            ? "circle-help"
            : passed
                ? "check-circle"
                : "alert-triangle"
    );

    icon.classList.add(
        !known
            ? "system-unknown"
            : passed
                ? "system-healthy"
                : "system-warning"
    );

    const status = createElement(
        "span",
        "system-check-status",
        !known
            ? ui53("Unknown")
            : passed
                ? ui53("Passed")
                : ui53("Needs attention")
    );

    status.classList.add(
        !known
            ? "system-unknown"
            : passed
                ? "system-healthy"
                : "system-warning"
    );

    row.append(
        icon,

        createElement(
            "span",
            "system-check-label",
            label
        ),

        status
    );

    return row;
}

/* ==========================================
   SYSTEM HEALTH BANNER
   ========================================== */

function createHealthBanner(data) {
    const passed =
        data.checks?.structural_checks_passed;

    const banner = createElement(
        "section",
        "card system-health-banner"
    );

    const icon = createElement(
        "section",
        "system-health-icon"
    );

    icon.append(
        createIcon(
            passed === true
                ? "shield-check"
                : "shield-alert"
        )
    );

    const heading = createElement(
        "section",
        "system-health-heading"
    );

    heading.append(
        createElement(
            "p",
            "system-health-eyebrow",
            ui53("DATABASE STRUCTURAL HEALTH")
        ),

        createElement(
            "h2",
            "",
            passed === true
                ? ui53("Your ecosystem is healthy.")
                : passed === false
                    ? ui53("Your ecosystem needs attention.")
                    : ui53("Health status unavailable.")
        ),

        createElement(
            "p",
            "analytics-description",
            ui53("Structural checks cover application tables, RLS activation, validated constraints and valid indexes.")
        )
    );

    banner.append(icon, heading);

    banner.dataset.health =
        passed === true
            ? "healthy"
            : passed === false
                ? "warning"
                : "unknown";

    return banner;
}

/* ==========================================
   DATABASE ARCHITECTURE
   ========================================== */


function createArchitecture(data) {
    const grid = createElement(
        "section",
        "analytics-metrics"
    );

    const architecture =
        data.architecture ?? {};

    const metrics = [
        {
            label: ui53("Application tables"),
            value: architecture.total_tables,
            description: ui53("Database application tables")
        },
        {
            label: ui53("Columns"),
            value: architecture.total_columns,
            description: ui53("Application table columns")
        },
        {
            label: ui53("Database functions"),
            value: architecture.total_functions,
            description: ui53("Database functions and RPCs")
        },
        {
            label: ui53("Constraints"),
            value: architecture.total_constraints,
            description: ui53("Database integrity rules")
        },
        {
            label: ui53("RLS policies"),
            value: architecture.total_policies,
            description: ui53("Row-level access rules")
        },
        {
            label: ui53("Indexes"),
            value: architecture.total_indexes,
            description: ui53("Database access structures")
        },
        {
            label: ui53("Application triggers"),
            value: architecture.active_application_triggers,
            description: ui53("Active application triggers")
        }
    ];

    metrics.forEach(metric => {
        grid.append(
            createMetricCard({
                ...metric,
                value: formatNumber(metric.value)
            })
        );
    });

    return grid;
}

/* ==========================================
   SECURITY AND INTEGRITY
   ========================================== */

function createSecuritySection(data) {
    const grid = createElement(
        "section",
        "analytics-grid"
    );

    const security = data.security ?? {};
    const checks = data.checks ?? {};
    const architecture = data.architecture ?? {};

    const securityCard = createChartCard(
        ui53("Security coverage"),
        ui53("Application-level database protection.")
    );

    const coverage =
        security.rls_coverage ??
        security.rls_coverage_percent ??
        security.rls_coverage_percentage ??
        (
            checks.all_tables_rls_enabled === true
                ? 100
                : null
        );

    if (coverage !== null) {
        securityCard.body.append(
            createProgressIndicator(
                coverage,
                ui53("RLS coverage")
            )
        );
    }

    securityCard.body.append(
        createHealthCheck(
            ui53("Row Level Security enabled"),
            checks.all_tables_rls_enabled
        ),

        createHealthCheck(
            ui53("Expected application tables present"),
            checks.all_tables_present
        ),

        createElement(
            "p",
            "analytics-note",
            ui53("RLS activation does not verify that every policy is correctly configured.")
        )
    );

    const integrity = createChartCard(
        ui53("Database integrity"),
        ui53("Structural validation of database objects.")
    );

    integrity.body.append(
        createHealthCheck(
            ui53("All constraints validated"),
            checks.all_constraints_validated
        ),

        createHealthCheck(
            ui53("All indexes valid"),
            checks.all_indexes_valid
        ),

        createHealthCheck(
            ui53("All structural checks passed"),
            checks.structural_checks_passed
        )
    );

    const tableCount = createChartCard(
        ui53("Application table coverage"),
        ui53("Expected and detected database tables.")
    );

    const expected = Number(
        architecture.expected_tables ?? 0
    );

    const actual = Number(
        architecture.total_tables ?? 0
    );

    if (expected > 0) {
        tableCount.body.append(
            createProgressIndicator(
                actual / expected * 100,
                ui53("Expected table count coverage")
            )
        );
    }

    tableCount.body.append(
        createElement(
            "p",
            "system-detail-text",
            `Detected: ${formatNumber(architecture.total_tables)}`
        ),

        createElement(
            "p",
            "system-detail-text",
            `Expected: ${formatNumber(architecture.expected_tables)}`
        )
    );

    grid.append(
        securityCard.card,
        integrity.card,
        tableCount.card
    );

    return grid;
}

/* ==========================================
   DATABASE STORAGE
   ========================================== */

function formatBytes(value) {
    if (value == null) return "—";

    const bytes = Number(value);

    if (!Number.isFinite(bytes) || bytes < 0) {
        return "—";
    }

    if (bytes < 1024) {
        return `${bytes} B`;
    }

    const units = [
        "B",
        "KiB",
        "MiB",
        "GiB",
        "TiB"
    ];

    const index = Math.min(
        units.length - 1,
        Math.floor(
            Math.log(bytes) / Math.log(1024)
        )
    );

    return `${(
        bytes / Math.pow(1024, index)
    ).toFixed(2)} ${units[index]}`;
}


function createStorage(data) {
    const { card, body } = createChartCard(
        ui53("Database storage"),
        ui53("Current application and database size.")
    );

    const storage = data.storage ?? {};

    const appSize =
        storage.application_size ??
        formatBytes(
            storage.application_size_bytes
        );

    const databaseSize =
        storage.database_size ??
        formatBytes(
            storage.database_size_bytes
        );

    const grid = createElement(
        "section",
        "system-storage-grid"
    );

    [
        {
            label: ui53("Application storage"),
            value: appSize
        },
        {
            label: ui53("Total database size"),
            value: databaseSize
        }
    ].forEach(item => {
        const block = createElement(
            "article",
            "system-storage-item"
        );

        block.append(
            createIcon("database"),

            createElement(
                "p",
                "",
                item.label
            ),

            createElement(
                "strong",
                "",
                item.value
            )
        );

        grid.append(block);
    });

    body.append(
        grid,

        createElement(
            "p",
            "analytics-note",
            ui53("Database size is not the same as Supabase plan usage or storage quota.")
        )
    );

    return card;
}

/* ==========================================
   DATABASE TABLE DETAILS
   ========================================== */

function createDatabaseTables(data) {
    const { card, body } = createChartCard(
        ui53("Application tables"),
        ui53("Inspect individual database table metadata.")
    );

    const tables = Array.isArray(data.tables)
        ? data.tables
        : [];

    if (!tables.length) {
        body.append(
            createElement(
                "p",
                "analytics-empty",
                ui53("No table metadata available.")
            )
        );

        return card;
    }

    const list = createElement(
        "section",
        "system-table-list"
    );

    tables.forEach(table => {
        const row = createElement(
            "article",
            "system-table-row"
        );

        const name =
            table.table_name ??
            table.name ??
            table.table ??
            ui53("Application table");

        const heading = createElement(
            "section",
            "system-table-heading"
        );

        heading.append(
            createElement(
                "strong",
                "",
                name
            ),

            createElement(
                "p",
                "analytics-description",
                table.rls_enabled === true
                    ? ui53("RLS enabled")
                    : table.rls_enabled === false
                        ? ui53("RLS disabled")
                        : ui53("Inspect table metadata")
            )
        );

        const inspect = createButton(
            ui53("Inspect"),
            "btn btn-outline",
            "panel-right"
        );

        inspect.addEventListener(
            "click",
            () => {
                const inspector = openInspector({
                    title: name,
                    subtitle: ui53("DATABASE TABLE")
                });

                inspector.body.replaceChildren(
                    createRecordDetails(table)
                );
            }
        );

        row.append(
            createIcon("table-2"),
            heading,
            inspect
        );

        list.append(row);
    });

    body.append(list);

    return card;
}

/* ==========================================
   ACTIVITY FILTER SELECT
   ========================================== */

function createFilter(label, options) {
    const select =
        document.createElement("select");

    select.className = "collection-input";

    select.setAttribute(
        "aria-label",
        label
    );

    options.forEach(item => {
        const option =
            document.createElement("option");

        option.value = item.value;
        option.textContent = item.label;

        select.append(option);
    });

    return select;
}

/* ==========================================
   ACTIVITY WORKSPACE
   ========================================== */

function createActivityWorkspace() {
    const { card, body } = createChartCard(
        ui53("Administrator activity"),
        ui53("Review recorded administrator changes.")
    );

    const toolbar = createElement(
        "section",
        "system-activity-toolbar"
    );

    const actionSelect = createFilter(
        ui53("Filter by action"),
        [
            {
                value: "",
                label: ui53("All actions")
            },
            ...[
                "create",
                "update",
                "archive",
                "restore",
                "approve",
                "reject",
                "delete"
            ].map(value => ({
                value,
                label: formatLabel(value)
            }))
        ]
    );

    const targetSelect = createFilter(
        ui53("Filter by target"),
        [
            {
                value: "",
                label: ui53("All targets")
            },
            {
                value: "volunteer_opportunity",
                label: ui53("Volunteer opportunities")
            },
            {
                value: "experience_post",
                label: ui53("Experience posts")
            },
            {
                value: "volunteer_category",
                label: ui53("Volunteer categories")
            }
        ]
    );

    const refreshButton = createButton(
        ui53("Refresh logs"),
        "btn btn-outline",
        "refresh-cw"
    );

    toolbar.append(
        actionSelect,
        targetSelect,
        refreshButton
    );

    const results = createElement(
        "section",
        "system-activity-results"
    );

    const pagination = createElement(
        "nav",
        "system-activity-pagination"
    );

    pagination.setAttribute(
        "aria-label",
        ui53("Activity log pagination")
    );

    body.append(
        toolbar,
        results,
        pagination,

        createElement(
            "p",
            "analytics-note",
            ui53("Activity logs contain recorded administrator changes. They do not include every login, read operation or SQL Editor action.")
        )
    );

    let page = 1;
    let requestId = 0;

    const pageSize = 20;

    /* ======================================
       ACTIVITY RECORD
       ====================================== */

    function createActivityRecord(record) {
        const row = createElement(
            "article",
            "system-activity-row"
        );

        const iconMap = {
            create: "plus-circle",
            update: "pencil",
            archive: "archive",
            restore: "archive-restore",
            approve: "check-circle",
            reject: "x-circle",
            delete: "trash-2"
        };

        const icon = createElement(
            "section",
            "system-activity-icon"
        );

        icon.append(
            createIcon(
                iconMap[record.action] ??
                "activity"
            )
        );

        const information = createElement(
            "section",
            "system-activity-information"
        );

        information.append(
            createElement(
                "strong",
                "",
                record.target_label ||
                formatLabel(record.target_type)
            ),

            createElement(
                "p",
                "",
                `${formatLabel(record.action)} · ${
                    record.admin_name ||
                    ui53("Unknown administrator")
                }`
            ),

            createElement(
                "p",
                "analytics-description",
                formatDateTime(record.created_at)
            )
        );

        const inspect = createButton(
            ui53("Inspect"),
            "btn btn-outline",
            "panel-right"
        );

        inspect.addEventListener(
            "click",
            () => {
                const inspector = openInspector({
                    title:
                        record.target_label ||
                        ui53("Administrator activity"),

                    subtitle: ui53("ACTIVITY LOG")
                });

                inspector.body.replaceChildren(
                    createRecordDetails(record)
                );
            }
        );

        row.append(
            icon,
            information,
            inspect
        );

        return row;
    }

    /* ======================================
       LOAD ACTIVITY PAGE
       ====================================== */

    async function loadActivity() {
        if (!card.isConnected) return;

        const current = ++requestId;

        refreshButton.disabled = true;

        pagination.replaceChildren();

        showLoading(
            results,
            ui53("Loading administrator activity...")
        );

        try {
            const data = await getActivityPage({
                page,
                pageSize,

                action:
                    actionSelect.value || null,

                targetType:
                    targetSelect.value || null
            });

            if (
                !card.isConnected ||
                current !== requestId
            ) {
                return;
            }

            if (!data.records.length && page > 1) {
                page--;
                return loadActivity();
            }

            if (!data.records.length) {
                const empty = createElement(
                    "section",
                    "empty-state"
                );

                empty.append(
                    createIcon("activity"),

                    createElement(
                        "h2",
                        "",
                        ui53("No matching activity.")
                    ),

                    createElement(
                        "p",
                        "",
                        ui53("Recorded administrator changes will appear here.")
                    )
                );

                results.replaceChildren(empty);

            } else {
                results.replaceChildren(
                    ...data.records.map(
                        createActivityRecord
                    )
                );
            }

            const previous = createButton(
                "Previous",
                "btn btn-outline",
                "chevron-left"
            );

            const next = createButton(
                "Next",
                "btn btn-outline",
                "chevron-right"
            );

            previous.disabled = page <= 1;
            next.disabled = !data.hasNext;

            previous.addEventListener(
                "click",
                () => {
                    if (page <= 1) return;

                    page--;
                    loadActivity();
                }
            );

            next.addEventListener(
                "click",
                () => {
                    if (!data.hasNext) return;

                    page++;
                    loadActivity();
                }
            );

            pagination.replaceChildren(
                previous,

                createElement(
                    "span",
                    "",
                    `Page ${page}`
                ),

                next
            );

            refreshIcons();

        } catch (error) {
            console.error(error);

            if (
                !card.isConnected ||
                current !== requestId
            ) {
                return;
            }

            showError(
                results,
                error.message ||
                    ui53("Unable to load activity logs."),
                loadActivity
            );

        } finally {
            if (
                card.isConnected &&
                current === requestId
            ) {
                refreshButton.disabled = false;
            }
        }
    }

    actionSelect.addEventListener(
        "change",
        () => {
            page = 1;
            loadActivity();
        }
    );

    targetSelect.addEventListener(
        "change",
        () => {
            page = 1;
            loadActivity();
        }
    );

    refreshButton.addEventListener(
        "click",
        loadActivity
    );

    return {
        card,
        loadActivity
    };
}

/* ==========================================
   MAIN SYSTEM VIEW
   ========================================== */

export async function renderSystem(container) {
    const header = createElement(
        "header",
        "page-header dashboard-header"
    );

    const heading = createElement("section");

    heading.append(
        createElement(
            "p",
            "breadcrumb",
            ui53("Habitat / System")
        ),

        createElement(
            "h1",
            "page-title",
            ui53("Keep your ecosystem healthy.")
        ),

        createElement(
            "p",
            "page-description",
            ui53("Monitor database integrity and administrator activity.")
        )
    );

    const refreshButton = createButton(
        ui53("Refresh health"),
        "btn btn-outline",
        "refresh-cw"
    );

    header.append(
        heading,
        refreshButton
    );

    const content = createElement(
        "section",
        "analytics-content"
    );

    const healthContent = createElement(
        "section",
        "analytics-content"
    );

    const activity = createActivityWorkspace();

    content.append(
        healthContent,
        activity.card
    );

    container.replaceChildren(
        header,
        content
    );

    let requestId = 0;

    async function loadHealth() {
        if (!healthContent.isConnected) return;

        const current = ++requestId;

        refreshButton.disabled = true;

        showLoading(
            healthContent,
            ui53("Checking database health...")
        );

        try {
            const data = await getSystemHealth();

            if (
                !healthContent.isConnected ||
                current !== requestId
            ) {
                return;
            }

            healthContent.replaceChildren(
                createHealthBanner(data),
                connectHealth(),
                createArchitecture(data),
                createSecuritySection(data),
                createStorage(data),
                createDatabaseTables(data),

                createElement(
                    "p",
                    "analytics-updated",
                    `Last checked: ${formatDateTime(
                        data.generated_at ??
                        new Date().toISOString()
                    )}`
                )
            );

            refreshIcons();

        } catch (error) {
            console.error(error);

            if (
                !healthContent.isConnected ||
                current !== requestId
            ) {
                return;
            }

            showError(
                healthContent,
                error.message ||
                    ui53("Unable to check database health."),
                loadHealth
            );

        } finally {
            if (
                healthContent.isConnected &&
                current === requestId
            ) {
                refreshButton.disabled = false;
            }
        }
    }

    refreshButton.addEventListener(
        "click",
        loadHealth
    );

    refreshIcons();

    await Promise.all([
        loadHealth(),
        activity.loadActivity()
    ]);
}