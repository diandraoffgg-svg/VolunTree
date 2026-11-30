import { supabase } from "../../../js/supabase.js";
import { requireAdmin } from "../auth.js";

const BATCH_SIZE = 100;

/* ==========================================
   DIRECT TABLE COLLECTIONS
   ========================================== */

const TABLES = {
    volunteers: {
        table: "volunteer_opportunities",
        fields: `
            id,
            title,
            organization_name,
            scope,
            funding_type,
            status,
            archived_at,
            created_at
        `,
        order: "created_at"
    },

    experiences: {
        table: "experience_posts",
        fields: `
            id,
            title,
            post_type,
            status,
            created_at
        `,
        order: "created_at"
    },

    categories: {
        table: "volunteer_categories",
        fields: `
            id,
            slug,
            name_en,
            name_id,
            is_protected
        `,
        order: "name_en"
    },

    moderation: {
        table: "moderation_logs",
        fields: `
            id,
            target_type,
            target_id,
            previous_status,
            new_status,
            reason,
            created_at
        `,
        order: "created_at"
    }
};

/* ==========================================
   RPC COLLECTIONS
   ========================================== */

const RPCS = {
    users: "get_admin_users",
    bookmarks: "get_admin_bookmark_statistics",
    activity: "get_admin_activity_logs"
};

/* ==========================================
   FETCH TABLE RECORDS
   ========================================== */

async function fetchTable(config, offset) {
    const { data, error } = await supabase
        .from(config.table)
        .select(config.fields)
        .order(config.order, {
            ascending: config.order === "name_en"
        })
        .order("id", {
            ascending: true
        })
        .range(
            offset,
            offset + BATCH_SIZE - 1
        );

    if (error) throw error;

    return data ?? [];
}

/* ==========================================
   FETCH RPC RECORDS
   ========================================== */

async function fetchRPC(name, offset) {
    const { data, error } = await supabase.rpc(
        name,
        {
            p_limit: BATCH_SIZE,
            p_offset: offset
        }
    );

    if (error) throw error;

    return data ?? [];
}

/* ==========================================
   COLLECTION DATA
   ========================================== */

export async function getCollectionRecords(key) {
    await requireAdmin();

    if (
        !Object.hasOwn(TABLES, key) &&
        !Object.hasOwn(RPCS, key)
    ) {
        throw new Error("Invalid collection.");
    }

    const records = [];
    const maxRecords = 1000;

    let offset = 0;

    while (offset < maxRecords) {
        const batch = Object.hasOwn(TABLES, key)
            ? await fetchTable(TABLES[key], offset)
            : await fetchRPC(RPCS[key], offset);

        records.push(...batch);

        if (batch.length < BATCH_SIZE) {
            return {
                records,
                truncated: false
            };
        }

        offset += BATCH_SIZE;
    }

    const extra = Object.hasOwn(TABLES, key)
        ? await fetchTable(TABLES[key], offset)
        : await fetchRPC(RPCS[key], offset);

    return {
        records,
        truncated: extra.length > 0
    };
}

/* ==========================================
   SINGLE RECORD INSPECTOR
   ========================================== */

export async function getCollectionRecord(
    collection,
    record
) {
    await requireAdmin();

    if (
        !Object.hasOwn(TABLES, collection) &&
        !Object.hasOwn(RPCS, collection)
    ) {
        throw new Error("Invalid collection.");
    }

    // RPC collections already contain their
    // permitted record details.

    if (Object.hasOwn(RPCS, collection)) {
        return record;
    }

    // Retrieve complete details for table records.

    const { data, error } = await supabase
        .from(TABLES[collection].table)
        .select("*")
        .eq("id", record.id)
        .single();

    if (error) throw error;

    return data;
}