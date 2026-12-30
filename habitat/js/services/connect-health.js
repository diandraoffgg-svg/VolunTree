import { supabase } from "../../../js/supabase.js";
import { createChartCard } from "../components/charts.js";
import { createElement } from "../utils/dom.js";
import { files } from "./connect-manifest.js";

// Verify the public files as served. Local edits and host rewriting both change the digest.
async function matches(path, expected, signal) {
    try {
        const response = await fetch(new URL("../../../" + path, import.meta.url), { cache: "no-store", signal });
        if (!response.ok) return false;
        const text = (await response.text()).replaceAll("\r\n", "\n");
        const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        return [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, "0")).join("") === expected;
    } catch {
        return false;
    }
}
export function connectHealth() {
    const { card, body } = createChartCard("VolunTree Connect", "Passport setup and team chat");
    const counts = createElement("p", "", "Checking Supabase…");
    const status = createElement("p", "", "Checking deployed files…");
    body.append(counts, status);
    supabase.rpc("vt_connect_health").then(({ data, error }) => {
        counts.textContent = error || !data ? "Connect unavailable. Check the migration and administrator access." :
            `${data.profiles} completed profiles · ${data.messages} stored team messages`;
    }).catch(() => { counts.textContent = "Cannot reach Supabase."; });
    const queue = Object.entries(files);
    const total = queue.length;
    const changed = [];
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 15000);
    async function worker() {
        while (queue.length) {
            const [path, hash] = queue.shift();
            if (!await matches(path, hash, abort.signal)) changed.push(path);
        }
    }
    if (!crypto.subtle) {
        clearTimeout(timeout);
        status.textContent = "Use HTTPS or localhost for file verification.";
    } else Promise.all([worker(), worker(), worker()]).then(() => {
        clearTimeout(timeout);
        status.textContent = changed.length ? "Changed or unavailable: " + changed.join(", ") :
            `All ${total} monitored files match the installed release.`;
    });
    return card;
}
