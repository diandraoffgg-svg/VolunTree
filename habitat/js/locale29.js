const labels = { "Inbox": "Kotak masuk", "Review queue": "Antrean tinjauan", "Private feedback": "Pesan kontak", "Team chat reports": "Laporan obrolan tim", "Refresh": "Perbarui", "Next": "Berikutnya", "Previous": "Sebelumnya", "Community inbox": "Pesan dan laporan", "Checking inbox…": "Memeriksa kotak masuk…", "Page ": "Halaman ", "No items on this page.": "Tidak ada pesan di halaman ini.", "Hide message": "Sembunyikan pesan", "Dismiss report": "Tutup laporan", "Mark handled": "Tandai ditangani", "Inbox unavailable. Check admin access and the repair SQL.": "Kotak masuk tidak tersedia. Periksa akses admin dan SQL perbaikan.", "Workspace": "Beranda", "Collections": "Koleksi", "Review": "Tinjauan", "Insights": "Statistik", "System": "Sistem", "Explorer": "Penjelajah", "Search": "Cari", "Administrator": "Administrator", "Sign out": "Keluar", "Log out": "Keluar", "Preparing your workspace.": "Menyiapkan ruang kerja.", "Verifying administrator access...": "Memeriksa akses administrator...", "Return to sign in": "Kembali untuk masuk", "Skip to content": "Lewati ke konten", "Data Management Workspace": "Pengelolaan data", "VolunTree Habitat · Your data. Your ecosystem.": "VolunTree Habitat · Ruang kelola komunitas", "You're all caught up.": "Semua sudah ditinjau.", "Open review workspace": "Buka tinjauan", "Your growing ecosystem": "Perkembangan komunitas", "Active opportunities across your categories.": "Kegiatan aktif menurut kategori.", "Categorized active opportunities": "Kegiatan aktif per kategori", "No categories available.": "Belum ada kategori.", "Quick actions": "Akses cepat", "Manage opportunities": "Kelola kegiatan", "Browse volunteer opportunities": "Lihat kegiatan relawan", "Review contributions": "Tinjau kontribusi", "Moderate community submissions": "Periksa kiriman komunitas", "Explore insights": "Buka statistik", "Understand community growth": "Lihat pertumbuhan komunitas", "Database health": "Kondisi basis data", "Monitor your ecosystem": "Periksa kondisi sistem", "Recent activity": "Aktivitas terbaru", "View system": "Buka sistem", "A fresh start.": "Belum ada aktivitas.", "Administrator activity will appear here.": "Aktivitas admin akan tampil di sini.", "Your ecosystem, at a glance.": "Ringkasan komunitas", "Here's what's growing in your community.": "Pantau kegiatan, kontribusi, dan anggota.", "Gathering your ecosystem data...": "Memuat data komunitas...", "Community members": "Anggota komunitas", "Active opportunities": "Kegiatan aktif", "Experience posts": "Cerita pengalaman", "Bookmarks": "Markah", "Unable to load workspace data.": "Data beranda gagal dimuat.", "Administrator Access": "Akses administrator", "Welcome back.": "Selamat datang kembali.", "Sign in to manage and nurture the VolunTree ecosystem.": "Masuk untuk mengelola komunitas VolunTree.", "Continue with Google": "Lanjutkan dengan Google", "Sign out and switch account": "Keluar dan ganti akun", "This workspace is restricted to authorized VolunTree administrators.": "Hanya administrator VolunTree yang berwenang yang bisa masuk.", "← Back to VolunTree": "← Kembali ke VolunTree", "A VolunTree Workspace": "Ruang kerja VolunTree", "Your data.": "Data kamu.", "Your ecosystem.": "Komunitas kamu.", "Manage opportunities, nurture communities, and understand the impact behind every contribution.": "Kelola kegiatan, kembangkan komunitas, dan pantau dampak setiap kontribusi.", "Habitat Team Verification": "Verifikasi tim Habitat", "Review supervised volunteering and team contributions.": "Periksa kegiatan dengan pendampingan dan kontribusi tim.", "Load activities": "Muat kegiatan", "Configuration current": "Konfigurasi sesuai", "Configuration changed": "Konfigurasi berubah", "Participation verified": "Partisipasi terverifikasi", "Participation not verified": "Partisipasi belum terverifikasi", "Organizer independently confirmed": "Penyelenggara dikonfirmasi secara independen", "Appropriate supervision confirmed": "Pendampingan yang sesuai sudah dikonfirmasi", "All member eligibility revalidated": "Kelayakan semua anggota sudah diperiksa ulang", "Guardian requirements satisfied where applicable": "Persyaratan wali dipenuhi jika berlaku", "Actual participation independently verified": "Partisipasi nyata diverifikasi secara independen", "Verify contribution": "Verifikasi kontribusi", "Read-only review. Badge awards remain locked.": "Hanya dapat ditinjau. Pemberian lencana masih terkunci.", "No activity records yet.": "Belum ada catatan kegiatan.", "Activity records unavailable. Admin access required.": "Catatan tidak tersedia. Diperlukan akses admin.", "Reload activities.": "Muat ulang kegiatan.", "Approve": "Setujui", "Reject": "Tolak", "Cancel": "Batal", "Close": "Tutup", "Save": "Simpan", "Reset": "Atur ulang", "Pending": "Menunggu", "Approved": "Disetujui", "Rejected": "Ditolak", "All": "Semua", "Categories": "Kategori", "Opportunities": "Kegiatan", "Experiences": "Pengalaman", "Volunteers": "Relawan", "Members": "Anggota", "Submissions": "Pengajuan", "Details": "Rincian", "Try again": "Coba lagi", "Retry": "Coba lagi", "Export": "Ekspor", "Back": "Kembali", "View details": "Lihat rincian" };
let lang = "en";
try { lang = localStorage.getItem("vt.language") === "id" ? "id" : "en" } catch { }
document.documentElement.lang = lang;
const id = lang === "id";
const switcher = Object.assign(document.getElementById("habitat-language") || document.createElement("button"), { type: "button", className: "lang29", textContent: id ? "EN" : "ID", title: id ? "English" : "Bahasa Indonesia" });
switcher.setAttribute("aria-label", id ? "Switch to English" : "Ganti ke Bahasa Indonesia");
switcher.onclick = () => {
    if (document.querySelector('dialog[open],form:focus-within') && !confirm(id ? "Ganti bahasa dan muat ulang halaman?" : "Change language and reload?")) return;
    try { localStorage.setItem("vt.language", id ? "en" : "id"); }
    catch { alert(id ? "Penyimpanan browser tidak tersedia." : "Browser storage is unavailable."); return; }
    location.reload();
};
const nav = document.querySelector(".navigation-list");
if (nav) {
    const inboxLink = nav.querySelector('[data-route="inbox"]');
    if (inboxLink) inboxLink.setAttribute("aria-label", id ? "Kotak masuk" : "Inbox");
    if (!switcher.isConnected) document.querySelector(".header-actions")?.prepend(switcher);
} else {
    (document.querySelector(".login-form") || document.querySelector("main") || document.body).prepend(switcher);
}
const style = document.createElement("style");
style.textContent = `
.lang29{border:1px solid #89af9d;background:#edf8f2;color:#15563e;border-radius:2rem;font:inherit;font-weight:650;padding:7px 13px;cursor:pointer}
.navigation-list{overflow-x:auto;white-space:nowrap}
.app-main .dashboard-header,.app-main .vt-inbox{background:linear-gradient(120deg,#64bc8f19,transparent),var(--color-surface,#fff);border:1px solid #83b39c52;border-radius:22px;padding:clamp(16px,3vw,30px);margin:14px 0;box-shadow:0 6px 22px #15392c09}
.app-main .vt-inbox .btn{margin:6px 8px 6px 0}
.progress29{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px;margin-top:16px}
.progress29 article,.vt-inbox-rows article{background:#6ab59013;padding:16px;border-radius:16px;margin-top:10px;overflow-wrap:anywhere}
.vt-inbox-tools select{max-width:100%}
@media(max-width:720px){.header-inner,.header-actions,.dashboard-header{flex-wrap:wrap;gap:8px}.app-navigation .navigation-list{justify-content:flex-start}.app-main .vt-inbox-tools{display:flex;flex-wrap:wrap}}
`;
style.textContent += `
.vt-request40{background:var(--color-surface,#fff);border:1px solid #76947766;padding:14px 18px;border-radius:16px;margin:12px 0}
.vt-request40 summary{font-weight:600;cursor:pointer;padding:6px 0;overflow-wrap:anywhere}
.vt-request40 textarea{font:inherit;box-sizing:border-box;max-width:100%}
.vt-request40 img{border-radius:12px}
.vt-request40 :disabled{opacity:.55;cursor:not-allowed}
.vt-shortcuts{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:14px 0 22px}
.vt-shortcuts .btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 16px;border:1px solid #63816380;border-radius:24px;font:inherit;cursor:pointer;color:inherit;text-decoration:none;background:transparent}
.vt-shortcuts .btn[aria-pressed=true]{background:#214d35;color:white}
.vt-shortcuts a::after{content:" ↗";margin-left:8px}
.vt-inbox[hidden]{display:none!important}
#vt-mission-review-center{scroll-margin-top:180px}
.vt-inbox article,.vt-mission-evidence-inspector,.vt-evidence-decision{overflow-wrap:anywhere;min-width:0}
.vt-inbox :is(select,textarea,input:not([type=checkbox])){font:inherit;max-width:100%;padding:10px 12px;border-radius:10px;border:1px solid #74917b88}
.vt-inbox-tools{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.vt-inbox .btn,.vt-evidence-decision button,.vt-evidence-preview button{min-height:42px;white-space:normal}
.vt-shortcuts :focus-visible,.lang29:focus-visible{outline:3px solid #b68232;outline-offset:4px}
@media(max-width:650px){.vt-shortcuts .btn{flex:1 1 130px;font-size:14px}.vt-inbox-tools select{width:100%}#vt-mission-review-center{scroll-margin-top:215px}}
`;
document.head.append(style);
Object.assign(labels, {
    "Choose a section to review activity.": "Pilih bagian yang ingin ditinjau.",
    "Explorer Administration": "Penjelajah Habitat",
    "Overview": "Ringkasan",
    "Missions": "Misi",
    "Students": "Pelajar",
    "Teams": "Tim",
    "Memberships": "Keanggotaan",
    "Community": "Komunitas",
    "Reports": "Laporan",
    "Activity": "Aktivitas",
    "Performance": "Kinerja",
    "Mission directory": "Daftar misi",
    "Mission": "Misi",
    "Points": "Poin",
    "Duration": "Durasi",
    "Mission Review Center": "Pusat tinjauan misi",
    "Mission review queue": "Antrean tinjauan misi",
    "Pending review": "Menunggu tinjauan",
    "Approved": "Disetujui",
    "Revision required": "Perlu revisi",
    "Rejected": "Ditolak",
    "Cancelled": "Dibatalkan",
    "Refresh reviews": "Perbarui tinjauan",
    "Loading mission reviews...": "Memuat tinjauan misi…",
    "Reflection": "Refleksi",
    "Evidence summary": "Ringkasan bukti",
    "Review decision": "Keputusan peninjau",
    "Private mission evidence": "Bukti misi privat",
    "Load evidence to inspect registered files.": "Muat bukti untuk memeriksa berkas yang terdaftar.",
    "Load evidence": "Muat bukti",
    "Refresh evidence": "Perbarui bukti",
    "Loading private evidence...": "Memuat bukti privat…",
    "No evidence files have been registered.": "Belum ada berkas bukti yang terdaftar.",
    "Private image. Load only when required for review.": "Gambar privat. Buka hanya untuk pemeriksaan.",
    "Load private image": "Buka gambar privat",
    "Close preview": "Tutup pratinjau",
    "Private image preview closed.": "Pratinjau gambar ditutup.",
    "Private image loaded. Inspect privacy and suitability before making a decision.": "Gambar dimuat. Periksa privasi dan kesesuaian sebelum memutuskan.",
    "Authorizing private image...": "Memeriksa izin akses gambar…",
    "Evidence decision": "Keputusan bukti",
    "Evidence decision already recorded.": "Keputusan bukti sudah dicatat.",
    "Privacy checked": "Privasi diperiksa",
    "Privacy check required": "Privasi perlu diperiksa",
    "I have inspected the evidence image.": "Saya sudah memeriksa gambar bukti.",
    "The evidence does not expose faces, contact details, school identifiers or other sensitive personal information.": "Bukti tidak menampilkan wajah, kontak, identitas sekolah, atau informasi pribadi sensitif lainnya.",
    "The evidence is relevant to the mission and suitable for review.": "Bukti sesuai dengan misi dan layak ditinjau.",
    "Accept evidence": "Terima bukti",
    "Reject evidence": "Tolak bukti",
    "Evidence decisions do not approve missions or award XP.": "Keputusan bukti tidak otomatis menyetujui misi atau memberikan XP.",
    "Mission decision": "Keputusan misi",
    "Moderator decision reason": "Alasan keputusan moderator",
    "I have reviewed the mission requirements and evidence.": "Saya sudah meninjau persyaratan dan bukti misi.",
    "Approve mission": "Setujui misi",
    "Request revision": "Minta revisi",
    "Reject mission": "Tolak misi",
    "Submitting decision...": "Mengirim keputusan…",
    "Decision submitted. Refresh the review list to confirm the final result.": "Keputusan dikirim. Perbarui daftar untuk memeriksa hasil akhir.",
    "This review is no longer pending.": "Pengajuan ini sudah ditinjau.",
    "Habitat Team Verification": "Verifikasi tim Habitat",
    "Load activities": "Muat kegiatan",
    "Back to inbox": "Kembali ke kotak masuk",
    "Sign in": "Masuk",
    "Pending submissions": "Pengajuan menunggu",
    "Pending queue": "Antrean pengajuan",
    "Approve submission": "Setujui pengajuan",
    "Reject submission": "Tolak pengajuan",
    "Review and moderate community contributions.": "Tinjau dan moderasi kontribusi komunitas.",
    "Your ecosystem at a glance.": "Ringkasan aktivitas komunitas.",
    "Refresh data": "Perbarui data",
    "View all": "Lihat semua",
    "Opportunities": "Kegiatan",
    "Experiences": "Pengalaman",
    "No records available.": "Belum ada data.",
    "Total records": "Total data",
    "Visible records": "Data ditampilkan"
});
if (id) {
    Object.assign(labels, {
        "Welcome to your data management workspace.": "Selamat datang di ruang pengelolaan data.",
        "Your workspace dashboard will be available here.": "Dasbor akan tersedia di sini.",
        "Your moderation workspace will be available here.": "Ruang moderasi akan tersedia di sini.",
        "Habitat / Workspace": "Habitat / Beranda",
        "Sign out and switch account": "Keluar dan ganti akun",
        "VolunTree Habitat · Administrator Workspace": "VolunTree Habitat · Ruang kerja administrator",
        "Open command palette": "Buka menu perintah",
        "Search Habitat (Ctrl + K)": "Cari di Habitat (Ctrl + K)",
        "Main navigation": "Navigasi utama",
        "Habitat workspace": "Ruang kerja Habitat",
        "Sign out": "Keluar",
        "Sign In | VolunTree Habitat": "Masuk | VolunTree Habitat",
        "Workspace | VolunTree Habitat": "Beranda | VolunTree Habitat"
    });
    if (Object.hasOwn(labels, document.title)) document.title = labels[document.title];
    for (const el of document.querySelectorAll('header [aria-label], header [title], nav[aria-label], .header-actions [title], #sign-out-btn')) {
        for (const attr of ['aria-label', 'title']) {
            const value = el.getAttribute(attr);
            if (value && Object.hasOwn(labels, value)) el.setAttribute(attr, labels[value]);
        }
    }
    function translate(node) {
        if (node.nodeType !== 3 || node.parentElement?.closest("script,style,textarea,pre,code,[translate=no],#admin-name,td,tbody,.vt-inbox-rows article h3,.vt-inbox-rows article p")) return;
        if (!node.parentElement?.closest(".login-brand-content p,.login-brand-footer,button,a,option,h1,h2,h3,h4,th,summary,label,.vt-hero,.vt-notice,.vt-muted,.page-header,.navigation-link,.app-loading,.dashboard-header,.login-form,[role=status],.btn,.vt-mission-evidence-inspector,.vt-evidence-decision,.vt-mission-review-decision,.vt-evidence-preview,[data-ui-label]")) return;
        const key = node.data.trim().replace(/\s+/g, " ");
        if (Object.hasOwn(labels, key) && key !== labels[key]) node.data = node.data.replace(node.data.trim(), labels[key]);
    }
    function scan(root) {
        if (root.nodeType === 3) return translate(root);
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) translate(walk.currentNode);
    }
    scan(document.body);
    new MutationObserver(changes => {
        for (const change of changes) for (const n of change.addedNodes) {
            if (n.nodeType === 1 || n.nodeType === 3) scan(n);
        }
    }).observe(document.body, { childList: true, subtree: true });
}
