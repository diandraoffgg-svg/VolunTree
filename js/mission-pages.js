import { supabase } from "./supabase.js";

import {
    signInWithGoogle
} from "./services/auth.service.js";

import {
    getMissions,
    getMissionBySlug,
    getMyMissions,
    getMyMissionProgress,
    startMission,
    completeMission
} from "./services/mission.service.js";

import {
    getMyPassport
} from "./services/passport.service.js";

import {
    getMyTeam
} from "./services/team.service.js";

/* ==========================================
   APPLICATION STATE
   ========================================== */

const app = document.getElementById("mission-app");

const authButton =
    document.getElementById("auth-button");

const languageSelect =
    document.getElementById("language-select");

const page = location.pathname
    .split("/")
    .pop();

let language =
    localStorage.getItem("vt-mission-language") === "id"
        ? "id"
        : "en";

let currentUser = null;

const categories = {

    leadership: {
        en: "Leadership",
        id: "Kepemimpinan"
    },

    technology: {
        en: "Technology",
        id: "Teknologi"
    },

    language: {
        en: "Language",
        id: "Bahasa"
    }

};

/* ==========================================
   UTILITIES
   ========================================== */

function t(en, id) {

    return language === "id" ? id : en;

}

function localized(record, field) {

    return record?.[`${field}_${language}`]
        ?? record?.[`${field}_en`]
        ?? "";

}

function escapeHTML(value) {

    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");

}

function safeURL(value) {

    try {

        const url = new URL(value);

        return url.protocol === "https:"
            ? url.href
            : "";

    } catch {

        return "";

    }

}

function formatDate(value) {

    if (!value) return "—";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleDateString(
            language === "id"
                ? "id-ID"
                : "en-GB"
        );

}

function categorySlug(mission) {

    return mission.category_slug
        ?? mission.mission_categories?.slug
        ?? "";

}

function categoryName(slug) {

    return categories[slug]?.[language]
        ?? slug;

}

function missionURL(slug) {

    return "./mission-detail.html?slug=" +
        encodeURIComponent(slug);

}

function difficultyName(value) {

    const labels = {

        beginner: t("Beginner", "Pemula"),

        easy: t("Easy", "Mudah"),

        intermediate: t(
            "Intermediate",
            "Menengah"
        ),

        medium: t("Medium", "Menengah"),

        advanced: t(
            "Advanced",
            "Lanjutan"
        ),

        hard: t("Hard", "Sulit")

    };

    return labels[value] ?? value ?? "";

}

function progressBar(value) {

    const percentage = Math.min(
        100,
        Math.max(0, Number(value) || 0)
    );

    return `
        <div class="vt-progress"
             role="progressbar"
             aria-label="${t("Progress", "Progres")}"
             aria-valuemin="0"
             aria-valuemax="100"
             aria-valuenow="${percentage}">

            <div style="width:${percentage}%"></div>

        </div>
    `;

}

function showLoading() {

    app.setAttribute("aria-busy", "true");

    app.innerHTML = `
        <div class="vt-loading">
            ${t("Loading...", "Memuat...")}
        </div>
    `;

}

function showError(error) {

    console.error(error);

    app.innerHTML = `
        <section class="vt-card">

            <h2 class="vt-error">
                ${t(
                    "Unable to load this page",
                    "Halaman gagal dimuat"
                )}
            </h2>

            <p>
                ${escapeHTML(
                    error?.message ?? error
                )}
            </p>

            <button class="vt-button"
                    id="retry-button">

                ${t("Try again", "Coba lagi")}

            </button>

        </section>
    `;

    document.getElementById("retry-button")
        .addEventListener("click", initialize);

}

async function login() {

    try {

        await signInWithGoogle();

    } catch (error) {

        alert(
            error.message ??
            t("Sign-in failed", "Login gagal")
        );

    }

}

function loginRequired() {

    app.innerHTML = `
        <div class="vt-card vt-empty">

            <h2>
                ${t(
                    "Your journey starts here",
                    "Perjalananmu dimulai di sini"
                )}
            </h2>

            <p>
                ${t(
                    "Sign in to track your missions and earn stamps.",
                    "Masuk untuk mencatat misi dan mendapatkan stempel."
                )}
            </p>

            <button id="page-login"
                    class="vt-button">

                ${t("Sign in", "Masuk")}

            </button>

        </div>
    `;

    document.getElementById("page-login")
        .addEventListener("click", login);

}

