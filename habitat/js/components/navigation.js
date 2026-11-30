export function updateNavigation(activeRoute) {
    const links = document.querySelectorAll(
        "[data-route]"
    );

    links.forEach(link => {
        const isActive =
            link.dataset.route === activeRoute;

        link.classList.toggle(
            "is-active",
            isActive
        );

        if (isActive) {
            link.setAttribute(
                "aria-current",
                "page"
            );
        } else {
            link.removeAttribute(
                "aria-current"
            );
        }
    });
}