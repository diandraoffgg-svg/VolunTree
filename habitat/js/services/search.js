
import { supabase } from "../../../js/supabase.js";
import { requireAdmin } from "../auth.js";

const RESULT_LIMIT = 5;
const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 100;

/* ==========================================
   SEARCH CONFIGURATION
   ========================================== */

const COLLECTIONS = [
    {
        key: "volunteers",
        table: "volunteer_opportunities",
        fields: "id,title,organization_name,status",
        searchColumn: "title",
        icon: "leaf",
        label: "Volunteer opportunity"
    },
    {
        key: "experiences",
        table: "experience_posts",
        fields: "id,title,post_type,status",
        searchColumn: "title",
        icon: "book-open",
        label: "Experience post"
    },
    {
        key: "categories",
        table: "volunteer_categories",
        fields: "id,name_en,name_id,slug",
        searchColumn: "name_en",
        icon: "folder",
        label: "Volunteer category"
    }
];

/* ==========================================
   QUERY VALIDATION
   ========================================== */

function normalizeQuery(value) {
    return String(value ?? "")
        .trim()
        .slice(0, MAX_QUERY_LENGTH);
}

function escapeLike(value) {
    return value.replace(/[\\%_]/g, "\\$&");
}

/* ==========================================
   TABLE SEARCH
   ========================================== */

async function searchCollection(config, query) {
    const pattern = `%${escapeLike(query)}%`;

    const columns = config.key === "categories"
        ? ["name_en", "name_id", "slug"]
        : [config.searchColumn];

    const responses = await Promise.all(
        columns.map(column =>
            supabase
                .from(config.table)
                .select(config.fields)
                .ilike(column, pattern)
                .order(config.searchColumn)
                .order("id")
                .limit(RESULT_LIMIT)
        )
    );

    const unique = new Map();

    for (const response of responses) {
        if (response.error) {
            throw response.error;
        }

        for (const record of response.data ?? []) {
            unique.set(record.id, record);
        }
    }

    return [...unique.values()]
        .slice(0, RESULT_LIMIT)
        .map(record => ({
            id: record.id,
            collection: config.key,
            type: "record",
            title:
                record.title ??
                record.name_en ??
                "Untitled record",
            description: [
                config.label,
                record.organization_name,
                record.name_id,
                record.status
            ].filter(Boolean).join(" · "),
            icon: config.icon,
            record
        }));
}

/* ==========================================
   ADMINISTRATOR USER SEARCH
   ========================================== */

async function searchUsers(query) {
    const { data, error } = await supabase.rpc(
        "get_admin_users",
        {
            p_limit: RESULT_LIMIT,
            p_offset: 0,
            p_search: query
        }
    );

    if (error) throw error;

    return (data ?? []).map(record => ({
        id: record.user_id,
        collection: "users",
        type: "record",
        title: record.display_name || "Unnamed user",
        description: `User · ${record.role ?? "Member"}`,
        icon: "user-round",
        record
    }));
}

/* ==========================================
   GLOBAL SEARCH
   ========================================== */

export async function searchGlobal(value) {
    const query = normalizeQuery(value);

    if (query.length < MIN_QUERY_LENGTH) {
        return {
            records: [],
            failedCollections: []
        };
    }

    await requireAdmin();

    const requests = [
        ...COLLECTIONS.map(config => ({
            name: config.key,
            request: searchCollection(config, query)
        })),
        {
            name: "users",
            request: searchUsers(query)
        }
    ];

    const responses = await Promise.allSettled(
        requests.map(item => item.request)
    );

    const records = [];
    const failedCollections = [];

    responses.forEach((response, index) => {
        if (response.status === "fulfilled") {
            records.push(...response.value);
        } else {
            failedCollections.push(
                requests[index].name
            );

            console.error(
                "Habitat search failed:",
                requests[index].name,
                response.reason
            );
        }
    });

    return {
        records,
        failedCollections
    };
}