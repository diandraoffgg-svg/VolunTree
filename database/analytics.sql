BEGIN;

CREATE OR REPLACE FUNCTION public.get_admin_dashboard_overview()
RETURNS jsonb

LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''

AS $function$

BEGIN

    IF auth.uid() IS NULL
        OR NOT public.is_admin()
    THEN
        RAISE EXCEPTION 'Access denied: admin only';
    END IF;

    RETURN jsonb_build_object(

        'users', (
            SELECT jsonb_build_object(
                'total', COUNT(*),
                'admins', COUNT(*) FILTER (
                    WHERE role = 'admin'
                ),
                'members', COUNT(*) FILTER (
                    WHERE role = 'user'
                )
            )
            FROM public.profiles
        ),

        'volunteers', (
            SELECT jsonb_build_object(
                'total', COUNT(*),
                'approved', COUNT(*) FILTER (
                    WHERE status = 'approved'
                ),
                'pending', COUNT(*) FILTER (
                    WHERE status = 'pending'
                ),
                'rejected', COUNT(*) FILTER (
                    WHERE status = 'rejected'
                ),
                'archived', COUNT(*) FILTER (
                    WHERE archived_at IS NOT NULL
                ),
                'active_approved', COUNT(*) FILTER (
                    WHERE status = 'approved'
                    AND archived_at IS NULL
                ),
                'pending_review', COUNT(*) FILTER (
                    WHERE status = 'pending'
                    AND archived_at IS NULL
                )
            )
            FROM public.volunteer_opportunities
        ),

        'experiences', (
            SELECT jsonb_build_object(
                'total', COUNT(*),
                'approved', COUNT(*) FILTER (
                    WHERE status = 'approved'
                ),
                'pending', COUNT(*) FILTER (
                    WHERE status = 'pending'
                ),
                'rejected', COUNT(*) FILTER (
                    WHERE status = 'rejected'
                )
            )
            FROM public.experience_posts
        ),

        'categories', (
            SELECT jsonb_build_object(
                'total', COUNT(*),
                'protected', COUNT(*) FILTER (
                    WHERE is_protected = true
                )
            )
            FROM public.volunteer_categories
        ),

        'bookmarks', (
            SELECT jsonb_build_object(
                'total', COUNT(*),
                'unique_users', COUNT(DISTINCT user_id),
                'bookmarked_opportunities',
                    COUNT(DISTINCT opportunity_id)
            )
            FROM public.bookmarks
        ),

        'moderation', (
            SELECT jsonb_build_object(
                'total_logs', COUNT(*),
                'approvals', COUNT(*) FILTER (
                    WHERE new_status = 'approved'
                ),
                'rejections', COUNT(*) FILTER (
                    WHERE new_status = 'rejected'
                )
            )
            FROM public.moderation_logs
        ),

        'activity', (
            SELECT jsonb_build_object(
                'total_logs', COUNT(*),
                'latest_activity', MAX(created_at)
            )
            FROM public.admin_activity_logs
        ),

        'generated_at', now()

    );

END;

$function$;

REVOKE ALL ON FUNCTION
    public.get_admin_dashboard_overview()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.get_admin_dashboard_overview()
TO authenticated;

COMMIT;
BEGIN;

CREATE OR REPLACE FUNCTION public.get_admin_volunteer_analytics()
RETURNS jsonb

LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''

AS $function$

