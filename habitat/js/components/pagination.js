import {
    createElement,
    createButton
} from "../utils/dom.js";

export function createPagination({
    page,
    pageSize,
    total,
    onChange
}) {
    const totalPages = Math.max(
        1,
        Math.ceil(total / pageSize)
    );

    const section = createElement(
        "nav",
        "collection-pagination"
    );

    section.setAttribute(
        "aria-label",
        "Collection pagination"
    );

    const start = total === 0
        ? 0
        : (page - 1) * pageSize + 1;

    const end = Math.min(
        page * pageSize,
        total
    );

    const summary = createElement(
        "p",
        "",
        `Showing ${start}–${end} of ${total} records`
    );

    const controls = createElement(
        "section",
        "pagination-controls"
    );

    const previous = createButton(
        "Previous",
        "btn btn-outline",
        "chevron-left"
    );

    const next = createButton(
        "Next",
        "btn btn-outline",
        "chevron-right"
    );

    previous.disabled = page <= 1;
    next.disabled = page >= totalPages;

    previous.addEventListener(
        "click",
        () => onChange(page - 1)
    );

    next.addEventListener(
        "click",
        () => onChange(page + 1)
    );

    controls.append(
        previous,

        createElement(
            "span",
            "",
            `${page} / ${totalPages}`
        ),

        next
    );

    section.append(summary, controls);

    return section;
}