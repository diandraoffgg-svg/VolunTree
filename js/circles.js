// Community language and controls. Keep all member text out of HTML strings.
import { isIndonesian, locale } from './i18n.js';
import { client, signIn } from './data.js';

export const say = (en, id) => isIndonesian ? id : en;
export const topics = {
    team: say('Team invites', 'Undangan tim'),
    partners: say('Find teammates', 'Cari teman satu tim'),
    global: say('Across borders', 'Lintas negara'),
    advice: say('Ask for advice', 'Minta saran'),
    challenges: say('Challenges', 'Tantangan'),
    online: say('Online projects', 'Proyek daring'),
    local: say('Near me', 'Kegiatan lokal')
};
const el = (tag, text = '', cls = '') => {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = cls;
    return node;
};
function button(label, handler, cls = '') {
    const b = el('button', label, cls);
    b.type = 'button';
    b.addEventListener('click', handler);
    return b;
}
function link(label, href = './teams.html') {
    const a = el('a', label);
    a.href = href;
    return a;
}
async function request(name, args = {}) {
    const { data, error } = await client.rpc(name, args);
    if (error) throw error;
    return data;
}
const errorText = say('Couldn’t connect. Please try again.', 'Koneksi bermasalah. Coba lagi, ya.');
const safety = say('Keep phone numbers, school names and private chats out of the discussion.',
    'Jangan bagikan nomor HP, nama sekolah, atau ajakan chat pribadi di sini.');
const label = band => band === 'adult' ? say('Adults · 18+', 'Dewasa · 18+') : say('Under 18', 'Di bawah 18 tahun');

export async function audience() {
    if (!client) throw Error('offline');
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (!data.session) return 'guest';
    const { getMySafetySnapshot } = await import('./services/safety.service.js');
    const snapshot = await getMySafetySnapshot();
    const community = snapshot.community;
    return community?.verified === true && ['adult', 'youth'].includes(community.circle)
        ? community.circle : 'unverified';
}

async function renderAgeClassification(box) {

    const panel = el(
        'section',
        '',
        'circle-note'
    );

    panel.setAttribute('role', 'status');

    panel.append(
        el('strong', say(
            'Your age group',
            'Kelompok usiamu'
        )),
        el('p', say(
            'Checking your age group...',
            'Memeriksa kelompok usia...'
        ))
    );

    box.prepend(panel);

    try {

        const { data: initial } =
            await client.auth.getSession();

        const owner = initial?.session?.user?.id;

        if (!owner) {
            panel.remove();
            return;
        }

        const { getMyAgeClassification } =
            await import('./services/safety.service.js');

        const result = await getMyAgeClassification();

        const { data: latest } =
            await client.auth.getSession();

        if (
            !panel.isConnected ||
            latest?.session?.user?.id !== owner
        ) {
            panel.remove();
            return;
        }

        const names = {
            youth: say(
                'Youth Community - Ages 13-17',
                'Komunitas Remaja - Usia 13-17'
            ),
            adult: say(
                'Adult Community - Ages 18+',
                'Komunitas Dewasa - Usia 18+'
            ),
            restricted: say(
                'Restricted age group',
                'Kelompok usia terbatas'
            ),
            unknown: say(
                'Age group unavailable',
                'Kelompok usia belum tersedia'
            )
        };

        panel.replaceChildren(
            el('strong',
                names[result.age_group] || names.unknown
            )
        );

        if (result.profile_complete) {

            panel.append(el('p', say(
                'Automatically classified from your profile. This is not independent age verification.',
                'Kelompok usia ditentukan otomatis dari profil. Ini bukan verifikasi usia independen.'
            )));

        } else {

            panel.append(el('p', say(
                'Check your age profile information.',
                'Periksa informasi usia pada profilmu.'
            )));

        }

    } catch {

        if (panel.isConnected) {

            panel.replaceChildren(el('p', say(
                'Age classification is temporarily unavailable.',
                'Klasifikasi usia sementara tidak tersedia.'
            )));

        }
    }
}

export function gate(box, band) {
    box.replaceChildren();
    if (band === 'guest') {
        box.append(el('p', say('Sign in to check your discussion access.', 'Masuk untuk cek akses diskusimu.')),
            button(say('Sign in', 'Masuk'), () => signIn().catch(() => box.append(el('p', errorText)))));
    } else if (!['adult', 'youth'].includes(band)) {
        void renderAgeClassification(box);
        box.append(el('p', say('Your account needs a verified age group to post or comment. Never send identity documents here.',
            'Kelompok usiamu perlu diverifikasi sebelum kamu bisa menulis atau berkomentar. Jangan kirim dokumen identitas di sini.')),
            link(say('Ask about access', 'Tanya soal akses'), './contact.html'));
    } else {
        box.append(el('strong', label(band)), el('p', safety));
        return true;
    }
    return false;
}

