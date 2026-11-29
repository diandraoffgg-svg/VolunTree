import { supabase } from './supabase.js';


// ==================================================
// 1. ADMIN ACCESS CONTROL
// ==================================================

export async function checkAdminAccess() {
    const { data: { session }, error: sessionError } =
        await supabase.auth.getSession();

    if (sessionError) {
        throw sessionError;
    }

    if (!session) {
        return {
            isAuthenticated: false,
            isAdmin: false,
            user: null
        };
    }

    const { data, error } = await supabase.rpc('is_admin');

    if (error) {
        throw error;
    }

    return {
        isAuthenticated: true,
        isAdmin: data === true,
        user: session.user
    };
}


export async function requireAdmin() {
    const access = await checkAdminAccess();

    if (!access.isAuthenticated) {
        throw new Error('Please log in first.');
    }

    if (!access.isAdmin) {
        throw new Error('Access denied: admin only.');
    }

    return access.user;
}


// ==================================================
// 2. INPUT VALIDATION
// ==================================================

function validateReviewStatus(status) {
    const allowedStatuses = [
        'approved',
        'rejected'
    ];

    if (!allowedStatuses.includes(status)) {
        throw new Error('Invalid moderation status.');
    }
}


function validateFilterStatus(status) {
    const allowedStatuses = [
        'all',
        'pending',
        'approved',
        'rejected'
    ];

    if (!allowedStatuses.includes(status)) {
        throw new Error('Invalid status filter.');
    }
}


function normalizeText(value) {
    if (value === undefined || value === null) {
        return null;
    }

    const text = String(value).trim();

    return text === '' ? null : text;
}


// ==================================================
// 3. VOLUNTEER MANAGEMENT
// ==================================================

export async function getAdminVolunteers(status = 'all') {
    await requireAdmin();

    validateFilterStatus(status);

    let query = supabase
        .from('volunteer_opportunities')
        .select(`
            *,
            volunteer_categories (
                id,
                slug,
                name_en,
                name_id
            )
        `)
        .order('created_at', {
            ascending: false
        });

    if (status !== 'all') {
        query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) {
        throw error;
    }

    return data ?? [];
}


export async function reviewVolunteer(
    opportunityId,
    newStatus,
    reason = null
) {
    await requireAdmin();

    if (!opportunityId) {
        throw new Error('Volunteer opportunity ID is required.');
    }

    validateReviewStatus(newStatus);

    const { error } = await supabase.rpc(
        'review_volunteer_opportunity',
        {
            p_opportunity_id: opportunityId,
            p_new_status: newStatus,
            p_reason: normalizeText(reason)
        }
    );

    if (error) {
        throw error;
    }

    return true;
}


// ==================================================
// 4. EXPERIENCE MANAGEMENT
// ==================================================

export async function getAdminExperiences(status = 'all') {
    await requireAdmin();

    validateFilterStatus(status);

    let query = supabase
        .from('experience_posts')
        .select(`
            *,
            volunteer_categories (
                id,
                slug,
                name_en,
                name_id
            )
        `)
        .order('created_at', {
            ascending: false
        });

    if (status !== 'all') {
        query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) {
        throw error;
    }

    return data ?? [];
}


export async function reviewExperience(
    postId,
    newStatus,
    reason = null
) {
    await requireAdmin();

    if (!postId) {
        throw new Error('Experience post ID is required.');
    }

    validateReviewStatus(newStatus);

    const { error } = await supabase.rpc(
        'review_experience_post',
        {
            p_post_id: postId,
            p_new_status: newStatus,
            p_reason: normalizeText(reason)
        }
    );

    if (error) {
        throw error;
    }

    return true;
}


// ==================================================
// 5. MODERATION LOGS
// ==================================================

export async function getModerationLogs() {
    await requireAdmin();

    const { data, error } = await supabase
        .from('moderation_logs')
        .select(`
            id,
            admin_id,
            target_type,
            target_id,
            previous_status,
            new_status,
            reason,
            created_at
        `)
        .order('created_at', {
            ascending: false
        })
        .order('id', {
            ascending: false
        });

    if (error) {
        throw error;
    }

    return data ?? [];
}


