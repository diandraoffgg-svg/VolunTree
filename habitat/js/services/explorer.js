import { supabase } from "../../../js/supabase.js";

const TTL = 30000;
const LIMIT = 20;
const MAX_CACHE = 64;

const contracts = Object.freeze({

    get_admin_dashboard_overview: [],

    get_admin_quiz_analytics: [],

    get_admin_database_health: [],

    vt_explorer_analytics: [],

    vt_community_statistics: [],

    vt_my_team_eligibility: [],

    vt_admin_missions: [
        "p_status",
        "p_search",
        "p_limit",
        "p_offset"
    ],

    vt_admin_mission_detail: [
        "p_mission_id"
    ],

    vt_student_progress: [
        "p_search",
        "p_activity",
        "p_limit",
        "p_offset"
    ],

    vt_admin_teams: [
        "p_active",
        "p_search",
        "p_limit",
        "p_offset"
    ],

    vt_admin_team_detail: [
        "p_team_id"
    ],

    vt_admin_access_requests: [
        "p_status",
        "p_limit",
        "p_offset"
    ],

    vt_admin_memberships: [
        "p_search",
        "p_status",
        "p_limit",
        "p_offset"
    ],

    vt_membership_history: [
        "p_member_id",
        "p_action",
        "p_limit",
        "p_offset"
    ],

    vt_report_queue: [
        "p_status",
        "p_reason",
        "p_limit",
        "p_offset"
    ],

    vt_moderation_history: [
        "p_limit",
        "p_offset",
        "p_action"
    ],

    vt_habitat_activity_history: [
        "p_module",
        "p_action",
        "p_limit",
        "p_offset"
    ],

    vt_admin_mission_reviews: [
        "p_status",
        "p_limit",
        "p_offset"
    ]

});

const cache = new Map();
const pending = new Map();

let owner = null;
let generation = 0;

const counters = {
    network_requests: 0,
    authorization_requests: 0,
    cache_hits: 0,
    deduplicated_requests: 0,
    failed_requests: 0
};

const samples = [];

export function clearExplorerCache() {
    generation++;
    cache.clear();
    pending.clear();
}

export function sanitizeExplorerArgs(name, args = {}) {

    if (!Object.hasOwn(contracts, name)) {
        throw new Error("RPC_NOT_ALLOWLISTED");
    }

    if (!args || typeof args !== "object" ||
        Array.isArray(args)) {
        throw new Error("INVALID_PARAMETERS");
    }

    const result = {};

    for (const [key, raw] of Object.entries(args)) {

        if (!contracts[name].includes(key)) {
            throw new Error(`UNKNOWN_PARAMETER_${key}`);
        }

        if (raw === null || raw === undefined) {
            continue;
        }

        const value = typeof raw === "string"
            ? raw.trim()
            : raw;

        if (value === "") continue;

        if (!["string", "number", "boolean"]
            .includes(typeof value)) {
            throw new Error("INVALID_PARAMETER_TYPE");
        }

        if (typeof value === "number" &&
            !Number.isFinite(value)) {
            throw new Error("INVALID_NUMERIC_PARAMETER");
        }

        result[key] = value;
    }

    if ("p_limit" in result &&
        (!Number.isInteger(result.p_limit) ||
            result.p_limit < 1 ||
            result.p_limit > LIMIT)) {
        throw new Error("INVALID_PAGE_LIMIT");
    }

    if ("p_offset" in result &&
        (!Number.isSafeInteger(result.p_offset) ||
            result.p_offset < 0)) {
        throw new Error("INVALID_PAGE_OFFSET");
    }

    if ("p_active" in result &&
        typeof result.p_active !== "boolean") {
        throw new Error("INVALID_ACTIVE_FILTER");
    }

    if ("p_search" in result &&
        (typeof result.p_search !== "string" ||
            result.p_search.length > 100)) {
        throw new Error("INVALID_SEARCH");
    }

    return Object.fromEntries(
        Object.entries(result).sort(
            ([a], [b]) => a.localeCompare(b)
        )
    );
}

export async function requireExplorerAdmin() {

    const initialGeneration = generation;

    const { data, error } =
        await supabase.auth.getUser();

    if (error || !data?.user) {
        owner = null;
        clearExplorerCache();
        throw new Error("LOGIN_REQUIRED");
    }

    const userId = data.user.id;

    if (owner !== userId) {
        clearExplorerCache();
        owner = userId;
    } else if (initialGeneration !== generation) {
        throw new Error("SESSION_CHANGED");
    }

    const authGeneration = generation;

    counters.authorization_requests++;

    const result = await supabase.rpc(
        "is_admin", {}, { get: true }
    );

    if (result.error || result.data !== true) {
        clearExplorerCache();
        throw new Error("ADMIN_REQUIRED");
    }

    if (authGeneration !== generation ||
        owner !== userId) {
        throw new Error("SESSION_CHANGED");
    }

    return {
        userId,
        generation: authGeneration
    };
}

function assertSession(context) {
    if (context.generation !== generation ||
        context.userId !== owner) {
        throw new Error("STALE_SESSION");
    }
}

function storeCache(key, data) {

    for (const [id, entry] of cache) {
        if (entry.expiry <= Date.now()) {
            cache.delete(id);
        }
    }

    while (cache.size >= MAX_CACHE) {
        cache.delete(cache.keys().next().value);
    }

    cache.set(key, {
        data: structuredClone(data),
        expiry: Date.now() + TTL
    });
}