BEGIN

    IF auth.uid() IS NULL
        OR NOT public.is_admin()
    THEN
        RAISE EXCEPTION 'Access denied: admin only';
    END IF;

    RETURN jsonb_build_object(

        'scope', (
            SELECT jsonb_build_object(
                'lokal', COUNT(*) FILTER (
                    WHERE scope = 'lokal'
                ),
                'global', COUNT(*) FILTER (
                    WHERE scope = 'global'
                ),
                'unknown', COUNT(*) FILTER (
                    WHERE scope IS NULL
                )
            )
            FROM public.volunteer_opportunities
            WHERE status = 'approved'
            AND archived_at IS NULL
        ),

        'participation_mode', (
            SELECT jsonb_build_object(
                'online', COUNT(*) FILTER (
                    WHERE participation_mode = 'online'
                ),
                'offline', COUNT(*) FILTER (
                    WHERE participation_mode = 'offline'
                ),
                'hybrid', COUNT(*) FILTER (
                    WHERE participation_mode = 'hybrid'
                ),
                'unknown', COUNT(*) FILTER (
                    WHERE participation_mode IS NULL
                )
            )
            FROM public.volunteer_opportunities
            WHERE status = 'approved'
            AND archived_at IS NULL
        ),

        'funding', (
            SELECT jsonb_build_object(
                'free', COUNT(*) FILTER (
                    WHERE funding_type = 'free'
                ),
                'fully_funded', COUNT(*) FILTER (
                    WHERE funding_type = 'fully_funded'
                ),
                'partially_funded', COUNT(*) FILTER (
                    WHERE funding_type = 'partially_funded'
                ),
                'unknown', COUNT(*) FILTER (
                    WHERE funding_type IS NULL
                )
            )
            FROM public.volunteer_opportunities
            WHERE status = 'approved'
            AND archived_at IS NULL
        ),

        'age', (
            SELECT jsonb_build_object(
                'teenager_friendly', COUNT(*) FILTER (
                    WHERE minimum_age <= 17
                    AND (
                        maximum_age IS NULL
                        OR maximum_age >= 13
                    )
                ),
                'adult_only', COUNT(*) FILTER (
                    WHERE minimum_age >= 18
                ),
                'other_age_groups', COUNT(*) FILTER (
                    WHERE minimum_age < 18
                    AND maximum_age < 13
                ),
                'unknown', COUNT(*) FILTER (
                    WHERE minimum_age IS NULL
                )
            )
            FROM public.volunteer_opportunities
            WHERE status = 'approved'
            AND archived_at IS NULL
        ),

        'source', (
            SELECT jsonb_build_object(
                'official', COUNT(*) FILTER (
                    WHERE source_type = 'admin'
                ),
                'user_submission', COUNT(*) FILTER (
                    WHERE source_type = 'user_submission'
                ),
                'demo', COUNT(*) FILTER (
                    WHERE source_type = 'demo'
                ),
                'other', COUNT(*) FILTER (
                    WHERE source_type IS NULL
                    OR source_type NOT IN (
                        'admin',
                        'user_submission',
                        'demo'
                    )
                )
            )
            FROM public.volunteer_opportunities
        ),

        'categories', (
            SELECT COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'category_id', vc.id,
                        'slug', vc.slug,
                        'name_en', vc.name_en,
                        'name_id', vc.name_id,
                        'total_volunteers', (
                            SELECT COUNT(*)
                            FROM public.volunteer_opportunities vo
                            WHERE vo.category_id = vc.id
                        ),
                        'active_volunteers', (
                            SELECT COUNT(*)
                            FROM public.volunteer_opportunities vo
                            WHERE vo.category_id = vc.id
                            AND vo.status = 'approved'
                            AND vo.archived_at IS NULL
                        ),
                        'total_experiences', (
                            SELECT COUNT(*)
                            FROM public.experience_posts ep
                            WHERE ep.category_id = vc.id
                        ),
                        'approved_experiences', (
                            SELECT COUNT(*)
                            FROM public.experience_posts ep
                            WHERE ep.category_id = vc.id
                            AND ep.status = 'approved'
                        )
                    )
                    ORDER BY vc.name_en, vc.id
                ),
                '[]'::jsonb
            )
            FROM public.volunteer_categories vc
        ),

        'uncategorized_volunteers', (
            SELECT COUNT(*)
            FROM public.volunteer_opportunities
            WHERE category_id IS NULL
        ),

        'generated_at', now()

    );

END;

$function$;

REVOKE ALL ON FUNCTION
    public.get_admin_volunteer_analytics()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.get_admin_volunteer_analytics()
TO authenticated;

COMMIT;
BEGIN;

CREATE OR REPLACE FUNCTION public.get_admin_community_analytics()
RETURNS jsonb

LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''

AS $function$

