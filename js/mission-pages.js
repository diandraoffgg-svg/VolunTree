import { mountReviewMission } from "./components/mission-review-workflow.js?v=final40";
import {
    createMissionReviewStatus
} from "./components/mission-review-status.js";

import {
    getMissionAssessment as getAutomaticAssessmentState
} from "./services/mission-assessment.service.js";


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

import {
    createReadinessCenter
} from "./components/readiness-center.js";

import {
    createMissionGuide
} from "./components/mission-guide.js";

import {
    getCompletionPolicy
} from "./services/completion-policy.service.js";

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

let initializationRunning = false;

let initializationRequested = false;

let readinessCenter = null;

let readinessGeneration = 0;

let readinessOwner = null;

const categories = {

    leadership: {
        en: "Leadership",
        id: "Kepemimpinan",
        icon: "🌱"
    },

    technology: {
        en: "Technology",
        id: "Teknologi",
        icon: "💻"
    },

    language: {
        en: "Language",
        id: "Bahasa",
        icon: "🌍"
    }

};

const icons = {

    monitor: "💻",
    lightbulb: "💡",
    languages: "💬",
    earth: "🌍",
    leaf: "🌿",
    "book-open": "📚",
    "heart-pulse": "💚",
    "paw-print": "🐾",
    "hand-heart": "🤝",
    users: "🤝"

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
                ${t(
                    "Please try again.",
                    "Silakan coba kembali."
                )}
            </p>

            <button class="vt-button"
                    id="retry-button">

                ${t("Try again", "Coba lagi")}

            </button>

        </section>
    `;

    document.getElementById("retry-button")
        ?.addEventListener("click", initialize);

}

function ensureStylesheet(id, path) {

    if (document.getElementById(id)) {
        return;
    }

    const link = document.createElement("link");

    link.id = id;

    link.rel = "stylesheet";

    link.href = new URL(
        path,
        import.meta.url
    ).href;

    document.head.append(link);

}

/* ==========================================
   VOLUNTEER READINESS LIFECYCLE
   ========================================== */

function destroyReadinessCenter() {

    readinessGeneration++;

    readinessOwner = null;

    if (readinessCenter) {

        readinessCenter.destroy();

        readinessCenter = null;

    }

}

function ensureReadinessStyles() {

    ensureStylesheet(
        "vt-readiness-styles",
        "../css/readiness-center.css"
    );

}

async function mountPassportReadiness() {

    destroyReadinessCenter();

    if (!currentUser || !app?.isConnected) {

        return;

    }

    const ticket = readinessGeneration;

    const owner = currentUser.id;

    readinessOwner = owner;

    const auth = await supabase.auth.getUser();

    if (

        auth.error ||

        auth.data?.user?.id !== owner ||

        ticket !== readinessGeneration ||

        currentUser?.id !== owner ||

        !app.isConnected

    ) {

        return;

    }

    ensureReadinessStyles();

    const component = createReadinessCenter({

        language

    });

    readinessCenter = component;

    component.element.id =
        "vt-passport-readiness";

    app.append(component.element);

    await component.load();

    if (

        ticket !== readinessGeneration ||

        currentUser?.id !== owner ||

        !component.element.isConnected

    ) {

        component.destroy();

        if (readinessCenter === component) {

            readinessCenter = null;

            readinessOwner = null;

        }

    }

}

/* ==========================================
   AUTHENTICATION
   ========================================== */

async function login() {

    try {

        await signInWithGoogle();

    } catch (error) {

        console.error(error);

        alert(
            t(
                "Sign-in failed. Please try again.",
                "Login gagal. Silakan coba kembali."
            )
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
        ?.addEventListener("click", login);

}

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

    if (authButton) {

        authButton.hidden = false;

        authButton.textContent = currentUser

            ? t("My Profile", "Profil Saya")

            : t("Sign in", "Masuk");

        authButton.onclick = () => {

            if (currentUser) {

                location.href = "./profile.html";

            } else {

                login();

            }

        };

    }

}

/* ==========================================
   LANGUAGE
   ========================================== */

function setupLanguage() {

    document.documentElement.lang = language;

    if (languageSelect) {

        languageSelect.value = language;

    }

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

languageSelect?.addEventListener(
    "change",
    () => {

        language =
            languageSelect.value === "id"
                ? "id"
                : "en";

        localStorage.setItem("vt.language", language);
        localStorage.setItem("vt-mission-language", language);
        location.reload();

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
                   aria-label="${t(
                       "Search missions",
                       "Cari misi"
                   )}"
                   placeholder="${t(
                       "Search missions...",
                       "Cari misi..."
                   )}">

            <select id="category-filter"
                    aria-label="${t(
                        "Mission category",
                        "Kategori misi"
                    )}">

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
                    aria-label="${t(
                        "Difficulty",
                        "Tingkat kesulitan"
                    )}">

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

                        <div class="vt-icon">
                            ${icons[mission.stamp_icon]
                                ?? categories[slug]?.icon
                                ?? "🌱"}
                        </div>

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
                            )} ${t("min", "menit")}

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

    if(currentUser){
        const total=missions.filter(m=>!m.is_team_mission&&m.slug!=="lead-together");
        const running=total.filter(m=>statusMap.get(m.id)==="in_progress");
        const count=total.filter(m=>statusMap.get(m.id)==="completed").length;
        const panel=document.createElement("section");
        panel.className="vt-card";
        const line=document.createElement("p");
        line.textContent=t("Saved progress","Progres tersimpan")+" · "+running.length+t(" in progress"," berjalan")+" · "+count+"/"+total.length+t(" completed"," selesai");
        const reload=document.createElement("button");
        reload.className="vt-button secondary";reload.type="button";reload.textContent=t("Refresh progress","Perbarui progres");reload.onclick=initialize;
        panel.append(line,reload);
        if(running.length){
            const link=document.createElement("a");link.className="vt-button";link.href=missionURL(running[0].slug);
            link.textContent=t("Continue ","Lanjutkan ")+localized(running[0],"title");panel.append(link);
        }
        search.closest(".vt-toolbar")?.before(panel);
    }
    search.addEventListener("input", renderCards);

    category.addEventListener("change", renderCards);

    difficulty.addEventListener("change", renderCards);

    renderCards();

}

/* ==========================================
   MISSION DETAIL
   ========================================== */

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
            t(
                "Mission not found",
                "Misi tidak ditemukan"
            )
        );

    }

    document.title =

        localized(mission, "title") +
        " | VolunTree";

    const progress = currentUser

        ? await getMyMissionProgress(mission.id)

        : null;

    const status =
        progress?.status ?? "not_started";

    const completed =
        status === "completed";

    const steps =
        localized(mission, "steps");

    if (!Array.isArray(steps) || !steps.length) {

        throw new Error(
            "Mission steps unavailable."
        );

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

                ← ${t("All missions", "Semua misi")}

            </a>

        </p>

        <section class="vt-hero">

            <div class="vt-icon">

                ${icons[mission.stamp_icon] ?? "🌱"}

            </div>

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

                    <div class="vt-stamp-icon">

                        ${icons[mission.stamp_icon] ?? "🏅"}

                    </div>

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

    /* ==========================================
       MISSION GUIDE INTEGRATION
       ========================================== */

    const guideStylesId =
        "vt-mission-guide-styles";

    ensureStylesheet(
        guideStylesId,
        "../css/mission-guide.css"
    );

    const missionForm =
        document.getElementById("mission-form");

    const guideSection =
        createMissionGuide(mission, language);

    const stepsCard =
        missionForm?.closest(".vt-card");

    if (stepsCard) {

        stepsCard.before(guideSection);

    }

    /* ==========================================
       COMPLETED MISSION CHECK
       ========================================== */

    if (progress?.id && !mission.is_team_mission && slug !== "lead-together") {
        const receipt = document.createElement("p");
        receipt.className = "vt-notice";
        receipt.textContent = completed ? t("Completion saved.", "Penyelesaian tersimpan.") :
            t("Progress saved. Continue this mission below.", "Progres tersimpan. Lanjutkan misi di bawah.");
        if(progress.started_at){
            const started=new Date(progress.started_at);
            if(Number.isFinite(+started))receipt.textContent+=t(" Started "," Dimulai ")+started.toLocaleString(language==="id"?"id-ID":"en-GB");
        }
        guideSection.before(receipt);
    }
    if (completed) return;

    // VT_FINAL_MISSION_GATE_V1

    // Individual automatic assessments are identified by the published server policy.
    let supportedAutomatic=false;
    let policy34=null;
    if(!mission.is_team_mission && mission.completion_type==="reflection" && slug!=="lead-together"){
        if(!currentUser){
            missionForm.hidden=true;
            const sign=document.createElement("button");
            sign.type="button";sign.className="vt-button";
            sign.textContent=t("Sign in to start","Masuk untuk memulai");
            sign.onclick=login;missionForm.before(sign);return;
        }
        const actor=currentUser.id;
        missionForm.hidden=true;
        missionForm.addEventListener("submit",event=>event.preventDefault());
        const {data,error}=await supabase.rpc("vt_my_mission_verification_policy",{p_mission_id:mission.id});
        if(currentUser?.id!==actor||!missionForm.isConnected)return;
        if(!error&&data?.success===true&&data.mission_id===mission.id)policy34=data;
        supportedAutomatic=policy34?.verification_mode==="automatic";
        if(!policy34){
            const retry=document.createElement("button");retry.type="button";retry.className="vt-button secondary";
            retry.textContent=t("Policy unavailable · Retry","Aturan misi belum terbaca · Coba lagi");
            retry.onclick=initialize;missionForm.before(retry);return;
        }
        if(supportedAutomatic&&!guideSection.querySelector(".vt-mission-assessment")){
            const {createMissionAssessment}=await import("./components/mission-assessment.js?v=avatarfix1");
            if(currentUser?.id!==actor||!missionForm.isConnected)return;
            const widget=createMissionAssessment({...mission,automatic34:true},language);
            if(widget)guideSection.append(widget);
        }
    }

    // VT_MASTER_REVIEW_GATE_V1
    if (slug === "lead-together") {
        missionForm.hidden = true;
        missionForm.querySelectorAll("input,textarea,button").forEach(n=>n.disabled=true);
        const panel = document.createElement("article");
        panel.className = "vt-card";
        const steps = document.createElement("ol");
        for(const step of [
            t("Create or join a four-member team.","Buat atau gabung ke tim berisi empat anggota."),
            t("When proposals are open, choose an eligible activity in Team Volunteering.","Jika pengajuan dibuka, pilih kegiatan yang sesuai di Kegiatan Tim."),
            t("Review the proposal together. Wait for safety and organizer approval before participating.","Tinjau usulan bersama. Tunggu persetujuan keamanan dan penyelenggara sebelum ikut."),
            t("After participation is verified, check the Team Changemaker badge in Passport.","Setelah partisipasi diverifikasi, cek lencana Team Changemaker di Paspor.")
        ]) {
            const li=document.createElement("li");li.textContent=step;steps.append(li);
        }
        const action=document.createElement("a");
        action.href="./teams.html#vt-team-activity-center";
        action.className="vt-button";
        action.textContent=t("Open team activities","Buka kegiatan tim");
        const title=document.createElement("h3");
        title.textContent=t("Lead Together · How to earn the badge","Lead Together · Cara meraih lencana");
        const note=document.createElement("p");
        note.textContent=t("This team mission awards a badge after verified participation. It does not add leaderboard XP.","Misi tim ini memberikan lencana setelah partisipasi terverifikasi. Tidak ada tambahan XP peringkat.");
        panel.append(title,note,steps,action);
        missionForm.before(panel);
        return;
    }
    if (!supportedAutomatic && !mission.is_team_mission && mission.completion_type === "review") {
        missionForm.hidden = true;
        missionForm.querySelectorAll("input,textarea,button").forEach(node => { node.disabled = true; });
        missionForm.addEventListener("submit", event => event.preventDefault());
        await mountReviewMission({ mission, steps, language, ownerId: currentUser?.id ?? null, anchor: missionForm, login });
        return;
    }

    if (!supportedAutomatic) {

        const notice = document.createElement("section");
        notice.className = "vt-card";

        const heading = document.createElement("h2");

        heading.textContent = mission.is_team_mission
            ? t("Team mission", "Misi tim")
            : t("Mission verification", "Verifikasi misi");

        const description = document.createElement("p");
        description.className = "vt-notice";

        description.textContent = mission.is_team_mission
            ? t(
                "Team reward verification is being prepared. You can explore the mission guide.",
                "Verifikasi penghargaan tim sedang disiapkan. Kamu dapat membaca panduan misi."
            )
            : t(
                "Verified submissions are not available yet. Explore the guide while verification is being prepared.",
                "Pengajuan terverifikasi belum tersedia. Baca panduan misi selama verifikasi disiapkan."
            );

        const back = document.createElement("a");

        back.href = "./missions.html";
        back.className = "vt-button secondary";

        back.textContent = t(
            "Explore other missions",
            "Jelajahi misi lainnya"
        );

        notice.append(heading, description, back);

        missionForm.before(notice);

        missionForm.hidden = true;

        missionForm.querySelectorAll(
            "input,textarea,button"
        ).forEach(element => {
            element.disabled = true;
        });

        missionForm.addEventListener(
            "submit",
            event => event.preventDefault()
        );

        if (
            currentUser &&
            mission.completion_type === "review" &&
            !mission.is_team_mission
        ) {

            const review = createMissionReviewStatus({
                missionId: mission.id,
                language
            });

            notice.after(review.element);

            await review.load();
        }

        return;
    }

    // VT_AUTO_CONTROLLER_V1

    const automaticMission=supportedAutomatic;

    if (automaticMission && currentUser) {

        const automaticOwner = currentUser.id;

        let automaticState = null;

        try {

            automaticState =
                await getAutomaticAssessmentState(
                    mission.id
                );

        } catch (error) {

            console.error(
                "Automatic assessment state unavailable",
                error
            );

        }

        if (
            currentUser?.id !== automaticOwner ||
            !missionForm?.isConnected
        ) {
            return;
        }

        if (
            automaticMission
        ) {

            const automaticAction =
                document.getElementById(
                    "mission-action"
                );

            const automaticMessage =
                document.getElementById(
                    "submission-message"
                );

            if (!automaticAction) return;

            const automaticNotice =
                document.createElement("p");

            automaticNotice.className = "vt-notice";

            missionForm.before(automaticNotice);

            missionForm.addEventListener(
                "submit",
                event => event.preventDefault()
            );

            if (!automaticState || policy34?.policy_enabled!==true || automaticState.preview_only !== false || automaticState.xp_enabled !== true) {

                missionForm.hidden = true;

                if(policy34?.policy_enabled!==true||automaticState?.preview_only===true){
                    automaticNotice.textContent=t("Practice only. This activity will not save progress or award XP.","Mode latihan. Kegiatan ini tidak menyimpan progres atau memberikan XP.");
                    return;
                }
                automaticNotice.textContent = t(

                    "Mission verification is temporarily unavailable. Reload the page before continuing.",

                    "Verifikasi misi sementara tidak tersedia. Muat ulang halaman sebelum melanjutkan."

                );

                return;

            }

            automaticNotice.textContent = t(

                "Complete the learning assessment to earn XP and your Passport Stamp. A written reflection is not required.",

                "Selesaikan asesmen pembelajaran untuk memperoleh XP dan Passport Stamp. Refleksi tertulis tidak diperlukan."

            );

            if (automaticState.mission_completed) {

                missionForm.hidden = true;

                return;

            }

            if (automaticState.mission_started) {

                missionForm.hidden = true;

                const target =
                    guideSection.querySelector(
                        ".vt-mission-assessment"
                    );

                if (target) {

                    const button =
                        document.createElement("button");

                    button.type = "button";

                    button.className = "vt-button";

                    button.textContent = t(

                        "Go to learning assessment",

                        "Buka asesmen pembelajaran"

                    );

                    button.addEventListener(
                        "click",
                        () => target.scrollIntoView({
                            behavior: "smooth",
                            block: "start"
                        })
                    );

                    automaticNotice.after(button);

                }

                return;

            }

            missionForm.hidden = true;

            const start =
                document.createElement("button");

            start.type = "button";

            start.className = "vt-button";

            start.textContent = t(
                "Start Mission",
                "Mulai Misi"
            );

            automaticNotice.after(start);
            // Keep the action above the guide so users can start before loading questions.
            guideSection.before(automaticNotice,start);

            const startStatus =
                document.createElement("p");

            startStatus.setAttribute(
                "role",
                "status"
            );

            start.after(startStatus);

            start.addEventListener(
                "click",
                async () => {

                    if (
                        start.disabled ||
                        currentUser?.id !== automaticOwner
                    ) return;

                    start.disabled = true;

                    try {

                        startStatus.textContent=t("Checking saved progress…","Memeriksa progres di server…");
                        const confirmed=await startMission(mission.id);
                        if(!confirmed?.id)throw Error("MISSION_WRITE_UNCONFIRMED");

                        if (
                            currentUser?.id !== automaticOwner
                        ) return;

                        await initialize();

                    } catch (error) {

                        console.error(error);

                        startStatus.textContent = t(

                            "Unable to start the mission. Please try again.",

                            "Misi gagal dimulai. Silakan coba kembali."

                        );

                        const code=String(error?.code||error?.message||"");
                        if(/^[A-Z0-9_]{4,40}$/.test(code))startStatus.textContent+=" ["+code+"]";
                        start.disabled = false;

                    }

                }
            );

            return;

        }

    }

    /* ==========================================
       MISSION FORM REFERENCES
       ========================================== */

    const action =
        document.getElementById("mission-action");

    const message =
        document.getElementById("submission-message");

    if (!action || !missionForm || !message) {

        throw new Error(
            "Mission form unavailable."
        );

    }

    /* ==========================================
       COMPLETION POLICY
       ========================================== */

    const completionPolicy =
        getCompletionPolicy(mission);

    if (!completionPolicy.allow_reflection) {

        action.disabled = true;

        action.hidden = true;

        missionForm.querySelectorAll(
            "input, textarea, button"
        ).forEach(element => {

            element.disabled = true;

        });

        missionForm.addEventListener(
            "submit",
            event => event.preventDefault()
        );

        const policyNotice =
            document.createElement("p");

        policyNotice.id =
            "vt-completion-policy-notice";

        policyNotice.className =
            "vt-notice";

        policyNotice.textContent =

            mission.completion_type === "review"

                ? t(
                    "Manual mission review is not available yet.",
                    "Verifikasi misi manual belum tersedia."
                )

                : t(
                    "This mission completion method is not available yet.",
                    "Metode penyelesaian misi ini belum tersedia."
                );

        missionForm.append(policyNotice);

        return;

    }

    /* ==========================================
       GUEST LOGIN
       ========================================== */

    if (!currentUser) {

        action.addEventListener("click", login);

        return;

    }

    /* ==========================================
       START MISSION
       ========================================== */

    if (status !== "in_progress") {

        action.addEventListener(
            "click",
            async () => {

                if (action.disabled || !teamReady) {

                    return;

                }

                action.disabled = true;

                message.textContent = "";

                try {

                    await startMission(mission.id);

                    await initialize();

                } catch (error) {

                    console.error(error);

                    message.className = "vt-error";

                    message.textContent = t(
                        "Unable to start the mission. Please try again.",
                        "Misi gagal dimulai. Silakan coba kembali."
                    );

                    action.disabled = !teamReady;

                }

            }
        );

        return;

    }

    /* ==========================================
       MISSION VALIDATION
       ========================================== */

    const reflection =
        document.getElementById("reflection");

    const counter =
        document.getElementById("reflection-counter");

    const checkboxes = [

        ...missionForm.querySelectorAll(
            ".mission-step"
        )

    ];

    if (!reflection || !counter) {

        throw new Error(
            "Reflection form unavailable."
        );

    }

    let submitting = false;

    function validate() {

        const text = reflection.value.trim();

        const length = Array.from(text).length;

        counter.textContent =
            `${length} / 2000`;

        action.disabled =

            submitting ||

            !teamReady ||

            checkboxes.length !== steps.length ||

            !checkboxes.every(
                checkbox => checkbox.checked
            ) ||

            length < 30 ||

            length > 2000;

    }

    reflection.addEventListener(
        "input",
        validate
    );

    checkboxes.forEach(checkbox => {

        checkbox.addEventListener(
            "change",
            validate
        );

    });

    validate();

    /* ==========================================
       COMPLETE MISSION
       ========================================== */

    missionForm.addEventListener(
        "submit",
        async event => {

            event.preventDefault();

            validate();

            if (action.disabled || submitting) {

                return;

            }

            if (!confirm(
                t(
                    "Have you completed all mission activities?",
                    "Apakah seluruh kegiatan misi sudah kamu selesaikan?"
                )
            )) {

                return;

            }

            submitting = true;

            action.disabled = true;

            message.textContent = "";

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

                console.error(error);

                message.className = "vt-error";

                message.textContent = t(
                    "Unable to complete the mission. Please check the requirements and try again.",
                    "Misi gagal diselesaikan. Periksa persyaratan dan coba kembali."
                );

                submitting = false;

                validate();

            }

        }
    );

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

                <p class="vt-muted">

                    VOLUNTREE DIGITAL PASSPORT

                </p>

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

        <section class="vt-section">

            <h2>
                ${t("Your progress", "Progresmu")}
            </h2>

            <div class="vt-grid">

                ${progressCategories.map(category => `

                    <article class="vt-card">

                        <div class="vt-icon">

                            ${categories[category.slug]?.icon
                                ?? "🌱"}

                        </div>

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

                        <div class="vt-stamp-icon">

                            ${icons[stamp.icon] ?? "🏅"}

                        </div>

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

                            <span
                                class="vt-passport-verification"
                                data-method="${escapeHTML(
                                    item.completion_method || "unknown"
                                )}"
                                style="display:block;margin-top:0.35rem;font-weight:600;"
                            >
                                ${escapeHTML(
                                    passportVerificationLabel(
                                        item.completion_method
                                    )
                                )}
                            </span>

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

    if (!app) {

        console.error(
            "MISSION_APPLICATION_UNAVAILABLE"
        );

        return;

    }

    if (initializationRunning) {

        initializationRequested = true;

        return;

    }

    initializationRunning = true;

    destroyReadinessCenter();

    if (languageSelect) {

        languageSelect.disabled = true;

    }

    try {

        showLoading();

        setupLanguage();

        await setupAuthentication();

        /* DIGITAL PASSPORT */

        if (page === "passport.html") {

            await renderPassport();

            if (currentUser) {

                try {

                    await mountPassportReadiness();

                } catch (error) {

                    destroyReadinessCenter();

                    console.error(
                        "READINESS_MOUNT_FAILED",
                        error.name
                    );

                }

            }

        /* MISSION DETAIL */

        } else if (page === "mission-detail.html") {

            await renderMissionDetail();

        /* MISSIONS DIRECTORY */

        } else {

            await renderMissions();

        }

    } catch (error) {

        destroyReadinessCenter();

        showError(error);

    } finally {

        app.setAttribute(
            "aria-busy",
            "false"
        );

        if (languageSelect) {

            languageSelect.disabled = false;

        }

        initializationRunning = false;

        if (initializationRequested) {

            initializationRequested = false;

            queueMicrotask(() => {

                initialize();

            });

        }

    }

}

