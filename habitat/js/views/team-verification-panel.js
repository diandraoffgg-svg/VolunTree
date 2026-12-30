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
const display531 = value => isID531 && Object.hasOwn(statusLabels531, value) ? statusLabels531[value] : value;
// VT_NATIVE_TEAM_VERIFICATION_V1

import { supabase } from "../../../js/supabase.js";

import {
    requireExplorerAdmin
} from "../services/explorer.js";

export function createTeamVerificationPanel(ui, current) {

    const { el, button } = ui;

    const root = el(
        "section",
        "",
        "vt-panel vt-team-verification"
    );

    root.id = "vt-team-verification-center";
    root.dataset.status = "idle";

    const heading = el("h3", (isID531 ? "Verifikasi tim" : "Team Verification"));

    const description = el(
        "p",
        (isID531 ? "Tinjau kegiatan relawan dengan pendampingan dan kontribusi tim yang sudah diverifikasi." : "Review supervised volunteering and verified team contributions.")
    );

    const mode = el(
        "p",
        (isID531 ? "Buka halaman verifikasi tim untuk mengambil keputusan." : "Open Team Verification to review and decide."),
        "vt-team-review-notice"
    );

    const openReview = document.createElement("a");
    openReview.href = "./team-activities.html";
    openReview.textContent = isID531 ? "Tinjau usulan tim" : "Review team proposals";
    mode.append(" ", openReview);

    const summary = el(
        "div",
        "",
        "vt-team-review-summary"
    );

    const recordCount = el(
        "strong",
        (isID531 ? "Belum dimuat" : "Not loaded")
    );

    summary.append(
        el("span", (isID531 ? "Catatan kegiatan" : "Activity records")),
        recordCount
    );

    const status = el(
        "p",
        (isID531 ? "Pilih Muat kegiatan untuk meninjau catatan yang tersedia." : "Load activities to review available records."),
        "vt-team-review-status"
    );

    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const host = el(
        "section",
        "",
        "vt-team-review-records"
    );

    host.setAttribute(
        "aria-label",
        (isID531 ? "Catatan kegiatan tim" : "Team activity records")
    );

    let requestVersion = 0;

    const refresh = button(
        (isID531 ? "Muat kegiatan" : "Load activities"),
        load
    );

    refresh.classList.add(
        "vt-team-review-refresh"
    );

    function renderRecord(item) {

        const card = el(
            "article",
            "",
            "vt-team-review-record"
        );

        const title = el(
            "h4",
            item.title || (isID531 ? "Kegiatan tim" : "Team activity")
        );

        const organization = el(
            "p",
            item.organization_name || ""
        );

        const activityStatus = el(
            "p",
            `Status: ${display531(item.status) ?? (isID531 ? "Tidak diketahui" : "Unknown")}`
        );

        const agreements = el(
            "p",
            `${isID531 ? "Persetujuan" : "Agreements"}: ${item.agreed_count ?? (isID531 ? "Tidak diketahui" : "Unknown")}/4`
        );

        card.append(
            title,
            organization,
            activityStatus,
            agreements
        );

        const count = item.agreed_count;

        if (
            Number.isInteger(count) &&
            count >= 0 &&
            count <= 4
        ) {

            const progress = el("progress");

            progress.max = 4;
            progress.value = count;

            progress.setAttribute(
                "aria-label",
                (isID531 ? "Persetujuan tim yang tercatat" : "Recorded team agreements")
            );

            card.append(progress);
        }

        card.append(
            el(
                "p",
                item.configuration_current === true
                    ? (isID531 ? "Konfigurasi sesuai" : "Configuration current")
                    : item.configuration_current === false
                        ? (isID531 ? "Konfigurasi berubah" : "Configuration changed")
                        : (isID531 ? "Status konfigurasi tidak tersedia" : "Configuration status unavailable")
            ),
            el(
                "p",
                item.participation_verified === true
                    ? (isID531 ? "Partisipasi terverifikasi" : "Participation verified")
                    : item.participation_verified === false
                        ? (isID531 ? "Partisipasi belum terverifikasi" : "Participation not verified")
                        : (isID531 ? "Status partisipasi tidak tersedia" : "Participation status unavailable")
            )
        );

        const checklist = el(
            "fieldset",
            "",
            "vt-team-review-checklist"
        );

        checklist.disabled = true;

        checklist.append(
            el("legend", (isID531 ? "Syarat verifikasi" : "Verification requirements")),
            el(
                "p",
                (isID531 ? "Ini daftar persyaratan. Kotak kosong tidak berarti tinjauan gagal." : "Requirements only. Unchecked boxes do not indicate a failed review.")
            )
        );

        const requirements = [
            (isID531 ? "Penyelenggara dikonfirmasi secara independen" : "Organizer independently confirmed"),
            (isID531 ? "Pendampingan yang sesuai telah dikonfirmasi" : "Appropriate supervision confirmed"),
            (isID531 ? "Kelayakan semua anggota telah diperiksa ulang" : "All member eligibility revalidated"),
            (isID531 ? "Persyaratan wali dipenuhi jika berlaku" : "Guardian requirements satisfied where applicable"),
            (isID531 ? "Partisipasi nyata diverifikasi secara independen" : "Actual participation independently verified")
        ];

        for (const requirement of requirements) {

            const label = el("label");
            const input = el("input");

            input.type = "checkbox";
            input.disabled = true;

            label.append(
                input,
                el("span", requirement)
            );

            checklist.append(label);
        }

        const verify = el(
            "button",
            (isID531 ? "Verifikasi kontribusi" : "Verify contribution")
        );

        verify.type = "button";
        verify.disabled = true;

        card.append(
            checklist,
            el(
                "p",
                (isID531 ? "Hanya dapat dilihat. Pemberian lencana masih terkunci." : "Read-only review. Badge awards remain locked.")
            ),
            verify
        );

        return card;
    }

    async function load() {

        if (!current() || !root.isConnected) {
            return;
        }

        const ticket = ++requestVersion;

        const valid = () => (
            ticket === requestVersion &&
            root.isConnected &&
            current()
        );

        refresh.disabled = true;
        root.dataset.status = "loading";
        root.setAttribute("aria-busy", "true");

        recordCount.textContent = (isID531 ? "Memuat" : "Loading");
        status.textContent = (isID531 ? "Memuat kegiatan…" : "Loading activities...");

        host.replaceChildren();

        try {

            const initial =
                await requireExplorerAdmin();

            if (!valid()) return;

            const { data, error } =
                await supabase.rpc(
                    "vt_team_activity_review_center"
                );

            if (!valid()) return;

            if (error) {
                throw new Error("REVIEW_RPC_FAILED");
            }

            const confirmed =
                await requireExplorerAdmin();

            if (!valid()) return;

            if (
                initial.userId !== confirmed.userId ||
                initial.generation !== confirmed.generation
            ) {
                throw new Error("SESSION_CHANGED");
            }

            if (!Array.isArray(data)) {
                throw new Error("INVALID_REVIEW_RESPONSE");
            }

            const output =
                document.createDocumentFragment();

            for (const item of data) {
                output.append(renderRecord(item));
            }

            if (data.length === 0) {

                const empty = el(
                    "div",
                    "",
                    "vt-team-review-empty"
                );

                empty.append(
                    el(
                        "strong",
                        (isID531 ? "Belum ada catatan kegiatan." : "No activity records yet.")
                    ),
                    el(
                        "p",
                        (isID531 ? "Catatan kegiatan tim akan muncul di sini jika tersedia." : "Team activity records will appear here when available.")
                    )
                );

                output.append(empty);
            }

            if (!valid()) return;

            host.replaceChildren(output);

            recordCount.textContent =
                String(data.length);

            status.textContent =
                `${data.length} ${isID531 ? "catatan kegiatan" : "activity records"}`;

            root.dataset.status = "ready";

        } catch {

            if (!valid()) return;

            host.replaceChildren();

            recordCount.textContent =
                (isID531 ? "Tidak tersedia" : "Unavailable");

            status.textContent =
                (isID531 ? "Catatan kegiatan tidak tersedia. Periksa akses administrator lalu coba lagi." : "Activity records unavailable. Confirm administrator access and retry.");

            root.dataset.status = "error";

            console.warn(
                "VT_NATIVE_TEAM_VERIFICATION_LOAD_FAILED"
            );

        } finally {

            if (valid()) {

                refresh.disabled = false;

                root.setAttribute(
                    "aria-busy",
                    "false"
                );
            }
        }
    }

    root.append(
        heading,
        description,
        mode,
        summary,
        refresh,
        status,
        host
    );

    return root;
}