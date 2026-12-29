const copy29=(en,id)=>document.documentElement.lang==="id"?id:en;
import {
    getDashboardOverview,
    getVolunteerAnalytics
} from "../analytics.js";

import {
    getActivityLogs
} from "../services/system.js";

import {
    createElement,
    createIcon,
    createButton,
    createLink,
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
   STATISTIC CARD
   ========================================== */

function createStatCard(label, value, iconName, href) {
    const card = createLink(
        "",
        href,
        "card dashboard-stat"
    );

    const icon = createElement(
        "span",
        "dashboard-stat-icon"
    );

    icon.append(createIcon(iconName));

    card.append(
        icon,
        createElement(
            "strong",
            "dashboard-stat-value",
            formatNumber(value)
        ),
        createElement(
            "p",
            "dashboard-stat-label",
            label
        )
    );

    return card;
}

/* ==========================================
   ATTENTION QUEUE
   ========================================== */

function createAttentionQueue(overview) {
    const volunteers =
        overview.volunteers.pending_review;

    const experiences =
        overview.experiences.pending;

    const total = Number(volunteers) + Number(experiences);

    const section = createElement(
        "section",
        "dashboard-attention"
    );

    const content = createElement("article");

    content.append(
        createElement(
            "p",
            "dashboard-eyebrow",
            copy29("Community review","Tinjauan komunitas")
        ),

        createElement(
            "h2",
            "",
            total === 0
                ? copy29("No community submissions pending.","Tidak ada kiriman komunitas yang menunggu.")
                : copy29(`${total} contribution${total === 1 ? "" : "s"} to review`,`${total} kiriman perlu ditinjau`)
        ),

        createElement(
            "p",
            "",
            copy29(`${volunteers} volunteer submissions · ${experiences} experience posts`,`${volunteers} kegiatan · ${experiences} cerita`)
        ),

        createLink(
            copy29("Open review workspace","Buka tinjauan"),
            "#review",
            "btn btn-primary",
            "clipboard-check"
        )
    );

    const illustration = createElement(
        "span",
        "attention-icon"
    );

    illustration.append(
        createIcon(
            total === 0
                ? "check-circle"
                : "clipboard-list"
        )
    );

    section.append(content, illustration);

    return section;
}

/* ==========================================
   ECOSYSTEM VISUALIZATION
   ========================================== */

function createEcosystem(categories) {
    const section = createElement(
        "section",
        "card dashboard-panel"
    );

    section.append(
        createElement(
            "h2",
            "dashboard-panel-title",
            copy29("Your growing ecosystem","Perkembangan komunitas")
        ),

        createElement(
            "p",
            "dashboard-panel-description",
            copy29("Active opportunities across your categories.","Kegiatan aktif menurut kategori.")
        )
    );

    const total = categories.reduce(
        (sum, category) =>
            sum + Number(category.active_volunteers || 0),
        0
    );

    const summary = createElement(
        "article",
        "ecosystem-summary"
    );

    summary.append(
        createIcon("sprout"),

        createElement(
            "strong",
            "",
            formatNumber(total)
        ),

        createElement(
            "span",
            "",
            copy29("Categorized active opportunities","Kegiatan aktif per kategori")
        )
    );

    section.append(summary);

    const list = createElement(
        "section",
        "ecosystem-list"
    );

    const max = Math.max(
        1,
        ...categories.map(
            category =>
                Number(category.active_volunteers || 0)
        )
    );

    categories.forEach(category => {
        const count =
            Number(category.active_volunteers || 0);

        const item = createElement(
            "article",
            "ecosystem-item"
        );

        const heading = createElement(
            "header",
            "ecosystem-item-header"
        );

        heading.append(
            createElement(
                "span",
                "",
                copy29(category.name_en,category.name_id) || category.name_en || category.slug
            ),

            createElement(
                "strong",
                "",
                formatNumber(count)
            )
        );

        const track = createElement(
            "span",
            "ecosystem-track"
        );

        const bar = createElement(
            "span",
            "ecosystem-bar"
        );

        bar.style.width =
            `${Math.min(100, count / max * 100)}%`;

        track.append(bar);
        item.append(heading, track);
        list.append(item);
    });

    if (categories.length === 0) {
        list.append(
            createElement(
                "p",
                "",
                copy29("No categories available.","Belum ada kategori.")
            )
        );
    }

    section.append(list);

    return section;
}

/* ==========================================
   QUICK ACTIONS
   ========================================== */

function createQuickActions(bookmarks) {
    const section = createElement(
        "section",
        "card dashboard-panel"
    );

    section.append(
        createElement(
            "h2",
            "dashboard-panel-title",
            copy29("Quick actions","Akses cepat")
        )
    );

    const actions = [
        {title:copy29("Bookmarks","Markah"),description:copy29(formatNumber(bookmarks)+" saved opportunities",formatNumber(bookmarks)+" kegiatan tersimpan"),icon:"bookmark",href:"#collections/bookmarks"},
        {title:copy29("Inbox","Kotak masuk"),description:copy29("Contact, reports and membership","Kontak, laporan, dan keanggotaan"),icon:"inbox",href:"#inbox"},
        {title:copy29("Mission reviews","Tinjauan misi"),description:copy29("Inspect evidence and submissions","Periksa bukti dan pengajuan"),icon:"clipboard-check",href:"#explorer/missions"},
        {
            title: copy29("Manage opportunities","Kelola kegiatan"),
            description: copy29("Browse volunteer opportunities","Lihat kegiatan relawan"),
            icon: "layers",
            href: "#collections/volunteers"
        },
        {
            title: copy29("Review contributions","Tinjau kontribusi"),
            description: copy29("Moderate community submissions","Periksa kiriman komunitas"),
            icon: "clipboard-check",
            href: "#review"
        },
        {
            title: copy29("Explore insights","Buka statistik"),
            description: copy29("Understand community growth","Lihat pertumbuhan komunitas"),
            icon: "chart-no-axes-combined",
            href: "#insights"
        },
        {
            title: copy29("Database health","Kondisi basis data"),
            description: copy29("Monitor your ecosystem","Periksa kondisi sistem"),
            icon: "shield-check",
            href: "#system"
        }
    ];

    const list = createElement(
        "section",
        "quick-actions"
    );

    actions.forEach(action => {
        const link = createLink(
            "",
            action.href,
            "quick-action"
        );

        const icon = createElement(
            "span",
            "quick-action-icon"
        );

        icon.append(createIcon(action.icon));

        const content = createElement("span");

        content.append(
            createElement(
                "strong",
                "",
                action.title
            ),

            createElement(
                "small",
                "",
                action.description
            )
        );

        link.append(
            icon,
            content,
            createIcon("chevron-right")
        );

        list.append(link);
    });

    section.append(list);

    return section;
}

/* ==========================================
   RECENT ACTIVITY
   ========================================== */

function createRecentActivity(logs) {
    const section = createElement(
        "section",
        "card dashboard-panel"
    );

    const header = createElement(
        "header",
        "dashboard-panel-header"
    );

    header.append(
        createElement(
            "h2",
            "dashboard-panel-title",
            copy29("Recent activity","Aktivitas terbaru")
        ),

        createLink(
            copy29("View system","Buka sistem"),
            "#system",
            "dashboard-text-link"
        )
    );

    section.append(header);

    if (logs.length === 0) {
        const empty = createElement(
            "article",
            "dashboard-activity-empty"
        );

        empty.append(
            createIcon("activity"),

            createElement(
                "h3",
                "",
                copy29("A fresh start.","Belum ada aktivitas.")
            ),

            createElement(
                "p",
                "",
                copy29("Administrator activity will appear here.","Aktivitas admin akan tampil di sini.")
            )
        );

        section.append(empty);

        return section;
    }

    const list = createElement(
        "section",
        "activity-list"
    );

    logs.forEach(log => {
        const item = createElement(
            "article",
            "activity-item"
        );

        const content = createElement("section");

        content.append(
            createElement(
                "strong",
                "",
                `${formatLabel(log.action)} · ${log.target_label || formatLabel(log.target_type)}`
            ),

            createElement(
                "p",
                "",
                log.admin_name || copy29("Administrator","Administrator")
            )
        );

        item.append(
            createIcon("activity"),
            content,

            createElement(
                "time",
                "",
                formatDateTime(log.created_at)
            )
        );

        list.append(item);
    });

    section.append(list);

    return section;
}

/* ==========================================
   MAIN WORKSPACE VIEW
   ========================================== */

export async function renderWorkspace(container) {
    const header = createElement(
        "header",
        "page-header dashboard-header"
    );

    const heading = createElement("section");

    heading.append(
        createElement(
            "p",
            "breadcrumb",
            "Habitat / Workspace"
        ),

        createElement(
            "h1",
            "page-title",
            copy29("Community overview","Ringkasan komunitas")
        ),

        createElement(
            "p",
            "page-description",
            copy29("Monitor opportunities, members and community submissions.","Pantau kegiatan, kontribusi, dan anggota.")
        )
    );

    const refreshButton = createButton(
        copy29("Refresh","Perbarui"),
        "btn btn-outline",
        "refresh-cw"
    );

    header.append(heading, refreshButton);

    const content = createElement(
        "section",
        "dashboard-content"
    );

    container.replaceChildren(header, content);

    let requestId = 0;

    async function loadDashboard() {
        const currentRequest = ++requestId;

        refreshButton.disabled = true;

        showLoading(
            content,
            copy29("Gathering your ecosystem data...","Memuat data komunitas...")
        );

        try {
            const [overview, volunteers, logs] =
                await Promise.all([
                    getDashboardOverview(),
                    getVolunteerAnalytics(),
                    getActivityLogs({ limit: 5 })
                ]);

            if (
                !content.isConnected ||
                currentRequest !== requestId
            ) return;

            const stats = createElement(
                "section",
                "dashboard-stats"
            );

            stats.append(
                createStatCard(
                    copy29("Community members","Anggota komunitas"),
                    overview.users.members,
                    "users",
                    "#collections/users"
                ),

                createStatCard(
                    copy29("Active opportunities","Kegiatan aktif"),
                    overview.volunteers.active_approved,
                    "hand-heart",
                    "#collections/volunteers"
                ),

                createStatCard(
                    copy29("Experience posts","Cerita pengalaman"),
                    overview.experiences.total,
                    "book-open",
                    "#collections/experiences"
                ),

                createStatCard(
                    copy29("Pending contributions","Kiriman tertunda"),
                    Number(overview.volunteers.pending_review) + Number(overview.experiences.pending),
                    "clipboard-check",
                    "#review"
                )
            );

            const grid = createElement(
                "section",
                "dashboard-grid"
            );

            grid.append(
                createEcosystem(volunteers.categories),
                createQuickActions(overview.bookmarks.total)
            );

            const priority = createElement("section", "dashboard-grid hab-priority");
            priority.append(createAttentionQueue(overview), createRecentActivity(logs));
            content.replaceChildren(
                stats,
                priority,
                grid,

                createElement(
                    "p",
                    "dashboard-updated",
                    copy29("Last updated · ","Diperbarui · ") + formatDateTime(new Date().toISOString())
                )
            );

            refreshIcons();

        } catch (error) {
            console.error(error);

            if (
                !content.isConnected ||
                currentRequest !== requestId
            ) return;

            showError(
                content,
                copy29("Unable to load workspace data.","Data beranda gagal dimuat."),
                loadDashboard
            );

        } finally {
            if (currentRequest === requestId) {
                refreshButton.disabled = false;
            }
        }
    }

    refreshButton.addEventListener(
        "click",
        loadDashboard
    );

    refreshIcons();

    await loadDashboard();
}