async function request(name, args, context, force = false) {

    assertSession(context);

    const key = JSON.stringify([
        context.userId,
        name,
        args
    ]);

    if (force) cache.delete(key);

    const cached = cache.get(key);

    if (!force && cached &&
        cached.expiry > Date.now()) {

        counters.cache_hits++;
        return structuredClone(cached.data);
    }

    if (pending.has(key)) {

        counters.deduplicated_requests++;

        const data = await pending.get(key);

        assertSession(context);

        return structuredClone(data);
    }

    const task = (async () => {

        const start = performance.now();

        counters.network_requests++;

        try {

            const { data, error } = await supabase.rpc(
                name, args, { get: true }
            );

            if (error) {
                throw new Error(
                    `${name}: ${error.code || "RPC_ERROR"}`
                );
            }

            if (data === null || data === undefined) {
                throw new Error("EMPTY_RPC_RESPONSE");
            }

            assertSession(context);

            // Review submissions may contain sensitive participant text.
            // Do not retain review responses in the application cache.

            if (!["vt_admin_mission_reviews", "vt_admin_access_requests"].includes(name)) {
                storeCache(key, data);
            }

            samples.push({
                rpc: name,
                duration_ms: Math.round(
                    performance.now() - start
                ),
                result: "PASS"
            });

            return data;

        } catch (error) {

            counters.failed_requests++;
            throw error;

        } finally {

            if (samples.length > 100) {
                samples.splice(0, samples.length - 100);
            }

        }

    })();

    pending.set(key, task);

    try {

        const data = await task;

        assertSession(context);

        return structuredClone(data);

    } finally {

        if (pending.get(key) === task) {
            pending.delete(key);
        }

    }
}

export async function explorerRead(
    name, args = {}, options = {}
) {

    const clean = sanitizeExplorerArgs(name, args);
    const context = await requireExplorerAdmin();

    return request(
        name, clean, context, options.force === true
    );
}

export async function explorerBatch(entries) {

    if (!Array.isArray(entries) ||
        entries.length < 1 || entries.length > 12) {
        throw new Error("INVALID_BATCH");
    }

    const keys = new Set();

    const clean = entries.map(entry => {

        if (typeof entry.key !== "string" ||
            !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(entry.key) ||
            keys.has(entry.key) ||
            ["constructor", "prototype", "__proto__"]
                .includes(entry.key)) {
            throw new Error("INVALID_BATCH_KEY");
        }

        keys.add(entry.key);

        return {
            key: entry.key,
            rpc: entry.rpc,
            args: sanitizeExplorerArgs(
                entry.rpc, entry.args || {}
            )
        };
    });

    const context = await requireExplorerAdmin();
    const output = Object.create(null);

    for (let i = 0; i < clean.length; i += 4) {

        assertSession(context);

        const result = await Promise.all(
            clean.slice(i, i + 4).map(
                async entry => [
                    entry.key,
                    await request(
                        entry.rpc, entry.args, context
                    )
                ]
            )
        );

        assertSession(context);

        for (const [key, value] of result) {
            output[key] = value;
        }
    }

    return output;
}

const page = filters => ({
    p_limit: LIMIT,
    p_offset: 0,
    ...filters
});

export const explorerModules = Object.freeze({

    overview: () => explorerBatch([
        {
            key: "general",
            rpc: "get_admin_dashboard_overview"
        },
        {
            key: "explorer",
            rpc: "vt_explorer_analytics"
        },
        {
            key: "community",
            rpc: "vt_community_statistics"
        }
    ]),

    missions: filters =>
        explorerRead("vt_admin_missions", page(filters)),

    students: filters =>
        explorerRead("vt_student_progress", page(filters)),

    teams: filters =>
        explorerRead("vt_admin_teams", page(filters)),

    memberships: filters =>
        explorerRead("vt_admin_memberships", page(filters)),

    community: () =>
        explorerRead("vt_community_statistics"),

    reports: filters =>
        explorerRead("vt_report_queue", page(filters)),

    activity: filters =>
        explorerRead("vt_habitat_activity_history", page(filters)),

    performance: () => explorerRead(
        "get_admin_database_health"
    )
});

export function getExplorerMetrics() {

    return {
        ...counters,
        cached_responses: cache.size,
        pending_requests: pending.size,
        cache_ttl_ms: TTL,

        average_rpc_ms: samples.length
            ? Math.round(
                samples.reduce(
                    (sum, row) => sum + row.duration_ms, 0
                ) / samples.length
            )
            : null,

        samples: structuredClone(samples)
    };
}

// Clear cached administrative data when identity changes.

supabase.auth.onAuthStateChange((event, session) => {

    const id = session?.user?.id ?? null;

    if (event === "SIGNED_OUT" ||
        (owner !== null && owner !== id)) {

        owner = null;
        clearExplorerCache();

        document.getElementById("vt-explorer")
            ?.replaceChildren();
    }
});

window.addEventListener("hashchange", () => {
    if (location.hash.split("/")[0] !== "#explorer") {
        clearExplorerCache();
    }
});

window.addEventListener(
    "pagehide", clearExplorerCache
);