export function invite(code) {
    const panel = el('aside', '', 'circle-invite');
    const field = el('code', code);
    const copy = button(say('Copy code', 'Salin kode'), async () => {
        try {
            await navigator.clipboard.writeText(code);
            copy.textContent = say('Copied', 'Tersalin');
        } catch {
            const range = document.createRange();
            range.selectNodeContents(field);
            getSelection().removeAllRanges();
            getSelection().addRange(range);
            copy.textContent = say('Copy manually', 'Salin manual');
        }
    });
    panel.append(el('strong', say('Team invitation', 'Undangan tim')), field, copy,
        link(say('Open Teams', 'Buka Tim')), el('small', say('Paste the code in Join a team. Teams may include other age groups.',
            'Tempel kode di Gabung tim. Anggota tim bisa berasal dari kelompok usia lain.')));
    return panel;
}

// Fetch only on explicit opt-in. The database checks the code again on save.
export async function myCode(input) {
    if (!input.checked) return null;
    const { getMyTeam } = await import('./services/team.service.js');
    const team = await getMyTeam();
    if (!team?.invite_code) throw Error('invalid_invite');
    return team.invite_code;
}
export const inviteError = say('No active invite found. Check your team or untick Share my code.',
    'Kode belum tersedia. Cek timmu atau hapus centang Bagikan kode tim.');
export function optIn() {
    const line = el('label', '', 'circle-check');
    const input = el('input');
    input.type = 'checkbox';
    input.name = 'share_code';
    line.append(input, say('Share my code with this age group. Teams may include other ages.',
        'Bagikan kode ke kelompok usiaku. Usia anggota tim bisa berbeda.'));
    return line;
}
export function editorTools(band) {
    const box = document.querySelector('#circle-editor');
    const note = el('aside', '', 'circle-note');
    const group = el('fieldset', '', 'circle-topics');
    group.append(el('legend', say('Conversation tags · up to 3', 'Topik obrolan · maksimal 3')));
    for (const [key, title] of Object.entries(topics)) {
        const chip = el('label');
        const input = el('input');
        input.type = 'checkbox';
        input.name = 'topics';
        input.value = key;
        input.addEventListener('change', () => {
            const full = group.querySelectorAll(':checked').length >= 3;
            for (const other of group.querySelectorAll('input')) other.disabled = full && !other.checked;
        });
        chip.append(input, title);
        group.append(chip);
    }
    gate(note, band);
    const share = optIn();
    const include = share.querySelector('input');
    const team = group.querySelector('[value=team]');
    include.onchange = () => {
        if (include.checked && !team.checked && team.disabled) {
            include.checked = false;
            alert(say('Free up one tag for Team invites.', 'Sisakan satu topik untuk Undangan tim.'));
        } else if (include.checked && !team.checked) team.click();
    };
    team.onchange = () => { if (!team.checked) include.checked = false; };
    box.replaceChildren(note, group, share, link(say('Create or manage a team', 'Buat atau kelola tim')));
}

