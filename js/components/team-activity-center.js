const copy29 = (en, id) => document.documentElement.lang === "id" ? id : en;
import { supabase } from "../supabase.js";

// VT_TEAM_ACTIVITY_CENTER_V2

const page = location.pathname.split("/").pop();
const slug = new URLSearchParams(location.search).get("slug");

const supported =
    page === "teams.html" ||
    page === "passport.html" ||
    (page === "mission-detail.html" &&
        slug === "lead-together");

function el(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = String(text);
    if (className) node.className = className;
    return node;
}

function button(text, action, disabled = false) {
    const node = el("button", text, "vt-button");
    node.type = "button";
    node.disabled = disabled;
    node.addEventListener("click", action);
    return node;
}

async function rpc(name, args = {}) {
    const { data, error } =
        await supabase.rpc(name, args);

    if (error) throw error;
    return data;
}

function label54(code) {
    const options = {
        pending_screening: ["Awaiting safety review", "Menunggu pemeriksaan keamanan"],
        agreement_open: ["Member decision stage", "Tahap keputusan anggota"],
        verified: ["Verified", "Terverifikasi"], rejected: ["Rejected", "Ditolak"],
        cancelled: ["Cancelled", "Dibatalkan"], invalidated: ["No longer valid", "Tidak berlaku lagi"],
        agreed: ["Agreed", "Setuju"], declined: ["Declined", "Menolak"], withdrawn: ["Withdrawn", "Ditarik"],
        pending: ["No decision yet", "Belum memutuskan"]
    };
    return Object.hasOwn(options, code) ? copy29(...options[code]) : String(code || "—");
}

