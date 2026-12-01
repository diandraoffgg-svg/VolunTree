
import {
    supabase
} from "../../../js/supabase.js";

import {
    requireAdmin
} from "../auth.js";

import {
    getDatabaseHealth
} from "../analytics.js";

/* ==========================================
   SUPPORTED ACTIVITY FILTERS
   ========================================== */

const ACTIONS = [
    "create",
    "update",
    "archive",
    "restore",
    "approve",
    "reject",
    "delete"
];

const TARGET_TYPES = [
    "volunteer_opportunity",
    "experience_post",
    "volunteer_category"
];

/* ==========================================
   DATABASE HEALTH
   ========================================== */

export async function getSystemHealth() {
    return getDatabaseHealth();
}

/* ==========================================
   ADMINISTRATOR ACTIVITY LOGS
   ========================================== */

export async function getActivityLogs({
    limit = 10,
    offset = 0,
    action = null,
    targetType = null
} = {}) {
    await requireAdmin();

    if (
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100
    ) {
        throw new Error(
            "Activity limit must be between 1 and 100."
        );
    }

    if (
        !Number.isInteger(offset) ||
        offset < 0
    ) {
        throw new Error(
            "Invalid activity offset."
        );
    }

    if (
        action !== null &&
        !ACTIONS.includes(action)
    ) {
        throw new Error(
            "Invalid activity action."
        );
    }

    if (
        targetType !== null &&
        !TARGET_TYPES.includes(targetType)
    ) {
        throw new Error(
            "Invalid activity target."
        );
    }

    const { data, error } = await supabase.rpc(
        "get_admin_activity_logs",
        {
            p_limit: limit,
            p_offset: offset,
            p_action: action,
            p_target_type: targetType
        }
    );

    if (error) throw error;

    return data ?? [];
}

/* ==========================================
   PAGINATED ACTIVITY
   ========================================== */

export async function getActivityPage({
    page = 1,
    pageSize = 20,
    action = null,
    targetType = null
} = {}) {
    if (
        !Number.isInteger(page) ||
        page < 1
    ) {
        throw new Error(
            "Invalid activity page."
        );
    }

    if (
        !Number.isInteger(pageSize) ||
        pageSize < 1 ||
        pageSize > 99
    ) {
        throw new Error(
            "Invalid activity page size."
        );
    }

    const records = await getActivityLogs({
        limit: pageSize + 1,
        offset: (page - 1) * pageSize,
        action,
        targetType
    });

    return {
        records: records.slice(0, pageSize),
        hasNext: records.length > pageSize,
        page,
        pageSize
    };
}