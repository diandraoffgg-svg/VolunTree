import {
    getCollectionRecords
} from "../services/collections.js";

import {
    createDataTable
} from "../components/data-table.js";

import {
    createDataCards
} from "../components/data-card.js";

import {
    createPagination
} from "../components/pagination.js";
import {
    getCollectionRecord
} from "../services/collections.js";

import {
    openInspector,
    createRecordDetails
} from "../components/inspector.js";

import {
    openVolunteerEditor,
    openCategoryEditor
} from "../components/record-editor.js";

import {
    setVolunteerArchive
} from "../services/volunteers.js";

import {
    deleteCategory
} from "../services/categories.js";

import {
    createElement,
    createButton,
    createLink,
    createIcon,
    showLoading,
    showError,
    refreshIcons
} from "../utils/dom.js";

import {
    formatLabel,
    formatNumber,
    formatDateTime
} from "../utils/formatters.js";

/* ==========================================
   COLLECTION CONFIGURATION
   ========================================== */

const COLLECTIONS = {
    volunteers: {
        label: "Volunteers",
        title: "Volunteer opportunities",
        columns: [
            { key: "title", label: "Title" },
            { key: "organization_name", label: "Organization" },
            { key: "scope", label: "Scope", format: formatLabel },
            { key: "funding_type", label: "Funding", format: formatLabel },
            { key: "status", label: "Status", format: formatLabel, status: true },
            {
                key: "archived_at",
                label: "Availability",
                format: value => value ? "Archived" : "Not archived"
            },
            { key: "created_at", label: "Created", format: formatDateTime }
        ]
    },

    experiences: {
        label: "Experiences",
        title: "Experience posts",
        columns: [
            { key: "title", label: "Title" },
            { key: "post_type", label: "Type", format: formatLabel },
            { key: "status", label: "Status", format: formatLabel, status: true },
            { key: "created_at", label: "Created", format: formatDateTime }
        ]
    },

    categories: {
        label: "Categories",
        title: "Volunteer categories",
        columns: [
            { key: "name_en", label: "English name" },
            { key: "name_id", label: "Indonesian name" },
            { key: "slug", label: "Slug" },
            {
                key: "is_protected",
                label: "Protection",
                format: value => value ? "Protected" : "Custom"
            }
        ]
    },

    users: {
        label: "Users",
        title: "Community users",
        columns: [
            { key: "display_name", label: "Name" },
            { key: "role", label: "Role", format: formatLabel },
            { key: "total_submissions", label: "Submissions", format: formatNumber },
            { key: "total_experiences", label: "Experiences", format: formatNumber },
            { key: "total_bookmarks", label: "Bookmarks", format: formatNumber },
            { key: "joined_at", label: "Joined", format: formatDateTime }
        ]
    },

    bookmarks: {
        label: "Bookmarks",
        title: "Bookmark statistics",
        columns: [
            { key: "title", label: "Opportunity" },
            { key: "category_name", label: "Category" },
            { key: "scope", label: "Scope", format: formatLabel },
            { key: "status", label: "Status", format: formatLabel, status: true },
            {
                key: "is_archived",
                label: "Availability",
                format: value => value ? "Archived" : "Not archived"
            },
            { key: "total_bookmarks", label: "Bookmarks", format: formatNumber },
            { key: "latest_bookmark_at", label: "Latest bookmark", format: formatDateTime }
        ]
    },

    moderation: {
        label: "Moderation",
        title: "Moderation logs",
        columns: [
            { key: "target_type", label: "Target", format: formatLabel },
            { key: "previous_status", label: "Previous", format: formatLabel },
            { key: "new_status", label: "Result", format: formatLabel, status: true },
            { key: "reason", label: "Reason" },
            { key: "created_at", label: "Reviewed", format: formatDateTime }
        ]
    },

    activity: {
        label: "Activity",
        title: "Administrator activity",
        columns: [
            { key: "target_label", label: "Record" },
            { key: "action", label: "Action", format: formatLabel },
            { key: "admin_name", label: "Administrator" },
            { key: "target_type", label: "Target", format: formatLabel },
            { key: "created_at", label: "Created", format: formatDateTime }
        ]
    }
};

