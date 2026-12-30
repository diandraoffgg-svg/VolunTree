import { isID53 as isID531 } from "../habitat-id53.js";
import { ui53 } from "../habitat-id53.js";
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
            description: ui53("Registered member accounts")
        },
        {
            label: "Active opportunities",
            value: overview.volunteers?.active_approved,
            description: ui53("Approved and not archived")
        },
        {
            label: ui53("Approved experiences"),
            value: overview.experiences?.approved,
            description: ui53("Published community stories")
        },
        {
            label: ui53("Total bookmarks"),
            value: overview.bookmarks?.total,
            description: ui53("Currently saved opportunities")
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
        ui53("Activity over time"),
        `${timeSeries.start_date ?? "—"} to ${timeSeries.end_date ?? "—"} · Asia/Jakarta`
    );

    const series = [
        {
            key: "new_users",
            label: ui53("New users")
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
            label: ui53("Reviews")
        },
        {
            key: "admin_activities",
            label: ui53("Admin actions")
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
            ui53("Trends are calculated from currently retained database records. Deleted records may no longer appear in historical totals.")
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
            ui53("Volunteer ecosystem"),
            ui53("Understand the opportunities available to your community.")
        )
    );

    const grid = createElement(
        "section",
        "analytics-grid"
    );

    grid.append(
        createDistributionCard(
            ui53("Opportunity scope"),
            ui53("Local and global active opportunities."),
            data.scope
        ),

        createDistributionCard(
            ui53("Participation mode"),
            ui53("Online, offline and hybrid opportunities."),
            data.participation_mode
        ),

        createDistributionCard(
            ui53("Funding distribution"),
            ui53("Financial accessibility of opportunities."),
            data.funding
        ),

        createDistributionCard(
            ui53("Age accessibility"),
            ui53("Teenager-friendly and adult opportunities."),
            data.age
        ),

        createDistributionCard(
            ui53("Content sources"),
            ui53("Origin of all opportunity records."),
            data.source
        )
    );

    const categories = createChartCard(
        ui53("Category distribution"),
        ui53("Active approved opportunities by category.")
    );

    const categoryItems = (
        data.categories ?? []
    ).map(category => ({
        label:
            category.name_en ||
            category.slug ||
            ui53("Unknown category"),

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
            ui53("Community participation"),
            ui53("Explore how members contribute to VolunTree.")
        )
    );

    const grid = createElement(
        "section",
        "analytics-grid"
    );

    const participation = createChartCard(
        ui53("Community participation rate"),
        ui53("Members who have submitted content or saved opportunities.")
    );

    participation.body.append(
        createDonutChart([
            {
                label: ui53("Participating members"),
                value: data.participating_members
            },
            {
                label: ui53("Non-participating members"),
                value: data.non_participating_members
            }
        ]),

        createProgressIndicator(
            data.participation_rate,
            ui53("Participation rate")
        )
    );

    const contributions = createChartCard(
        ui53("Member contributions"),
        ui53("A member may belong to multiple contribution groups.")
    );

    contributions.body.append(
        createBarChart([
            {
                label: ui53("Volunteer contributors"),
                value: data.volunteer_contributors
            },
            {
                label: ui53("Experience contributors"),
                value: data.experience_contributors
            },
            {
                label: ui53("Members with bookmarks"),
                value: data.members_with_bookmarks
            },
            {
                label: ui53("Unique content contributors"),
                value: data.content_contributors
            }
        ])
    );

    grid.append(
        participation.card,
        contributions.card,

        createDistributionCard(
            ui53("Experience content types"),
            ui53("Community experiences and practical tips."),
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
            ui53("Opportunity engagement"),
            ui53("Understand how users discover and save opportunities.")
        )
    );

    const metrics = createElement(
        "section",
        "analytics-metrics"
    );

    [
        {
            label: ui53("Active bookmarks"),
            value: formatNumber(data.active_bookmarks),
            description: ui53("Bookmarks on active opportunities")
        },
        {
            label: ui53("Unique bookmark users"),
            value: formatNumber(data.unique_bookmark_users),
            description: ui53("Users with saved opportunities")
        },
        {
            label: ui53("Bookmark coverage"),
            value: percent(data.bookmark_coverage_rate),
            description: ui53("Active opportunities with bookmarks")
        },
        {
            label: ui53("Unavailable bookmarks"),
            value: formatNumber(data.unavailable_bookmarks),
            description: ui53("Saved opportunities no longer active")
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
        ui53("Bookmark coverage"),
        ui53("Distribution across active opportunities.")
    );

    coverage.body.append(
        createDonutChart([
            {
                label: ui53("Bookmarked"),
                value: data.bookmarked_opportunities
            },
            {
                label: ui53("Not bookmarked"),
                value: data.unbookmarked_opportunities
            }
        ])
    );

    const popular = createChartCard(
        ui53("Most bookmarked opportunities"),
        ui53("Top active opportunities by saved count.")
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
            ui53("Moderation performance"),
            ui53("Monitor review decisions and pending contributions.")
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
            label: ui53("Total reviews"),
            value: formatNumber(data.total_reviews),
            description: ui53("Recorded moderation decisions")
        },
        {
            label: ui53("Approval rate"),
            value: percent(data.approval_rate),
            description: ui53("Share of approved decisions")
        },
        {
            label: ui53("Pending reviews"),
            value: formatNumber(
                Number(data.pending_volunteers ?? 0) +
                Number(data.pending_experiences ?? 0)
            ),
            description: ui53("Contributions awaiting review")
        },
        {
            label: ui53("Average review time"),
            value: hours(average),
            description: ui53("Based on eligible reviewed records")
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
        ui53("Review decisions"),
        ui53("Approved and rejected moderation records.")
    );

    decisions.body.append(
        createDonutChart([
            {
                label: ui53("Approved"),
                value: data.approvals
            },
            {
                label: ui53("Rejected"),
                value: data.rejections
            }
        ])
    );

    const queue = createChartCard(
        ui53("Pending review queue"),
        ui53("Current contributions requiring attention.")
    );

    queue.body.append(
        createBarChart([
            {
                label: ui53("Volunteer opportunities"),
                value: data.pending_volunteers
            },
            {
                label: ui53("Experience posts"),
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
            ui53("Habitat / Insights")
        ),

        createElement(
            "h1",
            "page-title",
            ui53("Understand your impact.")
        ),

        createElement(
            "p",
            "page-description",
            ui53("Turn community data into meaningful insights.")
        )
    );

    const actions = createElement(
        "section",
        "analytics-header-actions"
    );

    const refreshButton = createButton(
        ui53("Refresh"),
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
            ui53("Loading activity trends...")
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
                    ui53("Unable to load activity trends."),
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
            ui53("Gathering ecosystem insights...")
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
                    ui53("Growth and activity"),
                    ui53("Daily activity within the selected date range.")
                )
            );

            const rangeSelect =
                document.createElement("select");

            rangeSelect.className =
                "collection-input";

            rangeSelect.setAttribute(
                "aria-label",
                ui53("Activity date range")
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
                        `${isID531 ? "Terakhir diperbarui" : "Last updated"}: ${formatDateTime(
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
                    ui53("Unable to load analytics."),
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