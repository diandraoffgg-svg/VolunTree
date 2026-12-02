
import {
    createElement,
    createIcon,
    refreshIcons
} from "../utils/dom.js";

/* ==========================================
   TOAST CONFIGURATION
   ========================================== */

const TYPES = {
    success: "check-circle",
    error: "alert-circle",
    warning: "alert-triangle",
    info: "info"
};

const activeToasts = new Map();

let toastContainer = null;
let toastCounter = 0;

/* ==========================================
   TOAST CONTAINER
   ========================================== */

function getContainer() {
    if (toastContainer?.isConnected) {
        return toastContainer;
    }

    toastContainer = createElement(
        "section",
        "toast-container"
    );

    toastContainer.id = "habitat-toasts";

    toastContainer.setAttribute(
        "aria-label",
        "Notifications"
    );

    document.body.append(toastContainer);

    return toastContainer;
}

/* ==========================================
   DISMISS
   ========================================== */

export function dismissToast(id) {
    const entry = activeToasts.get(id);

    if (!entry) return;

    clearTimeout(entry.timer);

    entry.element.remove();

    activeToasts.delete(id);
}

/* ==========================================
   CREATE TOAST
   ========================================== */

export function showToast({
    title = "Notification",
    message = "",
    type = "info",
    duration = 5000
} = {}) {

    if (!Object.hasOwn(TYPES, type)) {
        type = "info";
    }

    const container = getContainer();

    while (activeToasts.size >= 4) {
        dismissToast(
            activeToasts.keys().next().value
        );
    }

    const id = ++toastCounter;

    const element = createElement(
        "article",
        `habitat-toast toast-${type}`
    );

    element.dataset.toastId = String(id);

    const icon = createElement(
        "span",
        "toast-icon"
    );

    icon.append(
        createIcon(TYPES[type])
    );

    const content = createElement(
        "div",
        "toast-content"
    );

    content.setAttribute(
        "role",
        type === "error" ? "alert" : "status"
    );

    content.setAttribute(
        "aria-atomic",
        "true"
    );

    content.append(
        createElement(
            "strong",
            "toast-title",
            title
        )
    );

    if (message) {
        content.append(
            createElement(
                "p",
                "toast-message",
                message
            )
        );
    }

    const closeButton = createElement(
        "button",
        "toast-close"
    );

    closeButton.type = "button";

    closeButton.setAttribute(
        "aria-label",
        "Dismiss notification"
    );

    closeButton.append(
        createIcon("x")
    );

    closeButton.addEventListener(
        "click",
        () => dismissToast(id)
    );

    element.append(
        icon,
        content,
        closeButton
    );

    const entry = {
        element,
        timer: null,
        remaining: Math.max(0, Number(duration) || 0),
        startedAt: 0
    };

    function startTimer() {
        if (
            !activeToasts.has(id) ||
            duration <= 0
        ) {
            return;
        }

        clearTimeout(entry.timer);

        entry.startedAt = Date.now();

        entry.timer = setTimeout(
            () => dismissToast(id),
            entry.remaining
        );
    }

    function pauseTimer() {
        if (!entry.timer) return;

        clearTimeout(entry.timer);

        entry.remaining = Math.max(
            0,
            entry.remaining -
                (Date.now() - entry.startedAt)
        );

        entry.timer = null;
    }

    function resumeTimer() {
        if (
            element.matches(":hover") ||
            element.contains(document.activeElement)
        ) {
            return;
        }

        startTimer();
    }

    element.addEventListener(
        "mouseenter",
        pauseTimer
    );

    element.addEventListener(
        "mouseleave",
        resumeTimer
    );

    element.addEventListener(
        "focusin",
        pauseTimer
    );

    element.addEventListener(
        "focusout",
        () => queueMicrotask(resumeTimer)
    );

    activeToasts.set(id, entry);

    container.append(element);

    startTimer();

    refreshIcons();

    return id;
}

/* ==========================================
   PUBLIC NOTIFICATION API
   ========================================== */

export const toast = {
    success(title, message = "") {
        return showToast({
            title,
            message,
            type: "success"
        });
    },

    error(title, message = "") {
        return showToast({
            title,
            message,
            type: "error",
            duration: 0
        });
    },

    warning(title, message = "") {
        return showToast({
            title,
            message,
            type: "warning",
            duration: 8000
        });
    },

    info(title, message = "") {
        return showToast({
            title,
            message,
            type: "info"
        });
    }
};

/* ==========================================
   CLEANUP
   ========================================== */

export function clearToasts() {
    [...activeToasts.keys()].forEach(
        dismissToast
    );

    toastContainer?.remove();

    toastContainer = null;
}
