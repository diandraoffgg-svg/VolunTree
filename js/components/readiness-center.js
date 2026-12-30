import {
    getMyVolunteerReadiness
} from "../services/readiness.service.js";

const COPY = {

    en: {

        title: "Volunteer Readiness",

        subtitle:
            "Learn, prepare and participate responsibly.",

        loading: "Loading your learning progress...",

        learning: "Learning journey",

        completed: "Completed missions",

        inProgress: "In progress",

        notStarted: "Not started",

        points: "Total XP",

        stamps: "Earned stamps",

        age: "Age requirements",

        ageComplete: "Age profile completed",

        ageIncomplete: "Age profile incomplete",

        community: "Community membership",

        verified: "Verified membership",

        unverified: "Verification not confirmed",

        team: "Team eligibility",

        teamEligible: "Eligible according to current assessment",

        teamUnavailable: "Eligibility not confirmed",

        deferred: "Team enforcement is not active.",

        opportunities: "Volunteer opportunities",

        assessed: "Assessed opportunities",

        eligible: "Returned as eligible",

        unknown: "Unavailable",

        refresh: "Refresh progress",

        error: "Unable to load readiness information.",

        disclaimer:
            "Mission progress does not certify participation or override age, safety and organizer requirements."

    },

    id: {

        title: "Kesiapan Relawan",

        subtitle:
            "Belajar, bersiap, dan berpartisipasi secara bertanggung jawab.",

        loading: "Memuat perkembangan belajar...",

        learning: "Perjalanan belajar",

        completed: "Misi selesai",

        inProgress: "Sedang berlangsung",

        notStarted: "Belum dimulai",

        points: "Total XP",

        stamps: "Stempel diperoleh",

        age: "Persyaratan umur",

        ageComplete: "Profil umur sudah lengkap",

        ageIncomplete: "Profil umur belum lengkap",

        community: "Keanggotaan komunitas",

        verified: "Keanggotaan terverifikasi",

        unverified: "Verifikasi belum terkonfirmasi",

        team: "Eligibility tim",

        teamEligible: "Memenuhi penilaian eligibility saat ini",

        teamUnavailable: "Eligibility belum terkonfirmasi",

        deferred: "Aturan eligibility tim belum diaktifkan.",

        opportunities: "Kesempatan relawan",

        assessed: "Kesempatan yang diperiksa",

        eligible: "Memenuhi eligibility berdasarkan respons",

        unknown: "Tidak tersedia",

        refresh: "Perbarui progres",

        error: "Informasi kesiapan tidak dapat dimuat.",

        disclaimer:
            "Perkembangan misi bukan sertifikasi partisipasi dan tidak menggantikan persyaratan umur, keselamatan, maupun penyelenggara."

    }

};

function el(tag, text = "", className = "") {

    const node = document.createElement(tag);

    node.textContent = String(text ?? "");

    if (className) {
        node.className = className;
    }

    return node;

}

function metric(label, value) {

    const item = el("div", "", "vt-ready-metric");

    item.append(

        el("span", label),

        el("strong", value)

    );

    return item;

}

function statusCard(title, message) {

    const section = el(
        "section",
        "",
        "vt-ready-status"
    );

    section.append(

        el("h3", title),

        el("p", message)

    );

    return section;

}

function display(value, t) {

    return value === null ||
        value === undefined

        ? t.unknown

        : String(value);

}

// ==========================================
// PURE DOM PRESENTATION
// ==========================================

