
const COPY = {

    en: {

        title: "Team Eligibility",

        guest: "Sign in to check team eligibility.",

        member: "Current membership",

        joined: "Member",

        not_joined: "No team",

        eligible: "Future eligibility",

        confirmed: "Confirmed",

        unavailable: "Not available",

        unknown: "Not confirmed",

        enforcement: "Age enforcement",

        active: "Active",

        deferred: "Not yet active",

        join: "Join after activation",

        create: "Create after activation",

        disclaimer:
            "This information does not grant permission to join or create a team. Server-side requirements still apply."

    },

    id: {

        title: "Kelayakan Tim",

        guest:
            "Masuk untuk memeriksa kelayakan tim.",

        member: "Keanggotaan saat ini",

        joined: "Anggota",

        not_joined: "Belum memiliki tim",

        eligible: "Kelayakan mendatang",

        confirmed: "Terkonfirmasi",

        unavailable: "Belum tersedia",

        unknown: "Belum dikonfirmasi",

        enforcement: "Penerapan batas usia",

        active: "Aktif",

        deferred: "Belum aktif",

        join: "Bergabung setelah aktivasi",

        create: "Membuat tim setelah aktivasi",

        disclaimer:
            "Informasi ini tidak memberikan izin bergabung atau membuat tim. Persyaratan server tetap berlaku."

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

export function renderTeamSafety(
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

    root.dataset.panel = "team";

    root.append(
        el("h2", t.title)
    );

    if (snapshot?.authenticated !== true) {

        root.append(
            el("p", t.guest)
        );

        return root;

    }

    const team = snapshot.team ?? {};

    const confirmed =

        snapshot.consistent === true &&

        snapshot.community?.verified === true &&

        team.eligible === true;

    function label(value, yes, no) {

        if (value === true) return yes;

        if (value === false) return no;

        return t.unknown;

    }

    root.dataset.eligible =
        String(confirmed);

    root.dataset.enforcement =

        typeof team.enforcement_enabled === "boolean"

            ? String(team.enforcement_enabled)

            : "unknown";

    root.append(

        metric(

            t.member,

            label(
                team.has_team,
                t.joined,
                t.not_joined
            ),

            "membership"

        ),

        metric(

            t.eligible,

            confirmed

                ? t.confirmed

                : t.unknown,

            "eligibility"

        ),

        metric(

            t.enforcement,

            label(
                team.enforcement_enabled,
                t.active,
                t.deferred
            ),

            "enforcement"

        ),

        metric(

            t.join,

            confirmed &&
                team.can_join_after_activation === true

                ? t.confirmed

                : t.unavailable,

            "join"

        ),

        metric(

            t.create,

            confirmed &&
                team.can_create_after_activation === true

                ? t.confirmed

                : t.unavailable,

            "create"

        ),

        el(
            "p",
            t.disclaimer,
            "vt-safety-disclaimer"
        )

    );

    return root;

}
