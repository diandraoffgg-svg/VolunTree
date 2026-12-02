
import {
    createElement,
    createButton,
    createIcon,
    refreshIcons
} from "../utils/dom.js";

/* ==========================================
   CONFIRMATION MODAL
   ========================================== */

let activeModal = null;

export function closeConfirmation() {
    activeModal?.cancel();
}

export function confirmAction({
    title = "Confirm action",
    message = "Are you sure you want to continue?",
    confirmText = "Confirm",
    cancelText = "Cancel",
    danger = false,
    icon = null
} = {}) {

    closeConfirmation();

    return new Promise(resolve => {

        const previousFocus =
            document.activeElement;

        const dialog = createElement(
            "dialog",
            "confirmation-modal"
        );

        dialog.setAttribute(
            "aria-labelledby",
            "confirmation-title"
        );

        dialog.setAttribute(
            "aria-describedby",
            "confirmation-description"
        );

        const iconBox = createElement(
            "div",
            danger
                ? "confirmation-icon is-danger"
                : "confirmation-icon"
        );

        iconBox.append(
            createIcon(
                icon ??
                (danger ? "alert-triangle" : "info")
            )
        );

        const heading = createElement(
            "h2",
            "confirmation-title",
            title
        );

        heading.id = "confirmation-title";

        const description = createElement(
            "p",
            "confirmation-description",
            message
        );

        description.id =
            "confirmation-description";

        const footer = createElement(
            "footer",
            "confirmation-footer"
        );

        const cancelButton = createButton(
            cancelText,
            "btn btn-outline"
        );

        const confirmButton = createButton(
            confirmText,
            danger
                ? "btn btn-danger"
                : "btn btn-primary"
        );

        let settled = false;

        function finish(value) {
            if (settled) return;

            settled = true;

            if (dialog.open) {
                dialog.close();
            }

            dialog.remove();

            if (activeModal?.dialog === dialog) {
                activeModal = null;
            }

            if (
                previousFocus?.isConnected &&
                !previousFocus.disabled &&
                previousFocus.getClientRects().length
            ) {
                previousFocus.focus({
                    preventScroll: true
                });
            }

            resolve(value);
        }

        cancelButton.addEventListener(
            "click",
            () => finish(false)
        );

        confirmButton.addEventListener(
            "click",
            () => finish(true)
        );

        dialog.addEventListener(
            "cancel",
            event => {
                event.preventDefault();
                finish(false);
            }
        );

        dialog.addEventListener(
            "close",
            () => finish(false)
        );

        footer.append(
            cancelButton,
            confirmButton
        );

        dialog.append(
            iconBox,
            heading,
            description,
            footer
        );

        document.body.append(dialog);

        activeModal = {
            dialog,
            cancel: () => finish(false)
        };

        try {
            dialog.showModal();

            cancelButton.focus();

            refreshIcons();

        } catch (error) {
            console.error(error);

            finish(false);
        }
    });
}
