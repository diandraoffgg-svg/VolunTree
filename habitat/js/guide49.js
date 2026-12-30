/* Habitat help. No data client, session reads or moderation actions. */
(() => {
    'use strict';
    const shell = document.querySelector('#app-shell'), main = shell?.querySelector('#main-content');
    if (!main || shell.dataset.guide49) return;
    shell.dataset.guide49 = 'ready';
    const isID = () => document.documentElement.lang.toLowerCase().startsWith('id');
    const t = (en, id) => isID() ? id : en;
    function copy() {
        return {
            workspace: [t('Welcome to Habitat', 'Selamat datang di Habitat'), t('Manage VolunTree messages, submissions and mission reviews.', 'Kelola pesan, pengajuan, dan verifikasi misi VolunTree.'), 'VolunTree', t('Check the pending totals.|Open an inbox or review queue.|Refresh the dashboard after a decision.', 'Periksa jumlah yang menunggu.|Buka kotak masuk atau antrean tinjauan.|Perbarui dasbor setelah mengambil keputusan.')],
            inbox: [t('Contact Inbox', 'Pesan kontak'), t('Read messages from the VolunTree Contact form.', 'Baca pesan yang dikirim melalui formulir Kontak VolunTree.'), t('VolunTree → Contact', 'VolunTree → Kontak'), t('Select Contact & reports, then Private feedback.|Read the message and follow up if needed.|Choose Mark handled after following up.', 'Pilih Kontak & laporan, lalu Pesan kontak.|Baca pesan dan tindak lanjuti jika perlu.|Pilih Tandai ditangani setelah selesai.'), t('Marking a message as handled does not send a reply.', 'Menandai pesan sebagai ditangani tidak mengirim balasan.')],
            reports: [t('Team chat reports', 'Laporan obrolan tim'), t('Review reports about messages in team conversations.', 'Tinjau laporan tentang pesan di obrolan tim.'), t('Teams → Chat', 'Tim → Obrolan'), t('Read the report and its context.|Hide the message if it violates the rules.|Dismiss the report only when appropriate.', 'Baca laporan beserta konteksnya.|Sembunyikan pesan jika melanggar aturan.|Tutup laporan jika memang sesuai.')],
            membership: [t('Membership verification', 'Verifikasi keanggotaan'), t('Review requests for community access.', 'Tinjau permintaan akses komunitas.'), t('Teams → Access requests', 'Tim → Permintaan akses'), t('Match the request code with the member.|Verify the age group independently.|Record the decision without personal documents.', 'Cocokkan kode permintaan dengan anggota.|Verifikasi kelompok usia secara terpisah.|Catat keputusan tanpa menyertakan dokumen pribadi.')],
            progress: [t('Individual progress', 'Progres individu'), t('Compare started and completed missions.', 'Bandingkan misi yang dimulai dan diselesaikan.'), t('VolunTree → Missions', 'VolunTree → Misi'), t('Refresh the totals.|Started includes completed missions.|Use Team verification for group activities.', 'Perbarui jumlah.|Jumlah mulai mencakup misi yang selesai.|Buka Verifikasi tim untuk aktivitas kelompok.')],
            review: [t('Submission Review', 'Tinjauan pengajuan'), t('Review volunteer listings and community stories before publication.', 'Periksa informasi kegiatan dan cerita komunitas sebelum diterbitkan.'), t('Contribute · Share Experience', 'Kontribusi · Bagikan pengalaman'), t('Choose a queue and open a submission.|Check the content, source and privacy.|Approve or decline according to the review criteria.', 'Pilih antrean dan buka pengajuan.|Periksa isi, sumber, dan privasi.|Setujui atau tolak sesuai kriteria penilaian.')],
            'explorer/missions': [t('Mission Reviews', 'Tinjauan misi'), t('Check evidence and verify mission submissions.', 'Periksa bukti dan verifikasi pengajuan misi.'), t('VolunTree → Missions', 'VolunTree → Misi'), t('Open a pending mission.|Check the requirements and inspect private evidence if required.|Record the mission decision and confirm its status.', 'Buka misi yang menunggu tinjauan.|Periksa persyaratan dan tinjau bukti privat jika diwajibkan.|Catat keputusan misi dan periksa statusnya.'), t('Accepting evidence is separate from approving a mission.', 'Persetujuan bukti dan persetujuan akhir misi adalah dua keputusan terpisah.')],
            collections: [t('Collections', 'Koleksi'), t('Find and inspect records behind VolunTree pages.', 'Temukan dan periksa data yang ditampilkan di VolunTree.'), t('VolunTree content', 'Konten VolunTree'), t('Choose a collection.|Search or filter the records.|Open a record to see available actions.', 'Pilih koleksi.|Cari atau saring data.|Buka detail untuk melihat tindakan yang tersedia.')],
            'collections/volunteers': [t('Opportunities', 'Kegiatan'), t('Check volunteer listings and their current status.', 'Periksa daftar kegiatan dan statusnya.'), t('VolunTree → Volunteers', 'VolunTree → Kegiatan'), t('Find the listing.|Check the organizer, dates and eligibility.|Use Submission Review for pending contributions.', 'Temukan kegiatan.|Periksa penyelenggara, tanggal, dan persyaratan.|Buka Tinjauan pengajuan untuk kiriman baru.')],
            'collections/experiences': [t('Community posts', 'Cerita komunitas'), t('Find stories shared by volunteers.', 'Cari cerita yang dibagikan relawan.'), t('VolunTree → Community', 'VolunTree → Komunitas'), t('Find a story.|Check its category and publication status.|Respect the author’s privacy choices.', 'Temukan cerita.|Periksa kategori dan status publikasi.|Hormati pilihan privasi penulis.')],
            'explorer/teams': [t('Teams', 'Tim'), t('Inspect team details and participation.', 'Periksa informasi dan partisipasi tim.'), t('VolunTree → Teams', 'VolunTree → Tim'), t('Find a team.|Verify its membership information.|Use team activity review for proposals.', 'Cari tim.|Periksa informasi keanggotaan.|Gunakan tinjauan aktivitas tim untuk proposal.')],
            explorer: [t('Database explorer', 'Penjelajah data'), t('Inspect related records and activity by module.', 'Telusuri data dan aktivitas menurut modul.'), t('VolunTree records', 'Data VolunTree'), t('Choose a module.|Check filters and open the relevant record.|Use dedicated review tools for decisions.', 'Pilih modul.|Periksa filter dan buka data terkait.|Gunakan menu tinjauan untuk mengambil keputusan.')],
            insights: [t('Insights', 'Statistik'), t('Track participation and volunteering activity.', 'Pantau partisipasi dan aktivitas relawan.'), t('VolunTree activity', 'Aktivitas VolunTree'), t('Check the reporting period.|Compare values across categories.|Use the same filters when checking totals.', 'Periksa periode laporan.|Bandingkan nilai antarkategori.|Gunakan filter yang sama saat mencocokkan jumlah.')],
            system: [t('System health', 'Kondisi sistem'), t('Check service status and recent system activity.', 'Periksa status layanan dan aktivitas sistem terbaru.'), t('Habitat → Services', 'Habitat → Layanan'), t('Check each service indicator.|Refresh before reporting a problem.|Share only the time and a non-sensitive error summary.', 'Periksa indikator setiap layanan.|Perbarui sebelum melaporkan masalah.|Bagikan hanya waktu dan ringkasan galat tanpa data sensitif.')]
        };
    }
    const icons = { book: 'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21', inbox: 'M3 5H21V19H3ZM3 6L12 13L21 6', review: 'M8 5H4V22H20V5H16M8 3H16V7H8ZM8 12H16M8 16H14', 'explorer/missions': 'M12 2L21 6V12Q20 18 12 22Q4 18 3 12V6ZM8 12L11 15L16 9', info: 'M12 22A10 10 0 1 0 12 2A10 10 0 1 0 12 22M12 11V16M12 7V7.5' };
    function icon(key) {
        const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
        s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); path.setAttribute('d', icons[key]); s.append(path); return s;
    }
    function el(tag, cls, text) { const x = document.createElement(tag); x.className = 'hg49 ' + cls; x.translate = false; if (text) x.textContent = text; return x }
    function btn(text, fn, cls = '') { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b }
    function link(k, label) { const a = el('a', 'hg-link', label); a.href = '#' + k; return a }
    const quickKeys = ['inbox', 'review', 'explorer/missions'], tourKeys = ['workspace', ...quickKeys, 'insights', 'system'];
    const help = () => t('Help Center', 'Pusat bantuan'), tour = () => t('Start tour', 'Mulai tur');
    let modal, trigger, viewKey, guide, openGuide = false, activeHeading;
    function closeModal() { if (modal) { modal.close(); modal.remove(); modal = null } }
    function dialog(step = -1) {
        if (!modal) {
            modal = el('dialog', 'hg-dialog'); modal.setAttribute('aria-labelledby', 'hg-title'); shell.append(modal);
            modal.addEventListener('cancel', e => { e.preventDefault(); closeModal() });
            modal.addEventListener('keydown', e => { if (e.key === 'Escape') e.stopPropagation() });
        }
        const d = modal, c = copy(), top = el('div', 'hg-row'), title = el('h2', '', step < 0 ? help() : t('Habitat tour', 'Tur Habitat') + '  ' + (step + 1) + ' / 6'); title.id = 'hg-title'; title.tabIndex = -1;
        const exit = btn('×', closeModal, 'hg-x'); exit.setAttribute('aria-label', t('Close', 'Tutup')); top.append(title, exit); d.replaceChildren(top);
        if (step < 0) {
            const grid = el('div', 'hg-library');
            for (let k of ['workspace', ...quickKeys, 'collections', 'collections/volunteers', 'collections/experiences', 'explorer/teams', 'explorer', 'insights', 'system']) {
                const a = link(k); a.append(el('strong', '', c[k][0]), el('span', '', c[k][1])); a.onclick = closeModal; grid.append(a)
            }
            d.append(btn(tour(), () => dialog(0), 'hg-primary'), grid);
        } else {
            const k = tourKeys[step], a = link(k, t('Open page →', 'Buka halaman →')); a.onclick = closeModal;
            d.append(el('h3', '', c[k][0]), el('p', '', c[k][1]), steps(c[k]), a);
            const tools = el('div', 'hg-row'); tools.append(btn(t('Skip tour', 'Lewati tur'), closeModal));
            if (step) tools.append(btn(t('Back', 'Kembali'), () => dialog(step - 1)));
            tools.append(btn(step === 5 ? t('Finish', 'Selesai') : t('Next →', 'Lanjut →'), () => step === 5 ? closeModal() : dialog(step + 1), 'hg-primary')); d.append(tools)
        }
        if (!d.open) d.showModal(); d.scrollTop = 0; title.focus({ preventScroll: true })
    }
    function steps(item) { const ol = el('ol', 'hg-steps'); for (let s of item[3].split('|')) ol.append(el('li', '', s)); return ol }
    function quick() {
        const q = el('details', 'hg-start'), summary = el('summary', '', t('What would you like to do?', 'Apa yang ingin kamu lakukan?')), grid = el('div', 'hg-grid'), c = copy();
        q.open = true; try { q.open = localStorage.getItem('habitat.quick49') !== 'closed' } catch { }
        q.ontoggle = () => { try { localStorage.setItem('habitat.quick49', q.open ? 'open' : 'closed') } catch { } };
        for (let k of quickKeys) {
            const a = link(k), box = el('span', 'hg-icon'), text = el('span', 'hg-copy'); box.append(icon(k)); text.append(el('strong', '', c[k][0]), el('span', '', c[k][1])); a.append(box, text, el('span', 'hg-arrow', '→')); grid.append(a)
        }
        q.append(summary, grid); return q
    }
    function current() {
        const route = location.hash.slice(1).split('?')[0] || 'workspace', c = copy();
        if (route.split('/')[0] === 'explorer') {
            const tab = main.querySelector('#vt-explorer-content')?.dataset.tab;
            if (tab) return Object.hasOwn(c, 'explorer/' + tab) ? 'explorer/' + tab : 'explorer'
        }
        if (route === 'inbox') {
            const tabs = [...main.querySelectorAll('.vt-shortcuts button')], index = tabs.findIndex(x => x.getAttribute('aria-pressed') === 'true');
            if (index === 0) return 'membership'; if (index === 2) return 'progress';
            if (main.querySelector('.vt-inbox-tools select')?.value === 'reports') return 'reports';
        }
        return Object.hasOwn(c, route) ? route : Object.hasOwn(c, route.split('/')[0]) ? route.split('/')[0] : 'workspace'
    }
    function panel() {
        if (!trigger?.isConnected) return;
        const item = copy()[viewKey];
        guide?.remove(); guide = null;
        main.classList.toggle('hg-side', openGuide && main.querySelector(':scope > .vt-shortcuts') !== null);
        trigger.setAttribute('aria-expanded', String(openGuide));
        if (!openGuide) return;
        guide = el('aside', 'hg-guide'); guide.id = 'hg-panel'; guide.setAttribute('aria-label', item[0]);
        const row = el('div', 'hg-row'), exit = btn('×', () => { openGuide = false; panel(); trigger.focus() }, 'hg-x'); exit.setAttribute('aria-label', t('Close help', 'Tutup panduan'));
        row.append(icon('book'), el('h2', '', item[0]), exit);
        guide.append(row, el('strong', 'hg-tag', t('Source', 'Sumber')), el('p', '', item[2]), el('strong', 'hg-tag', t('Your task', 'Tugasmu')), el('p', '', item[1]), steps(item));
        if (item[4]) guide.append(el('p', 'hg-note', item[4]));
        guide.append(btn(help() + ' →', () => dialog(), 'hg-more'));
        const spot = main.querySelector(':scope > .vt-shortcuts') || activeHeading.closest('.page-header,.vt-hero') || activeHeading;
        spot.after(guide)
    }
    let lastLang;
    function refresh() {
        const nav = shell.querySelector('.navigation-list');
        if (shell.hidden || !nav) { closeModal(); return }
        const language = isID();
        if (!nav.querySelector('.hg-help') || language !== lastLang) {
            nav.querySelector('.hg-support')?.remove();
            const review = nav.querySelector('a[href="#review"]');
            const titleNode = review && [...review.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
            if (titleNode) titleNode.textContent = copy().review[0];
            const li = el('li', 'hg-support'), b = btn(help(), () => dialog(), 'hg-help'); b.prepend(icon('book')); li.append(b); nav.append(li);
        }
        const h = main.querySelector('h1'), k = current();
        if (!h) { main.classList.remove('hg-side'); return }
        if (h === activeHeading && k === viewKey && lastLang === language && trigger?.isConnected) return;
        if (h !== activeHeading) openGuide = false;
        guide?.remove(); main.querySelectorAll('.hg-start,.hg-trigger,.hg-caption,.hg-tour').forEach(x => x.remove());
        activeHeading = h; viewKey = k; lastLang = language;
        const item = copy()[k], header = h.closest('.page-header,.vt-hero');
        if (k === 'workspace' && header && header.classList.contains('dashboard-header')) {
            h.textContent = item[0]; const desc = header.querySelector('.page-description'); if (desc) desc.textContent = item[1];
            const b = btn(tour(), () => dialog(0), 'hg-tour'); header.insertBefore(b, header.querySelector(':scope > button') || null); header.after(quick())
        } else if (!header || header.classList.contains('vt-hero')) {
            (header || h).after(el('p', 'hg-caption', item[1]))
        } else {
            const desc = header.querySelector('.page-description'); if (desc) desc.textContent = item[1]
        }
        trigger = btn('', () => { openGuide = !openGuide; panel(); if (openGuide) { guide.querySelector('button').focus({ preventScroll: true }); guide.scrollIntoView({ block: 'nearest' }) } }, 'hg-trigger');
        trigger.setAttribute('aria-label', t('Page guide', 'Panduan halaman') + ' · ' + item[0]); trigger.title = trigger.getAttribute('aria-label'); trigger.setAttribute('aria-controls', 'hg-panel'); trigger.append(icon('info')); h.append(trigger); panel()
    }
    let frame = 0;
    function schedule() { if (!frame) frame = requestAnimationFrame(() => { frame = 0; refresh() }) }
    const observer = new MutationObserver(schedule);
    observer.observe(main, { childList: true }); observer.observe(shell, { attributes: true, attributeFilter: ['hidden'] });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    const list = shell.querySelector('.navigation-list'); if (list) observer.observe(list, { childList: true });
    main.addEventListener('click', e => { if (e.target.closest('.vt-shortcuts,.vt-toolbar,.collection-tab')) schedule() });
    main.addEventListener('change', schedule);
    main.addEventListener('keydown', e => { if (e.key === 'Escape' && openGuide && e.target.closest('.hg49')) { openGuide = false; panel(); trigger.focus() } });
    window.addEventListener('hashchange', () => { closeModal(); schedule() });
    schedule()
})();
