import { availability } from "./availability.js";

// A band overlapping a rule is a possibility, not proof of eligibility.
function ageFit(row, band, age) {
    const low = row.min_age;
    const high = row.max_age;
    if (low == null && high == null) return "check";
    if ([low, high].some(n => n != null && (!Number.isInteger(n) || n < 0))) return "check";
    const min = low ?? 0;
    const max = high ?? Infinity;
    const from = age ?? (band === "adult" ? 18 : band === "teen" ? 13 : 0);
    const to = age ?? (band === "teen" ? 17 : Infinity);
    if (min > max || max < from || min > to) return "exclude";
    return min <= from && max >= to ? "match" : "check";
}

export function rank(rows, categories, weights, answers, required, age, now = Date.now()) {
    const groups = { match: [], check: [] };
    for (const row of rows) {
        const slug = categories.get(row.category_id)?.slug;
        const affinity = weights[slug];
        if (row.status !== "approved" || !Number.isFinite(affinity) || affinity <= 0) continue;
        const status = availability(row, now);
        const fit = ageFit(row, answers.age, age);
        if (status.closed || fit === "exclude") continue;
        const fields = { scope: row.scope === "lokal" ? "local" : row.scope,
            participation: row.participation_mode, funding: row.funding_type };
        if (required.some(key => answers[key] && answers[key] !== fields[key])) continue;
        const aligned = Object.keys(fields).filter(key => answers[key] && answers[key] === fields[key]);
        const group = fit === "check" || status.unknown ? "check" : "match";
        groups[group].push({ row, slug, aligned, score: affinity + 5 * aligned.length });
    }
    for (const items of Object.values(groups)) {
        items.sort((a, b) => b.score - a.score || String(a.row.id).localeCompare(String(b.row.id), "en"));
    }
    return groups;
}
