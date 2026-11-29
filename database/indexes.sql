BEGIN;

-- ============================================
-- PROFILES
-- ============================================

CREATE INDEX IF NOT EXISTS profiles_created_at_idx
ON public.profiles (
    created_at DESC,
    id
);


-- ============================================
-- VOLUNTEER OPPORTUNITIES
-- ============================================

CREATE INDEX IF NOT EXISTS volunteer_public_catalog_idx
ON public.volunteer_opportunities (
    created_at DESC,
    id
)
WHERE status = 'approved'
AND archived_at IS NULL;


CREATE INDEX IF NOT EXISTS volunteer_category_idx
ON public.volunteer_opportunities (
    category_id
);


CREATE INDEX IF NOT EXISTS volunteer_submitter_idx
ON public.volunteer_opportunities (
    submitted_by,
    created_at DESC
);


CREATE INDEX IF NOT EXISTS volunteer_created_at_idx
ON public.volunteer_opportunities (
    created_at DESC
);


-- ============================================
-- EXPERIENCE POSTS
-- ============================================

CREATE INDEX IF NOT EXISTS experience_status_created_idx
ON public.experience_posts (
    status,
    created_at DESC
);


CREATE INDEX IF NOT EXISTS experience_category_idx
ON public.experience_posts (
    category_id
);


CREATE INDEX IF NOT EXISTS experience_author_idx
ON public.experience_posts (
    author_id,
    created_at DESC
);


-- ============================================
-- BOOKMARKS
-- ============================================

CREATE INDEX IF NOT EXISTS bookmarks_opportunity_idx
ON public.bookmarks (
    opportunity_id
);


-- ============================================
-- MODERATION LOGS
-- ============================================

CREATE INDEX IF NOT EXISTS moderation_created_at_idx
ON public.moderation_logs (
    created_at DESC,
    id DESC
);

COMMIT;