import {
    explorerRead,
    explorerModules
} from "./explorer.js";

export function recoveryAvailable(item) {

    return (
        item?.membership_status === "suspended" &&
        item?.suspended_and_expired === true &&
        item?.can_restore === false &&
        item?.can_verify === false
    );
}

export async function getMembershipDirectory(filters = {}) {

    return explorerModules.memberships({
        p_limit: 20,
        p_offset: 0,
        ...filters
    });
}

export async function getMembershipHistory(filters = {}) {

    return explorerRead(
        "vt_membership_history",
        {
            p_limit: 20,
            p_offset: 0,
            ...filters
        }
    );
}

export async function getRecoveryCandidates() {

    const candidates = [];

    let scanned = 0;
    let complete = false;

    for (let page = 0; page < 10; page++) {

        const response = await getMembershipDirectory({
            p_status: "suspended",
            p_offset: page * 20
        });

        if (!Array.isArray(response.items) ||
            typeof response.has_more !== "boolean") {
            throw new Error("INVALID_DIRECTORY_CONTRACT");
        }

        scanned += response.items.length;

        candidates.push(
            ...response.items.filter(recoveryAvailable)
        );

        if (!response.has_more) {
            complete = true;
            break;
        }
    }

    return {
        items: candidates,
        scanned,
        total: candidates.length,
        scan_complete: complete,
        live_recovery_enabled: false
    };
}

export function createRecoverySimulation() {

    let status = "suspended";
    const history = [];

    return Object.freeze({

        getState() {

            return {
                status,
                history: structuredClone(history),
                community_access: false,
                database_writes: 0,
                requires_reverification: status === "expired"
            };
        },

        recover(reason, reviewed) {

            if (status !== "suspended") {
                throw new Error("SIMULATION_ALREADY_RECOVERED");
            }

            if (reviewed !== true) {
                throw new Error("ADMIN_REVIEW_REQUIRED");
            }

            const clean = String(reason ?? "").trim();

            if (clean.length < 10 || clean.length > 480) {
                throw new Error("INVALID_RECOVERY_REASON");
            }

            status = "expired";

            history.push({
                action: "expired_recovery",
                previous_status: "suspended",
                new_status: "expired",
                access_restored: false,
                verification_extended: false,
                requires_reverification: true,
                created_at: new Date().toISOString()
            });

            return this.getState();
        },

        reset() {

            status = "suspended";
            history.length = 0;

            return this.getState();
        }
    });
}

export async function getAccessRequests(filters = {}) {

    const statuses = new Set([
        "pending",
        "under_review",
        "closed"
    ]);

    const status = filters.p_status ?? null;
    const offset = filters.p_offset ?? 0;

    if (status !== null && !statuses.has(status)) {
        throw new Error("INVALID_REQUEST_STATUS");
    }

    if (!Number.isSafeInteger(offset) || offset < 0) {
        throw new Error("INVALID_PAGE_OFFSET");
    }

    const data = await explorerRead(
        "vt_admin_access_requests",
        {
            p_limit: 20,
            p_offset: offset,
            p_status: status
        },
        { force: true }
    );

    if (
        !data ||
        !Array.isArray(data.items) ||
        !Number.isSafeInteger(data.total) ||
        data.total < 0 ||
        typeof data.has_more !== "boolean" ||
        !data.summary
    ) {
        throw new Error("INVALID_REQUEST_RESPONSE");
    }

    for (const key of statuses) {
        if (!Number.isSafeInteger(data.summary[key]) ||
            data.summary[key] < 0) {
            throw new Error("INVALID_REQUEST_SUMMARY");
        }
    }

    for (const item of data.items) {
        if (!item ||
            typeof item.request_id !== "string" ||
            !statuses.has(item.status) ||
            typeof item.age_profile_available !== "boolean") {
            throw new Error("INVALID_REQUEST_ITEM");
        }
    }

    return data;
}
