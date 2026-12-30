import { supabase } from "./supabase.js";

import {

    signInWithGoogle

} from "./services/auth.service.js";

import {

    createTeam,
    joinTeam,
    leaveTeam,
    getMyTeam

} from "./services/team.service.js";

/* ==========================================
   APPLICATION STATE
   ========================================== */

const app = document.getElementById("team-app");

const authButton =
    document.getElementById("auth-button");

const languageSelect =
    document.getElementById("language-select");

const page = location.pathname
    .split("/")
    .pop();



let currentUser = null;

let language =

    localStorage.getItem(
        "vt-mission-language"
    ) === "id"

        ? "id"
        : "en";

/* ==========================================
   UTILITIES
   ========================================== */

function t(en, id) {

    return language === "id" ? id : en;

}

function escapeHTML(value) {

    return String(value ?? "")

        .replaceAll("&", "&amp;")

        .replaceAll("<", "&lt;")

        .replaceAll(">", "&gt;")

        .replaceAll('"', "&quot;")

        .replaceAll("'", "&#39;");

}

function formatNumber(value) {

    if (value === null || value === undefined ||
        value === "") return "—";

    const number = Number(value);

    if (!Number.isFinite(number)) return "—";

    return number.toLocaleString(

        language === "id"

            ? "id-ID"
            : "en-GB"

    );

}

function teamName(team) {

    return team?.name

        ?? team?.team_name

        ?? t("Unnamed team", "Tim tanpa nama");

}



function teamId(team) {

    return team?.id

        ?? team?.team_id

        ?? null;

}

function roleName(role) {

    const roles = {

        leader: t("Leader", "Pemimpin"),

        member: t("Member", "Anggota"),

        captain: t("Captain", "Kapten"),

        owner: t("Owner", "Pemilik")

    };

    return roles[role] ?? role ?? "";

}

