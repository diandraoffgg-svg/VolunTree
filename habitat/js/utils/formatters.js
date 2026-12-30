import { isID53 as isID531 } from "../habitat-id53.js";
export function formatNumber(value) {
    if (value === null || value === undefined) {
        return "—";
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "—";
    }

    return new Intl.NumberFormat("en-US")
        .format(number);
}

export function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat((isID531 ? "id-ID" : "en-GB"), {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Jakarta"
    }).format(date);
}

export function formatDateTime(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat((isID531 ? "id-ID" : "en-GB"), {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta"
    }).format(date) + " WIB";
}

export function formatLabel(value) {
    if (value === null || value === undefined) {
        return "—";
    }

    const labels = {
        lokal: "Local",
        global: "Global",
        fully_funded: "Fully Funded",
        partially_funded: "Partially Funded",
        free: "Free",
        user_submission: "Community Submission",
        admin: "Administrator",
        user: "Member"
    };

    return labels[value] || String(value)
        .replaceAll("_", " ")
        .replace(/\b\w/g, char => char.toUpperCase());
}