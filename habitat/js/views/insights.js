import {
    renderQuizAnalytics
} from "../components/quiz-analytics.js";

import {
    getDashboardOverview,
    getVolunteerAnalytics,
    getCommunityAnalytics,
    getEngagementAnalytics,
    getModerationAnalytics,
    getTimeSeries
} from "../analytics.js";

import {
    createChartCard,
    createMetricCard,
    createBarChart,
    createDistributionChart,
    createDonutChart,
    createProgressIndicator,
    createLineChart
} from "../components/charts.js";

import {
    createElement,
    createButton,
    showLoading,
    showError,
    refreshIcons
} from "../utils/dom.js";

import {
    formatNumber,
    formatDateTime,
    formatLabel
} from "../utils/formatters.js";



/* ==========================================
   HELPERS
   ========================================== */

function percent(value) {
    if (value == null) return "—";

    const result = Number(value);

    return Number.isFinite(result)
        ? `${result.toFixed(1)}%`
        : "—";
}

function hours(value) {
    if (value == null) return "—";

    const result = Number(value);

    return Number.isFinite(result)
        ? `${result.toFixed(1)} hrs`
        : "—";
}

function createSectionTitle(title, description) {
    const section = createElement(
        "header",
        "analytics-section-heading"
    );

    section.append(
        createElement("h2", "", title),

        createElement(
            "p",
            "analytics-description",
            description
        )
    );

    return section;
}

function createDistributionCard(
    title,
    description,
    data
) {
    const { card, body } = createChartCard(
        title,
        description
    );

    body.append(
        createDistributionChart(data)
    );

    return card;
}

/* ==========================================
   OVERVIEW METRICS
   ========================================== */

function createOverview(overview) {
    const grid = createElement(
        "section",
        "analytics-metrics"
    );

    const metrics = [
        {
            label: "Community members",
            value: overview.users?.members,
            description: "Registered member accounts"
        },
        {
            label: "Active opportunities",
            value: overview.volunteers?.active_approved,
            description: "Approved and not archived"
        },
        {
            label: "Approved experiences",
            value: overview.experiences?.approved,
            description: "Published community stories"
        },
        {
            label: "Total bookmarks",
            value: overview.bookmarks?.total,
            description: "Currently saved opportunities"
        }
    ];

    metrics.forEach(metric => {
        grid.append(
            createMetricCard({
                ...metric,
                value: formatNumber(metric.value)
            })
        );
    });

    return grid;
}

/* ==========================================
   ACTIVITY TRENDS
   ========================================== */

function createTrends(timeSeries) {
    const { card, body } = createChartCard(
        "Activity over time",
        `${timeSeries.start_date ?? "—"} to ${timeSeries.end_date ?? "—"} · Asia/Jakarta`
    );

    const series = [
        {
            key: "new_users",
            label: "New users"
        },
        {
            key: "new_volunteers",
            label: "Opportunities"
        },
        {
            key: "new_experiences",
            label: "Experiences"
        },
        {
            key: "new_bookmarks",
            label: "Bookmarks"
        },
        {
            key: "moderation_reviews",
            label: "Reviews"
        },
        {
            key: "admin_activities",
            label: "Admin actions"
        }
    ];

    body.append(
        createLineChart(
            timeSeries.series ?? [],
            series
        ),

        createElement(
            "p",
            "analytics-note",
            "Trends are calculated from currently retained database records. Deleted records may no longer appear in historical totals."
        )
    );

    return card;
}

/* ==========================================
   VOLUNTEER ANALYTICS
   ========================================== */

function createVolunteerSection(data) {
    const section = createElement(
        "section",
        "analytics-section"
    );

    section.append(
        createSectionTitle(
            "Volunteer ecosystem",
            "Understand the opportunities available to your community."
        )
    );

    const grid = createElement(
        "section",
        "analytics-grid"
    );

    grid.append(
        createDistributionCard(
            "Opportunity scope",
            "Local and global active opportunities.",
            data.scope
        ),

        createDistributionCard(
            "Participation mode",
            "Online, offline and hybrid opportunities.",
            data.participation_mode
        ),

        createDistributionCard(
            "Funding distribution",
            "Financial accessibility of opportunities.",
            data.funding
        ),

        createDistributionCard(
            "Age accessibility",
            "Teenager-friendly and adult opportunities.",
            data.age
        ),

        createDistributionCard(
            "Content sources",
            "Origin of all opportunity records.",
            data.source
        )
    );

    const categories = createChartCard(
        "Category distribution",
        "Active approved opportunities by category."
    );

    const categoryItems = (
        data.categories ?? []
    ).map(category => ({
        label:
            category.name_en ||
            category.slug ||
            "Unknown category",

        value: category.active_volunteers
    }));

    categories.body.append(
        createBarChart(categoryItems)
    );

    grid.append(categories.card);
    section.append(grid);

    return section;
}

/* ==========================================
   COMMUNITY ANALYTICS
   ========================================== */