/* ==========================================
   COLLECTION VIEW
   ========================================== */

export async function renderCollections(
    container,
    route
) {
    const requested = route.segments[0];

    const key = Object.hasOwn(COLLECTIONS, requested)
        ? requested
        : "volunteers";

    const config = COLLECTIONS[key];

    const state = {
        records: [],
        search: "",
        status: "all",
        sortKey: null,
        sortDirection: "asc",
        page: 1,
        pageSize: 10,
        view: "table"
    };

    const header = createElement(
        "header",
        "page-header"
    );

    header.append(
        createElement(
            "p",
            "breadcrumb",
            "Habitat / Collections"
        ),

        createElement(
            "h1",
            "page-title",
            "Explore your collections."
        ),

        createElement(
            "p",
            "page-description",
            "Manage the data behind your ecosystem."
        )
    );

    const tabs = createElement(
        "nav",
        "collection-tabs"
    );

    tabs.setAttribute(
        "aria-label",
        "Database collections"
    );

    Object.entries(COLLECTIONS).forEach(
        ([collectionKey, collection]) => {
            const link = createLink(
                collection.label,
                `#collections/${collectionKey}`,
                "collection-tab"
            );

            if (collectionKey === key) {
                link.classList.add("is-active");

                link.setAttribute(
                    "aria-current",
                    "page"
                );
            }

            tabs.append(link);
        }
    );

    const panel = createElement(
        "section",
        "card collection-panel"
    );

    container.replaceChildren(header, tabs, panel);
    async function inspectRecord(record) {
    const inspector = openInspector({
        title:
            record.title ||
            record.name_en ||
            record.display_name ||
            record.target_label ||
            config.title
    });

    inspector.body.textContent =
        "Loading record details...";

    try {
        const detail = await getCollectionRecord(
            key,
            record
        );

        if (!inspector.dialog.open) return;

        inspector.body.replaceChildren(
            createRecordDetails(detail)
        );

        const status = createElement(
            "p",
            "status-message status-error"
        );

        status.hidden = true;

        inspector.body.append(status);

        async function runAction(button, action) {
            button.disabled = true;
            status.hidden = true;

            try {
                await action();

            } catch (error) {
                console.error(error);

                status.textContent =
                    error.message || "Action failed.";

                status.hidden = false;
                button.disabled = false;

                return;
            }

            inspector.close();

            await loadCollection();
        }

        if (key === "volunteers") {
            const edit = createButton(
                "Edit record",
                "btn btn-primary",
                "pencil"
            );

            edit.addEventListener("click", () => {
                openVolunteerEditor(
                    detail,
                    loadCollection
                );
            });

            const archived =
                Boolean(detail.archived_at);

            const archive = createButton(
                archived ? "Restore" : "Archive",
                "btn btn-outline",
                archived ? "archive-restore" : "archive"
            );

            archive.addEventListener("click", () => {
                const confirmed = window.confirm(
                    archived
                        ? "Restore this opportunity?"
                        : "Archive this opportunity?"
                );

                if (!confirmed) return;

                runAction(
                    archive,
                    () => setVolunteerArchive(
                        detail.id,
                        !archived
                    )
                );
            });

            inspector.footer.append(edit, archive);
        }

        if (key === "categories") {
            const edit = createButton(
                "Edit category",
                "btn btn-primary",
                "pencil"
            );

            edit.addEventListener("click", () => {
                openCategoryEditor(
                    detail,
                    loadCollection
                );
            });

            inspector.footer.append(edit);

            if (!detail.is_protected) {
                const remove = createButton(
                    "Delete category",
                    "btn btn-danger",
                    "trash-2"
                );

                remove.addEventListener("click", () => {
                    if (!window.confirm(
                        "Permanently delete this category?"
                    )) return;

                    runAction(
                        remove,
                        () => deleteCategory(detail.id)
                    );
                });

                inspector.footer.append(remove);
            }
        }

        refreshIcons();

    } catch (error) {
        console.error(error);

        inspector.body.textContent =
            "Unable to load record details.";
    }
}

    /* ======================================
       FILTERING AND SORTING
       ====================================== */

    function getFilteredRecords() {
        const search = state.search
            .trim()
            .toLowerCase();

        let records = state.records.filter(record => {
            const matchesSearch =
                !search ||
                config.columns.some(column => {
                    const value = column.format
                        ? column.format(
                            record[column.key],
                            record
                        )
                        : record[column.key];

                    return String(value ?? "")
                        .toLowerCase()
                        .includes(search);
                });

            const matchesStatus =
                state.status === "all" ||
                record.status === state.status;

            return matchesSearch && matchesStatus;
        });

        if (state.sortKey) {
            records.sort((a, b) => {
                const first = a[state.sortKey];
                const second = b[state.sortKey];

                let comparison;

                if (
                    typeof first === "number" &&
                    typeof second === "number"
                ) {
                    comparison = first - second;
                } else {
                    comparison = String(first ?? "")
                        .localeCompare(
                            String(second ?? ""),
                            "en",
                            { numeric: true }
                        );
                }

                return state.sortDirection === "asc"
                    ? comparison
                    : -comparison;
            });
        }

        return records;
    }

    /* ======================================
       BUILD COLLECTION INTERFACE
       ====================================== */

    function buildInterface(truncated) {
        const panelHeader = createElement(
            "header",
            "collection-panel-header"
        );

        const count = createElement(
            "p",
            "collection-count"
        );

        const title = createElement("section");

        title.append(
            createElement("h2", "", config.title),
            count
        );

        const refreshButton = createButton(
            "Refresh",
            "btn btn-outline",
            "refresh-cw"
        );

        refreshButton.addEventListener(
            "click",
            loadCollection
        );

        const headerActions = createElement(
    "section",
    "collection-header-actions"
);

headerActions.append(refreshButton);

if (
    key === "volunteers" ||
    key === "categories"
) {
    const create = createButton(
        key === "volunteers"
            ? "New opportunity"
            : "New category",

        "btn btn-primary",
        "plus"
    );

    create.addEventListener("click", () => {
        if (key === "volunteers") {
            openVolunteerEditor(
                null,
                loadCollection
            );
        } else {
            openCategoryEditor(
                null,
                loadCollection
            );
        }
    });

    headerActions.append(create);
}

panelHeader.append(title, headerActions);

        const toolbar = createElement(
            "section",
            "collection-toolbar"
        );

        const search = document.createElement("input");

        search.type = "search";
        search.className = "collection-input";
        search.placeholder = "Search records...";
        search.value = state.search;

        search.setAttribute(
            "aria-label",
            "Search collection records"
        );

        search.addEventListener("input", () => {
            state.search = search.value;
            state.page = 1;

            renderResults();
        });

        toolbar.append(search);

        if (
            ["volunteers", "experiences", "bookmarks"]
                .includes(key)
        ) {
            const status =
                document.createElement("select");

            status.className = "collection-input";

            status.setAttribute(
                "aria-label",
                "Filter by status"
            );

            ["all", "approved", "pending", "rejected"]
                .forEach(value => {
                    const option =
                        document.createElement("option");

                    option.value = value;

                    option.textContent = value === "all"
                        ? "All statuses"
                        : formatLabel(value);

                    status.append(option);
                });

            status.value = state.status;

            status.addEventListener("change", () => {
                state.status = status.value;
                state.page = 1;

                renderResults();
            });

            toolbar.append(status);
        }

        const pageSize =
            document.createElement("select");

        pageSize.className = "collection-input";

        pageSize.setAttribute(
            "aria-label",
            "Records per page"
        );

        [5, 10, 20, 50].forEach(size => {
            const option =
                document.createElement("option");

            option.value = size;
            option.textContent = `${size} per page`;

            pageSize.append(option);
        });

        pageSize.value = state.pageSize;

        pageSize.addEventListener("change", () => {
            state.pageSize = Number(pageSize.value);
            state.page = 1;

            renderResults();
        });

        toolbar.append(pageSize);

        const tableButton = createButton(
            "Table",
            "btn btn-outline",
            "table"
        );

        const cardButton = createButton(
            "Cards",
            "btn btn-outline",
            "layout-grid"
        );

        tableButton.addEventListener("click", () => {
            state.view = "table";

            renderResults();
        });

        cardButton.addEventListener("click", () => {
            state.view = "cards";

            renderResults();
        });

        toolbar.append(tableButton, cardButton);

        const results = createElement(
            "section",
            "collection-results"
        );

        const pagination = createElement("section");

        /* ==================================
           RENDER RESULTS
           ================================== */

        function renderResults() {
            const records = getFilteredRecords();

            const maxPage = Math.max(
                1,
                Math.ceil(records.length / state.pageSize)
            );

            state.page = Math.min(
                state.page,
                maxPage
            );

            const start =
                (state.page - 1) * state.pageSize;

            const visible = records.slice(
                start,
                start + state.pageSize
            );

            count.textContent =
                `${records.length} matching records · ${state.records.length} loaded`;

            tableButton.classList.toggle(
                "is-active",
                state.view === "table"
            );

            cardButton.classList.toggle(
                "is-active",
                state.view === "cards"
            );

            tableButton.setAttribute(
                "aria-pressed",
                String(state.view === "table")
            );

            cardButton.setAttribute(
                "aria-pressed",
                String(state.view === "cards")
            );

            if (visible.length === 0) {
                const empty = createElement(
                    "section",
                    "empty-state"
                );

                empty.append(
                    createIcon("folder-open"),

                    createElement(
                        "h3",
                        "",
                        "No records found."
                    ),

                    createElement(
                        "p",
                        "",
                        "Try changing your search or filters."
                    )
                );

                results.replaceChildren(empty);

            } else if (state.view === "table") {
                results.replaceChildren(
                   createDataTable({
                    records: visible,
                    columns: config.columns,
                    sortKey: state.sortKey,
                    sortDirection: state.sortDirection,

                    onInspect: inspectRecord,

                    onSort(column) {
                        state.sortDirection =
                            state.sortKey === column &&
                            state.sortDirection === "asc"
                                ? "desc"
                                : "asc";

                        state.sortKey = column;
                        state.page = 1;

                        renderResults();
                    }
                })
                );

            } else {
                results.replaceChildren(
                         createDataCards(
                         visible,
                         config.columns,
                        inspectRecord
                    )
                );
            }

            pagination.replaceChildren(
                createPagination({
                    page: state.page,
                    pageSize: state.pageSize,
                    total: records.length,

                    onChange(page) {
                        state.page = page;

                        renderResults();
                    }
                })
            );

            refreshIcons();
        }

        panel.replaceChildren(
            panelHeader,
            toolbar
        );

        if (truncated) {
            panel.append(
                createElement(
                    "p",
                    "status-message status-info",
                    "Showing the first 1,000 records. Search and filters apply to loaded records only."
                )
            );
        }

        panel.append(results, pagination);

        renderResults();
    }

    /* ======================================
       LOAD DATABASE RECORDS
       ====================================== */

    async function loadCollection() {
        showLoading(
            panel,
            "Loading collection records..."
        );

        try {
            const result =
                await getCollectionRecords(key);

            if (!panel.isConnected) return;

            state.records = result.records;

            buildInterface(result.truncated);

        } catch (error) {
            console.error(error);

            if (!panel.isConnected) return;

            showError(
                panel,
                "Unable to load this collection.",
                loadCollection
            );
        }
    }

    await loadCollection();
}