BEGIN

    IF auth.uid() IS NULL
        OR NOT public.is_admin()
    THEN
        RAISE EXCEPTION 'Access denied: admin only';
    END IF;

    RETURN (

        WITH community AS (

            SELECT
                p.id,

                EXISTS (
                    SELECT 1
                    FROM public.volunteer_opportunities vo
                    WHERE vo.submitted_by = p.id
                    AND vo.source_type = 'user_submission'
                ) AS has_volunteer_submission,

                EXISTS (
                    SELECT 1
                    FROM public.experience_posts ep
                    WHERE ep.author_id = p.id
                ) AS has_experience,

                EXISTS (
                    SELECT 1
                    FROM public.bookmarks b
                    WHERE b.user_id = p.id
                ) AS has_bookmark

            FROM public.profiles p

            WHERE p.role = 'user'

        ),

        metrics AS (

            SELECT

                COUNT(*) AS total_members,

                COUNT(*) FILTER (
                    WHERE has_volunteer_submission
                ) AS volunteer_contributors,

                COUNT(*) FILTER (
                    WHERE has_experience
                ) AS experience_contributors,

                COUNT(*) FILTER (
                    WHERE has_bookmark
                ) AS members_with_bookmarks,

                COUNT(*) FILTER (
                    WHERE has_volunteer_submission
                    OR has_experience
                ) AS content_contributors,

                COUNT(*) FILTER (
                    WHERE has_volunteer_submission
                    OR has_experience
                    OR has_bookmark
                ) AS participating_members,

                COUNT(*) FILTER (
                    WHERE NOT has_volunteer_submission
                    AND NOT has_experience
                    AND NOT has_bookmark
                ) AS non_participating_members

            FROM community

        )

        SELECT jsonb_build_object(

            'total_members', total_members,

            'volunteer_contributors',
                volunteer_contributors,

            'experience_contributors',
                experience_contributors,

            'members_with_bookmarks',
                members_with_bookmarks,

            'content_contributors',
                content_contributors,

            'participating_members',
                participating_members,

            'non_participating_members',
                non_participating_members,

            'participation_rate',
                COALESCE(
                    ROUND(
                        participating_members::numeric
                        * 100
                        / NULLIF(total_members, 0),
                        2
                    ),
                    0
                ),

            'experience_types', (
                SELECT jsonb_build_object(
                    'experience', COUNT(*) FILTER (
                        WHERE post_type = 'experience'
                    ),
                    'tips', COUNT(*) FILTER (
                        WHERE post_type = 'tips'
                    ),
                    'unknown', COUNT(*) FILTER (
                        WHERE post_type IS NULL
                    )
                )
                FROM public.experience_posts
            ),

            'generated_at', now()

        )

        FROM metrics

    );

END;

$function$;

REVOKE ALL ON FUNCTION
    public.get_admin_community_analytics()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.get_admin_community_analytics()
TO authenticated;

COMMIT;
BEGIN;

CREATE OR REPLACE FUNCTION public.get_admin_engagement_analytics()
RETURNS jsonb

LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''

AS $function$

BEGIN

    IF auth.uid() IS NULL
        OR NOT public.is_admin()
    THEN
        RAISE EXCEPTION 'Access denied: admin only';
    END IF;

    RETURN (

        WITH opportunity_stats AS (

            SELECT
                vo.id,
                vo.title,
                vo.scope,
                COUNT(b.id) AS total_bookmarks

            FROM public.volunteer_opportunities vo

            LEFT JOIN public.bookmarks b
                ON b.opportunity_id = vo.id

            WHERE vo.status = 'approved'
            AND vo.archived_at IS NULL

            GROUP BY vo.id, vo.title, vo.scope

        ),

        metrics AS (

            SELECT
                COUNT(*) AS active_opportunities,

                COUNT(*) FILTER (
                    WHERE total_bookmarks > 0
                ) AS bookmarked_opportunities,

                COUNT(*) FILTER (
                    WHERE total_bookmarks = 0
                ) AS unbookmarked_opportunities,

                COALESCE(
                    SUM(total_bookmarks),
                    0
                ) AS active_bookmarks

            FROM opportunity_stats

        )

        SELECT jsonb_build_object(

            'total_bookmarks', (
                SELECT COUNT(*)
                FROM public.bookmarks
            ),

            'unique_bookmark_users', (
                SELECT COUNT(DISTINCT user_id)
                FROM public.bookmarks
            ),

            'active_opportunities',
                active_opportunities,

            'bookmarked_opportunities',
                bookmarked_opportunities,

            'unbookmarked_opportunities',
                unbookmarked_opportunities,

            'active_bookmarks',
                active_bookmarks,

            'unavailable_bookmarks', (
                SELECT COUNT(*)
                FROM public.bookmarks
            ) - active_bookmarks,

            'bookmark_coverage_rate',
                COALESCE(
                    ROUND(
                        bookmarked_opportunities::numeric
                        * 100
                        / NULLIF(active_opportunities, 0),
                        2
                    ),
                    0
                ),

            'average_bookmarks_per_opportunity',
                COALESCE(
                    ROUND(
                        active_bookmarks::numeric
                        / NULLIF(active_opportunities, 0),
                        2
                    ),
                    0
                ),

            'top_bookmarked_opportunities', (

                SELECT COALESCE(
                    jsonb_agg(
                        jsonb_build_object(
                            'opportunity_id', ranked.id,
                            'title', ranked.title,
                            'scope', ranked.scope,
                            'total_bookmarks',
                                ranked.total_bookmarks
                        )
                        ORDER BY
                            ranked.total_bookmarks DESC,
                            ranked.title,
                            ranked.id
                    ),
                    '[]'::jsonb
                )

                FROM (

                    SELECT *
                    FROM opportunity_stats

                    WHERE total_bookmarks > 0

                    ORDER BY
                        total_bookmarks DESC,
                        title,
                        id

                    LIMIT 5

                ) ranked

            ),

            'generated_at', now()

        )

        FROM metrics

    );

