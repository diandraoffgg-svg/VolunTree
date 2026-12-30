import { isID53 as isID531 } from "../habitat-id53.js";
const statusLabels531 = {
    "unverified": "Belum terverifikasi",
    "youth": "Remaja",
    "adult": "Dewasa",
    "suspended": "Ditangguhkan",
    "expired": "Kedaluwarsa",
    "review_required": "Perlu ditinjau",
    "incomplete_profile": "Profil belum lengkap",
    "ready_for_review": "Siap ditinjau",
    "pending": "Menunggu",
    "under_review": "Sedang ditinjau",
    "closed": "Ditutup",
    "verified": "Terverifikasi",
    "renewed": "Diperpanjang",
    "restored": "Dipulihkan",
    "blocked": "Diblokir",
    "approved": "Disetujui",
    "rejected": "Ditolak",
    "active": "Aktif",
    "completed": "Selesai",
    "cancelled": "Dibatalkan",
    "proposed": "Diusulkan",
    "submitted": "Diajukan",
    "draft": "Draf",
    "recovered": "Dipulihkan",
    "recovery_required": "Perlu pemulihan"
};
const display531 = value => isID531 && Object.hasOwn(statusLabels531,value) ? statusLabels531[value] : value;
import {
    getAccessRequests,
    getMembershipDirectory,
    getMembershipHistory,
    getRecoveryCandidates,
    createRecoverySimulation
} from "../services/memberships.js";

