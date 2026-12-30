import {
    createEvidenceDecision
} from "./mission-evidence-decision.js?v=final40";

import {
    createPrivateEvidencePreview
} from "./mission-evidence-preview.js?v=final40";

const t533 = (en, id) => document.documentElement.lang === "id" ? id : en;
import { supabase } from "../../../js/supabase.js";

// VT_MISSION_EVIDENCE_INSPECTOR_V1

const UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TYPES = {

    original_work: t533("Original work", "Karya asli"),

    learning_material: t533("Learning material", "Materi pembelajaran"),

    activity_result: t533("Activity result", "Hasil kegiatan"),

    action_plan: t533("Action plan", "Rencana aksi")

};

const STATUSES = new Set([

    "pending",

    "accepted",

    "rejected"

]);

function element(tag, text = "", className = "") {

    const node = document.createElement(tag);

    node.textContent = String(text);

    if (className) {
        node.className = className;
    }

    return node;

}

async function getOwner() {

    const { data, error } =
        await supabase.auth.getUser();

    if (error || !data?.user?.id) {

        throw new Error("LOGIN_REQUIRED");

    }

    return data.user.id;

}

export function createMissionEvidenceInspector(
    item,
    ui
) {

    const root = element(
        "section",
        "",
        "vt-mission-evidence-inspector"
    );

    const requestId = item?.request_id;

    const heading = element(
        "h4",
        "Private mission evidence"
    );

    const status = element(
        "p",
        "Load evidence to inspect registered files.",
        "vt-muted"
    );

    status.setAttribute("role", "status");

    status.setAttribute("aria-live", "polite");

    const content = element("div");

    const load = element(
        "button",
        t533("Load evidence", "Muat bukti"),
        "vt-button"
    );

    load.type = "button";

    root.append(

        heading,
        status,
        load,
        content

    );

    if (
        typeof requestId !== "string" ||
        !UUID.test(requestId)
    ) {

        status.textContent =
            "Evidence request reference is unavailable.";

        load.disabled = true;

        return root;

    }

    let loading = false;

    let revision = 0;

    let owner = null;

    let mounted = root.isConnected;


    function clear() {

        revision++;

        owner = null;

        loading = false;

        content.replaceChildren();

        status.textContent =
            "Reload evidence to continue.";

        load.disabled = false;

    }


    const { data: listener } =
        supabase.auth.onAuthStateChange(

            (event, session) => {

                if (

                    event === "SIGNED_OUT" ||

                    (
                        owner !== null &&

                        owner !==
                        session?.user?.id
                    )

                ) {

                    clear();

                }

            }

        );


    const observer = new MutationObserver(() => {

        if (root.isConnected) {

            mounted = true;

            return;

        }

        if (!mounted) return;

        revision++;

        content.replaceChildren();

        listener?.subscription?.unsubscribe();

        observer.disconnect();

    });

    observer.observe(

        document.documentElement,

        {
            childList: true,
            subtree: true
        }

    );


    function renderEvidence(data) {

        const records = data.items;
        const guide = element("div", "", "vt-notice");
        guide.style.cssText = "padding:12px 16px;margin:12px 0;border:1px solid currentColor;border-radius:14px";
        guide.setAttribute("role", "status");

        const accepted = records.filter(

            record =>
                record.review_status === "accepted"

        ).length;

        const rejected = records.filter(

            record =>
                record.review_status === "rejected"

        ).length;

        const pending = records.filter(

            record =>
                record.review_status === "pending"

        ).length;


        content.replaceChildren();


        content.append(

            ui.metrics([

                [t533("Registered", "Terdaftar"), records.length],

                [t533("Accepted", "Diterima"), accepted],

                [t533("Pending", "Menunggu"), pending],

                [t533("Rejected", "Ditolak"), rejected]

            ])

        );


        if (item.review_status === "pending") {
            const allChecked = records.length > 0 && records.every(r => r.review_status === "accepted" && r.privacy_checked);
            const hint = rejected
                ? t533("Rejected evidence. Check whether a revision is needed.", "Ada bukti yang ditolak. Periksa apakah perlu meminta revisi.")
                : pending
                    ? t533("Open each pending file and check privacy and relevance.", "Buka setiap bukti yang menunggu. Periksa privasi dan kesesuaiannya.")
                    : allChecked
                        ? t533("All listed files accepted. Check the mission requirements before deciding.", "Semua berkas yang tampil sudah diterima. Periksa syarat misi sebelum memutuskan.")
                        : t533("Check the evidence requirements for this mission.", "Periksa persyaratan bukti untuk misi ini.");
            guide.append(element("strong", t533("Evidence reviewed: ", "Bukti ditinjau: ") + (accepted + rejected) + "/" + records.length), element("p", hint));
            content.prepend(guide);
        }

        if (!records.length) {

            content.append(

                element(
                    "p",
                    t533("No evidence files have been registered.", "Belum ada bukti yang terdaftar."),
                    "vt-muted"
                )

            );

            return;

        }


        for (const record of records) {

            const card = element(
                "article",
                "",
                "vt-card"
            );

            card.dataset.pending533 = String(record.review_status === "pending");
            card.style.marginTop = "0.75rem";

            card.style.padding = "0.75rem";


            card.append(

                element(

                    "h4",

                    TYPES[record.evidence_type] ||
                    "Evidence"

                ),

                element(

                    "p",

                    record.description ||
                    "No description available"

                ),

                element(

                    "p",

                    `Status: ${t533(record.review_status, { accepted: "Diterima", pending: "Menunggu", rejected: "Ditolak" }[record.review_status])}`

                ),

                element(

                    "p",

                    record.privacy_checked === true

                        ? t533("Privacy checked", "Privasi diperiksa")

                        : t533("Privacy check required", "Privasi perlu diperiksa")

                ),

                element(

                    "p",

                    `${t533("Registered", "Terdaftar")}: ${ui.dateLabel(record.created_at)
                    }`,

                    "vt-muted"

                ),

                ui.notice(

                    document.documentElement.lang === "id" ? "Buka gambar privat sebelum menilai bukti." : "Open the private image before reviewing the evidence."

                )

            );


            card.append(
                createPrivateEvidencePreview(record),
                createEvidenceDecision(record)
            );

            content.append(card);

        }

    }


    root.addEventListener("vt-evidence-saved", () => load.click());
    load.addEventListener("click", async () => {

        if (loading || !root.isConnected) return;

        const ticket = ++revision;

        root.dataset.started533 = "1";
        loading = true;

        load.disabled = true;

        content.replaceChildren();

        status.textContent =
            "Loading private evidence...";


        try {

            const actor = await getOwner();

            owner = actor;

            const { data, error } =
                await supabase.rpc(

                    "vt_mission_evidence_list",

                    {
                        p_request_id: requestId
                    }

                );


            if (

                await getOwner() !== actor ||

                ticket !== revision ||

                !root.isConnected

            ) return;


            if (error) throw error;


            if (

                data?.success !== true ||

                data.request_id !== requestId ||

                !Array.isArray(data.items) ||

                data.items.length > 3 ||

                data.private_storage !== true ||

                data.public_access !== false

            ) {

                throw new Error(
                    "INVALID_EVIDENCE_RESPONSE"
                );

            }


            if (

                data.items.some(record =>

                    !UUID.test(record.id || "") ||

                    !STATUSES.has(
                        record.review_status
                    ) ||

                    typeof record.privacy_checked
                    !== "boolean" ||

                    Object.hasOwn(
                        record,
                        "object_path"
                    )

                )

            ) {

                throw new Error(
                    "INVALID_EVIDENCE_RECORD"
                );

            }


            renderEvidence(data);
            if (item.review_status === "pending" && item.can_review === true) {
                const next = content.querySelector('[data-pending533="true"]');
                const go = element("button", next ? t533("Go to next pending file", "Ke bukti yang menunggu") : t533("Go to mission decision", "Ke keputusan misi"), "vt-button");
                go.type = "button";
                go.onclick = () => {
                    const target = next || root.closest("details")?.querySelector(".vt-mission-review-decision");
                    if (!target) return;
                    target.tabIndex = -1;
                    target.focus({ preventScroll: true });
                    target.scrollIntoView({ block: "center" });
                };
                content.querySelector(".vt-notice")?.append(go);
            }

            status.textContent =
                (document.documentElement.lang === "id" ? `${data.items.length} bukti terdaftar.` : `${data.items.length} registered evidence files.`);

            load.textContent =
                t533("Refresh evidence", "Perbarui bukti");


        } catch (error) {

            if (

                ticket !== revision ||

                !root.isConnected

            ) return;


            content.replaceChildren();

            status.textContent =
                t533("Unable to load evidence. Reload before continuing.", "Gagal memuat bukti. Muat ulang sebelum melanjutkan.");


        } finally {

            if (ticket === revision) {

                loading = false;

                load.disabled = false;

            }

        }

    });


    return root;

}
