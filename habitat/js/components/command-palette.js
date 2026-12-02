
import {
    searchGlobal
} from "../services/search.js";

import {
    getCollectionRecord
} from "../services/collections.js";

import {
    openInspector,
    closeInspector,
    createRecordDetails
} from "./inspector.js";

import {
    openVolunteerEditor,
    openCategoryEditor
} from "./record-editor.js";

import {
    createElement,
    createButton,
    createIcon,
    refreshIcons
} from "../utils/dom.js";

import {
    navigate
} from "../router.js";

import { toast } from "./toast.js";

import {
    reportError
} from "../utils/errors.js";

/* ==========================================
   CONFIGURATION
   ========================================== */

const SEARCH_DELAY = 350;

const COMMANDS = [
    {
        title: "Open Workspace",
        description: "Overview of your ecosystem",
        icon: "layout-dashboard",
        keywords: "home dashboard overview",
        route: "workspace"
    },
    {
        title: "Browse volunteer opportunities",
        description: "Collections · Volunteers",
        icon: "leaf",
        keywords: "volunteers opportunities database",
        route: "collections/volunteers"
    },
    {
        title: "Browse experience posts",
        description: "Collections · Experiences",
        icon: "book-open",
        keywords: "stories tips experiences",
        route: "collections/experiences"
    },
    {
        title: "Manage categories",
        description: "Collections · Categories",
        icon: "folder",
        keywords: "categories taxonomy",
        route: "collections/categories"
    },
    {
        title: "Browse community members",
        description: "Collections · Users",
        icon: "users",
        keywords: "users members accounts",
        route: "collections/users"
    },
    {
        title: "View bookmarks",
        description: "Collections · Bookmarks",
        icon: "bookmark",
        keywords: "saved engagement bookmarks",
        route: "collections/bookmarks"
    },
    {
        title: "Review submissions",
        description: "Moderation workspace",
        icon: "clipboard-check",
        keywords: "approve reject pending moderation",
        route: "review"
    },
    {
        title: "Open Insights",
        description: "Analytics dashboard",
        icon: "chart-no-axes-combined",
        keywords: "analytics statistics charts growth",
        route: "insights"
    },
    {
        title: "Open System Health",
        description: "Database integrity and activity",
        icon: "shield-check",
        keywords: "security database health system",
        route: "system"
    },
    {
        title: "View moderation logs",
        description: "Collections · Moderation",
        icon: "history",
        keywords: "review history moderation logs",
        route: "collections/moderation"
    },
    {
        title: "View activity logs",
        description: "Collections · Activity",
        icon: "activity",
        keywords: "administrator activity audit logs",
        route: "collections/activity"
    },
    {
        title: "Create volunteer opportunity",
        description: "Quick administrative action",
        icon: "plus-circle",
        keywords: "new add create volunteer",
        action: "create-volunteer"
    },
    {
        title: "Create volunteer category",
        description: "Quick administrative action",
        icon: "folder-plus",
        keywords: "new add create category",
        action: "create-category"
    }
];

let activePalette = null;
let initialized = false;
let triggerButton = null;

/* ==========================================
   REFRESH CURRENT ROUTE
   ========================================== */

function refreshCurrentRoute() {
    window.dispatchEvent(
        new Event("hashchange")
    );
}

/* ==========================================
   MATCH COMMANDS
   ========================================== */

function matchCommands(query) {
    const normalized = query.toLowerCase();

    return COMMANDS.filter(command => {
        const searchable = [
            command.title,
            command.description,
            command.keywords
        ].join(" ").toLowerCase();

        return searchable.includes(normalized);
    }).map(command => ({
        ...command,
        type: "command"
    }));
}

/* ==========================================
   OPEN SEARCHED RECORD
   ========================================== */

async function inspectSearchRecord(item) {
    const inspector = openInspector({
        title: item.title,
        subtitle: "GLOBAL SEARCH RESULT"
    });

    inspector.body.replaceChildren(
        createElement(
            "p",
            "",
            "Loading record..."
        )
    );

    try {
        const record = await getCollectionRecord(
            item.collection,
            item.record
        );

        if (!inspector.dialog.open) return;

        inspector.body.replaceChildren(
            createRecordDetails(record)
        );

        const collectionButton = createButton(
            "Open collection",
            "btn btn-outline",
            "database"
        );

        collectionButton.addEventListener(
            "click",
            () => {
                inspector.close();

                navigate(
                    `collections/${item.collection}`
                );
            }
        );

        inspector.footer.append(
            collectionButton
        );

        refreshIcons();

    } catch (error) {
        if (!inspector.dialog.open) return;

        inspector.body.replaceChildren(
            createElement(
                "p",
                "command-error",
                error.message ||
                    "Search Inspector."
            )
        );
    }
}

/* ==========================================
   EXECUTE COMMAND
   ========================================== */

async function executeCommand(item) {
    if (item.type === "record") {
        await inspectSearchRecord(item);
        return;
    }

    if (item.route) {
        navigate(item.route);
        return;
    }

    if (item.action === "create-volunteer") {
        await openVolunteerEditor(
            null,
            refreshCurrentRoute
        );

        return;
    }

    if (item.action === "create-category") {
        await openCategoryEditor(
            null,
            refreshCurrentRoute
        );
    }
}