/* ==========================================
   AUTHENTICATION & LANGUAGE
   ========================================== */

async function setupAuthentication() {

    const { data, error } =
        await supabase.auth.getSession();

    if (error) throw error;

    currentUser = null;

    if (data.session) {

        const {
            data: userData,
            error: userError
        } = await supabase.auth.getUser();

        if (userError) throw userError;

        currentUser = userData.user;

    }

    authButton.hidden = false;

    authButton.textContent = currentUser

        ? t("My Profile", "Profil Saya")

        : t("Sign in", "Masuk");

    authButton.onclick = () => {

        if (currentUser) {

            location.href = "./passport.html";

        } else {

            login();

        }

    };

}

function setupLanguage() {

    document.documentElement.lang = language;

    languageSelect.value = language;

    document.querySelectorAll(
        "[data-en][data-id]"
    ).forEach(element => {

        element.textContent =
            element.dataset[language];

    });

    document.querySelectorAll(
        ".vt-nav-links a"
    ).forEach(link => {

        const active =
            link.getAttribute("href") === "./" + page
            ||
            (
                page === "mission-detail.html" &&
                link.getAttribute("href") ===
                    "./missions.html"
            );

        if (active) {

            link.setAttribute(
                "aria-current",
                "page"
            );

        } else {

            link.removeAttribute("aria-current");

        }

    });

}

languageSelect.addEventListener(
    "change",
    () => {

        language = languageSelect.value;

        localStorage.setItem(
            "vt-mission-language",
            language
        );

        initialize();

    }
);

/* ==========================================
   MISSION LIST
   ========================================== */

