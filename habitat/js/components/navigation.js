export function updateNavigation(activeRoute) {
    const links = document.querySelectorAll(
        "[data-route]"
    );

    const exact = Array.from(links).find(link => link.hash === location.hash);
    links.forEach(link => {
        const isActive =
            exact ? link === exact : link.dataset.route === activeRoute;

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