export function discussion(post, band) {
    const root = document.querySelector('#circle-thread');
    root.hidden = false;
    const note = el('aside', '', 'circle-note');
    root.replaceChildren(el('h2', say('Join the conversation', 'Ikut ngobrol')), note);
    if (!gate(note, band)) return;
    const form = el('form');
    const message = el('textarea');
    message.required = true;
    message.maxLength = 800;
    message.rows = 3;
    message.placeholder = say('What could you work on together?', 'Apa yang ingin kamu kerjakan bareng?');
    message.setAttribute('aria-label', say('Comment', 'Komentar'));
    const send = el('button', say('Post comment', 'Kirim komentar'), 'ink-button');
    const feedback = el('p');
    feedback.role = 'status';
    const list = el('ol');
    const refresh = button(say('Refresh', 'Muat ulang'), () => load());
    const more = button(say('Older comments', 'Komentar sebelumnya'), () => load(last));
    more.hidden = true;
    const controls = el('footer');
    controls.append(send, refresh);
    form.append(message, optIn(), controls);
    root.append(form, feedback, list, more);
    let last = null;
    let version = 0;
    async function load(before = null) {
        const current = ++version;
        more.disabled = true;
        try {
            const rows = await request('vt_thread', { pid: post.id, before_id: before });
            if (current !== version) return;
            if (!before) list.replaceChildren();
            for (const row of rows.slice(0, 20)) list.append(comment(row));
            last = rows[19]?.cid;
            more.hidden = rows.length <= 20;
            if (!list.children.length) list.append(el('li', say('Be the first to start a conversation.', 'Yuk, mulai obrolan pertama.')));
        } catch { feedback.textContent = errorText; }
        finally { if (current === version) more.disabled = false; }
    }
    form.onsubmit = async event => {
        event.preventDefault();
        if (!message.value.trim() || send.disabled) return;
        send.disabled = true;
        message.readOnly = true;
        try {
            await request('vt_say', { pid: post.id, message_text: message.value, team_code: await myCode(form.elements.share_code) });
            form.reset();
            feedback.textContent = say('Comment posted.', 'Komentar terkirim.');
            await load();
        } catch (e) {
            feedback.textContent = ({
                invalid_invite: inviteError,
                slow_down: say('Wait 8 seconds between comments.', 'Beri jeda 8 detik antar komentar.'),
                private_contact: safety,
                verification_required: say('Check your discussion access.', 'Cek akses diskusimu.')
            })[e.message] || errorText;
        } finally { send.disabled = false; message.readOnly = false; }
    };

    function comment(row) {
        const item = el('li', '', 'circle-comment');
        const time = el('time', new Date(row.created).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }));
        time.dateTime = row.created;
        item.append(el('strong', row.byline || say('Member', 'Anggota')), time, el('p', row.body));
        if (row.invite_code) item.append(invite(row.invite_code));
        async function moderate(operation, reason = null) {
            if (item.hidden) return;
            item.hidden = true;
            ++version;
            more.disabled = false;
            try {
                await request('vt_moderate', { cid: row.cid, operation, reason_code: reason });
                if (operation === 'block' || operation === 'both') {
                    location.replace('./community.html?blocked=1');
                    return;
                }
                feedback.textContent = operation === 'delete' ? say('Comment deleted.', 'Komentar dihapus.') :
                    say('Reported and hidden for you.', 'Komentar dilaporkan dan disembunyikan untukmu.');
                await load();
            } catch {
                feedback.textContent = say('Hidden on this screen only. Couldn’t save. Refresh and retry.',
                    'Hanya disembunyikan di layar ini. Gagal menyimpan. Muat ulang dan coba lagi.');
            }
        }
        if (row.mine) {
            item.append(button(say('Delete', 'Hapus'), () => {
                if (confirm(say('Delete this comment?', 'Hapus komentar ini?'))) moderate('delete');
            }));
        } else {
            const tools = el('details');
            const reason = el('select');
            reason.setAttribute('aria-label', say('Report reason', 'Alasan laporan'));
            for (const [key, text] of Object.entries({
                harassment: say('Harassment', 'Pelecehan'), contact: say('Asking for personal details', 'Meminta data pribadi'),
                unsafe: say('Unsafe invitation', 'Ajakan berbahaya'), spam: 'Spam'
            })) reason.add(new Option(text, key));
            tools.append(el('summary', say('Report or block', 'Laporkan atau blokir')),
                el('p', say('Blocking hides your posts and comments from each other in Community.',
                    'Blokir agar kalian tidak saling melihat unggahan dan komentar di Komunitas.')), reason,
                button(say('Report & hide', 'Laporkan dan sembunyikan'), () => moderate('report', reason.value)),
                button(say('Report & block', 'Laporkan dan blokir'), () => moderate('both', reason.value)));
            item.append(tools, button(say('Block member', 'Blokir anggota'), () => {
                if (confirm(say('Block this member in Community?', 'Blokir anggota ini di Komunitas?'))) moderate('block');
            }));
        }
        return item;
    }
    load();
}

export function blockedMembers() {
    const panel = el('details', '', 'circle-blocks');
    const list = el('ul');
    panel.append(el('summary', say('Blocked members', 'Anggota yang diblokir')), list);
    panel.ontoggle = async () => {
        if (!panel.open) return;
        list.replaceChildren(el('li', say('Loading…', 'Memuat…')));
        try {
            const rows = await request('vt_blocks');
            list.replaceChildren();
            if (!rows.length) list.append(el('li', say('No blocked members.', 'Belum ada anggota yang diblokir.')));
            for (const row of rows) {
                const li = el('li', row.nickname || say('Member', 'Anggota'));
                li.append(button(say('Unblock', 'Buka blokir'), async () => {
                    try {
                        await request('vt_unblock', { block_handle: row.handle });
                        location.reload();
                    } catch { li.append(el('p', errorText)); }
                }, 'ink-button'));
                list.append(li);
            }
        } catch { list.replaceChildren(el('li', errorText)); }
    };
    return panel;
}