/* ==========================================
   CLOSE PALETTE
   ========================================== */

export function closeCommandPalette() {
    if (activePalette?.dialog.open) {
        activePalette.dialog.close();
    }
}

/* ==========================================
   OPEN COMMAND PALETTE
   ========================================== */

export function openCommandPalette() {
    if (activePalette?.dialog.open) {
        activePalette.input.focus();
        return;
    }

    closeInspector();

    const previousFocus = document.activeElement;

    const dialog = createElement(
        "dialog",
        "command-palette"
    );

    dialog.setAttribute(
        "aria-labelledby",
        "command-palette-title"
    );

    const title = createElement(
        "h2",
        "sr-only",
        "Habitat command palette"
    );

    title.id = "command-palette-title";

    /* Search header */

    const header = createElement(
        "header",
        "command-header"
    );

    const input = document.createElement("input");

    input.type = "search";
    input.id = "command-search-input";
    input.className = "command-search-input";
    input.placeholder = "Search anything in Habitat...";
    input.autocomplete = "off";
    input.maxLength = 100;

    input.setAttribute(
        "aria-label",
        "Search commands and database records"
    );

    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "true");
    input.setAttribute(
        "aria-controls",
        "command-results"
    );

    const closeButton = createButton(
        "Esc",
        "command-close-button"
    );

    closeButton.setAttribute(
        "aria-label",
        "Close command palette"
    );

    closeButton.addEventListener(
        "click",
        closeCommandPalette
    );

    header.append(
        createIcon("search"),
        input,
        closeButton
    );

    /* Status */

    const status = createElement(
        "p",
        "command-status"
    );

    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    /* Results */

    const results = createElement(
        "section",
        "command-results"
    );

    results.id = "command-results";
    results.setAttribute("role", "listbox");
    results.setAttribute(
        "aria-label",
        "Command and search results"
    );

    /* Footer */

    const footer = createElement(
        "footer",
        "command-footer"
    );

    [
        ["↑ ↓", "Navigate"],
        ["Enter", "Select"],
        ["Esc", "Close"]
    ].forEach(([key, label]) => {
        const hint = createElement(
            "span",
            "command-keyboard-hint"
        );

        hint.append(
            createElement("kbd", "", key),
            createElement("span", "", label)
        );

        footer.append(hint);
    });

    dialog.append(
        title,
        header,
        status,
        results,
        footer
    );

    document.body.append(dialog);

    let items = [];
    let activeIndex = -1;
    let requestId = 0;
    let debounceTimer = null;
    let executing = false;

    /* ======================================
       ACTIVE OPTION
       ====================================== */

    function setActive(index, scroll = true) {
        if (!items.length) {
            activeIndex = -1;

            input.removeAttribute(
                "aria-activedescendant"
            );

            return;
        }

        activeIndex =
            (index + items.length) %
            items.length;

        const options = results.querySelectorAll(
            '[role="option"]'
        );

        options.forEach((option, position) => {
            const selected =
                position === activeIndex;

            option.classList.toggle(
                "is-active",
                selected
            );

            option.setAttribute(
                "aria-selected",
                String(selected)
            );
        });

        const active = options[activeIndex];

        if (active) {
            input.setAttribute(
                "aria-activedescendant",
                active.id
            );

            if (scroll) {
                active.scrollIntoView({
                    block: "nearest"
                });
            }
        }
    }

    /* ======================================
       SELECT OPTION
       ====================================== */

    async function selectItem(index) {
        if (
            executing ||
            !items[index]
        ) {
            return;
        }

        executing = true;

        const item = items[index];

        dialog.close();

        try {
            await executeCommand(item);
       } catch (error) {
    toast.error(
        "Unable to execute command",
        reportError(error, "Command Palette")
    );
}
    }

    /* ======================================
       RENDER OPTIONS
       ====================================== */

    function renderResults(
        commands,
        records = [],
        message = ""
    ) {
        items = [
            ...commands,
            ...records
        ];

        results.replaceChildren();

        input.removeAttribute(
            "aria-activedescendant"
        );

        status.textContent = message;

        const groups = [
            {
                label: "Quick commands",
                records: commands
            },
            {
                label: "Database results",
                records
            }
        ];

        let index = 0;

        groups.forEach(group => {
            if (!group.records.length) return;

            const section = createElement(
                "section",
                "command-group"
            );

            section.setAttribute(
                "role",
                "group"
            );

            section.setAttribute(
                "aria-label",
                group.label
            );

            const heading = createElement(
                "p",
                "command-group-label",
                group.label
            );

            heading.setAttribute(
                "aria-hidden",
                "true"
            );

            section.append(heading);

            group.records.forEach(item => {
                const position = index++;

                const option = createElement(
                    "div",
                    "command-option"
                );

                option.id =
                    `command-option-${position}`;

                option.setAttribute(
                    "role",
                    "option"
                );

                option.setAttribute(
                    "aria-selected",
                    "false"
                );

                const icon = createElement(
                    "span",
                    "command-option-icon"
                );

                icon.append(
                    createIcon(item.icon)
                );

                const information = createElement(
                    "span",
                    "command-option-information"
                );

                information.append(
                    createElement(
                        "strong",
                        "",
                        item.title
                    ),
                    createElement(
                        "small",
                        "",
                        item.description
                    )
                );

                option.append(
                    icon,
                    information,
                    createIcon("corner-down-left")
                );

                option.addEventListener(
                    "pointermove",
                    () => {
                        setActive(position, false);
                    }
                );

                option.addEventListener(
                    "mousedown",
                    event => {
                        event.preventDefault();
                    }
                );

                option.addEventListener(
                    "click",
                    () => {
                        selectItem(position);
                    }
                );

                section.append(option);
            });

            results.append(section);
        });

        if (!items.length) {
            results.append(
                createElement(
                    "p",
                    "command-empty",
                    message === "Searching database..."
                        ? "Searching..."
                        : "No matching results."
                )
            );
        }

        setActive(0, false);
        refreshIcons();
    }

    /* ======================================
       SEARCH HANDLER
       ====================================== */

    function handleSearch() {
        clearTimeout(debounceTimer);

        const query = input.value.trim();
        const current = ++requestId;

        const commands = matchCommands(query);

        if (query.length < 2) {
            renderResults(
                commands,
                [],
                query.length
                    ? "Type at least two characters to search records."
                    : "Search commands or database records."
            );

            return;
        }

        renderResults(
            commands,
            [],
            "Searching database..."
        );

        debounceTimer = setTimeout(
            async () => {
                try {
                    const data = await searchGlobal(
                        query
                    );

                    if (
                        !dialog.open ||
                        current !== requestId
                    ) {
                        return;
                    }

                    const message =
                        data.failedCollections.length
                            ? `Some results are unavailable: ${
                                data.failedCollections.join(", ")
                            }.`
                            : `${data.records.length} database results found.`;

                    renderResults(
                        commands,
                        data.records,
                        message
                    );

                } catch (error) {
                    if (
                        !dialog.open ||
                        current !== requestId
                    ) {
                        return;
                    }

                    console.error(error);

                    renderResults(
                        commands,
                        [],
                        error.message ||
                            "Database search failed."
                    );
                }
            },
            SEARCH_DELAY
        );
    }

    /* ======================================
       KEYBOARD NAVIGATION
       ====================================== */

    input.addEventListener(
        "input",
        handleSearch
    );

    input.addEventListener(
        "keydown",
        event => {
            if (event.isComposing) return;

            if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive(activeIndex + 1);
            }

            if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive(activeIndex - 1);
            }

            if (event.key === "Enter") {
                event.preventDefault();
                selectItem(activeIndex);
            }
        }
    );

    /* ======================================
       DIALOG CLEANUP
       ====================================== */

    dialog.addEventListener(
        "close",
        () => {
            clearTimeout(debounceTimer);
            requestId++;

            dialog.remove();

            if (
                activePalette?.dialog === dialog
            ) {
                activePalette = null;
            }

            if (!executing) {
                const target =
                    previousFocus?.isConnected
                        ? previousFocus
                        : triggerButton;

                target?.focus();
            }
        }
    );

    dialog.addEventListener(
        "click",
        event => {
            if (event.target !== dialog) return;

            const rect =
                dialog.getBoundingClientRect();

            const outside =
                event.clientX < rect.left ||
                event.clientX > rect.right ||
                event.clientY < rect.top ||
                event.clientY > rect.bottom;

            if (outside) {
                dialog.close();
            }
        }
    );

    activePalette = {
        dialog,
        input
    };

    dialog.showModal();

    handleSearch();

    input.focus();
}

