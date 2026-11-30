export function createElement(
    tag,
    className = "",
    text = null
) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== null) {
        element.textContent = String(text);
    }

    return element;
}

export function createIcon(name) {
    const icon = document.createElement("i");

    icon.setAttribute("data-lucide", name);
    icon.setAttribute("aria-hidden", "true");

    return icon;
}

export function createButton(
    text,
    className = "btn btn-primary",
    iconName = null
) {
    const button = createElement("button", className);

    button.type = "button";

    if (iconName) {
        button.append(createIcon(iconName));
    }

    button.append(document.createTextNode(text));

    return button;
}

export function createLink(
    text,
    href,
    className = "",
    iconName = null
) {
    const link = createElement("a", className);

    link.href = href;

    if (iconName) {
        link.append(createIcon(iconName));
    }

    link.append(document.createTextNode(text));

    return link;
}

export function refreshIcons() {
    window.lucide?.createIcons();
}

export function showLoading(container, message) {
    const section = createElement(
        "section",
        "card empty-state"
    );

    section.setAttribute("role", "status");

    section.append(
        createElement("span", "spinner"),
        createElement("p", "", message)
    );

    container.replaceChildren(section);
}

export function showError(container, message, retry) {
    const section = createElement(
        "section",
        "card empty-state"
    );

    section.setAttribute("role", "alert");

    section.append(
        createIcon("alert-circle"),
        createElement("h2", "", "Something went wrong."),
        createElement("p", "", message)
    );

    if (retry) {
        const button = createButton(
            "Try again",
            "btn btn-outline",
            "refresh-cw"
        );

        button.addEventListener("click", retry);

        section.append(button);
    }

    container.replaceChildren(section);

    refreshIcons();
}