async function renderMissions() {

    document.title = "Missions | VolunTree";

    const [missions, progress] =
        await Promise.all([

            getMissions(),

            currentUser
                ? getMyMissions()
                : Promise.resolve([])

        ]);

    const statusMap = new Map(

        progress.map(item => [

            item.mission_id
                ?? item.missions?.id,

            item.status

        ])

    );

    app.innerHTML = `

        <section class="vt-hero">

            <h1>
                ${t(
                    "Small actions. Real impact.",
                    "Aksi kecil. Dampak nyata."
                )}
            </h1>

            <p>
                ${t(
                    "Discover missions in leadership, technology and language. Complete meaningful actions and record your contribution in your Digital Passport.",
                    "Temukan misi kepemimpinan, teknologi, dan bahasa. Selesaikan aksi bermakna dan catat kontribusimu di Digital Passport."
                )}
            </p>

        </section>

        <div class="vt-toolbar">

            <input type="search"
                   id="mission-search"
                   aria-label="Search missions"
                   placeholder="${t(
                       "Search missions...",
                       "Cari misi..."
                   )}">

            <select id="category-filter"
                    aria-label="Mission category">

                <option value="">
                    ${t(
                        "All categories",
                        "Semua kategori"
                    )}
                </option>

                ${Object.keys(categories).map(
                    slug => `
                        <option value="${slug}">
                            ${categoryName(slug)}
                        </option>
                    `
                ).join("")}

            </select>

            <select id="difficulty-filter"
                    aria-label="Difficulty">

                <option value="">
                    ${t(
                        "All difficulties",
                        "Semua tingkat kesulitan"
                    )}
                </option>

                ${[
                    ...new Set(
                        missions
                            .map(m => m.difficulty)
                            .filter(Boolean)
                    )
                ].map(value => `

                    <option value="${escapeHTML(value)}">

                        ${escapeHTML(
                            difficultyName(value)
                        )}

                    </option>

                `).join("")}

            </select>

        </div>

        <p id="mission-count"
           class="vt-muted"
           aria-live="polite"></p>

        <section id="mission-grid"
                 class="vt-grid">
        </section>

    `;

    const search =
        document.getElementById("mission-search");

    const category =
        document.getElementById("category-filter");

    const difficulty =
        document.getElementById("difficulty-filter");

    function renderCards() {

        const query =
            search.value.trim().toLowerCase();

        const filtered = missions.filter(mission => {

            const text = [

                mission.title_en,
                mission.title_id,
                mission.description_en,
                mission.description_id

            ].join(" ").toLowerCase();

            return (

                text.includes(query)

                &&

                (!category.value ||
                    categorySlug(mission) ===
                        category.value)

                &&

                (!difficulty.value ||
                    mission.difficulty ===
                        difficulty.value)

            );

        });

        document.getElementById(
            "mission-count"
        ).textContent =

            `${filtered.length} ` +
            t("missions", "misi");

        document.getElementById(
            "mission-grid"
        ).innerHTML = filtered.length

            ? filtered.map(mission => {

                const slug = categorySlug(mission);

                const status =
                    statusMap.get(mission.id);

                const label =

                    status === "completed"

                        ? t("Completed", "Selesai")

                        : status === "in_progress"

                            ? t(
                                "Continue mission",
                                "Lanjutkan misi"
                            )

                            : t(
                                "Explore mission",
                                "Lihat misi"
                            );

                return `

                    <article class="vt-card vt-mission-card">

                        <div class="vt-tags">

                            <span class="vt-tag ${
                                Object.hasOwn(categories, slug)
                                    ? slug
                                    : ""
                            }">

                                ${escapeHTML(categoryName(slug))}

                            </span>

                            <span class="vt-tag">
                                +${Number(mission.points)} XP
                            </span>

                            ${mission.is_team_mission
                                ? `<span class="vt-tag">
                                    ${t("Team", "Tim")}
                                   </span>`
                                : ""}

                        </div>

                        <h2>
                            ${escapeHTML(
                                localized(mission, "title")
                            )}
                        </h2>

                        <p class="vt-card-description">

                            ${escapeHTML(
                                localized(
                                    mission,
                                    "description"
                                )
                            )}

                        </p>

                        <p class="vt-muted">

                            ⏱ ${escapeHTML(
                                mission.estimated_minutes
                            )} min

                            ·

                            ${escapeHTML(
                                difficultyName(
                                    mission.difficulty
                                )
                            )}

                        </p>

                        <a class="vt-button vt-full"

                           href="${escapeHTML(
                               missionURL(mission.slug)
                           )}">

                           ${label}

                        </a>

                    </article>

                `;

            }).join("")

            : `<div class="vt-empty">
                ${t(
                    "No matching missions.",
                    "Tidak ada misi yang cocok."
                )}
               </div>`;

    }

    search.addEventListener("input", renderCards);

    category.addEventListener("change", renderCards);

    difficulty.addEventListener("change", renderCards);

    renderCards();

}

/* ==========================================
   MISSION DETAIL
   ========================================== */


function missionGuide(mission) {
    const fields = [
        ["introduction", "Introduction", "Pengantar"],
        ["preparation", "Preparation", "Persiapan"],
        ["instructions", "Instructions", "Petunjuk"],
        ["activity_examples", "Activity examples", "Contoh kegiatan"],
        ["evidence_requirements", "Evidence requirements", "Persyaratan bukti"],
        ["reflection_example", "Reflection example", "Contoh refleksi"],
        ["verification_process", "Verification process", "Proses verifikasi"],
        ["safety_notes", "Safety notes", "Catatan keamanan"]
    ];
    const guide = localized(mission, "guide");
    const sections = [];
    for (const [key, en, id] of fields) {
        const value = guide?.[key];
        const parts = (Array.isArray(value) ? value : [value])
            .filter(item => typeof item === "string" && item.trim());
        if (!parts.length) continue;
        sections.push(`<details data-guide-field="${key}" ${key === "safety_notes" ? "open" : ""}>
            <summary>${t(en,id)}</summary>
            ${parts.map(text => `<p>${escapeHTML(text)}</p>`).join("")}
        </details>`);
    }
    if (!sections.length) return "";
    return `<section class="vt-card" id="vt-mission-guide" data-guide-complete="${sections.length === fields.length}">
        <h2>${t("Mission guide","Panduan misi")}</h2>
        ${sections.join("")}
    </section>`;
}