END;

$function$;

REVOKE ALL ON FUNCTION
    public.get_admin_engagement_analytics()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.get_admin_engagement_analytics()
TO authenticated;

COMMIT;
BEGIN;

CREATE OR REPLACE FUNCTION public.get_admin_moderation_analytics()
RETURNS jsonb

LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''

AS $function$

BEGIN

    IF auth.uid() IS NULL
        OR NOT public.is_admin()
    THEN
        RAISE EXCEPTION 'Access denied: admin only';
    END IF;

    RETURN (

        WITH moderation_metrics AS (

            SELECT
                COUNT(*) AS total_reviews,

                COUNT(*) FILTER (
                    WHERE new_status = 'approved'
                ) AS approvals,

                COUNT(*) FILTER (
                    WHERE new_status = 'rejected'
                ) AS rejections,

                COUNT(*) FILTER (
                    WHERE target_type =
                        'volunteer_opportunity'
                ) AS volunteer_reviews,

                COUNT(*) FILTER (
                    WHERE target_type =
                        'experience_post'
                ) AS experience_reviews,

                MAX(created_at) AS latest_review

            FROM public.moderation_logs

        ),

        review_times AS (

            SELECT
                'volunteer' AS content_type,

                EXTRACT(
                    EPOCH FROM (reviewed_at - created_at)
                ) / 3600 AS review_hours

            FROM public.volunteer_opportunities

            WHERE source_type = 'user_submission'
            AND status IN ('approved', 'rejected')
            AND reviewed_at IS NOT NULL
            AND created_at IS NOT NULL
            AND reviewed_at >= created_at

            UNION ALL

            SELECT
                'experience',

                EXTRACT(
                    EPOCH FROM (reviewed_at - created_at)
                ) / 3600

            FROM public.experience_posts

            WHERE status IN ('approved', 'rejected')
            AND reviewed_at IS NOT NULL
            AND created_at IS NOT NULL
            AND reviewed_at >= created_at

        )

        SELECT jsonb_build_object(

            'total_reviews', total_reviews,

            'approvals', approvals,

            'rejections', rejections,

            'volunteer_reviews', volunteer_reviews,

            'experience_reviews', experience_reviews,

            'approval_rate',
                COALESCE(
                    ROUND(
                        approvals::numeric * 100
                        / NULLIF(approvals + rejections, 0),
                        2
                    ),
                    0
                ),

            'rejection_rate',
                COALESCE(
                    ROUND(
                        rejections::numeric * 100
                        / NULLIF(approvals + rejections, 0),
                        2
                    ),
                    0
                ),

            'pending_volunteers', (
                SELECT COUNT(*)
                FROM public.volunteer_opportunities
                WHERE status = 'pending'
                AND archived_at IS NULL
            ),

            'pending_experiences', (
                SELECT COUNT(*)
                FROM public.experience_posts
                WHERE status = 'pending'
            ),

            'review_duration', (

                SELECT jsonb_build_object(

                    'sample_size', COUNT(*),

                    'average_hours',
                        ROUND(AVG(review_hours)::numeric, 2),

                    'fastest_hours',
                        ROUND(MIN(review_hours)::numeric, 2),

                    'slowest_hours',
                        ROUND(MAX(review_hours)::numeric, 2),

                    'average_volunteer_hours',
                        ROUND(
                            AVG(review_hours) FILTER (
                                WHERE content_type = 'volunteer'
                            )::numeric,
                            2
                        ),

                    'average_experience_hours',
                        ROUND(
                            AVG(review_hours) FILTER (
                                WHERE content_type = 'experience'
                            )::numeric,
                            2
                        )

                )

                FROM review_times

            ),

            'latest_review', latest_review,

            'generated_at', now()

        )

        FROM moderation_metrics

    );