/* ==========================================
   GLOBAL KEYBOARD SHORTCUT
   ========================================== */

function handleGlobalShortcut(event) {
    if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
    ) {
        if (
            !triggerButton?.isConnected ||
            !triggerButton.getClientRects().length
        ) {
            return;
        }

        event.preventDefault();

        if (activePalette?.dialog.open) {
            closeCommandPalette();
        } else {
            openCommandPalette();
        }
    }
}

/* ==========================================
   INITIALIZATION
   ========================================== */

export function initializeCommandPalette() {
    if (initialized) return;

    triggerButton = document.getElementById(
        "command-palette-trigger"
    );

    if (!triggerButton) {
        console.warn(
            "Command palette trigger not found."
        );

        return;
    }

    triggerButton.addEventListener(
        "click",
        openCommandPalette
    );

    document.addEventListener(
        "keydown",
        handleGlobalShortcut
    );

    window.addEventListener(
        "hashchange",
        closeCommandPalette
    );

    initialized = true;
}

/* ==========================================
   DESTROY
   ========================================== */

export function destroyCommandPalette() {
    closeCommandPalette();

    triggerButton?.removeEventListener(
        "click",
        openCommandPalette
    );

    document.removeEventListener(
        "keydown",
        handleGlobalShortcut
    );

    window.removeEventListener(
        "hashchange",
        closeCommandPalette
    );

    triggerButton = null;
    initialized = false;
}