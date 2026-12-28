import { pictures } from "./portraits.js?v=willow29";
import { supabase } from './supabase.js';

// ========================================
// 1. GET CURRENT USER
// ========================================

async function getCurrentUser() {

    const { data, error } =
        await supabase.auth.getSession();

    if (error) {
        throw error;
    }

    return data.session?.user ?? null;

}

// ========================================
// 2. NORMALIZE TEXT
// ========================================

function normalizeText(value) {

    if (value === null || value === undefined) {
        return null;
    }

    const text = String(value).trim();

    return text === '' ? null : text;

}

// ========================================
// 3. VALIDATE URL
// ========================================

function validateUrl(value) {

    if (!value) {
        return false;
    }

    if (/\s/.test(value)) {
        return false;
    }

    try {

        const url = new URL(value);

        return (
            ['http:', 'https:'].includes(url.protocol)
            && Boolean(url.hostname)
            && !url.username
            && !url.password
        );

    } catch {

        return false;

    }

}

// ========================================
// 4. VALIDATE EXPERIENCE
// ========================================

function validateExperience(post) {

    // Required title
    if (!post.title) {
        throw new Error('Title is required.');
    }

    // Required content
    if (!post.content) {
        throw new Error('Content is required.');
    }

    // Required category
    if (!post.category_id) {
        throw new Error('Category is required.');
    }

    // Required post type
    if (!post.post_type) {
        throw new Error('Post type is required.');
    }

    // Validate post type
    const allowedPostTypes = [
        'experience',
        'tips'
    ];

    if (!allowedPostTypes.includes(post.post_type)) {
        throw new Error('Invalid post type.');
    }

    // Validate optional image URL
    if (
        post.image_url &&
        !validateUrl(post.image_url)
    ) {
        throw new Error('Invalid image URL.');
    }

}

// ========================================
// 5. GET APPROVED EXPERIENCES
// ========================================

// Optional bylines are fetched separately so an unavailable author cannot hide a story.
async function withAuthors(posts) {
    if (!posts.length) return posts;
    try {
        const byId = await pictures(supabase,"stories",posts.map(post=>post.id));
        return posts.map(post=>({...post, story_author:byId.get(String(post.id)) || null}));
    } catch { /* Preserve the older byline API during installation. */ }
    try {
        const { data, error } = await supabase.rpc("voluntree_story_authors", {
            story_ids: posts.map(post => post.id)
        });
        if (error) throw error;
        const authors = new Map(data.map(author => [author.story_id, author]));
        return posts.map(post => ({ ...post, story_author: authors.get(post.id) || null }));
    } catch (error) {
        console.warn("Optional story bylines are unavailable.", error.message);
        return posts;
    }
}

// Fetch one extra record to detect a next page without a separate count query.
export async function getExperiencePage({ offset = 0, size = 12, category, type, topic, band } = {}) {
    if (band === 'classic') { band = null; topic = null; }
    const relation = category ? 'volunteer_categories!inner' : 'volunteer_categories';
    let request = supabase.from('experience_posts')
        .select(`id,title,content,post_type,category_id,image_url,status,created_at,
            ${relation}(id,slug,name_en,name_id)`)
        .eq('status', 'approved');
    request = restrictFeed(request, band);
    // Conversation topics paused during recovery.
    if (category) request = request.eq('volunteer_categories.slug', category);
    if (type) request = request.eq('post_type', type);
    const { data, error } = await request.order('created_at', { ascending: false })
        .order('id').range(offset, offset + size);
    if (error) throw error;
    return { posts: await withAuthors(data.slice(0, size)), more: data.length > size };
}

export async function getExperiences() {

    const rows = [];
    const size = 200;
    for (let offset = 0; ; offset += size) {
        const { data, error } = await supabase.from('experience_posts')
            .select(`id,title,content,post_type,category_id,image_url,status,created_at,
                volunteer_categories(id,slug,name_en,name_id)`)
            .eq('status', 'approved')
            .is('audience_band', null)
            .order('created_at', { ascending: false })
            .order('id')
            .range(offset, offset + size - 1);
        if (error) throw error;
        rows.push(...await withAuthors(data));
        if (data.length < size) return rows;
    }

}

// ========================================
// 6. GET EXPERIENCE BY ID
// ========================================

// Staff may review both groups in Habitat. The public UI still shows one.
function restrictFeed(request, band) {
    return ['adult','youth'].includes(band)
        ? request.or('audience_band.is.null,audience_band.eq.' + band)
        : request.is('audience_band',null);
}

export async function getExperienceById(postId, band) {

    let request = supabase

        .from('experience_posts')

        .select(`
            id,
            title,

            content,
            post_type,
            category_id,
            image_url,
            status,
            created_at,

            volunteer_categories (
                id,
                slug,
                name_en,
                name_id
            )
        `)

        .eq('id', postId)

        .eq('status', 'approved');
    request = restrictFeed(request, band);
    const { data, error } = await request.maybeSingle();

    if (error) {
        throw error;
    }

    return data ? (await withAuthors([data]))[0] : null;

}

// ========================================
// 7. SUBMIT EXPERIENCE
// ========================================

export async function submitExperience(formData, requestId = null, expectedAuthor = null) {

    const user = await getCurrentUser();

    // Guest protection
    if (!user) {

        throw new Error(
            'You must log in to share an experience.'
        );

    }

    if (expectedAuthor && expectedAuthor !== user.id) throw new Error("Your sign-in has changed.");

    // Prepare submission
    const post = {

        author_id: user.id,
        ...(formData.circle_tags ? {
            circle_tags: formData.circle_tags,
            circle_invite: formData.circle_invite || null
        } : {}),

        title: normalizeText(
            formData.title
        ),

        content: normalizeText(
            formData.content
        ),

        post_type: normalizeText(
            formData.post_type
        ),

        category_id: normalizeText(
            formData.category_id
        ),

        image_url: normalizeText(
            formData.image_url
        )

    };

    // Validate submission
    validateExperience(post);

    // Insert into Supabase
    const { data, error } = await supabase

        .from('experience_posts')

        .insert(post)

        .select(`
            id,
            title,
            post_type,
            status,
            created_at
        `)

        .single();

    // A retried request may already have reached the database.
    if (requestId && error?.code === '23505') {
        const existing = await supabase.from('experience_posts')
            .select('id, title, post_type, status, created_at')
            .eq('id', requestId).eq('author_id', user.id).maybeSingle();
        if (!existing.error && existing.data) return existing.data;
    }

    if (error) {
        throw error;
    }

    return data;

}

// ========================================
// 8. GET MY EXPERIENCES
// ========================================

export async function getMyExperiences() {

    const user = await getCurrentUser();

    if (!user) {
        return [];
    }

    const { data, error } = await supabase

        .from('experience_posts')

        .select(`
            id,
            title,
            content,
            post_type,
            category_id,
            image_url,
            status,
            created_at,
            reviewed_at,
            updated_at,
            volunteer_categories (
                id,
                slug,
                name_en,
                name_id
            )
        `)

        .eq('author_id', user.id)

        .order('created_at', {
            ascending: false
        });

    if (error) {
        throw error;
    }

    return data;

}
