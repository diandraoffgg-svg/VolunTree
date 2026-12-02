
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
    confirmAction
} from "../components/modal.js";

import {
    toast
} from "../components/toast.js";

import {
    reportError
} from "../utils/errors.js";

import {
    createElement,
    createButton,
    createLink,
    createIcon,
    refreshIcons,
    showLoading,
    showError
} from "../utils/dom.js";

import {
    formatNumber,
    formatLabel,
    formatDateTime
} from "../utils/formatters.js";

/* ==========================================
   COLLECTION CONFIGURATION
   ========================================== */

const COLLECTIONS = {

    volunteers: {
        label: "Volunteers",
        icon: "hand-heart",
        columns: [
            { key: "title", label: "Title" },
            { key: "organization_name", label: "Organization" },
            { key: "scope", label: "Scope" },
            { key: "funding_type", label: "Funding" },
            { key: "status", label: "Status" },
            { key: "archived_at", label: "Archived at" },
            { key: "created_at", label: "Created at" }
        ]
    },

    experiences: {
        label: "Experiences",
        icon: "book-open",
        columns: [
            { key: "title", label: "Title" },
            { key: "post_type", label: "Type" },
            { key: "status", label: "Status" },
            { key: "created_at", label: "Created at" }
        ]
    },

    categories: {
        label: "Categories",
        icon: "layers",
        columns: [
            { key: "name_en", label: "English name" },
            { key: "name_id", label: "Indonesian name" },
            { key: "slug", label: "Slug" },
            { key: "is_protected", label: "Protected" }
        ]
    },

    users: {
        label: "Users",
        icon: "users",
        columns: [
            { key: "display_name", label: "Name" },
            { key: "role", label: "Role" },
            { key: "total_submissions", label: "Submissions" },
            { key: "total_experiences", label: "Experiences" },
            { key: "total_bookmarks", label: "Bookmarks" },
            { key: "joined_at", label: "Joined at" }
        ]
    },

    bookmarks: {
        label: "Bookmarks",
        icon: "bookmark",
        columns: [
            { key: "title", label: "Opportunity" },
            { key: "category_name", label: "Category" },
            { key: "scope", label: "Scope" },
            { key: "status", label: "Status" },
            { key: "is_archived", label: "Archived" },
            { key: "total_bookmarks", label: "Bookmarks" },
            { key: "latest_bookmark_at", label: "Latest bookmark" }
        ]
    },

    moderation: {
        label: "Moderation",
        icon: "shield-check",
        columns: [
            { key: "target_type", label: "Target" },
            { key: "previous_status", label: "Previous status" },
            { key: "new_status", label: "New status" },
            { key: "reason", label: "Reason" },
            { key: "created_at", label: "Created at" }
        ]
    },

    activity: {
        label: "Activity",
        icon: "activity",
        columns: [
            { key: "target_label", label: "Record" },
            { key: "action", label: "Action" },
            { key: "admin_name", label: "Administrator" },
            { key: "target_type", label: "Target type" },
            { key: "created_at", label: "Created at" }
        ]
    }
};

/* ==========================================
   FORMATTING
   ========================================== */

function formatValue(value, key) {

    if (value === null || value === undefined) {
        return "—";
    }

    if (typeof value === "boolean") {
        return value ? "Yes" : "No";
    }

    if (
        key.endsWith("_at") ||
        key === "joined_at"
    ) {
        return formatDateTime(value);
    }

    if (
        typeof value === "number" ||
        key.startsWith("total_")
    ) {
        return formatNumber(value);
    }

    if (
        [
            "status",
            "scope",
            "funding_type",
            "post_type",
            "role",
            "action",
            "target_type",
            "previous_status",
            "new_status"
        ].includes(key)
    ) {
        return formatLabel(value);
    }

    return String(value);
}

function getRecordTitle(record) {

    return (
        record.title ||
        record.name_en ||
        record.display_name ||
        record.target_label ||
        formatLabel(record.target_type || "Record")
    );
}

function createSelect(options, value, label) {

    const select = createElement(
        "select",
        "form-select"
    );

    select.setAttribute("aria-label", label);

    options.forEach(option => {

        const element = createElement(
            "option",
            "",
            option.label
        );

        element.value = option.value;

        select.append(element);
    });

    select.value = String(value);

    return select;
}

/* ==========================================
   COLLECTIONS VIEW
   ========================================== */

