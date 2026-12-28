import { createMissionAssessment } from "./mission-assessment.js";

const COPY = {

    en: {

        title: "Mission Guide",

        subtitle:
            "Read this guide before starting your mission.",

        unavailable:
            "The mission guide is currently unavailable.",

        privacy:
            "Do not include private contact details, personal documents or identifying information about other people.",

        introduction: "Introduction",

        preparation: "Preparation",

        instructions: "Activity instructions",

        activity_examples: "Activity examples",

        evidence_requirements: "Evidence requirements",

        reflection_example: "Reflection example",

        verification_process: "Verification process",

        safety_notes: "Safety notes"

    },

    id: {

        title: "Panduan Misi",

        subtitle:
            "Baca panduan ini sebelum memulai misi.",

        unavailable:
            "Panduan misi belum tersedia.",

        privacy:
            "Jangan menyertakan kontak pribadi, dokumen pribadi, atau informasi identitas orang lain.",

        introduction: "Pendahuluan",

        preparation: "Persiapan",

        instructions: "Instruksi kegiatan",

        activity_examples: "Contoh kegiatan",

        evidence_requirements: "Persyaratan bukti",

        reflection_example: "Contoh refleksi",

        verification_process: "Proses verifikasi",

        safety_notes: "Catatan keselamatan"

    }

};

const FIELDS = [

    "introduction",

    "preparation",

    "instructions",

    "activity_examples",

    "evidence_requirements",

    "reflection_example",

    "verification_process",

    "safety_notes"

];

function el(tag, text = "", className = "") {

    const node = document.createElement(tag);

    node.textContent = String(text ?? "");

    if (className) {

        node.className = className;

    }

    return node;

}

function validText(value) {

    return typeof value === "string" &&
        value.trim().length > 0;

}

function validField(value) {

    if (validText(value)) return true;

    return Array.isArray(value) &&
        value.length > 0 &&
        value.every(validText);

}

export function inspectMissionGuide(guide) {

    const validObject =

        guide !== null &&

        typeof guide === "object" &&

        !Array.isArray(guide);

    const missing = FIELDS.filter(key =>

        !validObject ||

        !Object.hasOwn(guide, key) ||

        !validField(guide[key])

    );

    return {

        available: validObject,

        complete: missing.length === 0,

        missing,

        total_fields: FIELDS.length

    };

}

export function createMissionGuide(
    mission,
    language = "en"
) {

    const lang = language === "id"
        ? "id"
        : "en";

    const t = COPY[lang];

    const guide = lang === "id"

        ? mission?.guide_id

        : mission?.guide_en;

    const inspection =
        inspectMissionGuide(guide);

    const root = el(
        "section",
        "",
        "vt-card vt-mission-guide"
    );

    root.id = "vt-mission-guide";

    root.dataset.guideComplete =
        String(inspection.complete);

    root.append(

        el("h2", t.title),

        el("p", t.subtitle, "vt-muted")

    );

    if (!inspection.available) {

        root.append(

            el(
                "p",
                t.unavailable,
                "vt-notice"
            )

        );

        return root;

    }

    for (const key of FIELDS) {

        const value = guide[key];

        if (!validField(value)) continue;

        const section = el(
            "details",
            "",
            "vt-guide-section"
        );

        section.dataset.guideField = key;

        section.append(

            el("summary", t[key])

        );

        // Keep safety information visible by default.

        if (
            key === "safety_notes" ||
            key === "introduction"
        ) {

            section.open = true;

        }

        if (Array.isArray(value)) {

            const list = el(

                key === "instructions"
                    ? "ol"
                    : "ul"

            );

            for (const item of value) {

                list.append(

                    el("li", item)

                );

            }

            section.append(list);

        } else {

            section.append(

                el("p", value)

            );

        }

        root.append(section);

    }

    root.append(

        el(
            "p",
            t.privacy,
            "vt-guide-privacy"
        )

    );


    // Stage 55F1: assessment preview only.
    const assessment = createMissionAssessment(
        mission,
        lang
    );

    if (assessment) {
        root.append(assessment);
    }

    return root;

}