export function createMembershipView(ui) {

    const {
        el, button, table, panel,
        metrics, notice, dateLabel
    } = ui;

    const root = el("section");
    root.id = "vt-membership-view";

    const navigation = el("div", "", "vt-toolbar");
    const content = el("section");

    const simulation = createRecoverySimulation();

    let page = "directory";
    let version = 0;

    let search = "";
    let filter = "";
    let offset = 0;
    let historyOffset = 0;
    let requestOffset = 0;
    let requestFilter = null;

    const tabs = [
        ["directory", (isID531 ? "Direktori" : "Directory")],
        ["requests", (isID531 ? "Permintaan akses" : "Access Requests")],
        ["recovery", (isID531 ? "Kandidat pemulihan" : "Recovery candidates")],
        ["history", (isID531 ? "Riwayat audit" : "Audit history")],
        ["simulation", (isID531 ? "Simulasi" : "Simulation")]
    ];

    for (const [id, title] of tabs) {

        const control = button(title, () => load(id));

        control.dataset.membershipPage = id;

        navigation.append(control);
    }

    root.append(navigation, content);

    function pagination(data, current, change) {

        const bar = el("div", "", "vt-toolbar");

        const previous = button(
            (isID531 ? "Sebelumnya" : "Previous"),
            () => change(Math.max(0, current - 20))
        );

        const next = button(
            (isID531 ? "Berikutnya" : "Next"),
            () => change(current + 20)
        );

        previous.disabled = current === 0;
        next.disabled = data.has_more !== true;

        bar.append(
            previous,
            el("span", `${data.total ?? 0} ${isID531 ? "data" : "records"}`),
            next
        );

        return bar;
    }

    function buildSimulation() {

        const state = simulation.getState();

        const box = panel((isID531 ? "Simulasi pemulihan akun" : "Synthetic recovery simulation"), [

            notice(
                (isID531 ? "Hanya menggunakan akun fiktif. Keanggotaan asli tidak berubah." : "Fictional account only. No actual membership changes.")
            ),

            metrics([
                [(isID531 ? "Keanggotaan" : "Membership"), display531(state.status)],
                [(isID531 ? "Verifikasi" : "Verification"), (isID531 ? "Kedaluwarsa" : "Expired")],
                [(isID531 ? "Akses komunitas" : "Community access"), (isID531 ? "Diblokir" : "Blocked")],
                [(isID531 ? "Perubahan basis data" : "Database writes"), 0]
            ])
        ]);

        if (state.status === "suspended") {

            const reason = el("textarea");
            reason.maxLength = 480;
            reason.placeholder = (isID531 ? "Contoh alasan administratif" : "Fictional administrative reason");

            reason.setAttribute(
                "aria-label", (isID531 ? "Alasan simulasi" : "Simulation reason")
            );

            const reviewed = el("input");
            reviewed.type = "checkbox";

            const label = el("label");

            label.append(
                reviewed,
                document.createTextNode(
                    (isID531 ? " Peninjauan penangguhan selesai (simulasi)" : " Suspension review completed (simulation)")
                )
            );

            const feedback = el("p");

            const confirm = button((isID531 ? "Simulasikan pemulihan" : "Simulate recovery"), () => {

                try {

                    simulation.recover(
                        reason.value,
                        reviewed.checked
                    );

                    load("simulation");

                } catch (error) {

                    feedback.textContent = error.message;
                }

            });

            function update() {

                const length = reason.value.trim().length;

                confirm.disabled = !(
                    reviewed.checked &&
                    length >= 10 &&
                    length <= 480
                );

                feedback.textContent =
                    `${length}/480 ${isID531 ? "karakter" : "characters"}`;
            }

            reason.addEventListener("input", update);
            reviewed.addEventListener("change", update);

            update();

            box.append(reason, label, feedback, confirm);

        } else {

            box.append(
                notice(
                    (isID531 ? "Penangguhan dicabut dalam simulasi. " : "Suspension removed in simulation. ") +
                    (isID531 ? "Keanggotaan tetap kedaluwarsa. " : "Membership remains expired. ") +
                    (isID531 ? "Perlu verifikasi ulang secara independen." : "Independent reverification required.")
                )
            );
        }

        box.append(
            button((isID531 ? "Ulangi simulasi" : "Reset simulation"), () => {
                simulation.reset();
                load("simulation");
            })
        );

        box.append(
            table(
                [(isID531 ? "Tindakan" : "Action"), (isID531 ? "Sebelumnya" : "Previous"), (isID531 ? "Saat ini" : "Current"), (isID531 ? "Akses dipulihkan" : "Access restored")],
                state.history.map(item => [
                    display531(item.action),
                    display531(item.previous_status),
                    display531(item.new_status),
                    item.access_restored
                ])
            )
        );

        return [box];
    }

    async function load(nextPage = page) {

        page = nextPage;

        const ticket = ++version;

        content.dataset.status = "loading";

        content.replaceChildren(
            notice((isID531 ? "Memuat modul keanggotaan…" : "Loading membership module..."))
        );

        navigation.querySelectorAll("button")
            .forEach(node => {

                const active =
                    node.dataset.membershipPage === page;

                node.classList.toggle("active", active);

                node.setAttribute(
                    "aria-pressed", String(active)
                );
            });

        try {

            let output = [];

            if (page === "directory") {

                const data = await getMembershipDirectory({
                    p_search: search || undefined,
                    p_status: filter || undefined,
                    p_offset: offset
                });

                const controls = el("div", "", "vt-toolbar");

                const input = el("input");
                input.type = "search";
                input.value = search;
                input.placeholder = (isID531 ? "Cari anggota" : "Search member");

                input.setAttribute(
                    "aria-label", (isID531 ? "Cari keanggotaan" : "Search membership")
                );

                const select = el("select");

                select.setAttribute(
                    "aria-label", (isID531 ? "Status keanggotaan" : "Membership status")
                );

                const options = [
                    ["", (isID531 ? "Semua status" : "All statuses")],
                    ["unverified", (isID531 ? "Belum terverifikasi" : "Unverified")],
                    ["youth", (isID531 ? "Remaja" : "Youth")],
                    ["adult", (isID531 ? "Dewasa" : "Adult")],
                    ["suspended", (isID531 ? "Ditangguhkan" : "Suspended")],
                    ["expired", (isID531 ? "Kedaluwarsa" : "Expired")],
                    ["review_required", (isID531 ? "Perlu ditinjau" : "Review required")],
                    ["incomplete_profile", (isID531 ? "Profil belum lengkap" : "Incomplete profile")],
                    ["ready_for_review", (isID531 ? "Siap ditinjau" : "Ready for review")]
                ];

                for (const [value, label] of options) {

                    const option = el("option", label);
                    option.value = value;
                    select.append(option);
                }

                select.value = filter;

                function apply() {

                    search = input.value.trim();
                    filter = select.value;
                    offset = 0;

                    load("directory");
                }

                select.addEventListener("change", apply);

                input.addEventListener("keydown", event => {
                    if (event.key === "Enter") apply();
                });

                controls.append(
                    input,
                    select,
                    button((isID531 ? "Cari" : "Search"), apply)
                );

                output = [

                    controls,

                    metrics([
                        [(isID531 ? "Akun" : "Accounts"), data.total],
                        [(isID531 ? "Belum terverifikasi" : "Unverified"), data.summary?.unverified],
                        [(isID531 ? "Siap ditinjau" : "Ready for review"),
                            data.summary?.ready_for_review],
                        [(isID531 ? "Perlu pemulihan" : "Recovery required"),
                            data.summary?.suspended_and_expired]
                    ]),

                    panel((isID531 ? "Direktori anggota" : "Membership directory"), [

                        table(
                            [(isID531 ? "Anggota" : "Member"), "Status", (isID531 ? "Data usia" : "Age profile"), (isID531 ? "Berlaku hingga" : "Expiry")],

                            data.items.map(item => [
                                item.display_name,
                                display531(item.membership_status),
                                item.valid_age_profile
                                    ? (isID531 ? "Tersedia" : "Available") : (isID531 ? "Belum lengkap" : "Incomplete"),
                                dateLabel(item.expires_at)
                            ])
                        ),

                        pagination(data, offset, value => {
                            offset = value;
                            load("directory");
                        })
                    ])
                ];

            } else if (page === "requests") {

                const data = await getAccessRequests({
                    p_offset: requestOffset,
                    p_status: requestFilter
                });

                const controls = el("div", "", "vt-toolbar");
                const select = el("select");

                select.setAttribute(
                    "aria-label", (isID531 ? "Status permintaan akses" : "Access request status")
                );

                const options = [
                    ["", (isID531 ? "Semua status" : "All statuses")],
                    ["pending", (isID531 ? "Menunggu" : "Pending")],
                    ["under_review", (isID531 ? "Sedang ditinjau" : "Under review")],
                    ["closed", (isID531 ? "Ditutup" : "Closed")]
                ];

                for (const [value, label] of options) {
                    const option = el("option", label);
                    option.value = value;
                    select.append(option);
                }

                select.value = requestFilter ?? "";

                select.addEventListener("change", () => {
                    requestFilter = select.value || null;
                    requestOffset = 0;
                    load("requests");
                });

                controls.append(
                    select,
                    button((isID531 ? "Perbarui" : "Refresh"), () => load("requests"))
                );

                output = [

                    notice(
                        (isID531 ? "Permintaan tidak langsung memberikan akses ke komunitas. " : "Requests do not grant community access. ") +
                        (isID531 ? "Verifikasi independen diperlukan. " : "Independent verification is required. ") +
                        (isID531 ? "Jangan kumpulkan dokumen identitas di sini." : "Do not collect identity documents here.")
                    ),

                    controls,

                    metrics([
                        [(isID531 ? "Menunggu" : "Pending"), data.summary.pending],
                        [(isID531 ? "Sedang ditinjau" : "Under review"), data.summary.under_review],
                        [(isID531 ? "Ditutup" : "Closed"), data.summary.closed]
                    ]),

                    panel((isID531 ? "Permintaan akses komunitas" : "Community access requests"), [

                        data.items.length
                            ? table(
                                [(isID531 ? "Anggota" : "Member"), "Status", (isID531 ? "Data usia" : "Age profile"), (isID531 ? "Diajukan" : "Submitted")],
                                data.items.map(item => [
                                    item.display_name ?? (isID531 ? "Tidak diketahui" : "Unknown"),
                                    display531(item.status),
                                    ({youth:isID531 ? "Remaja (13–17) · deklarasi" : "Youth (13–17) · self-reported",adult:isID531 ? "Dewasa (18+) · deklarasi" : "Adult (18+) · self-reported",restricted:isID531 ? "Di bawah 13" : "Under 13"}[item.declared_age_group] ?? (isID531 ? "Tidak diketahui" : "Unknown")),
                                    dateLabel(item.created_at)
                                ])
                            )
                            : notice((isID531 ? "Belum ada permintaan akses." : "No access requests found.")),

                        pagination(data, requestOffset, value => {
                            requestOffset = value;
                            load("requests");
                        })
                    ])
                ];

            } else if (page === "recovery") {

                const data = await getRecoveryCandidates();

                output = [

                    notice(
                        (isID531 ? "Pemulihan akun asli dinonaktifkan. " : "Live recovery is disabled. ") +
                        (isID531 ? "Pemulihan tidak memperpanjang verifikasi secara otomatis." : "Recovery never renews verification automatically.")
                    ),

                    metrics([
                        [(isID531 ? "Diperiksa" : "Scanned"), data.scanned],
                        [(isID531 ? "Kandidat" : "Candidates"), data.total],
                        [(isID531 ? "Pemeriksaan selesai" : "Complete scan"), data.scan_complete]
                    ]),

                    panel((isID531 ? "Kandidat pemulihan" : "Recovery candidates"), [

                        table(
                            [(isID531 ? "Anggota" : "Member"), "Status", (isID531 ? "Berlaku hingga" : "Expiry")],

                            data.items.map(item => [
                                item.display_name,
                                display531(item.membership_status),
                                dateLabel(item.expires_at)
                            ])
                        ),

                        button(
                            (isID531 ? "Buka simulasi" : "Open simulation"),
                            () => load("simulation")
                        )
                    ])
                ];

            } else if (page === "history") {

                const data = await getMembershipHistory({
                    p_offset: historyOffset
                });

                output = [

                    metrics([
                        [(isID531 ? "Tindakan audit" : "Audit actions"), data.total],
                        [(isID531 ? "Terverifikasi" : "Verified"), data.summary?.verified],
                        [(isID531 ? "Diperpanjang" : "Renewed"), data.summary?.renewed],
                        [(isID531 ? "Dipulihkan" : "Restored"), data.summary?.restored]
                    ]),

                    panel((isID531 ? "Riwayat audit keanggotaan" : "Membership audit history"), [

                        table(
                            [(isID531 ? "Anggota" : "Member"), (isID531 ? "Tindakan" : "Action"), (isID531 ? "Tanggal" : "Date")],

                            data.items.map(item => [
                                item.member_name,
                                display531(item.action),
                                dateLabel(item.created_at)
                            ])
                        ),

                        pagination(
                            data, historyOffset, value => {
                                historyOffset = value;
                                load("history");
                            }
                        )
                    ])
                ];

            } else if (page === "simulation") {

                output = buildSimulation();
            }

            if (ticket !== version || !root.isConnected) {
                return;
            }

            content.replaceChildren(...output);
            content.dataset.status = "ready";

        } catch (error) {

            if (ticket !== version || !root.isConnected) {
                return;
            }

            content.replaceChildren(
                notice(`${isID531 ? "Kesalahan keanggotaan" : "Membership error"}: ${error.message}`)
            );

            content.dataset.status = "error";
        }
    }

    return {
        element: root,
        start: () => load("directory")
    };
}