/* ==========================================
   SESSION PROTECTION
   ========================================== */

supabase.auth.onAuthStateChange(
    (event, session) => {

        const nextOwner =
            session?.user?.id ?? null;

        if (

            event === "SIGNED_OUT" ||

            (
                readinessOwner !== null &&
                readinessOwner !== nextOwner
            )

        ) {

            destroyReadinessCenter();

        }

    }
);

/* ==========================================
   BROWSER NAVIGATION RECOVERY
   ========================================== */

window.addEventListener(
    "pagehide",
    () => {

        destroyReadinessCenter();

    }
);

window.addEventListener(
    "pageshow",
    event => {

        if (event.persisted) {

            initialize();

        }

    }
);

/* ==========================================
   START APPLICATION
   ========================================== */

initialize();


function passportVerificationLabel(method) {

    switch (method) {

        case "assessment_verified":

            return t(
                "Assessment verified",
                "Terverifikasi melalui asesmen"
            );

        case "moderator_verified":

            return t(
                "Moderator verified",
                "Terverifikasi moderator"
            );

        case "self_reported":

            return t(
                "Self reported",
                "Laporan mandiri"
            );

        default:

            return t(
                "Verification unavailable",
                "Verifikasi tidak tersedia"
            );

    }

}

// VT_PASSPORT_VERIFICATION_LABEL