export function renderReadinessModel(

    model,

    language = "en"

) {

    const lang = language === "id"
        ? "id"
        : "en";

    const t = COPY[lang];

    const body = el("div", "", "vt-ready-body");

    const learning = el(
        "section",
        "",
        "vt-ready-learning"
    );

    const percent =
        model.learning.completion_percentage;

    const progress = el("progress");

    progress.max = 100;
    progress.value = percent;

    progress.setAttribute(
        "aria-label",
        t.learning
    );

    learning.append(

        el("h3", t.learning),

        el(
            "strong",
            `${percent}%`,
            "vt-ready-percent"
        ),

        progress,

        el(
            "p",
            `${model.learning.completed_missions
            } / ${model.learning.total_missions
            } — ${t.completed}`
        )

    );

    const stats = el(
        "div",
        "",
        "vt-ready-grid"
    );

    stats.append(

        metric(
            t.points,
            display(model.passport.total_points, t)
        ),

        metric(
            t.stamps,
            `${display(model.passport.earned_stamps, t)
            } / ${display(model.passport.total_stamps, t)
            }`
        ),

        metric(
            t.inProgress,
            model.learning.in_progress_missions
        ),

        metric(
            t.notStarted,
            model.learning.not_started_missions
        )

    );

    const ageMessage =

        model.age.profile_complete === true

            ? t.ageComplete

            : model.age.profile_complete === false

                ? t.ageIncomplete

                : t.unknown;

    const communityMessage =

        model.community.verified === true &&

            model.community.suspended === false &&

            model.community.expired === false

            ? t.verified

            : t.unverified;

    const teamMessage =

        model.team.eligible === true

            ? t.teamEligible

            : t.teamUnavailable;

    const eligibility = el(
        "div",
        "",
        "vt-ready-grid"
    );

    eligibility.append(

        statusCard(
            t.age,
            ageMessage
        ),

        statusCard(
            t.community,
            communityMessage
        ),

        statusCard(
            t.team,

            teamMessage +

            (
                model.team.enforcement_enabled === false

                    ? ` ${t.deferred}`

                    : ""
            )
        )

    );

    const opportunities = el(
        "section",
        "",
        "vt-ready-opportunities"
    );

    const opportunityGrid = el(
        "div",
        "",
        "vt-ready-grid"
    );

    opportunityGrid.append(

        metric(

            t.assessed,

            model.opportunities.assessed_count

        ),

        metric(

            t.eligible,

            model.opportunities.eligible_count

        )

    );

    opportunities.append(

        el("h3", t.opportunities),

        opportunityGrid

    );

    body.append(

        learning,

        stats,

        eligibility,

        opportunities,

        el(
            "p",
            t.disclaimer,
            "vt-ready-disclaimer"
        )

    );

    return body;

}

// ==========================================
// AUTHENTICATED COMPONENT
// ==========================================

export function createReadinessCenter({

    language =
    document.documentElement.lang,

    loadModel =
    getMyVolunteerReadiness

} = {}) {

    const lang = language === "id"
        ? "id"
        : "en";

    const t = COPY[lang];

    const root = el(
        "section",
        "",
        "vt-readiness"
    );

    root.setAttribute(
        "aria-label",
        t.title
    );

    const header = el(
        "header",
        "",
        "vt-ready-header"
    );

    header.append(

        el("h2", t.title),

        el("p", t.subtitle)

    );

    const content = el(
        "div",
        "",
        "vt-ready-content"
    );

    content.setAttribute(
        "aria-live",
        "polite"
    );

    const refresh = el(
        "button",
        t.refresh,
        "vt-ready-refresh"
    );

    refresh.type = "button";

    let version = 0;
    let disposed = false;

    async function load() {

        if (disposed) return;

        const ticket = ++version;

        root.dataset.status = "loading";

        root.setAttribute(
            "aria-busy",
            "true"
        );

        refresh.disabled = true;

        content.replaceChildren(
            el("p", t.loading)
        );

        try {

            const model = await loadModel();

            if (
                disposed ||
                ticket !== version
            ) return;

            content.replaceChildren(
                renderReadinessModel(
                    model,
                    lang
                )
            );

            root.dataset.status = "ready";

        } catch (error) {

            if (
                disposed ||
                ticket !== version
            ) return;

            // Do not expose backend or account details.

            content.replaceChildren(
                el("p", t.error)
            );

            root.dataset.status = "error";

        } finally {

            if (
                !disposed &&
                ticket === version
            ) {

                root.setAttribute(
                    "aria-busy",
                    "false"
                );

                refresh.disabled = false;

            }

        }

    }

    refresh.addEventListener(
        "click",
        load
    );

    root.append(

        header,

        content,

        refresh

    );

    function destroy() {

        disposed = true;

        version++;

        content.replaceChildren();

        refresh.removeEventListener(
            "click",
            load
        );

        root.remove();

    }

    return {

        element: root,

        load,

        destroy

    };

}