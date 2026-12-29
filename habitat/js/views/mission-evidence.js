import {
    createEvidenceDecision
} from "./mission-evidence-decision.js?v=final40";

import {
    createPrivateEvidencePreview
} from "./mission-evidence-preview.js?v=final40";

import { supabase } from "../../../js/supabase.js";

// VT_MISSION_EVIDENCE_INSPECTOR_V1

const UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TYPES = {

    original_work: "Original work",

    learning_material: "Learning material",

    activity_result: "Activity result",

    action_plan: "Action plan"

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
        "Load evidence",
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

                ["Registered", records.length],

                ["Accepted", accepted],

                ["Pending", pending],

                ["Rejected", rejected]

            ])

        );


        if (!records.length) {

            content.append(

                element(
                    "p",
                    "No evidence files have been registered.",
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

                    `Status: ${record.review_status}`

                ),

                element(

                    "p",

                    record.privacy_checked === true

                        ? "Privacy checked"

                        : "Privacy check required"

                ),

                element(

                    "p",

                    `Registered: ${
                        ui.dateLabel(record.created_at)
                    }`,

                    "vt-muted"

                ),

                ui.notice(

                    document.documentElement.lang==="id"?"Buka gambar privat sebelum menilai bukti.":"Open the private image before reviewing the evidence."

                )

            );


            card.append(
                createPrivateEvidencePreview(record),
                createEvidenceDecision(record)
            );

            content.append(card);

        }

    }


    root.addEventListener("vt-evidence-saved",()=>load.click());
    load.addEventListener("click", async () => {

        if (loading || !root.isConnected) return;

        const ticket = ++revision;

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

            status.textContent =
                (document.documentElement.lang==="id"?`${data.items.length} bukti terdaftar.`:`${data.items.length} registered evidence files.`);

            load.textContent =
                "Refresh evidence";


        } catch (error) {

            if (

                ticket !== revision ||

                !root.isConnected

            ) return;


            content.replaceChildren();

            status.textContent =
                "Unable to load evidence. Reload before continuing.";


        } finally {

            if (ticket === revision) {

                loading = false;

                load.disabled = false;

            }

        }

    });


    return root;

}