END;

$function$;

REVOKE ALL ON FUNCTION
    public.get_admin_moderation_analytics()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.get_admin_moderation_analytics()
TO authenticated;

COMMIT;
BEGIN;

CREATE OR REPLACE FUNCTION public.get_admin_time_series(
    p_days integer DEFAULT 30
)
RETURNS jsonb

LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''

AS $function$

DECLARE

    v_today date;
    v_start_date date;
    v_start_at timestamptz;
    v_end_at timestamptz;

BEGIN

    IF auth.uid() IS NULL
        OR NOT public.is_admin()
    THEN
        RAISE EXCEPTION 'Access denied: admin only';
    END IF;

    IF p_days IS NULL
        OR p_days < 1
        OR p_days > 365
    THEN
        RAISE EXCEPTION 'Invalid date range';
    END IF;

    v_today :=
        (now() AT TIME ZONE 'Asia/Jakarta')::date;

    v_start_date :=
        v_today - (p_days - 1);

    v_start_at :=
        v_start_date::timestamp
        AT TIME ZONE 'Asia/Jakarta';

    v_end_at :=
        (v_today + 1)::timestamp
        AT TIME ZONE 'Asia/Jakarta';

    RETURN (

        WITH calendar AS (

            SELECT
                v_start_date + series.day_offset AS day

            FROM generate_series(
                0,
                p_days - 1
            ) AS series(day_offset)

        ),

        user_counts AS (

            SELECT
                (created_at AT TIME ZONE
                    'Asia/Jakarta')::date AS day,

                COUNT(*) AS total

            FROM public.profiles

            WHERE created_at >= v_start_at
            AND created_at < v_end_at

            GROUP BY 1

        ),

        volunteer_counts AS (

            SELECT
                (created_at AT TIME ZONE
                    'Asia/Jakarta')::date AS day,

                COUNT(*) AS total

            FROM public.volunteer_opportunities

            WHERE created_at >= v_start_at
            AND created_at < v_end_at

            GROUP BY 1

        ),

        experience_counts AS (

            SELECT
                (created_at AT TIME ZONE
                    'Asia/Jakarta')::date AS day,

                COUNT(*) AS total

            FROM public.experience_posts

            WHERE created_at >= v_start_at
            AND created_at < v_end_at

            GROUP BY 1

        ),

        bookmark_counts AS (

            SELECT
                (created_at AT TIME ZONE
                    'Asia/Jakarta')::date AS day,

                COUNT(*) AS total

            FROM public.bookmarks

            WHERE created_at >= v_start_at
            AND created_at < v_end_at

            GROUP BY 1

        ),

        moderation_counts AS (

            SELECT
                (created_at AT TIME ZONE
                    'Asia/Jakarta')::date AS day,

                COUNT(*) AS total

            FROM public.moderation_logs

            WHERE created_at >= v_start_at
            AND created_at < v_end_at

            GROUP BY 1

        ),

        activity_counts AS (

            SELECT
                (created_at AT TIME ZONE
                    'Asia/Jakarta')::date AS day,

                COUNT(*) AS total

            FROM public.admin_activity_logs

            WHERE created_at >= v_start_at
            AND created_at < v_end_at

            GROUP BY 1

        ),

        daily_metrics AS (

            SELECT
                c.day,

                COALESCE(u.total, 0) AS new_users,

                COALESCE(v.total, 0) AS new_volunteers,

                COALESCE(e.total, 0) AS new_experiences,

                COALESCE(b.total, 0) AS new_bookmarks,

                COALESCE(m.total, 0) AS moderation_reviews,

                COALESCE(a.total, 0) AS admin_activities

            FROM calendar c

            LEFT JOIN user_counts u
                ON u.day = c.day

            LEFT JOIN volunteer_counts v
                ON v.day = c.day

            LEFT JOIN experience_counts e
                ON e.day = c.day

            LEFT JOIN bookmark_counts b
                ON b.day = c.day

            LEFT JOIN moderation_counts m
                ON m.day = c.day

            LEFT JOIN activity_counts a
                ON a.day = c.day

        )

        SELECT jsonb_build_object(

            'days', p_days,

            'timezone', 'Asia/Jakarta',

            'start_date', v_start_date,

            'end_date', v_today,

            'totals', jsonb_build_object(

                'new_users', SUM(new_users),

                'new_volunteers', SUM(new_volunteers),

                'new_experiences', SUM(new_experiences),

                'new_bookmarks', SUM(new_bookmarks),

                'moderation_reviews',
                    SUM(moderation_reviews),

                'admin_activities',
                    SUM(admin_activities)

            ),

            'series', jsonb_agg(

                jsonb_build_object(

                    'date', day,

                    'new_users', new_users,

                    'new_volunteers', new_volunteers,

                    'new_experiences', new_experiences,

                    'new_bookmarks', new_bookmarks,

                    'moderation_reviews',
                        moderation_reviews,

                    'admin_activities',
                        admin_activities

                )

                ORDER BY day

            ),

            'generated_at', now()

        )

        FROM daily_metrics

    );