// ==================================================
// 6. ADMIN DASHBOARD STATISTICS
// ==================================================

async function countRecords(table, status = null) {
    let query = supabase
        .from(table)
        .select('id', {
            count: 'exact',
            head: true
        });

    if (status !== null) {
        query = query.eq('status', status);
    }

    const { count, error } = await query;

    if (error) {
        throw error;
    }

    return count ?? 0;
}


export async function getAdminStatistics() {
    await requireAdmin();

    const [
        totalVolunteers,
        pendingVolunteers,
        approvedVolunteers,
        rejectedVolunteers,

        totalExperiences,
        pendingExperiences,
        approvedExperiences,
        rejectedExperiences,

        totalCategories,
        totalModerationLogs
    ] = await Promise.all([
        countRecords('volunteer_opportunities'),
        countRecords('volunteer_opportunities', 'pending'),
        countRecords('volunteer_opportunities', 'approved'),
        countRecords('volunteer_opportunities', 'rejected'),

        countRecords('experience_posts'),
        countRecords('experience_posts', 'pending'),
        countRecords('experience_posts', 'approved'),
        countRecords('experience_posts', 'rejected'),

        countRecords('volunteer_categories'),
        countRecords('moderation_logs')
    ]);

    return {
        volunteers: {
            total: totalVolunteers,
            pending: pendingVolunteers,
            approved: approvedVolunteers,
            rejected: rejectedVolunteers
        },

        experiences: {
            total: totalExperiences,
            pending: pendingExperiences,
            approved: approvedExperiences,
            rejected: rejectedExperiences
        },

        categories: {
            total: totalCategories
        },

        moderationLogs: {
            total: totalModerationLogs
        }
    };
}


// ==================================================
// 7. CATEGORY MANAGEMENT
// ==================================================

export async function getAdminCategories() {
    await requireAdmin();

    const { data, error } = await supabase
        .from('volunteer_categories')
        .select(`
            id,
            slug,
            name_en,
            name_id,
            description_en,
            description_id
        `)
        .order('name_en', {
            ascending: true
        });

    if (error) {
        throw error;
    }

    return data ?? [];
}


function prepareCategoryData(formData) {
    const category = {
        slug: normalizeText(formData.slug)?.toLowerCase(),
        name_en: normalizeText(formData.name_en),
        name_id: normalizeText(formData.name_id),
        description_en: normalizeText(formData.description_en),
        description_id: normalizeText(formData.description_id)
    };

    if (!category.slug) {
        throw new Error('Category slug is required.');
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(category.slug)) {
        throw new Error('Invalid category slug format.');
    }

    if (!category.name_en || !category.name_id) {
        throw new Error(
            'English and Indonesian category names are required.'
        );
    }

    return category;
}


export async function createCategory(formData) {
    await requireAdmin();

    const category = prepareCategoryData(formData);

    const { data, error } = await supabase
        .from('volunteer_categories')
        .insert(category)
        .select()
        .single();

    if (error) {
        throw error;
    }

    return data;
}


export async function updateCategory(categoryId, formData) {
    await requireAdmin();

    if (!categoryId) {
        throw new Error('Category ID is required.');
    }

    const category = prepareCategoryData(formData);

    const { data, error } = await supabase
        .from('volunteer_categories')
        .update(category)
        .eq('id', categoryId)
        .select()
        .single();

    if (error) {
        throw error;
    }

    return data;
}


export async function deleteCategory(categoryId) {
    await requireAdmin();

    if (!categoryId) {
        throw new Error('Category ID is required.');
    }

    const { data, error } = await supabase
        .from('volunteer_categories')
        .delete()
        .eq('id', categoryId)
        .select('id')
        .single();

    if (error) {
        throw error;
    }

    return data;
}