export async function renderCollections(
    container,
    route
) {

    const requestedCollection =
        route?.segments?.[0] || "volunteers";

    const collection = Object.hasOwn(
        COLLECTIONS,
        requestedCollection
    )
        ? requestedCollection
        : "volunteers";

    const config = COLLECTIONS[collection];

    const columns = config.columns.map(column => ({
        ...column,
        sortable: true,
        format: value =>
            formatValue(value, column.key)
    }));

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
    let loading = false;

    container.replaceChildren();

    /* ======================================
       PAGE HEADER
       ====================================== */

    const header = createElement(
        "header",
        "page-header"
    );

    const headerText = createElement(
        "div",
        "page-header-text"
    );

    headerText.append(
        createElement(
            "p",
            "page-breadcrumb",
            "Habitat / Collections"
        ),
        createElement(
            "h1",
            "",
            "Explore your collections."
        ),
        createElement(
            "p",
            "page-description",
            "Browse, inspect and manage your ecosystem data."
        )
    );

    const headerActions = createElement(
        "div",
        "page-header-actions"
    );

    const refreshButton = createButton(
        "Refresh",
        "btn btn-outline",
        "refresh-cw"
    );

    refreshButton.addEventListener(
        "click",
        () => loadCollection(true)
    );

    headerActions.append(refreshButton);

    if (collection === "volunteers") {

        const newButton = createButton(
            "New opportunity",
            "btn btn-primary",
            "plus"
        );

        newButton.addEventListener(
            "click",
            async () => {

                try {
                    await openVolunteerEditor(
                        null,
                        () => loadCollection()
                    );

                } catch (error) {
                    toast.error(
                        "Unable to open editor",
                        reportError(error, "Volunteer Editor")
                    );
                }
            }
        );

        headerActions.append(newButton);
    }

    if (collection === "categories") {

        const newButton = createButton(
            "New category",
            "btn btn-primary",
            "plus"
        );

        newButton.addEventListener(
            "click",
            async () => {

                try {
                    await openCategoryEditor(
                        null,
                        () => loadCollection()
                    );

                } catch (error) {
                    toast.error(
                        "Unable to open editor",
                        reportError(error, "Category Editor")
                    );
                }
            }
        );

        headerActions.append(newButton);
    }

    header.append(
        headerText,
        headerActions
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
        "Data collections"
    );

    Object.entries(COLLECTIONS).forEach(
        ([key, item]) => {

            const link = createLink(
                item.label,
                `#collections/${key}`,
                key === collection
                    ? "collection-tab active"
                    : "collection-tab",
                item.icon
            );

            if (key === collection) {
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

    const panelHeader = createElement(
        "header",
        "collection-panel-header"
    );

    const panelTitle = createElement(
        "div",
        "collection-panel-title"
    );

    panelTitle.append(
        createElement(
            "h2",
            "",
            config.label
        )
    );

    const recordCount = createElement(
        "p",
        "collection-record-count",
        "Loading records..."
    );

    recordCount.setAttribute(
        "aria-live",
        "polite"
    );

    panelTitle.append(recordCount);

    panelHeader.append(panelTitle);

    /* ======================================
       TOOLBAR
       ====================================== */

    const toolbar = createElement(
        "div",
        "collection-toolbar"
    );

    const searchWrapper = createElement(
        "div",
        "collection-search"
    );

    const searchInput = createElement(
        "input",
        "form-input"
    );

    searchInput.type = "search";

    searchInput.placeholder =
        `Search ${config.label.toLowerCase()}...`;

    searchInput.setAttribute(
        "aria-label",
        `Search ${config.label}`
    );

    searchWrapper.append(
        createIcon("search"),
        searchInput
    );

    searchInput.addEventListener(
        "input",
        () => {

            state.search =
                searchInput.value.trim().toLowerCase();

            state.page = 1;

            renderResults();
        }
    );

    toolbar.append(searchWrapper);

    let statusSelect = null;

    if (
        ["volunteers", "experiences", "bookmarks"]
            .includes(collection)
    ) {

        const statusOptions = [
            { value: "all", label: "All statuses" },
            { value: "approved", label: "Approved" },
            { value: "pending", label: "Pending" },
            { value: "rejected", label: "Rejected" }
        ];

        if (
            collection === "volunteers" ||
            collection === "bookmarks"
        ) {
            statusOptions.push(
                { value: "archived", label: "Archived" },
                { value: "active", label: "Not archived" }
            );
        }

        statusSelect = createSelect(
            statusOptions,
            "all",
            "Filter by status"
        );

        statusSelect.addEventListener(
            "change",
            () => {

                state.status = statusSelect.value;

                state.page = 1;

                renderResults();
            }
        );

        toolbar.append(statusSelect);
    }

    const pageSizeSelect = createSelect(
        [
            { value: "5", label: "5 per page" },
            { value: "10", label: "10 per page" },
            { value: "20", label: "20 per page" },
            { value: "50", label: "50 per page" }
        ],
        state.pageSize,
        "Records per page"
    );

    pageSizeSelect.addEventListener(
        "change",
        () => {

            state.pageSize =
                Number(pageSizeSelect.value);

            state.page = 1;

            renderResults();
        }
    );

    toolbar.append(pageSizeSelect);

    const viewSwitch = createElement(
        "div",
        "collection-view-switch"
    );

    const tableButton = createButton(
        "Table",
        "btn btn-outline active",
        "table"
    );

    const cardButton = createButton(
        "Cards",
        "btn btn-outline",
        "layout-grid"
    );

    function updateViewButtons() {

        tableButton.classList.toggle(
            "active",
            state.view === "table"
        );

        cardButton.classList.toggle(
            "active",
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

    viewSwitch.append(
        tableButton,
        cardButton
    );

    toolbar.append(viewSwitch);

    updateViewButtons();

    /* ======================================
       RESULT CONTAINERS
       ====================================== */

    const notice = createElement(
        "p",
        "collection-notice"
    );

    notice.hidden = true;

    const resultsContainer = createElement(
        "div",
        "collection-results"
    );

    const paginationContainer = createElement(
        "div",
        "collection-pagination"
    );

    panel.append(
        panelHeader,
        toolbar,
        notice,
        resultsContainer,
        paginationContainer
    );

    container.append(
        header,
        tabs,
        panel
    );

    /* ======================================
       RECORD INSPECTOR
       ====================================== */

    async function inspectRecord(record) {

        const inspector = openInspector({
            title: getRecordTitle(record),
            subtitle: config.label.toUpperCase()
        });

        showLoading(
            inspector.body,
            "Loading record..."
        );

        let actionPending = false;

        try {

            const detail = await getCollectionRecord(
                collection,
                record
            );

            if (!inspector.dialog.open) return;

            inspector.body.replaceChildren(
                createRecordDetails(detail)
            );

            const actionStatus = createElement(
                "p",
                "editor-status"
            );

            actionStatus.setAttribute(
                "role",
                "status"
            );

            inspector.body.append(actionStatus);

            const buttons = [];

            function setBusy(value) {

                actionPending = value;

                buttons.forEach(button => {
                    button.disabled = value;
                });
            }

            async function performAction({
                confirmation,
                action,
                successTitle,
                successMessage
            }) {

                if (actionPending) return;

                setBusy(true);

                try {

                    const confirmed =
                        await confirmAction(
                            confirmation
                        );

                    if (
                        !confirmed ||
                        !inspector.dialog.open ||
                        !panel.isConnected
                    ) {
                        return;
                    }

                    actionStatus.textContent =
                        "Processing action...";

                    await action();

                    inspector.close();

                    toast.success(
                        successTitle,
                        successMessage
                    );

                    await loadCollection();

                } catch (error) {

                    const message = reportError(
                        error,
                        "Collection Action"
                    );

                    actionStatus.textContent = message;

                    toast.error(
                        "Unable to complete action",
                        message
                    );

                } finally {

                    setBusy(false);
                }
            }

            /* VOLUNTEER ACTIONS */

            if (collection === "volunteers") {

                const editButton = createButton(
                    "Edit opportunity",
                    "btn btn-primary",
                    "pencil"
                );

                editButton.addEventListener(
                    "click",
                    async () => {

                        if (actionPending) return;

                        setBusy(true);

                        try {

                            await openVolunteerEditor(
                                detail,
                                () => loadCollection()
                            );

                        } catch (error) {

                            toast.error(
                                "Unable to open editor",
                                reportError(
                                    error,
                                    "Volunteer Editor"
                                )
                            );

                        } finally {

                            setBusy(false);
                        }
                    }
                );

                const archived =
                    Boolean(detail.archived_at);

                const archiveButton = createButton(
                    archived
                        ? "Restore"
                        : "Archive",

                    "btn btn-outline",

                    archived
                        ? "archive-restore"
                        : "archive"
                );

                archiveButton.addEventListener(
                    "click",
                    () => performAction({

                        confirmation: {
                            title: archived
                                ? "Restore this opportunity?"
                                : "Archive this opportunity?",

                            message: archived
                                ? "Approved opportunities can appear on the public website again."
                                : "This opportunity will be hidden from public browsing. You can restore it later.",

                            confirmText: archived
                                ? "Restore opportunity"
                                : "Archive opportunity",

                            icon: archived
                                ? "archive-restore"
                                : "archive"
                        },

                        action: () => setVolunteerArchive(
                            detail.id,
                            !archived
                        ),

                        successTitle: archived
                            ? "Opportunity restored"
                            : "Opportunity archived",

                        successMessage:
                            "The archive status has been updated."
                    })
                );

                buttons.push(
                    editButton,
                    archiveButton
                );

                inspector.footer.append(
                    editButton,
                    archiveButton
                );
            }

            /* CATEGORY ACTIONS */

            if (collection === "categories") {

                const editButton = createButton(
                    "Edit category",
                    "btn btn-primary",
                    "pencil"
                );

                editButton.addEventListener(
                    "click",
                    async () => {

                        if (actionPending) return;

                        setBusy(true);

                        try {

                            await openCategoryEditor(
                                detail,
                                () => loadCollection()
                            );

                        } catch (error) {

                            toast.error(
                                "Unable to open editor",
                                reportError(
                                    error,
                                    "Category Editor"
                                )
                            );

                        } finally {

                            setBusy(false);
                        }
                    }
                );

                buttons.push(editButton);

                inspector.footer.append(editButton);

                if (detail.is_protected) {

                    const protectedNotice =
                        createElement(
                            "p",
                            "collection-notice",
                            "This is a protected core category. Its slug cannot be changed and it cannot be deleted."
                        );

                    inspector.body.append(
                        protectedNotice
                    );

                } else {

                    const deleteButton = createButton(
                        "Delete category",
                        "btn btn-danger",
                        "trash-2"
                    );

                    deleteButton.addEventListener(
                        "click",
                        () => performAction({

                            confirmation: {
                                title: "Delete this category?",

                                message:
                                    "This action cannot be undone. Categories connected to other records cannot be deleted.",

                                confirmText:
                                    "Delete category",

                                danger: true,

                                icon: "trash-2"
                            },

                            action: () =>
                                deleteCategory(detail.id),

                            successTitle:
                                "Category deleted",

                            successMessage:
                                "The category has been removed successfully."
                        })
                    );

                    buttons.push(deleteButton);

                    inspector.footer.append(
                        deleteButton
                    );
                }
            }

            refreshIcons();

        } catch (error) {

            if (!inspector.dialog.open) return;

            showError(
                inspector.body,
                reportError(
                    error,
                    "Record Inspector"
                ),
                () => inspectRecord(record)
            );
        }
    }

    /* ======================================
       FILTERING AND SORTING
       ====================================== */

    function getFilteredRecords() {

        let records = [...state.records];

        if (state.search) {

            records = records.filter(record =>

                columns.some(column => {

                    const value =
                        record[column.key];

                    const raw = String(
                        value ?? ""
                    ).toLowerCase();

                    const formatted = formatValue(
                        value,
                        column.key
                    ).toLowerCase();

                    return raw.includes(state.search) ||
                        formatted.includes(state.search);
                })
            );
        }

        if (state.status !== "all") {

            records = records.filter(record => {

                const archived = Boolean(
                    record.archived_at ||
                    record.is_archived
                );

                if (state.status === "archived") {
                    return archived;
                }

                if (state.status === "active") {
                    return !archived;
                }

                return record.status === state.status;
            });
        }

        if (state.sortKey) {

            records.sort((first, second) => {

                const a = first[state.sortKey];

                const b = second[state.sortKey];

                if (a == null && b == null) return 0;

                if (a == null) return 1;

                if (b == null) return -1;

                let comparison;

                if (
                    typeof a === "number" &&
                    typeof b === "number"
                ) {

                    comparison = a - b;

                } else {

                    comparison = String(a).localeCompare(
                        String(b),
                        undefined,
                        {
                            numeric: true,
                            sensitivity: "base"
                        }
                    );
                }

                return state.sortDirection === "asc"
                    ? comparison
                    : -comparison;
            });
        }

        return records;
    }

    function handleSort(key) {

        if (!columns.some(column => column.key === key)) {
            return;
        }

        if (state.sortKey === key) {

            state.sortDirection =
                state.sortDirection === "asc"
                    ? "desc"
                    : "asc";

        } else {

            state.sortKey = key;

            state.sortDirection = "asc";
        }

        state.page = 1;

        renderResults();
    }

    function clearFilters() {

        state.search = "";

        state.status = "all";

        state.page = 1;

        searchInput.value = "";

        if (statusSelect) {
            statusSelect.value = "all";
        }

        renderResults();
    }

    /* ======================================
       RENDER RESULTS
       ====================================== */

    function renderResults() {

        if (
            !panel.isConnected ||
            loading
        ) {
            return;
        }

        const filtered = getFilteredRecords();

        const total = filtered.length;

        const totalPages = Math.max(
            1,
            Math.ceil(total / state.pageSize)
        );

        state.page = Math.max(
            1,
            Math.min(state.page, totalPages)
        );

        const offset =
            (state.page - 1) * state.pageSize;

        const records = filtered.slice(
            offset,
            offset + state.pageSize
        );

        recordCount.textContent =
            `${formatNumber(total)} of ${formatNumber(state.records.length)} records`;

        resultsContainer.replaceChildren();

        paginationContainer.replaceChildren();

        if (!total) {

            const empty = createElement(
                "section",
                "empty-state"
            );

            empty.append(
                createIcon("inbox"),
                createElement(
                    "h3",
                    "",
                    "No records found"
                ),
                createElement(
                    "p",
                    "",
                    "Try adjusting your search or filters."
                )
            );

            if (
                state.search ||
                state.status !== "all"
            ) {

                const clearButton = createButton(
                    "Clear filters",
                    "btn btn-outline",
                    "filter-x"
                );

                clearButton.addEventListener(
                    "click",
                    clearFilters
                );

                empty.append(clearButton);
            }

            resultsContainer.append(empty);

            refreshIcons();

            return;
        }

        if (state.view === "cards") {

            resultsContainer.append(
                createDataCards(
                    records,
                    columns,
                    inspectRecord
                )
            );

        } else {

            resultsContainer.append(
                createDataTable({
                    records,
                    columns,
                    sortKey: state.sortKey,
                    sortDirection: state.sortDirection,
                    onSort: handleSort,
                    onInspect: inspectRecord
                })
            );
        }

        paginationContainer.append(
            createPagination({
                page: state.page,
                pageSize: state.pageSize,
                total,
                onChange: page => {

                    state.page = page;

                    renderResults();
                }
            })
        );

        refreshIcons();
    }

    /* ======================================
       LOAD COLLECTION
       ====================================== */

    async function loadCollection(
        notify = false
    ) {

        if (!panel.isConnected) return;

        const currentRequest = ++requestId;

        loading = true;

        refreshButton.disabled = true;

        recordCount.textContent =
            "Loading records...";

        notice.hidden = true;

        paginationContainer.replaceChildren();

        showLoading(
            resultsContainer,
            "Loading collection records..."
        );

        try {

            const data = await getCollectionRecords(
                collection
            );

            if (
                currentRequest !== requestId ||
                !panel.isConnected
            ) {
                return;
            }

            state.records = data.records ?? [];

            state.truncated =
                Boolean(data.truncated);

            loading = false;

            if (state.truncated) {

                notice.textContent =
                    "This collection exceeds the current retrieval limit. Search and filters apply only to the loaded records.";

                notice.hidden = false;
            }

            renderResults();

            if (notify) {

                toast.success(
                    "Collection refreshed",
                    `${config.label} are up to date.`
                );
            }

        } catch (error) {

            if (
                currentRequest !== requestId ||
                !panel.isConnected
            ) {
                return;
            }

            loading = false;

            recordCount.textContent =
                "Unable to load records";

            showError(
                resultsContainer,
                reportError(
                    error,
                    `Collection: ${collection}`
                ),
                () => loadCollection()
            );

        } finally {

            if (
                currentRequest === requestId &&
                panel.isConnected
            ) {

                loading = false;

                refreshButton.disabled = false;
            }
        }
    }

    refreshIcons();

    await loadCollection();
}