function journey54(state, earned) {
    const t = copy29;
    const card = el("section", "", "vt-card");
    card.id = "vt-journey54";
    card.style.cssText = "min-width:0;overflow-wrap:anywhere;box-sizing:border-box";
    const joined = state.has_team === true;
    const count = joined ? Number(state.member_count) : 0;
    const full = count === 4;
    const open = state.live_proposals === true;
    const consent = state.live_agreements === true;
    const eligible = state.eligibility?.eligible === true;
    const active = (state.activities || []).find(x => ["pending_screening", "agreement_open"].includes(x.status));
    const heading = el("h3", t("Lead Together · Team journey", "Lead Together · Perjalanan tim"));
    card.append(heading);
    const list = el("dl");
    list.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,175px),1fr));gap:12px;margin:16px 0";
    function tile(name, value) {
        const box = el("div");
        box.style.cssText = "padding:13px;border-radius:14px;background:rgba(116,154,88,.12);min-width:0";
        const title = el("dt", name), desc = el("dd", value);
        title.style.fontSize = ".88em";
        desc.style.cssText = "font-weight:650;margin:4px 0 0";
        box.append(title, desc); list.append(box);
    }
    tile(t("Team members", "Anggota tim"), joined ? (Number.isInteger(count) ? count + "/4" : "—") : t("No team", "Belum ada tim"));
    tile(t("Your membership", "Keanggotaanmu"), eligible ? t("Eligible", "Memenuhi syarat") : t("Check status", "Periksa status"));
    tile(t("New proposals", "Usulan baru"), open ? t("Open", "Dibuka") : t("Paused", "Dijeda"));
    tile(t("Member agreements", "Persetujuan anggota"), consent ? t("Open", "Dibuka") : t("Paused", "Dijeda"));
    card.append(list);
    const summary = !joined ? t("Create or join a team.", "Buat tim atau bergabung dengan tim yang sudah ada.") :
        !full ? t("A team needs four members.", "Lengkapi tim hingga empat anggota.") :
            !open ? t("Your team is full. New proposals are paused for everyone. You can still explore activities and discuss them with your team.", "Tim kamu sudah lengkap. Pengajuan baru sedang dijeda untuk semua tim. Kamu tetap bisa mencari kegiatan dan berdiskusi dengan anggota.") :
                t("Your team is full. Check each member’s eligibility and the organizer’s requirements.", "Tim sudah lengkap. Periksa kelayakan tiap anggota dan persyaratan penyelenggara.");
    card.append(el("p", summary));
    if (!eligible) {
        const hints = {
            membership_suspended: t("Membership suspended. Contact the administrator.", "Keanggotaan ditangguhkan. Hubungi admin."),
            membership_expired: t("Your membership has expired. Request a review.", "Keanggotaanmu kedaluwarsa. Minta peninjauan ulang."),
            complete_profile: t("Complete your profile in Passport.", "Lengkapi profilmu di Paspor."),
            verification_required: t("Your membership needs verification.", "Keanggotaanmu perlu diverifikasi."),
            membership_review_required: t("Your membership needs another review.", "Keanggotaanmu perlu ditinjau ulang.")
        };
        card.append(el("p", hints[state.eligibility?.reason] || t("Check your membership in Passport.", "Periksa keanggotaanmu di Paspor.")));
    }
    if (active) card.append(el("p", t("Latest open proposal: ", "Usulan aktif terbaru: ") + label54(active.status)));
    const actions = el("div");
    actions.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;margin:14px 0";
    const link = (href, label) => {
        const a = el("a", label, "vt-button secondary"); a.href = href;
        a.style.cssText = "white-space:normal;max-width:100%;box-sizing:border-box;text-align:center";
        actions.append(a);
    };
    if (page !== "teams.html") link("./teams.html", t("Manage team", "Kelola tim"));
    if (joined) {
        link("./volunteers.html", t("Explore activities", "Jelajahi kegiatan"));
        link(page === "teams.html" ? "#team-chat" : "./teams.html#team-chat", t("Team chat", "Obrolan tim"));
    } else if (page === "teams.html") {
        const go = button(eligible ? t("Find team forms", "Ke formulir tim") : t("Check verification", "Cek verifikasi"), () => {
            const form = document.querySelector("#create-team-form, #join-team-form, #team-app, #journey-content");
            form?.scrollIntoView({ block: "center" });
        }); actions.append(go);
    }
    if (earned || !eligible) link("./passport.html", t("View Passport", "Lihat Paspor"));
    card.append(actions);
    const guide = el("details");
    guide.append(el("summary", t("How to earn Team Changemaker", "Cara mendapatkan Team Changemaker")));
    const steps = el("ol");
    steps.style.cssText = "padding-inline-start:1.5em;line-height:1.6";
    for (const line of [
        t("Form a team of four verified members from at least two schools in one age group.", "Bentuk tim berisi empat anggota terverifikasi dari minimal dua sekolah dalam kelompok usia yang sama."),
        t("The leader proposes one eligible activity.", "Ketua tim mengajukan satu kegiatan yang sesuai."),
        t("Wait for safety screening. Each member decides independently when agreements open.", "Tunggu pemeriksaan keamanan. Setiap anggota memutuskan sendiri saat persetujuan dibuka."),
        t("Confirm organizer permission, supervision and any guardian requirements before participating.", "Sebelum ikut, pastikan izin penyelenggara, pendampingan, dan izin wali jika diperlukan."),
        t("An independent administrator must verify actual participation. Four agreements alone do not earn the badge.", "Admin independen harus memverifikasi partisipasi nyata. Empat persetujuan saja belum menghasilkan lencana.")
    ]) steps.append(el("li", line));
    guide.append(steps); card.append(guide); return card;
}

