import {
    createElement,
    createButton
} from "../utils/dom.js";

export function createDataCards(
    records,
    columns,
    onInspect
) {
    const grid = createElement(
        "section",
        "collection-card-grid"
    );

    records.forEach(record => {
        const card = createElement(
            "article",
            "card collection-data-card"
        );

        const first = columns[0];

        const title = first.format
            ? first.format(record[first.key], record)
            : record[first.key];

        card.append(
            createElement(
                "h3",
                "",
                title ?? "Untitled"
            )
        );

        const details =
            document.createElement("dl");

        columns.slice(1).forEach(column => {
            const value = column.format
                ? column.format(
                    record[column.key],
                    record
                )
                : record[column.key];

            details.append(
                createElement(
                    "dt",
                    "",
                    column.label
                ),

                createElement(
                    "dd",
                    "",
                    value ?? "—"
                )
            );
        });

        card.append(details);

        if (onInspect) {
            const button = createButton(
                "Inspect record",
                "btn btn-outline btn-block",
                "panel-right"
            );

            button.addEventListener(
                "click",
                () => onInspect(record)
            );

            card.append(button);
        }

        grid.append(card);
    });

    return grid;
}