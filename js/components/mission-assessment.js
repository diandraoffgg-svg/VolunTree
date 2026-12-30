import { supabase } from "../supabase.js";

import {
    getMissionAssessment,
    submitMissionAssessment
} from "../services/mission-assessment.service.js";

// VT_LIVE_ASSESSMENT_V1

const SUPPORTED = new Set([
    "global-introduction",
    "cultural-bridge"
]);

let sequence = 0;

export function createMissionAssessment(
    mission,
    language = "en"
) {

    if (!SUPPORTED.has(mission?.slug) && mission?.automatic34!==true) {
        return null;
    }

    const isID = language === "id";

    const t = (en, id) => isID ? id : en;

    const instance = ++sequence;

    function el(tag, text = "", className = "") {

        const node = document.createElement(tag);

        node.textContent = text;

        if (className) {
            node.className = className;
        }

        return node;
    }

    const root = el(
        "section",
        "",
        "vt-card vt-mission-assessment"
    );

    root.style.marginTop = "1rem";

    const notice = el(
        "p",
        t(
            "Load the assessment to check availability.",
            "Muat asesmen untuk memeriksa ketersediaan."
        ),
        "vt-notice"
    );

    const status = el("p", "", "vt-muted");

    status.setAttribute("role", "status");

    status.setAttribute("aria-live", "polite");

    const content = el("div", "", "vt-assessment-content");

    const load = el(
        "button",
        t("Start assessment", "Mulai asesmen"),
        "vt-button"
    );

    load.type = "button";
    load.classList.add("vt-assessment-reload");

    root.append(

        el(
            "h2",
            t(
                "Learning Assessment",
                "Asesmen Pembelajaran"
            )
        ),

        notice,
        status,
        content,
        load
    );

    let owner = null;
    let busy = false;
    let revision = 0;

    function active(version) {

        return root.isConnected &&
            revision === version;
    }

    function reset() {

        revision++;

        owner = null;

        busy = false;

        content.replaceChildren();

        status.textContent = "";

        notice.textContent = t(
            "Load the assessment to check availability.",
            "Muat asesmen untuk memeriksa ketersediaan."
        );

        load.hidden = false;

        load.disabled = false;
    }

    function sessionMessage(data) {

        if (data.cooldown_active) {

            const until =
                new Date(data.cooldown_until);

            const time = until.toLocaleTimeString(
                isID ? "id-ID" : "en-US",
                {
                    hour: "2-digit",
                    minute: "2-digit"
                }
            );

            const minutes = Math.ceil(
                data.cooldown_seconds / 60
            );

            return t(
                `New attempts available around ${time} (${minutes} min). Review the learning materials.`,
                `Kesempatan baru sekitar pukul ${time} (${minutes} menit). Pelajari kembali materi.`
            );
        }

        return t(
            `Attempts remaining: ${data.attempts_remaining}`,
            `Sisa percobaan: ${data.attempts_remaining}`
        );
    }

    function showError(error) {

        const messages = {

            LOGIN_REQUIRED: t(
                "Sign in to continue.",
                "Masuk untuk melanjutkan."
            ),

            START_MISSION_FIRST: t(
                "Start the mission first.",
                "Mulai misi terlebih dahulu."
            ),

            ASSESSMENT_COOLDOWN_ACTIVE: t(
                "Cooldown is active. Reload to check availability.",
                "Cooldown aktif. Muat ulang untuk memeriksa kesempatan."
            ),

            ASSESSMENT_DAILY_LIMIT_REACHED: t(
                "Daily safety limit reached.",
                "Batas keamanan harian tercapai."
            ),

            SESSION_CHANGED: t(
                "Session changed. Reload the assessment.",
                "Sesi berubah. Muat ulang asesmen."
            )
        };

        status.textContent =
            messages[error?.message] || t(
                "The request could not be confirmed. Reload before retrying.",
                "Permintaan belum dapat dikonfirmasi. Muat ulang sebelum mencoba kembali."
            );
    }

    function learningFeedback() {
        if(!SUPPORTED.has(mission.slug))return el("p",t("Review the mission guide and try again.","Pelajari lagi panduan misi lalu coba kembali."),"vt-notice");

        return el(

            "p",

            mission.slug === "global-introduction"

                ? t(
                    "Review polite introductions, English expressions and online privacy in Mission Guide and Global Phrases.",
                    "Pelajari perkenalan sopan, ungkapan bahasa Inggris dan privasi daring melalui Mission Guide dan Global Phrases."
                )

                : t(
                    "Review cultural respect, active listening and communication without stereotypes.",
                    "Pelajari penghormatan budaya, mendengarkan secara aktif, dan komunikasi tanpa stereotip."
                ),

            "vt-notice"
        );
    }

    function showCompleted(data) {

        content.replaceChildren();

        content.append(

            el(
                "h3",
                t("Mission completed", "Misi selesai")
            ),

            el(
                "p",
                data.verified_award

                    ? t(
                        "Assessment verified.",
                        "Terverifikasi melalui asesmen."
                    )

                    : t(
                        "Previously completed mission.",
                        "Misi telah diselesaikan sebelumnya."
                    )
            ),

            el(
                "strong",
                `${data.existing_points ?? 0} XP`
            )
        );

        load.hidden = true;

        status.textContent = "";
    }

    function render(data) {

        content.replaceChildren();

        root.dataset.assessmentMode =
            data.preview_only ? "preview" : "live";

        notice.textContent = data.preview_only

            ? t(
                "Practice mode. No XP or mission completion is awarded.",
                "Mode latihan. Tidak memberikan XP atau menyelesaikan misi."
            )

            : t(
                `Pass with at least 80% to earn ${data.possible_points} XP and your Passport Stamp.`,
                `Lulus dengan nilai minimal 80% untuk mendapatkan ${data.possible_points} XP dan Passport Stamp.`
            );

        if (
            !data.preview_only &&
            data.mission_completed
        ) {
            showCompleted(data);
            return;
        }

        if (
            !data.preview_only &&
            !data.mission_started
        ) {

            status.textContent = t(
                "Start this mission using its Start Mission button, then reload the assessment.",
                "Mulai misi melalui tombol Start Mission, kemudian muat ulang asesmen."
            );

            load.hidden = false;
            return;
        }

        if (data.daily_limit_reached) {

            status.textContent = t(
                "Daily safety limit reached. You may continue learning or work on another mission.",
                "Batas keamanan harian tercapai. Kamu tetap dapat belajar atau mengerjakan misi lain."
            );

            load.hidden = false;
            return;
        }

        status.textContent = sessionMessage(data);

        if (!data.can_submit) {

            if (data.cooldown_active) {
                content.append(learningFeedback());
            }

            load.hidden = false;
            return;
        }

        const form = el("form");

        const answers = {};

        const fieldsets = [];

        data.questions.forEach((question, index) => {

            const fieldset = el("fieldset");

            fieldset.style.marginBottom = "1rem";

            fieldsets.push(fieldset);

            fieldset.append(

                el(
                    "legend",
                    `${index + 1}. ${
                        isID
                            ? question.question_id
                            : question.question_en
                    }`
                )
            );

            const options = isID
                ? question.options_id
                : question.options_en;

            options.forEach((option, optionIndex) => {

                const label = el("label");

                label.style.display = "flex";

                label.style.alignItems = "center";

                label.style.gap = "0.65rem";

                label.style.padding = "0.5rem";

                const input = el("input");

                input.type = "radio";

                input.required = true;

                input.name =
                    `vt-assessment-${instance}-${index}`;

                input.value =
                    String(optionIndex + 1);

                input.addEventListener(
                    "change",
                    () => {
                        answers[question.question_code] =
                            optionIndex + 1;
                    }
                );

                label.append(
                    input,
                    el("span", option)
                );

                fieldset.append(label);
            });

            form.append(fieldset);
        });

        const submit = el(
            "button",
            t(
                "Submit assessment",
                "Kirim asesmen"
            ),
            "vt-button"
        );

        submit.type = "submit";

        form.append(submit);

        form.addEventListener(
            "submit",
            async event => {

                event.preventDefault();

                if (
                    busy ||
                    !form.reportValidity()
                ) return;

                const version = revision;

                busy = true;

                submit.disabled = true;

                fieldsets.forEach(
                    group => group.disabled = true
                );

                status.textContent = t(
                    "Checking your answers...",
                    "Memeriksa jawaban..."
                );

                try {

                    const result =
                        await submitMissionAssessment(
                            data,
                            answers
                        );

                    if (!active(version)) return;

                    content.replaceChildren();

                    if (result.already_completed) {

                        status.textContent = t(
                            "Mission already completed. No additional XP was awarded.",
                            "Misi sudah selesai. Tidak ada XP tambahan."
                        );

                        return;
                    }

                    content.append(

                        el(
                            "h3",
                            result.passed

                                ? t(
                                    "Assessment passed",
                                    "Asesmen lulus"
                                )

                                : t(
                                    "Keep practicing",
                                    "Terus berlatih"
                                )
                        ),

                        el("h2", `${result.score}%`),

                        el(
                            "p",
                            t(
                                `${result.correct_answers} of 5 correct`,
                                `${result.correct_answers} dari 5 benar`
                            )
                        ),

                        el(
                            "strong",
                            `${result.points_awarded} XP`
                        )
                    );

                    status.textContent =
                        sessionMessage(result);

                    if (result.mission_completed) {

                        content.append(

                            el(
                                "h3",
                                t(
                                    "Passport Stamp unlocked",
                                    "Passport Stamp diperoleh"
                                )
                            ),

                            el(
                                "p",

                                isID

                                    ? result.stamp_name_id

                                    : result.stamp_name_en
                            )
                        );

                        const passport = el(
                            "a",
                            t(
                                "View Digital Passport",
                                "Lihat Passport Digital"
                            ),
                            "vt-button"
                        );

                        passport.href = "./passport.html";

                        const actions = el("div", "", "vt-assessment-actions");
                        actions.append(passport);

                        const refreshMission = el(
                            "button",
                            t(
                                "Refresh mission progress",
                                "Perbarui progres misi"
                            ),
                            "vt-button"
                        );

                        refreshMission.type = "button";

                        refreshMission.addEventListener(
                            "click",
                            () => location.reload()
                        );

                        refreshMission.classList.add("secondary");
                        actions.append(refreshMission);
                        content.append(actions);

                        status.textContent = t(
                            "Mission completed successfully.",
                            "Misi berhasil diselesaikan."
                        );

                    } else if (!result.passed) {

                        content.append(
                            learningFeedback()
                        );

                    } else {

                        content.append(

                            el(
                                "p",
                                t(
                                    "Practice completed. No XP awarded.",
                                    "Latihan selesai. Tidak ada XP diberikan."
                                ),
                                "vt-muted"
                            )
                        );
                    }

                } catch (error) {

                    if (!active(version)) return;

                    content.replaceChildren();

                    showError(error);

                } finally {

                    if (active(version)) {

                        busy = false;

                        load.hidden = false;

                        load.disabled = false;

                        load.textContent = t(
                            "Reload assessment",
                            "Muat ulang asesmen"
                        );
                    }
                }
            }
        );

        content.append(form);

        load.hidden = true;
    }

    load.addEventListener("click", async () => {

        if (busy) return;

        const version = ++revision;

        busy = true;

        load.disabled = true;

        content.replaceChildren();

        status.textContent = t(
            "Loading assessment...",
            "Memuat asesmen..."
        );

        try {

            const data =
                await getMissionAssessment(mission.id);

            if (!active(version)) return;

            owner = data.ownerId;

            render(data);

        } catch (error) {

            if (active(version)) {

                showError(error);

                load.hidden = false;
            }

        } finally {

            if (active(version)) {

                busy = false;

                load.disabled = false;
            }
        }
    });

    const { data: listener } =
        supabase.auth.onAuthStateChange(
            (event, session) => {

                if (
                    event === "SIGNED_OUT" ||
                    (
                        owner !== null &&
                        owner !== session?.user?.id
                    )
                ) {
                    reset();
                }
            }
        );

    let mounted = root.isConnected;

    const observer = new MutationObserver(() => {

        if (root.isConnected) {

            mounted = true;

            return;

        }

        if (!mounted) return;

        if (!root.isConnected) {

            revision++;

            listener?.subscription?.unsubscribe();

            observer.disconnect();
        }
    });

    observer.observe(
        document.documentElement,
        {
            childList: true,
            subtree: true
        }
    );

    return root;
}
