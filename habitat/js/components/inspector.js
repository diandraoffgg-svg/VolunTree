import {
    createElement,
    createButton,
    createIcon,
    refreshIcons
} from "../utils/dom.js";

import {
    formatLabel
} from "../utils/formatters.js";

let activeInspector = null;

export function closeInspector() {
    if (activeInspector?.open) {
        activeInspector.close();
    }
}

export function openInspector({
    title,
    subtitle = "RECORD INSPECTOR"
}) {
    closeInspector();

    const dialog = createElement(
        "dialog",
        "record-inspector"
    );

    const header = createElement(
        "header",
        "inspector-header"
    );

    const heading = createElement("section");

    const titleElement = createElement(
        "h2",
        "",
        title
    );

    titleElement.id = "inspector-title";

    heading.append(
        createElement(
            "p",
            "breadcrumb",
            subtitle
        ),
        titleElement
    );

    const closeButton = createButton(
        "",
        "btn btn-outline inspector-close",
        "x"
    );

    closeButton.setAttribute(
        "aria-label",
        "Close inspector"
    );

    closeButton.addEventListener(
        "click",
        () => dialog.close()
    );

    header.append(heading, closeButton);

    const body = createElement(
        "section",
        "inspector-body"
    );

    const footer = createElement(
        "footer",
        "inspector-footer"
    );

    dialog.setAttribute(
        "aria-labelledby",
        titleElement.id
    );

    dialog.append(header, body, footer);

    dialog.addEventListener("close", () => {
        if (activeInspector === dialog) {
            activeInspector = null;
        }

        dialog.remove();
    });

    document.body.append(dialog);

    activeInspector = dialog;

    dialog.showModal();

    refreshIcons();

    return {
        dialog,
        body,
        footer,
        close: () => dialog.close()
    };
}

export function createRecordDetails(record) {
    const details = createElement(
        "dl",
        "inspector-details"
    );

    Object.entries(record).forEach(([key, value]) => {
        let displayedValue = value;

        if (typeof value === "boolean") {
            displayedValue = value ? "Yes" : "No";
        } else if (
            value !== null &&
            typeof value === "object"
        ) {
            displayedValue = JSON.stringify(
                value,
                null,
                2
            );
        }

        details.append(
            createElement(
                "dt",
                "",
                formatLabel(key)
            ),

            createElement(
                "dd",
                "",
                displayedValue ?? "—"
            )
        );
    });

    return details;
}