// A calendar date includes that entire UTC day. Timed values need an explicit zone.
const day = 86400000;
export function cutoff(value) {
    if (typeof value !== "string") return null;
    const date = value.slice(0, 10);
    if (!/^\d{4}-\d\d-\d\d$/.test(date)) return null;
    const midnight = Date.parse(date);
    if (!Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0, 10) !== date) return null;
    if (value === date) return midnight + day;
    if (!/^T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/i.test(value.slice(10))) return null;
    const time = Date.parse(value);
    return Number.isFinite(time) ? time : null;
}

export function availability(item, now = Date.now()) {
    const end = cutoff(item.end_date);
    const deadline = cutoff(item.registration_deadline);
    if (end !== null && end <= now) return { closed: true, label: "Event ended" };
    if (deadline === null) return { closed: false, unknown: true, label: "Deadline unknown" };
    if (deadline <= now) return { closed: true, label: "Registration closed" };
    return { closed: false, label: deadline - now <= 7 * day ? "Closing soon" : "Open" };
}
