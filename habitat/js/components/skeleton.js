
/* ==========================================
   SKELETON LOADING
   ========================================== */

function createBlock(className = "") {
    const block = document.createElement("div");

    block.className =
        `skeleton-block ${className}`.trim();

    block.setAttribute(
        "aria-hidden",
        "true"
    );

    return block;
}

function createCard(lines = 3) {
    const card = document.createElement("div");

    card.className = "skeleton-card";

    card.append(
        createBlock("skeleton-icon"),
        createBlock("skeleton-heading")
    );

    for (let index = 0; index < lines; index++) {
        card.append(
            createBlock(
                index % 2 === 0
                    ? "skeleton-line"
                    : "skeleton-line-short"
            )
        );
    }

    return card;
}

export function createSkeleton({
    type = "dashboard",
    message = "Loading data..."
} = {}) {

    const wrapper = document.createElement(
        "section"
    );

    wrapper.className = "skeleton-wrapper";

    wrapper.setAttribute("role", "status");

    wrapper.setAttribute("aria-busy", "true");

    const label = document.createElement("p");

    label.className = "sr-only";

    label.textContent = message;

    wrapper.append(label);

    const content = document.createElement(
        "div"
    );

    content.setAttribute(
        "aria-hidden",
        "true"
    );

    if (type === "dashboard") {

        const metrics = document.createElement(
            "div"
        );

        metrics.className =
            "skeleton-metrics";

        for (let index = 0; index < 4; index++) {
            metrics.append(
                createCard(1)
            );
        }

        const grid = document.createElement(
            "div"
        );

        grid.className = "skeleton-grid";

        grid.append(
            createCard(5),
            createCard(5)
        );

        content.append(metrics, grid);

    } else if (type === "table") {

        const table = document.createElement(
            "div"
        );

        table.className = "skeleton-card";

        for (let index = 0; index < 7; index++) {

            const row = document.createElement(
                "div"
            );

            row.className = "skeleton-table-row";

            for (let column = 0; column < 4; column++) {
                row.append(
                    createBlock("skeleton-line")
                );
            }

            table.append(row);
        }

        content.append(table);

    } else {

        content.append(
            createCard(4)
        );
    }

    wrapper.append(content);

    return wrapper;
}

export function showSkeleton(
    container,
    options = {}
) {
    container.replaceChildren(
        createSkeleton(options)
    );
}
