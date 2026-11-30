
import {
    getCollectionRecords,
    getCollectionRecord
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
        description: "Manage volunteer opportunities.",
        statuses: [
            "approved",
            "pending",
            "rejected"
        ],

        columns: [
            {
                key: "title",
                label: "Title"
            },
            {
                key: "organization_name",
                label: "Organization"
            },
            {
                key: "scope",
                label: "Scope",
                format: formatLabel
            },
            {
                key: "funding_type",
                label: "Funding",
                format: formatLabel
            },
            {
                key: "status",
                label: "Status",
                format: formatLabel,
                status: true
            },
            {
                key: "archived_at",
                label: "Availability",
                format: value =>
                    value ? "Archived" : "Not archived"
            },
            {
                key: "created_at",
                label: "Created",
                format: formatDateTime
            }
        ]
    },

    experiences: {
        label: "Experiences",
        title: "Experience posts",
        description: "Explore community experiences.",
        statuses: [
            "approved",
            "pending",
            "rejected"
        ],

        columns: [
            {
                key: "title",
                label: "Title"
            },
            {
                key: "post_type",
                label: "Post type",
                format: formatLabel
            },
            {
                key: "status",
                label: "Status",
                format: formatLabel,
                status: true
            },
            {
                key: "created_at",
                label: "Created",
                format: formatDateTime
            }
        ]
    },

    categories: {
        label: "Categories",
        title: "Volunteer categories",
        description: "Manage volunteer categories.",

        columns: [
            {
                key: "name_en",
                label: "English name"
            },
            {
                key: "name_id",
                label: "Indonesian name"
            },
            {
                key: "slug",
                label: "Slug"
            },
            {
                key: "is_protected",
                label: "Protection",
                format: value =>
                    value ? "Protected" : "Custom"
            }
        ]
    },

    users: {
        label: "Users",
        title: "Community members",
        description: "Explore community member statistics.",

        columns: [
            {
                key: "display_name",
                label: "Display name"
            },
            {
                key: "role",
                label: "Role",
                format: formatLabel
            },
            {
                key: "total_submissions",
                label: "Submissions",
                format: formatNumber
            },
            {
                key: "total_experiences",
                label: "Experiences",
                format: formatNumber
            },
            {
                key: "total_bookmarks",
                label: "Bookmarks",
                format: formatNumber
            },
            {
                key: "joined_at",
                label: "Joined",
                format: formatDateTime
            }
        ]
    },

    bookmarks: {
        label: "Bookmarks",
        title: "Bookmark statistics",
        description: "Explore opportunity engagement.",
        statuses: [
            "approved",
            "pending",
            "rejected"
        ],

        columns: [
            {
                key: "title",
                label: "Opportunity"
            },
            {
                key: "category_name",
                label: "Category"
            },
            {
                key: "scope",
                label: "Scope",
                format: formatLabel
            },
            {
                key: "status",
                label: "Status",
                format: formatLabel,
                status: true
            },
            {
                key: "is_archived",
                label: "Availability",
                format: value =>
                    value ? "Archived" : "Not archived"
            },
            {
                key: "total_bookmarks",
                label: "Bookmarks",
                format: formatNumber
            },
            {
                key: "latest_bookmark_at",
                label: "Latest bookmark",
                format: formatDateTime
            }
        ]
    },

    moderation: {
        label: "Moderation",
        title: "Moderation history",
        description: "Explore previous moderation decisions.",

        columns: [
            {
                key: "target_type",
                label: "Target",
                format: formatLabel
            },
            {
                key: "previous_status",
                label: "Previous status",
                format: formatLabel
            },
            {
                key: "new_status",
                label: "Decision",
                format: formatLabel,
                status: true
            },
            {
                key: "reason",
                label: "Reason"
            },
            {
                key: "created_at",
                label: "Reviewed",
                format: formatDateTime
            }
        ]
    },

    activity: {
        label: "Activity",
        title: "Administrator activity",
        description: "Monitor administrator actions.",

        columns: [
            {
                key: "target_label",
                label: "Record"
            },
            {
                key: "action",
                label: "Action",
                format: formatLabel
            },
            {
                key: "admin_name",
                label: "Administrator"
            },
            {
                key: "target_type",
                label: "Target type",
                format: formatLabel
            },
            {
                key: "created_at",
                label: "Date",
                format: formatDateTime
            }
        ]
    }

};


