import {
    createElement,
    createIcon,
    createButton
} from "../utils/dom.js";

export function createDataTable({
    records,
    columns,
    sortKey,
    sortDirection,
    onSort,
    onInspect
}) {
    const wrapper = createElement(
        "section",
        "data-table-wrapper"
    );

    const table = createElement(
        "table",
        "data-table"
    );

    table.setAttribute(
        "aria-label",
        "Collection records"
    );

    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");

    columns.forEach(column => {
        const th = document.createElement("th");

        th.scope = "col";

        const button = createElement(
            "button",
            "table-sort-button",
            column.label
        );

        button.type = "button";

        if (sortKey === column.key) {
            th.setAttribute(
                "aria-sort",
                sortDirection === "asc"
                    ? "ascending"
                    : "descending"
            );

            button.append(
                createIcon(
                    sortDirection === "asc"
                        ? "arrow-up"
                        : "arrow-down"
                )
            );
        }

        button.addEventListener(
            "click",
            () => onSort(column.key)
        );

        th.append(button);
        headerRow.append(th);
    });

    if (onInspect) {
        const th = createElement(
            "th",
            "",
            "Actions"
        );

        th.scope = "col";

        headerRow.append(th);
    }

    head.append(headerRow);

    const body = document.createElement("tbody");

    records.forEach(record => {
        const row = document.createElement("tr");

        columns.forEach(column => {
            const cell = document.createElement("td");

            const value = column.format
                ? column.format(
                    record[column.key],
                    record
                )
                : record[column.key];

            cell.textContent = value ?? "—";

            if (column.status || column.key === "status") {
                const badge = document.createElement("span");
                badge.textContent = cell.textContent;
                cell.replaceChildren(badge);
                cell.classList.add("table-status");

                cell.dataset.status =
                    String(record[column.key] || "");
            }

            row.append(cell);
        });

        if (onInspect) {
            const cell = document.createElement("td");

            const button = createButton(
                "Inspect",
                "btn btn-outline",
                "panel-right"
            );

            button.addEventListener(
                "click",
                () => onInspect(record)
            );

            cell.append(button);
            row.append(cell);
        }

        body.append(row);
    });

    table.append(head, body);
    wrapper.append(table);

    return wrapper;
}