function getErrorMessage(error) {

    return error?.message

        ?? t(

            "Something went wrong.",

            "Terjadi kesalahan."

        );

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
                    "Unable to load the page",
                    "Halaman gagal dimuat"
                )}

            </h2>

            <p>

                ${escapeHTML(
                    getErrorMessage(error)
                )}

            </p>

            <button id="retry-button"
                    class="vt-button">

                ${t("Try again", "Coba lagi")}

            </button>

        </section>

    `;

    document.getElementById("retry-button")
        .addEventListener("click", initialize);

}

/* ==========================================
   AUTHENTICATION
   ========================================== */

async function login() {

    try {

        await signInWithGoogle();

    } catch (error) {

        alert(getErrorMessage(error));

    }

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

function renderLoginRequired() {

    app.innerHTML = `

        <section class="vt-hero">

            <h1>

                ${t(
                    "Grow together. Lead together.",
                    "Tumbuh bersama. Memimpin bersama."
                )}

            </h1>

            <p>

                ${t(
                    "Connect with other students and collaborate on meaningful missions.",
                    "Terhubung dengan pelajar lain dan berkolaborasi dalam misi bermakna."
                )}

            </p>

        </section>

        <section class="vt-card vt-empty">

            <h2>

                ${t(
                    "Sign in to continue",
                    "Masuk untuk melanjutkan"
                )}

            </h2>

            <p>

                ${t(
                    "Create or join a team and discover your community.",
                    "Buat atau bergabung dengan tim dan temukan komunitasmu."
                )}

            </p>

            <button id="page-login"
                    class="vt-button">

                ${t("Sign in", "Masuk")}

            </button>

        </section>

    `;

    document.getElementById("page-login")
        .addEventListener("click", login);

}

/* ==========================================
   LANGUAGE
   ========================================== */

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

        if (
            link.getAttribute("href") ===
            "./" + page
        ) {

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

        localStorage.setItem("vt.language", language);
        localStorage.setItem("vt-mission-language", language);
        location.reload();

    }

);

/* ==========================================
   FORM HANDLER
   ========================================== */

function bindForm(id, callback) {

    const form = document.getElementById(id);

    form.addEventListener(
        "submit",
        async event => {

            event.preventDefault();

            const button =
                form.querySelector(
                    'button[type="submit"]'
                );

            const message =
                form.querySelector(
                    ".team-form-message"
                );

            const values = new FormData(form);

            const originalText =
                button.textContent;

            button.disabled = true;

            languageSelect.disabled = true;

            button.textContent =

                t("Processing...", "Memproses...");

            message.textContent = "";

            try {

                await callback(values);

                await initialize();

            } catch (error) {

                console.error(error);

                message.className =
                    "team-form-message vt-error";

                message.textContent =
                    getErrorMessage(error);

            } finally {

                button.disabled = false;

                button.textContent = originalText;

                languageSelect.disabled = false;

            }

        }
    );

}

/* ==========================================
   NO TEAM STATE
   ========================================== */

function renderNoTeam() {

    app.innerHTML = `

        <section class="vt-hero">

            <h1>

                ${t(
                    "Grow together. Lead together.",
                    "Tumbuh bersama. Memimpin bersama."
                )}

            </h1>

            <p>

                ${t(
                    "Build meaningful connections with students from different schools and create a positive impact together.",
                    "Bangun hubungan dengan pelajar dari berbagai sekolah dan ciptakan dampak positif bersama."
                )}

            </p>

        </section>

        <section class="team-grid">

            <article class="vt-card">

                <h2>

                    ${t("Create a team", "Buat tim")}

                </h2>

                <p class="vt-muted">

                    ${t(
                        "Start your own team and invite other students.",
                        "Bentuk timmu dan undang pelajar lainnya."
                    )}

                </p>

                <form id="create-team-form"
                      class="team-form">

                    <label>

                        ${t("Team name", "Nama tim")}

                        <input type="text"

                               name="name"

                               placeholder="Green Changemakers"

                               required>

                    </label>

                    <label>

                        ${t(
                            "Team description (optional)",
                            "Deskripsi tim (opsional)"
                        )}

                        <textarea

                            name="description"

                            placeholder="${t(
                                "What is your team's goal?",
                                "Apa tujuan timmu?"
                            )}">

                        </textarea>

                    </label>

                    <label>

                        ${t(
                            "Your school name",
                            "Nama sekolahmu"
                        )}

                        <input type="text"

                               name="schoolName"

                               required>

                    </label>

                    <button type="submit"

                            class="vt-button vt-full">

                        ${t("Create team", "Buat tim")}

                    </button>

                    <p class="team-form-message"

                       role="status"

                       aria-live="polite">

                    </p>

                </form>

            </article>

            <article class="vt-card">

                <h2>

                    ${t("Join a team", "Gabung tim")}

                </h2>

                <p class="vt-muted">

                    ${t(
                        "Use an invitation code from your team leader.",
                        "Gunakan kode undangan dari pemimpin tim."
                    )}

                </p>

                <form id="join-team-form"
                      class="team-form">

                    <label>

                        ${t(
                            "Invitation code",
                            "Kode undangan"
                        )}

                        <input type="text"

                               name="inviteCode"

                               autocomplete="off"

                               autocapitalize="characters"

                               required>

                    </label>

                    <label>

                        ${t(
                            "Your school name",
                            "Nama sekolahmu"
                        )}

                        <input type="text"

                               name="schoolName"

                               required>

                    </label>

                    <button type="submit"

                            class="vt-button vt-full">

                        ${t("Join team", "Gabung tim")}

                    </button>

                    <p class="team-form-message"

                       role="status"

                       aria-live="polite">

                    </p>

                </form>

            </article>

        </section>

        <section class="vt-card vt-section">

            <h2>

                ${t(
                    "Why collaborate?",
                    "Mengapa berkolaborasi?"
                )}

            </h2>

            <div class="team-requirement">

                <div>

                    <strong>

                        ${t(
                            "Cross-school collaboration",
                            "Kolaborasi antar sekolah"
                        )}

                    </strong>

                    <p class="vt-muted">

                        ${t(
                            "Connect with students from different backgrounds.",
                            "Terhubung dengan pelajar dari berbagai latar belakang."
                        )}

                    </p>

                </div>

            </div>

            <div class="team-requirement">

                <div>

                    <strong>Lead Together</strong>

                    <p class="vt-muted">

                        ${t(
                            "Explore a collaborative team mission.",
                            "Jelajahi misi kolaboratif bersama tim."
                        )}

                    </p>

                </div>

            </div>

            

        </section>

    `;

    bindForm(

        "create-team-form",

        async values => {

            const name =
                String(values.get("name")).trim();

            const description =
                String(values.get("description")).trim();

            const schoolName =
                String(values.get("schoolName")).trim();

            if (!name || !schoolName) {

                throw new Error(

                    t(
                        "Team and school name are required.",
                        "Nama tim dan sekolah wajib diisi."
                    )

                );

            }

            await createTeam({

                name,

                description,

                schoolName

            });

        }

    );

    bindForm(

        "join-team-form",

        async values => {

            const inviteCode =

                String(values.get("inviteCode"))
                    .trim()
                    .toUpperCase();

            const schoolName =

                String(values.get("schoolName"))
                    .trim();

            if (!inviteCode || !schoolName) {

                throw new Error(

                    t(
                        "Invitation code and school name are required.",
                        "Kode undangan dan nama sekolah wajib diisi."
                    )

                );

            }

            await joinTeam({

                inviteCode,

                schoolName

            });

        }

    );

}

/* ==========================================
   TEAM MEMBERS
   ========================================== */

function renderMembers(team) {

    if (!Array.isArray(team.members)) {

        return `

            <p class="vt-muted">

                ${t(
                    "Member details are unavailable.",
                    "Detail anggota tidak tersedia."
                )}

            </p>

        `;

    }

    if (!team.members.length) {

        return `

            <p class="vt-muted">

                ${t(
                    "No team members available.",
                    "Belum ada data anggota."
                )}

            </p>

        `;

    }

    return team.members.map(member => {

        const name =

            member.display_name

            ?? member.full_name

            ?? member.name

            ?? t("Member", "Anggota");

        const initial =

            Array.from(name)[0]?.toUpperCase()

            ?? "V";

        return `

            <article class="team-member">

                <div class="team-member-avatar">

                    ${escapeHTML(initial)}

                </div>

                <div class="team-member-info">

                    <strong>

                        ${escapeHTML(name)}

                    </strong>

                    <p class="vt-muted">

                        ${escapeHTML(
                            member.school_name ?? ""
                        )}

                    </p>

                </div>

                <span class="vt-tag">

                    ${escapeHTML(
                        roleName(member.role)
                    )}

                </span>

            </article>

        `;

    }).join("");

}

/* ==========================================
   MY TEAM
   ========================================== */

function renderMyTeam(team) {

    const schoolCount = Number(

        team.school_count ?? 0

    );

    const ready = schoolCount >= 2;

    const inviteCode = team.invite_code ?? "";

    app.innerHTML = `

        <section class="vt-hero">

            <span class="vt-tag leadership">

                ${escapeHTML(
                    roleName(team.my_role)
                )}

            </span>

            <h1 style="margin-top:16px">

                ${escapeHTML(teamName(team))}

            </h1>

            <p class="team-description">${escapeHTML(team.description ?? "")}</p>

        </section>

        <section class="vt-stats">

            <article class="vt-card">

                <span class="vt-stat-value">

                    ${formatNumber(
                        team.member_count
                    )}

                </span>

                ${t("Members", "Anggota")}

            </article>

            <article class="vt-card">

                <span class="vt-stat-value">

                    ${formatNumber(
                        team.school_count
                    )}

                </span>

                ${t("Schools", "Sekolah")}

            </article>

            

            <article class="vt-card">

                <span class="vt-stat-value">

                    ${ready ? t("Yes","Ya") : "—"}

                </span>

                ${t(
                    "Mission eligibility",
                    "Kelayakan misi"
                )}

            </article>

        </section>

        <section class="team-grid vt-section">

            <div class="vt-stack">

                <article class="vt-card">

                    <h2>

                        ${t("Team members", "Anggota tim")}

                    </h2>

                    ${renderMembers(team)}

                </article>

                ${inviteCode ? `

                    <article class="vt-card">

                        <h2>

                            ${t(
                                "Invite your friends",
                                "Undang temanmu"
                            )}

                        </h2>

                        <p class="vt-muted">

                            ${t(
                                "Share this code only with people you want to invite.",
                                "Bagikan kode ini hanya kepada orang yang ingin kamu undang."
                            )}

                        </p>

                        <div class="team-invitation">

                            <div class="team-invite-code"

                                 id="team-invite-code">

                                ${escapeHTML(inviteCode)}

                            </div>

                            <button id="copy-invite"

                                    class="vt-button vt-full">

                                ${t(
                                    "Copy invitation code",
                                    "Salin kode undangan"
                                )}

                            </button>

                            <p id="copy-status"

                               role="status"

                               aria-live="polite">

                            </p>

                        </div>

                    </article>

                ` : team.my_role === "member" ? `

    <article class="vt-card team-invite-leader-notice">

        <h2>
            ${t("Invite your friends", "Undang temanmu")}
        </h2>

        <div class="team-invitation">

            <span class="vt-tag leadership">
                ${t("Leader only", "Khusus pemimpin")}
            </span>

            <h3 style="margin-top:16px">
                ${t(
                    "Invitation code restricted",
                    "Kode undangan khusus pemimpin"
                )}
            </h3>

            <p class="vt-muted">
                ${t(
                    "Only the team leader can view and share the invitation code. Contact your team leader if you want to invite a new member.",
                    "Hanya pemimpin tim yang dapat melihat dan membagikan kode undangan. Hubungi pemimpin tim jika kamu ingin mengundang anggota baru."
                )}
            </p>

        </div>

        <p class="vt-muted" style="margin-top:16px">
            ${t(
                "This restriction helps keep team membership secure.",
                "Pembatasan ini membantu menjaga keamanan keanggotaan tim."
            )}
        </p>

    </article>

` : ""}

            </div>

            <div class="vt-stack">

                <article class="vt-card">

                    <h2>

                        Lead Together

                    </h2>

                    <p class="vt-muted">

                        ${t(
                            "Lead a meaningful collaborative action with students from at least two schools.",
                            "Pimpin aksi kolaboratif bersama pelajar dari minimal dua sekolah."
                        )}

                    </p>

                    <div class="vt-tags">

                        <span class="vt-tag leadership">

                            Leadership

                        </span>

                        <span class="vt-tag">

                            ${t("Team activity", "Aktivitas tim")}

                        </span>

                    </div>

                    <div class="vt-notice">

                        <strong class="${
                            ready

                                ? "vt-success"

                                : "vt-muted"
                        }">

                            ${ready

                                ? t(
                                    " Requirement met",
                                    " Syarat terpenuhi"
                                )

                                : t(
                                    "More schools needed",
                                    "Membutuhkan sekolah lain"
                                )}

                        </strong>

                        <p style="margin-bottom:0">

                            ${formatNumber(
                                team.school_count
                            )}

                            / 2

                            ${t("schools", "sekolah")}

                        </p>

                    </div>

                    ${progressBar(
                        Math.min(100, schoolCount / 2 * 100)
                    )}

                    <a href="./mission-detail.html?slug=lead-together"

                       class="vt-button vt-full">

                        ${t("Explore mission", "Lihat misi")}

                    </a>

                </article>

                

                <article class="vt-card">

                    <h2>

                        ${t(
                            "Team membership",
                            "Keanggotaan tim"
                        )}

                    </h2>

                    <button id="leave-team"

                            class="team-action-danger">

                        ${t("Leave team", "Keluar dari tim")}

                    </button>

                    <p id="leave-message"

                       role="status"

                       aria-live="polite">

                    </p>

                </article>

            </div>

        </section>

    `;

    const copyButton =

        document.getElementById("copy-invite");

    copyButton?.addEventListener(

        "click",

        async () => {

            const status =

                document.getElementById("copy-status");

            try {

                await navigator.clipboard.writeText(
                    String(inviteCode)
                );

                status.className = "vt-success";

                status.textContent =

                    t("Code copied!", "Kode disalin!");

            } catch {

                status.textContent =

                    t(
                        "Select the code and copy it manually.",
                        "Pilih kode dan salin secara manual."
                    );

            }

        }

    );

    document.getElementById("leave-team")
        .addEventListener(

            "click",

            async event => {

                const confirmed = confirm(

                    t(
                        "Are you sure you want to leave this team?",
                        "Apakah kamu yakin ingin keluar dari tim?"
                    )

                );

                if (!confirmed) return;

                const button = event.currentTarget;

                button.disabled = true;

                languageSelect.disabled = true;

                try {

                    await leaveTeam();

                    await initialize();

                } catch (error) {

                    const message = document

                        .getElementById("leave-message");

                    message.className = "vt-error";

                    message.textContent =

                        getErrorMessage(error);

                } finally {

                    button.disabled = false;

                    languageSelect.disabled = false;

                }

            }

        );

}

function progressBar(value) {

    const percentage = Math.max(

        0,

        Math.min(100, Number(value) || 0)

    );

    return `

        <div class="vt-progress"

             role="progressbar"

             aria-label="${t(
                 "School requirement",
                 "Persyaratan sekolah"
             )}"

             aria-valuemin="0"

             aria-valuemax="100"

             aria-valuenow="${percentage}">

            <div style="width:${percentage}%"></div>

        </div>

    `;

}

/* ==========================================
   TEAM PAGE
   ========================================== */

async function renderTeams() {

    document.title = "Teams | VolunTree";

    if (!currentUser) {

        renderLoginRequired();

        return;

    }

    const team = await getMyTeam();

    if (team) {

        renderMyTeam(team);
        // VT_E2_DISCUSSION_RESTORE
        const key = teamId(team);
        const discussionUser = currentUser?.id;

        if (key != null && discussionUser) {
            const room = document.createElement("section");
            room.id = "team-chat";
            room.dataset.vtTeamDiscussion = "shared";
            room.className = "vt-talk";
            room.setAttribute("aria-label",t("Team discussion","Diskusi tim"));
            app.append(room);
            if (location.hash === "#team-chat") room.scrollIntoView?.({block:"start"});
            import("./room29.js?v=chat34").then(({mountRoom}) => {
                if (!room.isConnected || currentUser?.id !== discussionUser) return;
                mountRoom(room, String(key), discussionUser, language);
            }).catch(() => {
                if (room.isConnected) room.textContent = t(
                    "R34 · Team chat failed to load. Reload this page.",
                    "R34 · Obrolan tim gagal dimuat. Muat ulang halaman ini."
                );
            });
        }

    } else {

        renderNoTeam();

    }

}

/* ==========================================
   INITIALIZATION
   ========================================== */

async function initialize() {

    showLoading();

    setupLanguage();

    languageSelect.disabled = true;

    try {

        await setupAuthentication();

        await renderTeams();

    } catch (error) {

        showError(error);

    } finally {

        app.setAttribute("aria-busy", "false");

        languageSelect.disabled = false;

    }

}

initialize();
// VT_RAPID_NONCOMPETITIVE_TEAM_V1
