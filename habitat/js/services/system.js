import { supabase } from "../../../js/supabase.js";

import { requireAdmin } from "../auth.js";

export async function getActivityLogs({
    limit = 10,
    offset = 0,
    action = null,
    targetType = null
} = {}) {
    await requireAdmin();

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