async function renderMissionDetail() {

    const slug = new URLSearchParams(
        location.search
    ).get("slug");

    if (!slug) {

        location.replace("./missions.html");

        return;

    }

    const mission = await getMissionBySlug(slug);

    if (!mission) {

        throw new Error(
            t("Mission not found", "Misi tidak ditemukan")
        );

    }

    document.title =

        localized(mission, "title") +
        " | VolunTree";

    const progress = currentUser

        ? await getMyMissionProgress(mission.id)

        : null;

    const status = progress?.status ?? "not_started";

    const completed = status === "completed";

    const steps = localized(mission, "steps");

    if (!Array.isArray(steps) || !steps.length) {

        throw new Error("Mission steps unavailable.");

    }

    let team = null;

    if (currentUser && mission.is_team_mission) {

        team = await getMyTeam();

    }

    const teamReady =

        !mission.is_team_mission ||

        Number(team?.school_count ?? 0) >= 2;

    const relatedCategories = (

        mission.mission_volunteer_categories ?? []

    ).map(item =>

        localized(item.volunteer_categories, "name")

    ).filter(Boolean);

    app.innerHTML = `

        <p>

            <a href="./missions.html">

                ${t("All missions", "Semua misi")}

            </a>

        </p>

        <section class="vt-hero">

            <div class="vt-tags">

                <span class="vt-tag">

                    ${escapeHTML(
                        categoryName(categorySlug(mission))
                    )}

                </span>

                <span class="vt-tag">
                    +${Number(mission.points)} XP
                </span>

                <span class="vt-tag">

                    ${escapeHTML(
                        difficultyName(mission.difficulty)
                    )}

                </span>

            </div>

            <h1>
                ${escapeHTML(
                    localized(mission, "title")
                )}
            </h1>

            <p>
                ${escapeHTML(
                    localized(mission, "description")
                )}
            </p>

        </section>

        <div class="vt-detail-grid">

            <div class="vt-stack">

                <section class="vt-card">

                    <h2>
                        ${t("Objective", "Tujuan")}
                    </h2>

                    <p>
                        ${escapeHTML(
                            localized(mission, "objective")
                        )}
                    </p>

                </section>

                ${missionGuide(mission)}
                <section class="vt-card">

                    <h2>
                        ${t("Mission steps", "Langkah misi")}
                    </h2>

                    <form id="mission-form">

                        ${steps.map((step, index) => `

                            <label class="vt-step">

                                <input type="checkbox"

                                       class="mission-step"

                                       value="${index}"

                                       ${completed ? "checked" : ""}

                                       ${
                                           status !== "in_progress"
                                               ? "disabled"
                                               : ""
                                       }>

                                <span>

                                    <strong>
                                        ${index + 1}.
                                    </strong>

                                    ${escapeHTML(step)}

                                </span>

                            </label>

                        `).join("")}

                        ${status === "in_progress" ? `

                            <h3 class="vt-section">

                                ${t(
                                    "Your reflection",
                                    "Refleksi kegiatan"
                                )}

                            </h3>

                            <label for="reflection">

                                ${t(
                                    "What did you do, what did you learn, and what impact did you make?",
                                    "Apa yang kamu lakukan, pelajari, dan dampak apa yang kamu hasilkan?"
                                )}

                            </label>

                            <textarea

                                id="reflection"

                                minlength="30"

                                maxlength="2000"

                                required

                            ></textarea>

                            <p class="vt-muted"
                               id="reflection-counter">

                                0 / 2000

                            </p>

                            <p class="vt-notice">

                                ${t(
                                    "Your submission is self-reported. Submit only activities you have actually completed.",
                                    "Penyelesaian dicatat berdasarkan laporan mandiri. Laporkan hanya kegiatan yang benar-benar sudah dilakukan."
                                )}

                            </p>

                        ` : ""}

                        ${completed ? `

                            <p class="vt-success">

                                 ${t(
                                    "Mission completed",
                                    "Misi telah selesai"
                                )}

                            </p>

                            <a href="./passport.html"
                               class="vt-button vt-full">

                                ${t(
                                    "View Digital Passport",
                                    "Lihat Digital Passport"
                                )}

                            </a>

                        ` : `

                            <button

                                id="mission-action"

                                class="vt-button vt-full"

                                type="${
                                    status === "in_progress"
                                    ? "submit"
                                    : "button"
                                }"

                                ${
                                    currentUser && !teamReady
                                        ? "disabled"
                                        : ""
                                }>

                                ${
                                    !currentUser

                                    ? t(
                                        "Sign in to start",
                                        "Masuk untuk memulai"
                                    )

                                    : status === "in_progress"

                                        ? t(
                                            "Complete mission",
                                            "Selesaikan misi"
                                        )

                                        : t(
                                            "Start mission",
                                            "Mulai misi"
                                        )
                                }

                            </button>

                        `}

                        <p id="submission-message"
                           role="status"
                           aria-live="polite"></p>

                    </form>

                </section>

            </div>

            <aside class="vt-stack">

                <section class="vt-card">

                    <h2>
                        ${t("Mission reward", "Hadiah misi")}
                    </h2>

                    <h3 style="text-align:center">

                        ${escapeHTML(
                            localized(mission, "stamp_name")
                        )}

                    </h3>

                    <span class="vt-stat-value">

                        +${Number(mission.points)} XP

                    </span>

                    <p class="vt-muted">

                        ${escapeHTML(
                            mission.estimated_minutes
                        )}

                        ${t("minutes", "menit")}

                    </p>

                </section>

                ${mission.is_team_mission ? `

                    <section class="vt-card">

                        <h2>
                            ${t("Team requirements", "Syarat tim")}
                        </h2>

                        <p>
                            ${t(
                                "Your team must include members from at least two different schools.",
                                "Tim harus memiliki anggota dari minimal dua sekolah berbeda."
                            )}
                        </p>

                        <p class="${
                            teamReady
                                ? "vt-success"
                                : "vt-muted"
                        }">

                            ${
                                teamReady

                                ? t(
                                    "Requirement met",
                                    "Syarat terpenuhi"
                                )

                                : t(
                                    "Requirement not met",
                                    "Syarat belum terpenuhi"
                                )
                            }

                        </p>

                        <p>

                            ${escapeHTML(team?.name ?? "")}

                        </p>

                    </section>

                ` : ""}

                ${relatedCategories.length ? `

                    <section class="vt-card">

                        <h2>
                            ${t(
                                "Related opportunities",
                                "Peluang relawan terkait"
                            )}
                        </h2>

                        <p class="vt-muted">

                            ${escapeHTML(
                                relatedCategories.join(", ")
                            )}

                        </p>

                        <p>
                            ${t(
                                "Find volunteering opportunities to continue making an impact.",
                                "Temukan peluang relawan untuk melanjutkan kontribusimu."
                            )}
                        </p>

                        <a href="./volunteers.html"
                           class="vt-button secondary vt-full">

                            ${t(
                                "Explore volunteers",
                                "Cari volunteer"
                            )}

                        </a>

                    </section>

                ` : ""}

            </aside>

        </div>

    `;

    if (completed) return;
    if (status === "in_progress" && (mission.allow_reflection === false ||
        mission.completion_policy?.allow_reflection === false)) {
        const form = document.getElementById("mission-form");
        for (const control of form.elements) control.disabled = true;
        const notice = document.createElement("p");
        notice.id = "vt-completion-policy-notice";
        notice.textContent = t("This mission does not accept self-reported completion.", "Misi ini tidak menerima laporan penyelesaian mandiri.");
        form.append(notice);
        return;
    }

    const action =
        document.getElementById("mission-action");

    const message =
        document.getElementById("submission-message");

    if (!currentUser) {

        action.addEventListener("click", login);

        return;

    }

    if (status !== "in_progress") {

        action.addEventListener(
            "click",
            async () => {

                action.disabled = true;

                try {

                    await startMission(mission.id);

                    await initialize();

                } catch (error) {

                    message.className = "vt-error";

                    message.textContent = error.message;

                    action.disabled = !teamReady;

                }

            }
        );

        return;

    }

    const reflection =
        document.getElementById("reflection");

    const checkboxes = [

        ...document.querySelectorAll(
            ".mission-step"
        )

    ];

    function validate() {

        const text = reflection.value.trim();

        document.getElementById(
            "reflection-counter"
        ).textContent =

            `${text.length} / 2000`;

        action.disabled =

            !teamReady ||

            !checkboxes.every(
                checkbox => checkbox.checked
            ) ||

            text.length < 30 ||

            text.length > 2000;

    }

    reflection.addEventListener("input", validate);

    checkboxes.forEach(checkbox => {

        checkbox.addEventListener("change", validate);

    });

    validate();

    document.getElementById("mission-form")
        .addEventListener("submit", async event => {

            event.preventDefault();

            if (action.disabled) return;

            if (!confirm(
                t(
                    "Have you completed all mission activities?",
                    "Apakah seluruh kegiatan misi sudah kamu selesaikan?"
                )
            )) return;

            action.disabled = true;

            try {

                await completeMission({

                    missionId: mission.id,

                    reflection:
                        reflection.value.trim(),

                    completedSteps:
                        checkboxes.map(
                            checkbox => checkbox.checked
                        )

                });

                location.href = "./passport.html";

            } catch (error) {

                message.className = "vt-error";

                message.textContent = error.message;

                validate();

            }

        });

}