function mount() {
    if (!supported) return;

    if (document.getElementById(
        "vt-team-activity-center"
    )) return;

    const root = el("section", "", "vt-card");
    root.id = "vt-team-activity-center";
    root.style.cssText =
        "max-width:1100px;margin:24px auto;padding:24px";

    const content = el("div");
    const status = el("p");

    status.setAttribute("role", "status");
    content.setAttribute("aria-live", "polite");

    let generation = 0;
    let owner = null;
    let busy = false;

    const refresh = button(
        copy29("Load team activities", "Muat kegiatan tim"),
        load
    );

    async function write(name, args) {
        if (busy || !owner || refresh.disabled) return;

        busy = true;
        refresh.disabled = true;
        const ticket = generation;
        const actor = owner;

        content.querySelectorAll(
            "button,select"
        ).forEach(node => {
            node.disabled = true;
        });

        try {
            const auth =
                await supabase.auth.getUser();

            if (
                auth.error ||
                auth.data?.user?.id !== actor ||
                ticket !== generation
            ) {
                throw new Error("SESSION_CHANGED");
            }

            const result = await rpc(name, args);

            if (result?.success !== true) {
                throw new Error("ACTION_UNCONFIRMED");
            }

            if (ticket === generation) {
                await load();
            }

        } catch (error) {
            if (ticket === generation) {
                status.textContent =
                    copy29("Action could not be confirmed. Reload activities.", "Tindakan belum terkonfirmasi. Muat ulang kegiatan.");
            }

            console.warn("VT_TEAM_ACTIVITY_ACTION_ERROR", error?.code || "UNCONFIRMED");
        } finally {
            busy = false;
            refresh.disabled = false;
        }
    }

    async function load() {
        const ticket = ++generation;

        refresh.disabled = true;
        content.replaceChildren();
        status.textContent = copy29("Loading...", "Memuat...");

        try {
            const auth =
                await supabase.auth.getUser();

            if (
                auth.error ||
                !auth.data?.user
            ) {
                throw new Error("LOGIN_REQUIRED");
            }

            const actor = auth.data.user.id;
            owner = actor;

            const state = await rpc(
                "vt_team_activity_center"
            );

            const confirmed =
                await supabase.auth.getUser();

            if (ticket !== generation) return;

            if (
                confirmed.error ||
                confirmed.data?.user?.id !== actor ||
                state?.success !== true
            ) {
                throw new Error("INVALID_STATE");
            }

            content.replaceChildren();
            status.textContent = "";

            const badges = Array.isArray(state.badges)
                ? state.badges : [];

            const earned = badges.some(
                b => b.badge_code === "team-changemaker"
            );

            if (page !== "passport.html") content.append(journey54(state, earned));
            if (page === "mission-detail.html") {

                // VT_LEAD_TOGETHER_STATUS_V1

                const missionStatus =
                    await rpc("vt_my_lead_together");

                const sessionCheck =
                    await supabase.auth.getUser();

                if (ticket !== generation) return;

                if (
                    sessionCheck.error ||
                    sessionCheck.data?.user?.id !== actor ||
                    missionStatus?.success !== true
                ) {
                    throw new Error("INVALID_MISSION_STATUS");
                }

                // VT_LEAD_TOGETHER_EXPERIENCE_V1
                // Presentation only. No changes to mission completion.

                const missionComplete = missionStatus.completed === true;


                const missionPanel = el(
                    "article",
                    "",
                    "vt-card vt-lead-mission"
                );

                missionPanel.dataset.missionState =
                    missionComplete ? "completed" : "pending";

                const missionEyebrow = el(
                    "p",
                    copy29("Collective Impact Mission", "Misi bersama"),
                    "vt-lead-mission-eyebrow"
                );

                const missionHeading = el(
                    "h3",
                    "Lead Together",
                    "vt-lead-mission-title"
                );

                const missionIndicator = el(
                    "span",
                    missionComplete
                        ? copy29("Mission completed", "Misi selesai")
                        : copy29("Not verified", "Belum diverifikasi"),
                    "vt-lead-mission-status"
                );

                const missionMessage = el(
                    "p",
                    missionStatus.completed
                        ? copy29("Mission completed - verified team contribution.", "Misi selesai. Kontribusi tim terverifikasi.")
                        : copy29("Mission pending verified team participation.", "Misi memerlukan verifikasi partisipasi tim."),
                    "vt-lead-mission-message"
                );

                const requirements = el(
                    "section",
                    "",
                    "vt-lead-mission-requirements"
                );

                const requirementsHeading = el(
                    "h4",
                    copy29("Mission requirements", "Syarat misi")
                );

                const requirementsNote = el(
                    "p",
                    copy29("These requirements are informational, not a live progress tracker.", "Daftar ini menjelaskan syarat misi. Status verifikasi ada di atas.")
                );

                const requirementList = el("ol");

                const requirementItems = [
                    [
                        copy29("Team membership", "Keanggotaan tim"),
                        copy29("A team needs four members to propose an activity.", "Tim perlu empat anggota untuk mengajukan kegiatan.")
                    ],
                    [
                        copy29("Activity eligibility", "Kelayakan kegiatan"),
                        copy29("Applicable age, supervision and safety requirements.", "Penuhi syarat usia, pendampingan, dan keamanan.")
                    ],
                    [
                        copy29("Participation verification", "Verifikasi partisipasi"),
                        copy29("Independent confirmation of actual contribution.", "Kontribusi nyata harus dikonfirmasi secara independen.")
                    ],
                    [
                        copy29("Achievement", "Pencapaian"),
                        copy29("Team Changemaker Badge after verified participation.", "Lencana Team Changemaker setelah partisipasi terverifikasi.")
                    ]
                ];

                for (const [label, description] of requirementItems) {

                    const item = el("li");

                    item.append(
                        el("strong", label),
                        el("p", description)
                    );

                    requirementList.append(item);
                }

                requirements.append(
                    requirementsHeading,
                    requirementsNote,
                    requirementList
                );

                const rewardPanel = el(
                    "section",
                    "",
                    "vt-lead-mission-reward"
                );

                rewardPanel.append(
                    el("h4", copy29("Mission reward", "Penghargaan misi")),
                    el("strong", "Team Changemaker"),
                    el(
                        "p",
                        copy29("Reward: Team Changemaker Badge. No competitive team XP.", "Dapatkan lencana Team Changemaker tanpa XP kompetitif tim.")
                    )
                );

                const safetyPanel = el(
                    "aside",
                    "",
                    "vt-lead-mission-safety"
                );

                safetyPanel.append(
                    el("h4", copy29("Safety comes first", "Utamakan keamanan")),
                    el(
                        "p",
                        copy29("Team agreement alone does not confirm participation or complete this mission.", "Persetujuan tim saja belum membuktikan partisipasi atau menyelesaikan misi.")
                    ),
                    el(
                        "p",
                        copy29("Applicable eligibility, supervision and organizer verification requirements remain in effect.", "Syarat kelayakan, pendampingan, dan verifikasi penyelenggara tetap berlaku.")
                    )
                );

                missionPanel.append(
                    missionEyebrow,
                    missionHeading,
                    missionIndicator,
                    missionMessage,
                    requirements,
                    rewardPanel,
                    safetyPanel
                );

                content.append(missionPanel);
                return;
            }

            // Badge history is independent of current
            // team membership.

            const badgePanel = el(
                "article", "", "vt-card"
            );

            badgePanel.append(
                el("h3", copy29("Team Achievements", "Pencapaian tim")),
                el(
                    "p",
                    earned
                        ? copy29("Team Changemaker earned", "Team Changemaker diraih")
                        : copy29("Team Changemaker locked", "Team Changemaker terkunci")
                )
            );

            for (const badge of badges) {
                if (
                    badge.badge_code !==
                    "team-changemaker"
                ) continue;

                badgePanel.append(
                    el(
                        "p",
                        copy29("Verified contribution: ", "Kontribusi terverifikasi pada ") +
                        new Date(
                            badge.awarded_at
                        ).toLocaleDateString()
                    )
                );
            }

            // VT_PASSPORT_ACHIEVEMENT_V1
            // Presentation only. The existing RPC-derived
            // earned value remains the source of badge state.

            if (page === "passport.html") {

                badgePanel.classList.add(
                    "vt-passport-achievement"
                );

                badgePanel.dataset.achievementState =
                    earned ? "earned" : "locked";

                const visual = el(
                    "div",
                    "",
                    "vt-passport-achievement-visual"
                );

                visual.setAttribute("aria-hidden", "true");

                const emblem = el(
                    "span",
                    "TC",
                    "vt-passport-achievement-emblem"
                );

                visual.append(emblem);

                const title = el(
                    "h4",
                    "Team Changemaker",
                    "vt-passport-achievement-title"
                );

                const category = el(
                    "p",
                    copy29("Collective Impact Achievement", "Pencapaian bersama"),
                    "vt-passport-achievement-category"
                );

                const indicator = el(
                    "span",
                    earned ? copy29("Verified", "Terverifikasi") : copy29("Locked", "Terkunci"),
                    "vt-passport-achievement-status"
                );

                const description = el(
                    "p",
                    earned
                        ? copy29("Your verified team contribution has earned this achievement.", "Kamu meraih lencana ini berkat kontribusi tim yang terverifikasi.")
                        : copy29("This achievement unlocks after your team participation has been independently verified.", "Lencana terbuka setelah partisipasi tim kamu diverifikasi secara independen."),
                    "vt-passport-achievement-description"
                );

                const presentation = el(
                    "div",
                    "",
                    "vt-passport-achievement-presentation"
                );

                presentation.append(
                    visual,
                    title,
                    category,
                    indicator,
                    description
                );

                const heading = badgePanel.querySelector("h3");

                if (heading) {
                    heading.after(presentation);
                } else {
                    badgePanel.prepend(presentation);
                }

                badgePanel.append(
                    el(
                        "p",
                        copy29("Achievements reflect verified contributions, not competitive rankings.", "Lencana mencerminkan kontribusi terverifikasi tanpa peringkat kompetitif."),
                        "vt-passport-achievement-note"
                    )
                );
            }

            content.append(badgePanel);

            if (page === "passport.html") return;

            if (!state.has_team) {
                content.append(
                    el("p", copy29("Join a team first.", "Gabung ke tim terlebih dahulu."))
                );
                return;
            }

            // Activity selection.

            const proposal = el(
                "article", "", "vt-card"
            );

            proposal.append(
                el("h3", copy29("Volunteer activities", "Kegiatan relawan")),
                el(
                    "p",
                    copy29("Explore activities matching your eligibility. Team participation requires independent safety and organizer confirmation.", "Pilih kegiatan sesuai syarat. Keamanan dan persetujuan penyelenggara harus dikonfirmasi secara independen.")
                )
            );

            const select = el("select");

            select.setAttribute(
                "aria-label",
                copy29("Select volunteer activity", "Pilih kegiatan relawan")
            );

            select.style.cssText =
                "width:100%;padding:10px;margin:12px 0";

            const placeholder = el(
                "option",
                copy29("Select an eligible opportunity", "Pilih kegiatan yang memenuhi syarat")
            );

            placeholder.value = "";
            select.append(placeholder);

            const eligible =
                state.eligibility?.eligible === true;

            const openProposal = state.activities.some(x => ["pending_screening", "agreement_open"].includes(x.status));
            const ready = state.can_propose === true && !openProposal;
            const options = eligible && ready && state.live_proposals === true
                ? await rpc("vt_team_activity_options")
                : [];

            if (ticket !== generation) return;

            for (const option of options || []) {
                const entry = el(
                    "option",
                    `${option.title} - ${option.organization_name || copy29("Organizer", "Penyelenggara")}`
                );

                entry.value = option.id;
                select.append(entry);
            }

            const propose = button(
                copy29("Propose to my team", "Ajukan ke tim"),
                () => {
                    if (!select.value) return;

                    write(
                        "vt_propose_team_activity",
                        {
                            p_opportunity_id: select.value
                        }
                    );
                },
                state.live_proposals !== true ||
                !ready || !options.length || state.member_count !== 4 ||
                !eligible
            );

            if (ready && options.length) proposal.append(select, propose);
            else proposal.append(el("p", openProposal
                ? copy29("Review your open proposal below.", "Lihat usulan aktif di bawah.")
                : copy29("The leader can propose an eligible activity for four verified members in one age group from at least two schools. If no options appear, check availability.", "Ketua dapat mengajukan kegiatan untuk empat anggota terverifikasi dalam kelompok usia yang sama dari minimal dua sekolah. Jika pilihan kosong, cek ketersediaan kegiatan.")));
            if (state.member_count !== 4) proposal.append(el("p", copy29("A team needs four members to propose an activity.", "Tim perlu empat anggota untuk mengajukan kegiatan.")));

            if (!eligible) {
                proposal.append(
                    el(
                        "p",
                        copy29("Verified eligibility is required.", "Kelayakan perlu diverifikasi.")
                    )
                );
            }

            if (state.live_proposals !== true) {
                proposal.append(
                    el(
                        "p",
                        copy29("Activity proposals are currently unavailable.", "Pengajuan kegiatan sedang ditutup.")
                    )
                );
            }

            if (state.live_proposals === true) content.append(proposal);

            // Agreement cards.

            for (const item of state.activities || []) {
                const card = el(
                    "article", "", "vt-card"
                );

                const count = Math.max(
                    0,
                    Math.min(4, Number(
                        item.agreed_count || 0
                    ))
                );

                card.style.overflowWrap = "anywhere";
                const progress = el("progress");
                progress.max = 4;
                progress.value = count;
                progress.style.width = "100%";

                card.append(
                    el("h3", item.title),
                    el("p", copy29("Proposal ID · ", "ID usulan · ") + item.id),
                    el("p", `Status: ${label54(item.status)}`),
                    el("p", `${copy29("Member agreements", "Persetujuan anggota")}: ${count}/4`),
                    progress,
                    el(
                        "p",
                        `${copy29("Your decision", "Keputusanmu")}: ${label54(item.my_decision || "pending")}`
                    )
                );

                if (item.opportunity_id) {
                    const detail = el("a", copy29("View organizer and registration", "Lihat penyelenggara dan pendaftaran"));
                    detail.href = "./opportunity.html?id=" + encodeURIComponent(item.opportunity_id);
                    card.append(detail);
                }
                const canAgree =
                    state.live_agreements === true &&
                    item.status === "agreement_open" &&
                    item.configuration_current === true &&
                    eligible;

                for (const [decision, label] of [
                    ["agreed", copy29("Agree", "Setuju")],
                    ["declined", copy29("Decline", "Tolak")],
                    ["withdrawn", copy29("Withdraw", "Tarik persetujuan")]
                ]) {
                    card.append(
                        button(
                            label,
                            () => write(
                                "vt_agree_team_activity",
                                {
                                    p_proposal_id: item.id,
                                    p_decision: decision
                                }
                            ),
                            decision === "agreed" ? !canAgree : item.status !== "agreement_open"
                        )
                    );
                }

                if (item.can_cancel === true) {
                    card.append(
                        button(
                            copy29("Cancel proposal", "Batalkan usulan"),
                            () => {
                                if (!window.confirm(
                                    copy29("Cancel this proposal?", "Batalkan usulan ini?")
                                )) return;

                                write(
                                    "vt_cancel_team_activity",
                                    {
                                        p_proposal_id: item.id
                                    }
                                );
                            },
                            state.cancellation_available !== true
                        )
                    );
                }

                if (count === 4 && item.status === "agreement_open") {
                    card.append(
                        el(
                            "p",
                            copy29("Four members agreed. Confirm registration with the organizer and arrange supervision and guardian permission before taking part. Habitat reviews actual participation.", "Empat anggota setuju. Pastikan pendaftaran ke penyelenggara, pendampingan dan izin wali sebelum ikut. Habitat akan memeriksa bukti partisipasi.")
                        )
                    );
                }

                content.append(card);
            }

            if (!state.activities?.length) {
                content.append(
                    el("p", copy29("No team proposals yet.", "Belum ada usulan tim."))
                );
            }

        } catch (error) {
            if (ticket === generation) {
                content.replaceChildren();
                status.textContent =
                    copy29("Team activities could not be loaded.", "Kegiatan tim gagal dimuat. Pastikan kamu sudah masuk.");
            }

            console.error(
                "VT_TEAM_CENTER_ERROR",
                error
            );

        } finally {
            if (ticket === generation) {
                refresh.disabled = false;
            }
        }
    }

    supabase.auth.onAuthStateChange((event, argumentsSession) => {
        if (event === "SIGNED_OUT" || event === "SIGNED_IN" && owner && owner !== argumentsSession?.user?.id) {
            generation++;
            owner = null;
            content.replaceChildren();
            status.textContent =
                copy29("Load activities to refresh your session.", "Muat kegiatan untuk memperbarui sesi.");
            refresh.disabled = false;
        }
    });

    root.append(
        el("h2", copy29("Team Volunteering", "Kegiatan Tim")),
        refresh,
        status,
        content
    );

    const footer = document.querySelector("footer");

    if (footer) footer.before(root);
    else document.body.append(root);
    if (location.hash === "#vt-team-activity-center") root.scrollIntoView();
    supabase.auth.getUser().then(({ data }) => { if (data?.user && !generation) load() });
}

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded", mount, { once: true }
    );
} else {
    mount();
}