END;

$function$;

REVOKE ALL ON FUNCTION
    public.get_admin_time_series(integer)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.get_admin_time_series(integer)
TO authenticated;

COMMIT;
BEGIN;

CREATE OR REPLACE FUNCTION
    public.get_admin_database_health()

RETURNS jsonb

LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''

AS $function$

BEGIN

    IF auth.uid() IS NULL
        OR NOT public.is_admin()
    THEN
        RAISE EXCEPTION 'Access denied: admin only';
    END IF;

    RETURN (

        WITH expected_tables AS (

            SELECT unnest(
                ARRAY[
                    'profiles',
                    'volunteer_categories',
                    'volunteer_opportunities',
                    'experience_posts',
                    'bookmarks',
                    'moderation_logs',
                    'admin_activity_logs'
                ]::text[]
            ) AS table_name

        ),

        application_tables AS (

            SELECT
                c.oid,
                c.relname AS table_name,
                c.relrowsecurity AS rls_enabled

            FROM pg_catalog.pg_class c

            JOIN pg_catalog.pg_namespace n
                ON n.oid = c.relnamespace

            WHERE n.nspname = 'public'

            AND c.relkind = 'r'

            AND c.relname::text IN (
                SELECT table_name
                FROM expected_tables
            )

        ),

        table_metrics AS (

            SELECT

                t.table_name,

                t.rls_enabled,

                (
                    SELECT COUNT(*)

                    FROM pg_catalog.pg_policy p

                    WHERE p.polrelid = t.oid

                ) AS total_policies,

                (
                    SELECT COUNT(*)

                    FROM pg_catalog.pg_constraint c

                    WHERE c.conrelid = t.oid

                    AND c.contype IN (
                        'p', 'f', 'u', 'c', 'x'
                    )

                ) AS total_constraints,

                (
                    SELECT COUNT(*)

                    FROM pg_catalog.pg_constraint c

                    WHERE c.conrelid = t.oid

                    AND NOT c.convalidated

                ) AS unvalidated_constraints,

                (
                    SELECT COUNT(*)

                    FROM pg_catalog.pg_index i

                    WHERE i.indrelid = t.oid

                ) AS total_indexes,

                (
                    SELECT COUNT(*)

                    FROM pg_catalog.pg_index i

                    WHERE i.indrelid = t.oid

                    AND NOT i.indisvalid

                ) AS invalid_indexes,

                pg_catalog.pg_total_relation_size(
                    t.oid
                ) AS total_size_bytes

            FROM application_tables t

        ),

        health_metrics AS (

            SELECT

                COUNT(*) AS total_tables,

                COUNT(*) FILTER (
                    WHERE rls_enabled
                ) AS rls_enabled_tables,

                COALESCE(
                    SUM(total_policies), 0
                ) AS total_policies,

                COALESCE(
                    SUM(total_constraints), 0
                ) AS total_constraints,

                COALESCE(
                    SUM(unvalidated_constraints), 0
                ) AS unvalidated_constraints,

                COALESCE(
                    SUM(total_indexes), 0
                ) AS total_indexes,

                COALESCE(
                    SUM(invalid_indexes), 0
                ) AS invalid_indexes,

                COALESCE(
                    SUM(total_size_bytes), 0
                ) AS application_size_bytes

            FROM table_metrics

        )

        SELECT jsonb_build_object(

            'architecture', jsonb_build_object(

                'expected_tables', 7,

                'total_tables', total_tables,

                'total_columns', (

                    SELECT COUNT(*)

                    FROM pg_catalog.pg_attribute a

                    JOIN application_tables t
                        ON t.oid = a.attrelid

                    WHERE a.attnum > 0

                    AND NOT a.attisdropped

                ),

                'total_functions', (

                    SELECT COUNT(*)

                    FROM pg_catalog.pg_proc p

                    JOIN pg_catalog.pg_namespace n
                        ON n.oid = p.pronamespace

                    WHERE n.nspname = 'public'

                    AND p.prokind = 'f'

                ),

                'total_constraints',
                    total_constraints,

                'total_policies',
                    total_policies,

                'total_indexes',
                    total_indexes,

                'active_application_triggers', (

                    SELECT COUNT(*)

                    FROM pg_catalog.pg_trigger tr

                    JOIN pg_catalog.pg_proc p
                        ON p.oid = tr.tgfoid

                    JOIN pg_catalog.pg_namespace n
                        ON n.oid = p.pronamespace

                    WHERE n.nspname = 'public'

                    AND NOT tr.tgisinternal

                    AND tr.tgenabled IN ('O', 'A')

                )

            ),

            'security', jsonb_build_object(

                'rls_enabled_tables',
                    rls_enabled_tables,

                'rls_disabled_tables',
                    total_tables - rls_enabled_tables,

                'rls_coverage_rate',

                    COALESCE(
                        ROUND(
                            rls_enabled_tables::numeric
                            * 100
                            / NULLIF(total_tables, 0),
                            2
                        ),
                        0
                    ),

                'unvalidated_constraints',
                    unvalidated_constraints,

                'invalid_indexes',
                    invalid_indexes

            ),

            'storage', jsonb_build_object(

                'application_size_bytes',
                    application_size_bytes,

                'application_size',

                    pg_catalog.pg_size_pretty(
                        application_size_bytes::bigint
                    ),

                'database_size_bytes',

                    pg_catalog.pg_database_size(
                        pg_catalog.current_database()
                    ),

                'database_size',

                    pg_catalog.pg_size_pretty(
                        pg_catalog.pg_database_size(
                            pg_catalog.current_database()
                        )
                    )

            ),

            'tables', (

                SELECT COALESCE(

                    jsonb_agg(

                        jsonb_build_object(

                            'table_name',
                                tm.table_name,

                            'rls_enabled',
                                tm.rls_enabled,

                            'total_policies',
                                tm.total_policies,

                            'total_constraints',
                                tm.total_constraints,

                            'unvalidated_constraints',
                                tm.unvalidated_constraints,

                            'total_indexes',
                                tm.total_indexes,

                            'invalid_indexes',
                                tm.invalid_indexes,

                            'total_size_bytes',
                                tm.total_size_bytes,

                            'total_size',

                                pg_catalog.pg_size_pretty(
                                    tm.total_size_bytes
                                )

                        )

                        ORDER BY tm.table_name

                    ),

                    '[]'::jsonb

                )

                FROM table_metrics tm

            ),

            'checks', jsonb_build_object(

                'all_tables_present',
                    total_tables = 7,

                'all_tables_rls_enabled',
                    total_tables = 7
                    AND rls_enabled_tables = 7,

                'all_constraints_validated',
                    unvalidated_constraints = 0,

                'all_indexes_valid',
                    invalid_indexes = 0,

                'structural_checks_passed',
                    total_tables = 7
                    AND rls_enabled_tables = 7
                    AND unvalidated_constraints = 0
                    AND invalid_indexes = 0

            ),

            'generated_at', now()

        )

        FROM health_metrics

    );

END;

$function$;

REVOKE ALL ON FUNCTION
    public.get_admin_database_health()

FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.get_admin_database_health()

TO authenticated;

COMMIT;