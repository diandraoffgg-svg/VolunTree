
const COPY = {

    en: {

        title: "Community Safety",

        guest: "Sign in to check community eligibility.",

        incomplete:
            "Community eligibility requires further verification.",

        inconsistent:
            "Your eligibility information could not be confirmed.",

        youth: "Youth Circle",

        adult: "Adult Circle",

        age: "Age profile",

        membership: "Circle membership",

        discussion: "Community discussion",

        complete: "Complete",

        required: "Required",

        verified: "Verified",

        unverified: "Not verified",

        unavailable: "Unavailable",

        privacy:
            "Protect personal information and report inappropriate content.",

        disclaimer:
            "Mission achievements do not replace age or membership requirements."

    },

    id: {

        title: "Keamanan Komunitas",

        guest:
            "Masuk untuk memeriksa kelayakan komunitas.",

        incomplete:
            "Kelayakan komunitas membutuhkan verifikasi lebih lanjut.",

        inconsistent:
            "Informasi kelayakan belum dapat dikonfirmasi.",

        youth: "Komunitas Remaja",

        adult: "Komunitas Dewasa",

        age: "Profil usia",

        membership: "Keanggotaan komunitas",

        discussion: "Diskusi komunitas",

        complete: "Lengkap",

        required: "Diperlukan",

        verified: "Terverifikasi",

        unverified: "Belum terverifikasi",

        unavailable: "Belum tersedia",

        privacy:
            "Lindungi informasi pribadi dan laporkan konten yang tidak pantas.",

        disclaimer:
            "Pencapaian misi tidak menggantikan persyaratan usia atau keanggotaan."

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

function metric(label, value, key) {

    const row = el(
        "div",
        "",
        "vt-safety-metric"
    );

    row.dataset.metric = key;

    row.append(

        el("span", label),

        el("strong", value)

    );

    return row;

}

export function renderCommunitySafety(
    snapshot,
    language = "en"
) {

    const t = COPY[
        language === "id" ? "id" : "en"
    ];

    const root = el(
        "section",
        "",
        "vt-card vt-safety-panel"
    );

    root.dataset.panel = "community";

    root.append(
        el("h2", t.title)
    );

    if (snapshot?.authenticated !== true) {

        root.dataset.circle = "none";

        root.append(
            el("p", t.guest)
        );

        return root;

    }

    const verified =

        snapshot.consistent === true &&

        snapshot.community?.verified === true &&

        (
            snapshot.community?.circle === "youth" ||
            snapshot.community?.circle === "adult"
        );

    const circle = verified

        ? snapshot.community.circle

        : "none";

    root.dataset.circle = circle;

    root.dataset.verified =
        String(verified);

    root.append(

        el(

            "p",

            !snapshot.consistent

                ? t.inconsistent

                : verified

                    ? t[circle]

                    : t.incomplete,

            "vt-safety-notice"

        ),

        metric(

            t.age,

            snapshot.age?.profile_complete === true

                ? t.complete

                : t.required,

            "age"

        ),

        metric(

            t.membership,

            verified
                ? t.verified
                : t.unverified,

            "membership"

        ),

        metric(

            t.discussion,

            t.unavailable,

            "discussion"

        ),

        el(
            "p",
            t.privacy,
            "vt-safety-privacy"
        ),

        el(
            "p",
            t.disclaimer,
            "vt-safety-disclaimer"
        )

    );

    return root;

}
