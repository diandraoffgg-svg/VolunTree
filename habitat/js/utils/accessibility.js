
/* ==========================================
   HABITAT ACCESSIBILITY UTILITIES
   ========================================== */

let initialized = false;
let announcer = null;
let announcementTimer = null;

/* ==========================================
   SCREEN READER ANNOUNCEMENT
   ========================================== */

export function announce(message) {
    if (!announcer?.isConnected) return;

    clearTimeout(announcementTimer);

    announcer.textContent = "";

    announcementTimer = setTimeout(
        () => {
            if (announcer?.isConnected) {
                announcer.textContent =
                    String(message ?? "");
            }
        },
        50
    );
}

/* ==========================================
   MAIN CONTENT FOCUS
   ========================================== */

export function focusMainContent() {
    const main = document.getElementById(
        "main-content"
    );

    if (!main) return;

    if (!main.hasAttribute("tabindex")) {
        main.setAttribute("tabindex", "-1");
    }

    main.focus({
        preventScroll: true
    });
}

/* ==========================================
   ACTIVE NAVIGATION VISIBILITY
   ========================================== */

export function revealActiveNavigation() {
    const active = document.querySelector(
        '[data-route][aria-current="page"]'
    );

    const navigation = document.querySelector(
        ".navigation-list"
    );

    if (!active || !navigation) return;

    const activeRect =
        active.getBoundingClientRect();

    const navRect =
        navigation.getBoundingClientRect();

    if (activeRect.left < navRect.left) {
        navigation.scrollLeft -=
            navRect.left - activeRect.left + 12;
    }

    if (activeRect.right > navRect.right) {
        navigation.scrollLeft +=
            activeRect.right - navRect.right + 12;
    }
}

/* ==========================================
   ROUTE ACCESSIBILITY
   ========================================== */

export function handleRouteAccessibility({
    focus = true
} = {}) {
    revealActiveNavigation();

    if (focus) {
        focusMainContent();
    }

    const title = document.querySelector(
        "#main-content h1"
    );

    if (title) {
        announce(
            `${title.textContent} page loaded.`
        );
    }
}

/* ==========================================
   DIALOG FOCUS RESTORATION
   ========================================== */

let dialogOpeners = new WeakMap();

function rememberDialogOpener(event) {
    const target = event.target;

    if (
        target instanceof Element &&
        target.closest("dialog")
    ) {
        return;
    }

    const focused = document.activeElement;

    if (!(focused instanceof HTMLElement)) {
        return;
    }

    const existingDialogs = new Set(
        document.querySelectorAll("dialog[open]")
    );

    queueMicrotask(() => {
        document
            .querySelectorAll("dialog[open]")
            .forEach(dialog => {
                if (
                    !existingDialogs.has(dialog) &&
                    !dialogOpeners.has(dialog)
                ) {
                    dialogOpeners.set(
                        dialog,
                        focused
                    );
                }
            });
    });
}

function restoreDialogFocus(event) {
    const dialog = event.target;

    if (!(dialog instanceof HTMLDialogElement)) {
        return;
    }

    const opener = dialogOpeners.get(dialog);

    dialogOpeners.delete(dialog);

    queueMicrotask(() => {
        if (
            document.querySelector("dialog[open]")
        ) {
            return;
        }

        const current = document.activeElement;

        if (
            current &&
            current !== document.body &&
            current !== document.documentElement &&
            current.isConnected &&
            !dialog.contains(current)
        ) {
            return;
        }

        if (
            opener?.isConnected &&
            opener.getClientRects().length &&
            !opener.disabled
        ) {
            opener.focus({
                preventScroll: true
            });
        } else {
            focusMainContent();
        }
    });
}

/* ==========================================
   INITIALIZATION
   ========================================== */

export function initializeAccessibility() {
    if (initialized) return;

    announcer = document.createElement("div");

    announcer.id = "habitat-announcer";
    announcer.className = "sr-only";

    announcer.setAttribute("role", "status");
    announcer.setAttribute("aria-live", "polite");
    announcer.setAttribute("aria-atomic", "true");

    document.body.append(announcer);

    document.addEventListener(
        "click",
        rememberDialogOpener,
        true
    );

    document.addEventListener(
        "close",
        restoreDialogFocus,
        true
    );

    initialized = true;
}

/* ==========================================
   CLEANUP
   ========================================== */

export function destroyAccessibility() {
    clearTimeout(announcementTimer);

    document.removeEventListener(
        "click",
        rememberDialogOpener,
        true
    );

    document.removeEventListener(
        "close",
        restoreDialogFocus,
        true
    );

    announcer?.remove();

    announcer = null;
    dialogOpeners = new WeakMap();
    initialized = false;
}