/* ==========================================
   DIGITAL PASSPORT
   ========================================== */

async function renderPassport() {

    document.title = "Digital Passport | VolunTree";

    if (!currentUser) {

        loginRequired();

        return;

    }

    const passport = await getMyPassport();

    const {
        profile,
        summary,
        categories: progressCategories,
        stamps,
        history,
        team
    } = passport;

    const avatar = safeURL(
        profile.avatar_display_url
    );

    const initial = Array.from(

        profile.display_name || "V"

    )[0].toUpperCase();

    app.innerHTML = `

        <section class="vt-hero vt-profile">

            ${
                avatar

                    ? `<img class="vt-avatar"

                            src="${escapeHTML(avatar)}"

                            alt="Profile">`

                    : `<div class="vt-avatar">
                           ${escapeHTML(initial)}
                       </div>`
            }

            <div>



                <h1>
                    ${escapeHTML(profile.display_name)}
                </h1>

                <p>
                    ${t("Member since", "Anggota sejak")}

                    ${formatDate(profile.created_at)}
                </p>

            </div>

        </section>

        <section class="vt-stats">

            <article class="vt-card">

                <span class="vt-stat-value">
                    ${Number(summary.total_points)}
                </span>

                ${t("Total points", "Total poin")}

            </article>

            <article class="vt-card">

                <span class="vt-stat-value">
                    ${Number(summary.earned_stamps)}
                    / ${Number(summary.total_stamps)}
                </span>

                ${t("Stamps", "Stempel")}

            </article>

            <article class="vt-card">

                <span class="vt-stat-value">
                    ${Number(summary.completed_missions)}
                    / ${Number(summary.total_missions)}
                </span>

                ${t("Completed missions", "Misi selesai")}

            </article>

            <article class="vt-card">

                <span class="vt-stat-value">
                    ${Number(summary.in_progress_missions)}
                </span>

                ${t("In progress", "Sedang berjalan")}

            </article>

        </section>

        <section class="vt-section vt-card" id="vt-passport-readiness" data-status="ready">
            <h2>${t("Volunteer readiness", "Kesiapan relawan")}</h2>
            <p>${profile.display_name?.trim()
                ? t("Your display name is set.", "Nama tampilanmu sudah diatur.")
                : t("Set your display name in your profile.", "Atur nama tampilan di profilmu.")}</p>
            <p>${Number(summary.in_progress_missions) > 0
                ? t("Review the safety notes in your active mission before continuing.", "Baca catatan keamanan pada misi aktif sebelum melanjutkan.")
                : t("Choose a mission and read its requirements before joining.", "Pilih misi dan baca persyaratannya sebelum bergabung.")}</p>
            <p>${t("Check the organizer’s age and team requirements. This checklist does not certify participation or eligibility.", "Periksa persyaratan usia dan tim dari penyelenggara. Daftar ini tidak membuktikan keikutsertaan atau kelayakan.")}</p>
            <a class="vt-button secondary" href="./missions.html">${t("Browse missions","Lihat misi")}</a>
        </section>
        <section class="vt-section">

            <h2>
                ${t("Your progress", "Progresmu")}
            </h2>

            <div class="vt-grid">

                ${progressCategories.map(category => `

                    <article class="vt-card">

                        <h3>
                            ${escapeHTML(
                                localized(category, "name")
                            )}
                        </h3>

                        <p>

                            ${Number(
                                category.completed_missions
                            )}

                            /

                            ${Number(category.total_missions)}

                            ${t("missions", "misi")}

                        </p>

                        ${progressBar(
                            category.progress_percentage
                        )}

                        <p class="vt-muted">

                            ${Number(
                                category.progress_percentage
                            ).toFixed(0)}%

                            ·

                            ${Number(category.total_points)} XP

                        </p>

                    </article>

                `).join("")}

            </div>

        </section>

        <section class="vt-section">

            <h2>
                ${t("Stamp collection", "Koleksi stempel")}
            </h2>

            <div class="vt-stamp-grid">

                ${stamps.map(stamp => `

                    <a

                        href="${escapeHTML(
                            missionURL(stamp.mission_slug)
                        )}"

                        class="vt-card vt-stamp ${
                            stamp.unlocked
                                ? "unlocked"
                                : "locked"
                        }">

                        <h3>
                            ${escapeHTML(
                                localized(stamp, "name")
                            )}
                        </h3>

                        <p class="vt-muted">

                            ${stamp.unlocked

                                ? t("Earned", "Diperoleh")

                                : t("Locked", "Terkunci")}

                        </p>

                        <strong>

                            ${Number(stamp.points)} XP

                        </strong>

                    </a>

                `).join("")}

            </div>

        </section>

        <section class="vt-section vt-card">

            <h2>
                ${t("My team", "Tim saya")}
            </h2>

            ${team ? `

                <h3>

                    ${escapeHTML(team.name)}

                </h3>

                <p>

                    ${Number(team.member_count ?? 0)}

                    ${t("members", "anggota")}

                    ·

                    ${Number(team.total_points ?? 0)} XP

                </p>

            ` : `

                <p class="vt-muted">

                    ${t(
                        "You have not joined a team yet.",
                        "Kamu belum bergabung dalam tim."
                    )}

                </p>

            `}

        </section>

        <section class="vt-section vt-card">

            <h2>
                ${t(
                    "Contribution history",
                    "Riwayat kontribusi"
                )}
            </h2>

            ${history.length ? history.map(item => `

                <div class="vt-history">

                    <div>

                        <a href="${escapeHTML(
                            missionURL(item.mission_slug)
                        )}">

                            <strong>

                                ${escapeHTML(
                                    localized(item, "title")
                                )}

                            </strong>

                        </a>

                        <p class="vt-muted">

                            ${formatDate(item.completed_at)}

                        </p>

                    </div>

                    <strong class="vt-success">

                        +${Number(item.points_awarded)} XP

                    </strong>

                </div>

            `).join("") : `

                <div class="vt-empty">

                    <p>

                        ${t(
                            "Your contribution journey begins with your first mission.",
                            "Perjalanan kontribusimu dimulai dari misi pertama."
                        )}

                    </p>

                    <a href="./missions.html"
                       class="vt-button">

                        ${t(
                            "Explore missions",
                            "Jelajahi misi"
                        )}

                    </a>

                </div>

            `}

        </section>

    `;

}

/* ==========================================
   INITIALIZATION
   ========================================== */

async function initialize() {

    showLoading();

    setupLanguage();

    // Mencegah pergantian bahasa saat request berlangsung.
    languageSelect.disabled = true;

    try {

        await setupAuthentication();

        if (page === "passport.html") {

            await renderPassport();

        } else if (page === "mission-detail.html") {

            await renderMissionDetail();

        } else {

            await renderMissions();

        }

    } catch (error) {

        showError(error);

    } finally {

        app.setAttribute("aria-busy", "false");

        languageSelect.disabled = false;

    }

}

initialize();