function createCommunitySection(data) {
    const section = createElement(
        "section",
        "analytics-section"
    );

    section.append(
        createSectionTitle(
            "Community participation",
            "Explore how members contribute to VolunTree."
        )
    );

    const grid = createElement(
        "section",
        "analytics-grid"
    );

    const participation = createChartCard(
        "Community participation rate",
        "Members who have submitted content or saved opportunities."
    );

    participation.body.append(
        createDonutChart([
            {
                label: "Participating members",
                value: data.participating_members
            },
            {
                label: "Non-participating members",
                value: data.non_participating_members
            }
        ]),

        createProgressIndicator(
            data.participation_rate,
            "Participation rate"
        )
    );

    const contributions = createChartCard(
        "Member contributions",
        "A member may belong to multiple contribution groups."
    );

    contributions.body.append(
        createBarChart([
            {
                label: "Volunteer contributors",
                value: data.volunteer_contributors
            },
            {
                label: "Experience contributors",
                value: data.experience_contributors
            },
            {
                label: "Members with bookmarks",
                value: data.members_with_bookmarks
            },
            {
                label: "Unique content contributors",
                value: data.content_contributors
            }
        ])
    );

    grid.append(
        participation.card,
        contributions.card,

        createDistributionCard(
            "Experience content types",
            "Community experiences and practical tips.",
            data.experience_types
        )
    );

    section.append(grid);

    return section;
}

/* ==========================================
   ENGAGEMENT ANALYTICS
   ========================================== */

function createEngagementSection(data) {
    const section = createElement(
        "section",
        "analytics-section"
    );

    section.append(
        createSectionTitle(
            "Opportunity engagement",
            "Understand how users discover and save opportunities."
        )
    );

    const metrics = createElement(
        "section",
        "analytics-metrics"
    );

    [
        {
            label: "Active bookmarks",
            value: formatNumber(data.active_bookmarks),
            description: "Bookmarks on active opportunities"
        },
        {
            label: "Unique bookmark users",
            value: formatNumber(data.unique_bookmark_users),
            description: "Users with saved opportunities"
        },
        {
            label: "Bookmark coverage",
            value: percent(data.bookmark_coverage_rate),
            description: "Active opportunities with bookmarks"
        },
        {
            label: "Unavailable bookmarks",
            value: formatNumber(data.unavailable_bookmarks),
            description: "Saved opportunities no longer active"
        }
    ].forEach(metric => {
        metrics.append(
            createMetricCard(metric)
        );
    });

    const grid = createElement(
        "section",
        "analytics-grid"
    );

    const coverage = createChartCard(
        "Bookmark coverage",
        "Distribution across active opportunities."
    );

    coverage.body.append(
        createDonutChart([
            {
                label: "Bookmarked",
                value: data.bookmarked_opportunities
            },
            {
                label: "Not bookmarked",
                value: data.unbookmarked_opportunities
            }
        ])
    );

    const popular = createChartCard(
        "Most bookmarked opportunities",
        "Top active opportunities by saved count."
    );

    const top = data.top_opportunities ??
        data.top_bookmarked_opportunities ??
        data.top_bookmarked ??
        [];

    popular.body.append(
        createBarChart(
            Array.isArray(top)
                ? top.map(item => ({
                    label: item.title,
                    value:
                        item.total_bookmarks ??
                        item.bookmark_count ??
                        item.count
                }))
                : []
        )
    );

    grid.append(
        coverage.card,
        popular.card
    );

    section.append(metrics, grid);

    return section;
}

/* ==========================================
   MODERATION ANALYTICS
   ========================================== */

function createModerationSection(data) {
    const section = createElement(
        "section",
        "analytics-section"
    );

    section.append(
        createSectionTitle(
            "Moderation performance",
            "Monitor review decisions and pending contributions."
        )
    );

    const metrics = createElement(
        "section",
        "analytics-metrics"
    );

    const duration =
        data.review_duration ?? {};

    const average =
        duration.average_hours ??
        duration.avg_hours ??
        duration.average ??
        data.average_review_hours;

    [
        {
            label: "Total reviews",
            value: formatNumber(data.total_reviews),
            description: "Recorded moderation decisions"
        },
        {
            label: "Approval rate",
            value: percent(data.approval_rate),
            description: "Share of approved decisions"
        },
        {
            label: "Pending reviews",
            value: formatNumber(
                Number(data.pending_volunteers ?? 0) +
                Number(data.pending_experiences ?? 0)
            ),
            description: "Contributions awaiting review"
        },
        {
            label: "Average review time",
            value: hours(average),
            description: "Based on eligible reviewed records"
        }
    ].forEach(metric => {
        metrics.append(
            createMetricCard(metric)
        );
    });

    const grid = createElement(
        "section",
        "analytics-grid"
    );

    const decisions = createChartCard(
        "Review decisions",
        "Approved and rejected moderation records."
    );

    decisions.body.append(
        createDonutChart([
            {
                label: "Approved",
                value: data.approvals
            },
            {
                label: "Rejected",
                value: data.rejections
            }
        ])
    );

    const queue = createChartCard(
        "Pending review queue",
        "Current contributions requiring attention."
    );

    queue.body.append(
        createBarChart([
            {
                label: "Volunteer opportunities",
                value: data.pending_volunteers
            },
            {
                label: "Experience posts",
                value: data.pending_experiences
            }
        ])
    );

    grid.append(decisions.card, queue.card);
    section.append(metrics, grid);

    return section;
}

