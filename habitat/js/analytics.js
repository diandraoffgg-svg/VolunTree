import { supabase }  from "../../js/supabase.js";

// ============================================
// VOLUNTREE HABITAT
// Analytics Service
// ============================================

// ============================================
// ADMIN ACCESS VERIFICATION
// ============================================

async function requireAnalyticsAdmin() {

    const {
        data: { session },
        error: sessionError
    } = await supabase.auth.getSession();

    if (sessionError) {
        throw sessionError;
    }

    if (!session) {
        throw new Error(
            "Authentication required."
        );
    }

    const {
        data: isAdmin,
        error: adminError
    } = await supabase.rpc("is_admin");

    if (adminError) {
        throw adminError;
    }

    if (isAdmin !== true) {
        throw new Error(
            "Access denied: admin only"
        );
    }

    return session.user;

}

// ============================================
// INTERNAL ANALYTICS RPC HELPER
// ============================================

async function callAnalyticsRPC(
    functionName,
    parameters = {}
) {

    const { data, error } = await supabase.rpc(
        functionName,
        parameters
    );

    if (error) {
        throw error;
    }

    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {
        throw new Error(
            `Invalid analytics response: ${functionName}`
        );
    }

    return data;

}

// ============================================
// DATE RANGE VALIDATION
// ============================================

function validateDays(days) {

    if (
        !Number.isInteger(days) ||
        days < 1 ||
        days > 365
    ) {
        throw new Error(
            "Invalid date range"
        );
    }

    return days;

}

// ============================================
// DASHBOARD OVERVIEW
// ============================================

export async function getDashboardOverview() {

    await requireAnalyticsAdmin();

    return callAnalyticsRPC(
        "get_admin_dashboard_overview"
    );

}

// ============================================
// VOLUNTEER ANALYTICS
// ============================================

export async function getVolunteerAnalytics() {

    await requireAnalyticsAdmin();

    return callAnalyticsRPC(
        "get_admin_volunteer_analytics"
    );

}

// ============================================
// COMMUNITY ANALYTICS
// ============================================

export async function getCommunityAnalytics() {

    await requireAnalyticsAdmin();

    return callAnalyticsRPC(
        "get_admin_community_analytics"
    );

}

// ============================================
// ENGAGEMENT ANALYTICS
// ============================================

export async function getEngagementAnalytics() {

    await requireAnalyticsAdmin();

    return callAnalyticsRPC(
        "get_admin_engagement_analytics"
    );

}

// ============================================
// MODERATION ANALYTICS
// ============================================

export async function getModerationAnalytics() {

    await requireAnalyticsAdmin();

    return callAnalyticsRPC(
        "get_admin_moderation_analytics"
    );

}

// ============================================
// TIME-SERIES ANALYTICS
// ============================================

export async function getTimeSeries(days = 30) {

    validateDays(days);

    await requireAnalyticsAdmin();

    return callAnalyticsRPC(
        "get_admin_time_series",
        {
            p_days: days
        }
    );

}

// ============================================
// DATABASE HEALTH
// ============================================

export async function getDatabaseHealth() {

    await requireAnalyticsAdmin();

    return callAnalyticsRPC(
        "get_admin_database_health"
    );

}

// ============================================
// COMPLETE ANALYTICS SNAPSHOT
// ============================================

export async function getAllAnalytics(days = 30) {

    validateDays(days);

    await requireAnalyticsAdmin();

    const [
        overview,
        volunteers,
        community,
        engagement,
        moderation,
        timeSeries,
        databaseHealth
    ] = await Promise.all([

        callAnalyticsRPC(
            "get_admin_dashboard_overview"
        ),

        callAnalyticsRPC(
            "get_admin_volunteer_analytics"
        ),

        callAnalyticsRPC(
            "get_admin_community_analytics"
        ),

        callAnalyticsRPC(
            "get_admin_engagement_analytics"
        ),

        callAnalyticsRPC(
            "get_admin_moderation_analytics"
        ),

        callAnalyticsRPC(
            "get_admin_time_series",
            {
                p_days: days
            }
        ),

        callAnalyticsRPC(
            "get_admin_database_health"
        )

    ]);

    return {

        overview,

        volunteers,

        community,

        engagement,

        moderation,

        timeSeries,

        databaseHealth,

        fetchedAt: new Date().toISOString()

    };

}