/* ==========================================
   COLLECTIONS VIEW
   ========================================== */

export async function renderCollections(
    container,
    route
) {

    /* ======================================
       COLLECTION ROUTING
       ====================================== */

    const requestedKey = route?.segments?.[0];

    const key = Object.hasOwn(
        COLLECTIONS,
        requestedKey
    )
        ? requestedKey
        : "volunteers";

    const config = COLLECTIONS[key];


    /* ======================================
       COLLECTION STATE
       ====================================== */

    const state = {
        records: [],
        search: "",
        status: "all",
        sortKey: null,
        sortDirection: "asc",
        page: 1,
        pageSize: 10,
        view: "table",
        truncated: false
    };

    let requestId = 0;


    /* ======================================
       PAGE HEADER
       ====================================== */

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


    /* ======================================
       COLLECTION NAVIGATION
       ====================================== */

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


    /* ======================================
       COLLECTION PANEL
       ====================================== */

    const panel = createElement(
        "section",
        "card collection-panel"
    );

    container.replaceChildren(
        header,
        tabs,
        panel
    );


    /* ======================================
       RECORD INSPECTOR
       ====================================== */

    async function inspectRecord(record) {

        if (!panel.isConnected) return;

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

            status.setAttribute(
                "role",
                "alert"
            );

            inspector.body.append(status);

            let actionPending = false;


            /* ==================================
               RECORD ACTION HANDLER
               ================================== */

            async function runAction(action) {

                if (actionPending) return;

                actionPending = true;
                status.hidden = true;

                const buttons =
                    inspector.footer.querySelectorAll(
                        "button"
                    );

                buttons.forEach(button => {
                    button.disabled = true;
                });

                try {

                    await action();

                } catch (error) {

                    console.error(error);

                    actionPending = false;

                    if (!inspector.dialog.open) return;

                    status.textContent =
                        error.message ||
                        "Unable to complete the action.";

                    status.hidden = false;

                    buttons.forEach(button => {
                        button.disabled = false;
                    });

                    return;
                }

                if (inspector.dialog.open) {
                    inspector.close();
                }

                if (panel.isConnected) {
                    await loadCollection();
                }
            }


            /* ==================================
               VOLUNTEER ACTIONS
               ================================== */

            if (key === "volunteers") {

                const editButton = createButton(
                    "Edit record",
                    "btn btn-primary",
                    "pencil"
                );

                editButton.addEventListener(
                    "click",
                    () => {

                        if (actionPending) return;

                        openVolunteerEditor(
                            detail,
                            loadCollection
                        );
                    }
                );

                const archived = Boolean(
                    detail.archived_at
                );

                const archiveButton = createButton(
                    archived ? "Restore" : "Archive",
                    "btn btn-outline",
                    archived
                        ? "archive-restore"
                        : "archive"
                );

                archiveButton.addEventListener(
                    "click",
                    () => {

                        if (actionPending) return;

                        const confirmed = window.confirm(
                            archived
                                ? "Restore this opportunity?"
                                : "Archive this opportunity?"
                        );

                        if (!confirmed) return;

                        runAction(
                            () => setVolunteerArchive(
                                detail.id,
                                !archived
                            )
                        );
                    }
                );

                inspector.footer.append(
                    editButton,
                    archiveButton
                );
            }


            /* ==================================
               CATEGORY ACTIONS
               ================================== */

            if (key === "categories") {

                const editButton = createButton(
                    "Edit category",
                    "btn btn-primary",
                    "pencil"
                );

                editButton.addEventListener(
                    "click",
                    () => {

                        if (actionPending) return;

                        openCategoryEditor(
                            detail,
                            loadCollection
                        );
                    }
                );

                inspector.footer.append(
                    editButton
                );

                if (!detail.is_protected) {

                    const deleteButton = createButton(
                        "Delete category",
                        "btn btn-danger",
                        "trash-2"
                    );

                    deleteButton.addEventListener(
                        "click",
                        () => {

                            if (actionPending) return;

                            const confirmed =
                                window.confirm(
                                    "Permanently delete this category?"
                                );

                            if (!confirmed) return;

                            runAction(
                                () => deleteCategory(
                                    detail.id
                                )
                            );
                        }
                    );

                    inspector.footer.append(
                        deleteButton
                    );

                } else {

                    const protectedNotice =
                        createElement(
                            "p",
                            "status-message status-info",
                            "This is a protected category. Its slug cannot be changed and it cannot be deleted."
                        );

                    inspector.body.append(
                        protectedNotice
                    );
                }
            }

            refreshIcons();

        } catch (error) {

            console.error(error);

            if (!inspector.dialog.open) return;

            inspector.body.replaceChildren(
                createElement(
                    "p",
                    "status-message status-error",
                    error.message ||
                    "Unable to load record details."
                )
            );
        }
    }


    /* ======================================
       FILTERING AND SORTING
       ====================================== */

    function getFilteredRecords() {

        let records = [...state.records];

        const search = state.search
            .trim()
            .toLowerCase();


        /* SEARCH */

        if (search) {

            records = records.filter(record => {

                return config.columns.some(column => {

                    const rawValue =
                        record[column.key];

                    const formattedValue =
                        column.format
                            ? column.format(
                                rawValue,
                                record
                            )
                            : rawValue;

                    return String(
                        formattedValue ?? ""
                    )
                        .toLowerCase()
                        .includes(search);
                });
            });
        }


        /* STATUS FILTER */

        if (
            config.statuses &&
            state.status !== "all"
        ) {

            records = records.filter(
                record =>
                    record.status === state.status
            );
        }


        /* SORTING */

        if (state.sortKey) {

            const direction =
                state.sortDirection === "asc"
                    ? 1
                    : -1;

            records.sort((a, b) => {

                const first = a[state.sortKey];
                const second = b[state.sortKey];

                if (
                    first == null &&
                    second == null
                ) {
                    return 0;
                }

                if (first == null) return 1;
                if (second == null) return -1;

                if (
                    typeof first === "number" &&
                    typeof second === "number"
                ) {
                    return (
                        first - second
                    ) * direction;
                }

                return String(first).localeCompare(
                    String(second),
                    undefined,
                    {
                        numeric: true,
                        sensitivity: "base"
                    }
                ) * direction;
            });
        }

        return records;
    }


    /* ======================================
       BUILD COLLECTION INTERFACE
       ====================================== */

    function buildInterface() {

        /* ==================================
           PANEL HEADER
           ================================== */

        const panelHeader = createElement(
            "header",
            "collection-panel-header"
        );

        const title = createElement(
            "section"
        );

        const heading = createElement(
            "h2",
            "",
            config.title
        );

        const count = createElement(
            "p",
            "collection-count"
        );

        count.setAttribute(
            "aria-live",
            "polite"
        );

        title.append(
            heading,
            count
        );


        /* ==================================
           REFRESH BUTTON
           ================================== */

        const refreshButton = createButton(
            "Refresh",
            "btn btn-outline",
            "refresh-cw"
        );

        refreshButton.addEventListener(
            "click",
            loadCollection
        );


        /* ==================================
           HEADER ACTIONS
           ================================== */

        const headerActions = createElement(
            "section",
            "collection-header-actions"
        );

        headerActions.append(
            refreshButton
        );


        /* ==================================
           CREATE RECORD BUTTON
           ================================== */

        if (
            key === "volunteers" ||
            key === "categories"
        ) {

            const createButtonElement =
                createButton(
                    key === "volunteers"
                        ? "New opportunity"
                        : "New category",

                    "btn btn-primary",
                    "plus"
                );

            createButtonElement.addEventListener(
                "click",
                () => {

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
                }
            );

            headerActions.append(
                createButtonElement
            );
        }

        panelHeader.append(
            title,
            headerActions
        );


        /* ==================================
           COLLECTION TOOLBAR
           ================================== */

        const toolbar = createElement(
            "section",
            "collection-toolbar"
        );


        /* ==================================
           SEARCH INPUT
           ================================== */

        const searchInput =
            document.createElement("input");

        searchInput.type = "search";

        searchInput.className =
            "collection-input collection-search";

        searchInput.placeholder =
            "Search records...";

        searchInput.value =
            state.search;

        searchInput.setAttribute(
            "aria-label",
            "Search collection records"
        );

        searchInput.addEventListener(
            "input",
            () => {

                state.search =
                    searchInput.value;

                state.page = 1;

                renderResults();
            }
        );

        toolbar.append(
            searchInput
        );


        /* ==================================
           STATUS FILTER
           ================================== */

        if (config.statuses) {

            const statusSelect =
                document.createElement("select");

            statusSelect.className =
                "collection-input";

            statusSelect.setAttribute(
                "aria-label",
                "Filter by status"
            );

            const allOption =
                document.createElement("option");

            allOption.value = "all";
            allOption.textContent = "All statuses";

            statusSelect.append(
                allOption
            );

            config.statuses.forEach(status => {

                const option =
                    document.createElement("option");

                option.value = status;

                option.textContent =
                    formatLabel(status);

                statusSelect.append(option);
            });

            statusSelect.value =
                state.status;

            statusSelect.addEventListener(
                "change",
                () => {

                    state.status =
                        statusSelect.value;

                    state.page = 1;

                    renderResults();
                }
            );

            toolbar.append(
                statusSelect
            );
        }


        /* ==================================
           PAGE SIZE SELECTOR
           ================================== */

        const pageSizeSelect =
            document.createElement("select");

        pageSizeSelect.className =
            "collection-input";

        pageSizeSelect.setAttribute(
            "aria-label",
            "Records per page"
        );

        [5, 10, 20, 50].forEach(size => {

            const option =
                document.createElement("option");

            option.value = String(size);

            option.textContent =
                `${size} per page`;

            pageSizeSelect.append(option);
        });

        pageSizeSelect.value =
            String(state.pageSize);

        pageSizeSelect.addEventListener(
            "change",
            () => {

                state.pageSize =
                    Number(pageSizeSelect.value);

                state.page = 1;

                renderResults();
            }
        );

        toolbar.append(
            pageSizeSelect
        );


        /* ==================================
           VIEW SWITCHER
           ================================== */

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


        function updateViewButtons() {

            const tableActive =
                state.view === "table";

            tableButton.classList.toggle(
                "btn-primary",
                tableActive
            );

            tableButton.classList.toggle(
                "btn-outline",
                !tableActive
            );

            cardButton.classList.toggle(
                "btn-primary",
                !tableActive
            );

            cardButton.classList.toggle(
                "btn-outline",
                tableActive
            );

            tableButton.setAttribute(
                "aria-pressed",
                String(tableActive)
            );

            cardButton.setAttribute(
                "aria-pressed",
                String(!tableActive)
            );
        }


        tableButton.addEventListener(
            "click",
            () => {

                state.view = "table";

                updateViewButtons();

                renderResults();
            }
        );

        cardButton.addEventListener(
            "click",
            () => {

                state.view = "cards";

                updateViewButtons();

                renderResults();
            }
        );

        toolbar.append(
            tableButton,
            cardButton
        );

        updateViewButtons();


        /* ==================================
           RESULTS CONTAINER
           ================================== */

        const results = createElement(
            "section",
            "collection-results"
        );

        const pagination = createElement(
            "section",
            "collection-pagination-container"
        );


        /* ==================================
           RENDER RESULTS
           ================================== */

        function renderResults() {

            const records =
                getFilteredRecords();

            const totalPages = Math.max(
                1,
                Math.ceil(
                    records.length /
                    state.pageSize
                )
            );

            state.page = Math.max(
                1,
                Math.min(
                    state.page,
                    totalPages
                )
            );

            const start =
                (state.page - 1) *
                state.pageSize;

            const visible = records.slice(
                start,
                start + state.pageSize
            );

            count.textContent =
                `${formatNumber(records.length)} matching records · ` +
                `${formatNumber(state.records.length)} loaded`;


            /* EMPTY STATE */

            if (!records.length) {

                const empty = createElement(
                    "section",
                    "empty-state"
                );

                empty.append(
                    createIcon(
                        state.records.length
                            ? "search"
                            : "database"
                    ),

                    createElement(
                        "h2",
                        "",
                        state.records.length
                            ? "No matching records."
                            : "No records yet."
                    ),

                    createElement(
                        "p",
                        "",
                        state.records.length
                            ? "Try adjusting your search or filters."
                            : "Records will appear here when available."
                    )
                );

                if (
                    state.search ||
                    state.status !== "all"
                ) {

                    const resetButton =
                        createButton(
                            "Clear filters",
                            "btn btn-outline",
                            "filter-x"
                        );

                    resetButton.addEventListener(
                        "click",
                        () => {

                            state.search = "";
                            state.status = "all";
                            state.page = 1;

                            buildInterface();
                        }
                    );

                    empty.append(
                        resetButton
                    );
                }

                results.replaceChildren(
                    empty
                );

                pagination.replaceChildren();

                refreshIcons();

                return;
            }


            /* TABLE VIEW */

            if (state.view === "table") {

                const table = createDataTable({
                    records: visible,

                    columns: config.columns,

                    sortKey: state.sortKey,

                    sortDirection:
                        state.sortDirection,

                    onInspect: inspectRecord,

                    onSort(column) {

                        if (
                            state.sortKey === column
                        ) {

                            state.sortDirection =
                                state.sortDirection === "asc"
                                    ? "desc"
                                    : "asc";

                        } else {

                            state.sortKey = column;

                            state.sortDirection =
                                "asc";
                        }

                        state.page = 1;

                        renderResults();
                    }
                });

                results.replaceChildren(
                    table
                );


            /* CARD VIEW */

            } else {

                const cards = createDataCards(
                    visible,
                    config.columns,
                    inspectRecord
                );

                results.replaceChildren(
                    cards
                );
            }


            /* PAGINATION */

            pagination.replaceChildren(
                createPagination({
                    page: state.page,

                    pageSize: state.pageSize,

                    total: records.length,

                    onChange(nextPage) {

                        state.page = nextPage;

                        renderResults();
                    }
                })
            );

            refreshIcons();
        }


        /* ==================================
           ASSEMBLE INTERFACE
           ================================== */

        panel.replaceChildren(
            panelHeader,
            toolbar
        );


        /* DATA LIMIT WARNING */

        if (state.truncated) {

            const warning = createElement(
                "p",
                "status-message status-info",
                "Only the first 1,000 records are loaded. Search, filters and sorting apply to the loaded records."
            );

            panel.append(warning);
        }

        panel.append(
            results,
            pagination
        );

        renderResults();
    }


    /* ======================================
       LOAD COLLECTION DATA
       ====================================== */

    async function loadCollection() {

        if (!panel.isConnected) return;

        const currentRequest =
            ++requestId;

        showLoading(
            panel,
            `Loading ${config.label.toLowerCase()}...`
        );

        try {

            const result =
                await getCollectionRecords(key);

            if (
                !panel.isConnected ||
                currentRequest !== requestId
            ) {
                return;
            }

            state.records =
                result.records ?? [];

            state.truncated =
                Boolean(result.truncated);

            buildInterface();

        } catch (error) {

            console.error(error);

            if (
                !panel.isConnected ||
                currentRequest !== requestId
            ) {
                return;
            }

            showError(
                panel,
                error.message ||
                "Unable to load collection records.",
                loadCollection
            );
        }
    }


    /* ======================================
       INITIAL COLLECTION LOAD
       ====================================== */

    refreshIcons();

    await loadCollection();
}