/* ==========================================
   MAIN INSIGHTS VIEW
   ========================================== */

export async function renderInsights(container) {
    const header = createElement(
        "header",
        "page-header dashboard-header"
    );

    const heading = createElement("section");

    heading.append(
        createElement(
            "p",
            "breadcrumb",
            "Habitat / Insights"
        ),

        createElement(
            "h1",
            "page-title",
            "Understand your impact."
        ),

        createElement(
            "p",
            "page-description",
            "Turn community data into meaningful insights."
        )
    );

    const actions = createElement(
        "section",
        "analytics-header-actions"
    );

    const refreshButton = createButton(
        "Refresh",
        "btn btn-outline",
        "refresh-cw"
    );

    actions.append(refreshButton);
    header.append(heading, actions);

    const content = createElement(
        "section",
        "analytics-content"
    );

    container.replaceChildren(header, content);

    let days = 30;
    let requestId = 0;
    let trendRequestId = 0;
    let trendContainer = null;

    /* ======================================
       LOAD SELECTED DATE RANGE
       ====================================== */

    async function loadTrends() {
        const target = trendContainer;

        if (!target?.isConnected) return;

        const current = ++trendRequestId;

        showLoading(
            target,
            "Loading activity trends..."
        );

        try {
            const data = await getTimeSeries(days);

            if (
                !target.isConnected ||
                current !== trendRequestId
            ) {
                return;
            }

            target.replaceChildren(
                createTrends(data)
            );

        } catch (error) {
            console.error(error);

            if (
                !target.isConnected ||
                current !== trendRequestId
            ) {
                return;
            }

            showError(
                target,
                error.message ||
                    "Unable to load activity trends.",
                loadTrends
            );
        }
    }

    /* ======================================
       LOAD ALL INSIGHTS
       ====================================== */

    async function loadInsights() {
        if (!content.isConnected) return;

        const current = ++requestId;

        trendRequestId++;

        refreshButton.disabled = true;

        showLoading(
            content,
            "Gathering ecosystem insights..."
        );

        try {
            const [
                overview,
                volunteers,
                community,
                engagement,
                moderation,
                timeSeries
            ] = await Promise.all([
                getDashboardOverview(),
                getVolunteerAnalytics(),
                getCommunityAnalytics(),
                getEngagementAnalytics(),
                getModerationAnalytics(),
                getTimeSeries(days)
            ]);

            if (
                !content.isConnected ||
                current !== requestId
            ) {
                return;
            }

            const trendHeader = createElement(
                "section",
                "analytics-section-toolbar"
            );

            trendHeader.append(
                createSectionTitle(
                    "Growth and activity",
                    "Daily activity within the selected date range."
                )
            );

            const rangeSelect =
                document.createElement("select");

            rangeSelect.className =
                "collection-input";

            rangeSelect.setAttribute(
                "aria-label",
                "Activity date range"
            );

            [7, 30, 90, 180, 365]
                .forEach(value => {
                    const option =
                        document.createElement("option");

                    option.value = String(value);

                    option.textContent =
                        `Last ${value} days`;

                    rangeSelect.append(option);
                });

            rangeSelect.value = String(days);

            rangeSelect.addEventListener(
                "change",
                () => {
                    days = Number(rangeSelect.value);
                    loadTrends();
                }
            );

            trendHeader.append(rangeSelect);

            trendContainer = createElement(
                "section",
                "analytics-trend-container"
            );

            trendContainer.append(
                createTrends(timeSeries)
            );

            const trendSection = createElement(
                "section",
                "analytics-section"
            );

            trendSection.append(
                trendHeader,
                trendContainer
            );

           const quizContainer = document.createElement("div");

            quizContainer.id = "quiz-analytics";

                content.replaceChildren(
                    createOverview(overview),
                    trendSection,
                    createVolunteerSection(volunteers),
                    createCommunitySection(community),
                    createEngagementSection(engagement),
                    createModerationSection(moderation),
                    quizContainer,

                    createElement(
                        "p",
                        "analytics-updated",
                        `Last updated: ${formatDateTime(
                            new Date().toISOString()
                        )}`
                    )
                );

                refreshIcons();

            await renderQuizAnalytics(quizContainer);

        } catch (error) {
            console.error(error);

            if (
                !content.isConnected ||
                current !== requestId
            ) {
                return;
            }

            showError(
                content,
                error.message ||
                    "Unable to load analytics.",
                loadInsights
            );

        } finally {
            if (
                content.isConnected &&
                current === requestId
            ) {
                refreshButton.disabled = false;
            }
        }
    }

    refreshButton.addEventListener(
        "click",
        loadInsights
    );

    refreshIcons();

    await loadInsights();
}