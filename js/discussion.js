import { pictures,portrait,setPhoto } from "./portraits.js";
import { categories, phrases } from "./phrase-library.js";
import { animate } from "./voluntree-motion.js?v=willow21";

import { supabase } from "./supabase.js";

// The old personal notebook stays separate. Never broadcast its stored messages.
export function mountDiscussion(host, team, user, language, shared=true, localOnly=false) {
    // VT_E3_LOCAL_DISCUSSION
    if (localOnly) shared = false;
    const id = language === "id";
    const t = (en, indo) => id ? indo : en;
    const prefix = "vt:discussion:1:" + encodeURIComponent(user);
    const key = (shared ? "vt:room:" : "") + prefix + ":" + encodeURIComponent(team);
    let legacy=false, selected=null;
    const accepted = prefix + ":accepted";
    const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motion = (node, props) => {
        if (!reduced()) animate(node, props, {duration:.19, ease:"easeOut"});
    };
    // Only fixed application strings go into markup. User text uses textContent.
    host.innerHTML = `
    <section class="vt-talk" aria-labelledby="talk-heading">
      <header><h2 id="talk-heading">${t("Team discussion","Diskusi tim")}</h2>
      <p>${shared ? t("Visible to your team · Latest 40 messages","Terlihat oleh tim · 40 pesan terbaru") : t("Only in this browser. Teammates won’t see these comments.","Hanya di peramban ini. Anggota lain tidak bisa melihat komentar ini.")}</p></header>
      <div class="talk-pad">
        <button type="button" data-open class="primary">${t("Open discussion","Buka diskusi")}</button>
        <div data-panel hidden>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label ${shared?"hidden":""} class="flex items-center gap-2"><input type="checkbox" data-demo>${t("Show sample conversation","Tampilkan contoh percakapan")}</label>
            <button data-manage hidden></button>
          </div>
          <ol role="log" aria-labelledby="talk-heading" data-lenis-prevent tabindex="0"></ol>
          <form>
            <details open>
              <summary>${t("Quick chat","Obrolan cepat")}</summary>
              <div class="flex flex-wrap items-center gap-2" data-options>
                <select aria-label="${t("Global Phrases category","Kategori Ungkapan Global")}"></select>
              </div>
            </details>
            <div class="flex items-end gap-3">
              <textarea rows="2" maxlength="500" aria-label="${t("Comment","Komentar")}" placeholder="${t("Write a comment…","Tulis komentar…")}"></textarea>
              <button type="submit" class="primary" disabled>${t("Post","Kirim")}</button>
            </div>
            <div id="phrase-results" role="listbox" aria-label="${t("Matching phrases","Frasa yang cocok")}" hidden data-lenis-prevent></div>
            <output id="phrase-feedback">0 / 500</output>
          </form>
        </div>
        <p role="status"></p>
        <button type="button" hidden data-reconnect>${t("Retry connection","Coba lagi")}</button>
        <a hidden data-passport href="./passport.html">${t("Open Passport","Buka Paspor")}</a>
        <button data-mode type="button">${shared?t("Private notes & demo","Catatan pribadi & demo"):t("Return to team chat","Kembali ke obrolan tim")}</button>
      </div>
      <dialog aria-labelledby="talk-title" data-lenis-prevent>
        <strong id="talk-title"></strong><p></p>
        <div class="flex flex-wrap gap-2 justify-end"></div>
      </dialog>
    </section>`;
    const root = host.firstElementChild;
    const $ = selector => root.querySelector(selector);
    const dialog = $("dialog"), list = $("ol"), demo = $("[data-demo]");
    let field = $("textarea");
    const opener = $("[data-open]"), manage = $("[data-manage]");
    const status = $('[role="status"]');
    const warn = () => status.textContent = t("Browser storage unavailable. Changes are temporary.","Penyimpanan tidak tersedia. Perubahan hanya sementara.");
    let state = {posts:[], hidden:[], blocked:[], demo:false};
    let agreed = false;
    try {
        agreed = !shared && localStorage.getItem(accepted) === "yes";
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved && ["posts","hidden","blocked"].every(k=>Array.isArray(saved[k]))) state = shared ? {...state,hidden:saved.hidden} : saved;
    } catch { warn(); }
    function save() {
        try { localStorage.setItem(key, JSON.stringify(shared ? {...state,posts:[]} : state)); }
        catch { warn(); }
    }
    function element(tag, text, cls="") {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = cls;
        return node;
    }
    function button(text, action) {
        const node = element("button",text);
        node.type = "button";
        node.onclick = action;
        return node;
    }
    // Native dialogs keep keyboard focus inside and support Escape without consent.
    function modal(title, body, actions) {
        $("dialog strong").textContent = title;
        $("dialog p").textContent = body;
        $("dialog div").replaceChildren(...actions.map(([label,action,cls])=>{
            const b = button(label,()=>{dialog.close();action?.();});
            b.className = cls || "";
            return b;
        }));
        dialog.showModal();
        motion(dialog,{opacity:[0,1],y:[10,0]});
    }
    const cancel = [t("Go back","Kembali")];
    const samples = [
        {author:"Maya", uid:"a", text:t("Can anyone bring extra gloves?","Ada yang bisa membawa sarung tangan tambahan?"),time:"09:12"},
        {author:"Raka", uid:"b", text:t("I can bring two pairs.","Aku bisa membawa dua pasang."),time:"09:14"}
    ];
    function refresh() { save(); render(); list.focus({preventScroll:true}); }
    function menu(post) {
        const mine = !post.author;
        const actions = [[t("Hide comment","Sembunyikan komentar"),()=>{state.hidden.push(post.uid);refresh();}]];
        if (shared) {
            if (!mine && !legacy) {
                for (const [action,label] of [["block",t("Block member","Blokir anggota")],["report",t("Report to Habitat","Laporkan ke Habitat")]]) {
                    actions.push([label,()=>modal(label+"?",post.author,[cancel,[label,()=>sync(action,post.uid),"primary"]])]);
                }
            }
        } else if (mine) actions.push([t("Delete my comment","Hapus komentar saya"),()=>{
            state.posts = state.posts.filter(p=>p.uid!==post.uid);refresh();
        }]);
        else actions.push([t("Block ","Blokir ")+post.author,()=>modal(
            t("Block ","Blokir ")+post.author+"?",
            t("Their comments will be hidden in this browser.","Komentarnya akan disembunyikan di peramban ini."),
            [cancel,[t("Block","Blokir"),()=>{state.blocked.push(post.author);refresh();},"primary"]])]);
        modal(t("Comment options","Opsi komentar"),"",[...actions,cancel]);
    }
    // Resolve by message ID, never by display name. Late results cannot touch newer rows.
    let portraitVersion=0;
    async function loadFaces() {
        const version=++portraitVersion;
        const nodes=[...list.querySelectorAll("[data-message-photo]")];
        if (!shared || !nodes.length) return;
        try {
            const map=await pictures(supabase,"chat",nodes.map(n=>n.dataset.messagePhoto));
            if (version!==portraitVersion || !root.isConnected) return;
            for (const n of nodes) {
                const src=map.get(n.dataset.messagePhoto)?.avatar;
                if (src) setPhoto(n,src);
            }
        } catch { /* Do not delay or interrupt messages if pictures are offline. */ }
    }
    function render() {
        list.replaceChildren();
        const posts = demo.checked ? [...samples,...state.posts] : state.posts;
        for (const post of posts) {
            if (state.blocked.includes(post.author)) continue;
            const row = element("li","","flex items-start gap-3");
            list.append(row);
            if (!post.blocked && state.hidden.includes(post.uid)) {
                row.append(element("span",t("Comment hidden","Komentar disembunyikan"),"flex-1"),button(t("Undo","Urungkan"),()=>{
                    state.hidden = state.hidden.filter(uid=>uid!==post.uid);refresh();
                }));
                continue;
            }
            if (post.blocked) {
                row.append(button(t("Unblock member","Buka blokir"),()=>sync("unblock",post.uid)));
                continue;
            }
            const name = post.author || t("You","Anda");
            const body = element("div","","min-w-0 flex-1");
            body.append(element("strong",name),element("small",(!shared && post.author?t("Sample · ","Contoh · "):"")+post.time),element("p",post.text));
            const more = button("•••",()=>menu(post));
            more.setAttribute("aria-label",t("Comment options for ","Opsi komentar untuk ")+name);
            const face=portrait(name,post.avatar,"avatar");
            if (shared) face.dataset.messagePhoto=post.uid;
            row.append(face,body,more);
        }
        if (!list.children.length) list.append(element("li",t("No comments yet. What does your team need?","Belum ada komentar. Apa yang dibutuhkan timmu?")));
        loadFaces();
        manage.hidden = !state.blocked.length;
        manage.textContent = t("Blocked","Diblokir")+" ("+state.blocked.length+")";
    }
    manage.onclick = ()=>modal(t("Blocked members","Anggota diblokir"),"",[
        ...state.blocked.map(name=>[t("Unblock ","Buka blokir ")+name,()=>{
            state.blocked = state.blocked.filter(n=>n!==name);refresh();
        }]),cancel]);
    demo.checked = state.demo;
    demo.onchange = ()=>{state.demo=demo.checked;save();render();};
    function open() {
        opener.hidden = true;
        $("[data-panel]").hidden = false;
        render();
        list.scrollTop = list.scrollHeight;
        motion($("[data-panel]"),{opacity:[.5,1],y:[8,0]});
        window.ScrollTrigger?.refresh();
    }
    opener.onclick = ()=>modal(t("Before you post","Sebelum mengirim"),
        t("Be kind. People online may not be who they say they are. Keep your school, location and contact details private. If someone pressures you, block them and tell a trusted adult.",
          "Bersikaplah ramah. Identitas orang di internet bisa berbeda dari pengakuannya. Rahasiakan sekolah, lokasi, dan kontakmu. Jika ada yang menekanmu, blokir dan beri tahu orang dewasa tepercaya."),
        [cancel,[t("I understand","Saya mengerti"),()=>{
            if (shared) return sync("accept");
            agreed = true;
            try { localStorage.setItem(accepted,"yes"); } catch { warn(); }
            open();field.focus({preventScroll:true});
        },"primary"]]);
    if (!shared && agreed) open();

    const select = $("select"), send = $('[type="submit"]');
    const narrow = matchMedia("(max-width:600px)");
    $("details").open = !narrow.matches;
    const results = $("#phrase-results"), feedback = $("output");
    const labelFor = p => id ? p.idn : p.en;
    const normalize = value => value.toLowerCase().replace(/['’]/g,"").replace(/[^a-z0-9]+/g," ").trim();
    let matches = [], active = -1;
    function closeResults() {
        results.hidden = true;
        results.replaceChildren();
        active = -1;
        field.removeAttribute("aria-activedescendant");
        field.setAttribute("aria-expanded","false");
    }
    function highlight(index) {
        active = (index + matches.length) % matches.length;
        Array.from(results.children).forEach((node,i)=>node.setAttribute("aria-selected", String(i===active)));
        const option = results.children[active];
        field.setAttribute("aria-activedescendant",option.id);
        if (option.offsetTop < results.scrollTop) results.scrollTop = option.offsetTop;
        else if (option.offsetTop + option.offsetHeight > results.scrollTop + results.clientHeight)
            results.scrollTop = option.offsetTop + option.offsetHeight - results.clientHeight;
    }
    function choose(phrase) {
        if (field.readOnly || !phrase) return;
        selected = phrase.id;
        field.value = labelFor(phrase);
        closeResults();
        send.disabled = false;
        feedback.textContent = t("Enter to send","Enter untuk mengirim");
        field.focus({preventScroll:true});
        field.select();
    }
    // Search both translations, but only the chosen phrase ID goes to Quick Chat.
    function search() {
        selected = null;
        send.disabled = true;
        closeResults();
        const query = normalize(field.value);
        matches = query ? phrases.filter(p=>[p.en,p.idn].some(value=>
            query.split(" ").every(word=>normalize(value).includes(word)))) : [];
        if (!matches.length) {
            feedback.textContent = query ? t("No matching phrase. Try another word.","Frasa tidak ditemukan. Coba kata lain.") :
                t("Search in English or Indonesian","Cari dalam bahasa Inggris atau Indonesia");
            return;
        }
        matches.forEach((phrase,i)=>{
            const option = element("div",labelFor(phrase));
            option.id = "vt-phrase-"+phrase.id;
            option.setAttribute("role","option");
            option.onmousedown = e=>e.preventDefault();
            option.onclick = ()=>choose(phrase);
            results.append(option);
        });
        results.hidden=false;
        field.setAttribute("aria-expanded","true");
        highlight(0);
        feedback.textContent=t("Use ↑ ↓ to browse, Enter to select","Gunakan ↑ ↓ lalu Enter untuk memilih");
    }
    function keyboard(event) {
        if (event.isComposing || event.keyCode===229 || field.readOnly) return;
        if (legacy && !results.hidden) {
            if (event.key==="Escape") {event.preventDefault();closeResults();feedback.textContent="";return;}
            if (event.key==="ArrowDown" || event.key==="ArrowUp") {
                event.preventDefault();
                highlight(active+(event.key==="ArrowDown"?1:-1));
                return;
            }
        }
        if (event.key!=="Enter" || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
        event.preventDefault();
        if (event.repeat) return;
        if (legacy && !results.hidden) choose(matches[active]);
        else if (!send.disabled) $("form").requestSubmit(send);
    }
    field.onkeydown=keyboard;
    field.oninput=()=>{
        send.disabled = !field.value.trim() || field.readOnly;
        feedback.textContent = field.value.length+" / 500";
    };
    function installPicker() {
        $("header p").textContent=t("Quick Chat · Search for a phrase, then select it to send.","Obrolan Cepat · Cari dan pilih frasa untuk dikirim.");
        const input=document.createElement("input");
        input.type="text";
        input.autocomplete="off";
        input.maxLength=120;
        input.placeholder=t("Search phrases…","Cari frasa…");
        input.setAttribute("role","combobox");
        input.setAttribute("aria-label",t("Search Global Phrases","Cari Ungkapan Global"));
        input.setAttribute("aria-controls",results.id);
        input.setAttribute("aria-autocomplete","list");
        input.setAttribute("aria-describedby",feedback.id);
        field.replaceWith(input);
        field=input;
        field.onkeydown=keyboard;
        field.oninput=()=>{
            if (field.readOnly) {send.disabled=true;return;}
            search();
        };
        field.oninput();
        $("details").open=!narrow.matches;
    }
    for (const [value,label] of Object.entries(categories)) select.add(new Option(label[id?"id":"en"],value));
    select.value = "teamwork";
    select.onchange = ()=>{
        $("[data-options]").querySelectorAll("button").forEach(b=>b.remove());
        for (const phrase of phrases.filter(p=>p.category===select.value)) {
            const text = id ? phrase.idn : phrase.en;
            const chip = button(text,()=>{
                if (legacy) {
                    if (!field.readOnly) choose(phrase);
                    return;
                }
                if (field.readOnly) return;
                const insertion = (field.value && !/\s$/.test(field.value)?" ":"")+text;
                if (field.value.length+insertion.length>500) {
                    status.textContent=t("This phrase exceeds 500 characters.","Frasa ini melebihi batas 500 karakter.");return;
                }
                field.value+=insertion;field.oninput();
                if (narrow.matches) $("details").open = false;
                field.focus();
                motion(chip,{scale:[.95,1]});
            });
            $("[data-options]").append(chip);
        }
    };
    select.onchange();
    $("form").onsubmit = event=>{
        event.preventDefault();
        const text = field.value.trim();
        if (field.readOnly || (legacy && !selected) || !agreed || !text || text.length>500) return;
        status.textContent="";
        if (shared) return sync("send");
        const time = new Date().toLocaleTimeString(id?"id-ID":"en-GB",{hour:"2-digit",minute:"2-digit"});
        state.posts.push({uid:Date.now().toString(36),text,time});
        save();render();field.value="";field.oninput();
        list.scrollTop=list.scrollHeight;
        if (!reduced()) window.gsap?.from(list.lastElementChild,{opacity:.3,y:8,duration:.24});
        field.focus({preventScroll:true});
    };
    // Optional socket/store bridge. subscribe(team, invalidate) returns unsubscribe.
    // request(args) resolves to the same accepted/messages snapshot as vt_team_chat.
    const bridge = window.voluntreeTeamChat;
    let timer, unsubscribe, pendingSend=false, busy=false, queued=false, stopped=false, previous="";
    const invalidate = () => {
        if (agreed && !document.hidden) sync("read");
    };
    function stop() {
        stopped=true;
        clearTimeout(timer);
        unsubscribe?.();
        observer.disconnect();
        document.removeEventListener("visibilitychange",invalidate);
        window.removeEventListener("focus",invalidate);
    }
    const observer = new MutationObserver(()=>{ if (!root.isConnected) stop(); });
    const modeButton = $("[data-mode]");
    if (localOnly) {
        modeButton.hidden = true;
        modeButton.style.display = "none";
        modeButton.disabled = true;
        modeButton.onclick = null;
    } else {
        modeButton.onclick = ()=>{
            stop();
            mountDiscussion(host,team,user,language,!shared,localOnly);
        };
    }
    const retry=$("[data-reconnect]"), passport=$("[data-passport]");
    retry.onclick=()=>{
        if (busy) return;
        retry.hidden=true;
        status.textContent=t("Connecting…","Menghubungkan…");
        sync(agreed?"read":"check");
    };
    // Only fall back on an absent RPC during the initial, read-only check.
    // Never retry a write or downgrade a membership or safety rejection.
    const missing = e=>e?.code==="PGRST202" ||
        (e?.code==="42883" && /function (public\.)?vt_(team_chat|quickchat)\(/i.test(e.message));
    async function call(name,params,signal) {
        const query=supabase.rpc(name,params);
        const result=await (query.abortSignal?query.abortSignal(signal):query);
        if (result.error) throw result.error;
        return result.data;
    }
    async function exchange(args,signal) {
        if (bridge?.request) return bridge.request(args);
        const {action,p_team}=args;
        if (!legacy) {
            try {
                return await call("vt_team_chat",args,signal);
            } catch(error) {
                if (action!=="check" || !missing(error)) throw error;
                legacy=true;
            }
        }
        if (!["check","read","accept","send"].includes(action)) throw Error("Unsupported action");
        if (action==="send" && !phrases.some(p=>p.id===selected)) throw Error("Select a phrase");
        const messages=await call("vt_quickchat",{p_team,p_phrase:action==="send"?selected:null},signal);
        if (!Array.isArray(messages)) throw Error("Invalid response");
        if (stopped) return;
        // Install once. Polling must never reset an active search or selection.
        if (!field.hasAttribute("aria-controls")) installPicker();
        const flag=prefix+":quick-approved";
        let accepted=agreed || action==="accept";
        try {
            if (action==="accept") localStorage.setItem(flag,"yes");
            accepted=accepted || localStorage.getItem(flag)==="yes";
        } catch { /* Consent lasts for this view when storage is disabled. */ }
        return {accepted,messages:accepted?messages:[]};
    }
    async function request(args) {
        const controller=new AbortController();
        let timeout;
        try {
            return await Promise.race([exchange(args,controller.signal),new Promise((_,reject)=>{
                timeout=setTimeout(()=>{
                    reject(Error("Timeout"));
                    controller.abort();
                },12000);
            })]);
        } finally { clearTimeout(timeout); }
    }
    function diagnose(error) {
        const msg=String(error?.message||"");
        const code=/^[A-Z0-9]{4,12}$/.test(error?.code)?error.code:"CHAT";
        const issue=(text,lock=false,profile=false)=>({text,lock,profile,code});
        if (missing(error)) return issue(t("No shared chat service found. Ask the project owner to check vt_team_chat and vt_quickchat in Supabase.",
            "Layanan obrolan tidak ditemukan. Minta pemilik proyek memeriksa vt_team_chat dan vt_quickchat di Supabase."),true);
        if (/passport|complete setup/i.test(msg)) return issue(t("Complete your Passport to use chat.","Lengkapi Paspor untuk mengobrol."),true,true);
        if (/membership/i.test(msg)) return issue(t("Team membership changed. Reload Teams.","Keanggotaan berubah. Muat ulang Tim."),true);
        if (code==="42501" || /permission denied/i.test(msg)) return issue(t("Chat access denied. Ask the owner to check RPC permissions.","Akses ditolak. Minta pemilik memeriksa izin RPC."),true);
        if (/unauthorized|jwt/i.test(msg) || code==="PGRST301") return issue(t("Sign in again to use chat.","Masuk lagi untuk mengobrol."),true);
        if (/contact details/i.test(msg)) return issue(t("Remove links and contact details.","Hapus tautan dan kontak."));
        if (/Wait a moment/i.test(msg)) return issue(t("Wait three seconds before sending again.","Tunggu tiga detik."));
        if (/timeout|fetch|network|abort/i.test(msg)) return issue(t("Connection interrupted. Check history before resending.","Koneksi terputus. Periksa riwayat sebelum mengirim ulang."));
        if (/guidelines/i.test(msg)) return issue(t("Reopen Teams to review the chat guidelines.","Buka kembali Tim untuk membaca panduan."),true);
        return issue(t("Chat request failed. Share the error code with the project owner.","Permintaan gagal. Berikan kode ini kepada pemilik proyek."));
    }

    // Serialize reads and sends so a late read cannot replace a newer message.
    async function sync(action, message_id=null) {
        if (stopped || !root.isConnected) return;
        if (busy) {
            if (action==="read") queued=true;
            else if (action==="send" && !field.readOnly) {
                pendingSend=true;
                field.readOnly=true;
                field.oninput();
            }
            else status.textContent=t("Syncing. Please try again.","Sedang menyinkronkan. Coba lagi.");
            return;
        }
        busy=true;
        opener.disabled=true;
        clearTimeout(timer);
        const sending=action==="send";
        if (sending) {field.readOnly=true;field.oninput();}
        const args={p_team:String(team),action,message_id,phrase_id:null,
            message_text:sending?field.value.trim():null};
        try {
            const data=await request(args);
            if (stopped || !root.isConnected) return;
            retry.hidden=true;
            passport.hidden=true;
            if (action==="check" || action==="accept") status.textContent="";
            if (data?.accepted===false) {
                agreed=false;
                list.replaceChildren();
                $("[data-panel]").hidden=true;
                opener.hidden=false;
                previous="";
                return;
            }
            if (!data?.accepted) throw Error("Invalid response");
            if (action==="check") {agreed=true;queued=true;return;}
            if (!Array.isArray(data.messages)) throw Error("Missing history");
            const first=$("[data-panel]").hidden;
            const follow=first || sending || list.scrollHeight-list.scrollTop-list.clientHeight<60;
            const scroll=list.scrollTop;
            const signature=JSON.stringify(data.messages);
            agreed=true;
            if (signature!==previous || first) {
                state.posts=data.messages.map(row=>{
                    const phrase=phrases.find(p=>p.id===row.phrase);
                    return {uid:String(row.seq), author:row.mine?null:row.sender||t("Member","Anggota"),
                        blocked:row.blocked, avatar:row.avatar_url, text:phrase?(id?phrase.idn:phrase.en):row.body,
                        time:new Date(row.sent).toLocaleTimeString(id?"id-ID":"en-GB",{hour:"2-digit",minute:"2-digit"})};
                });
                previous=signature;
                if (first) open(); else render();
                list.scrollTop=follow?list.scrollHeight:scroll;
                if (!first && follow && !reduced() && list.lastElementChild)
                    window.gsap?.from(list.lastElementChild,{opacity:.3,y:8,duration:.24});
            }
            if (sending) {
                selected=null;field.value="";
                field.focus({preventScroll:true});
            }
            if (action!=="read" || status.dataset.retry) {
                status.textContent=action==="report"?t("Reported to Habitat.","Dilaporkan ke Habitat."):"";
                delete status.dataset.retry;
            }
        } catch(error) {
            if (stopped) return;
            const reason=diagnose(error);
            if (reason.lock || (action==="read" && $("[data-panel]").hidden)) {
                agreed=false;previous="";state.posts=[];list.replaceChildren();
                $("[data-panel]").hidden=true;opener.hidden=true;
                if (dialog.open) dialog.close();
            }
            if (action==="check" || action==="accept") opener.hidden=true;
            retry.hidden=!(reason.lock || action==="check" || action==="accept" || action==="read");
            passport.hidden=!reason.profile;
            status.textContent=reason.text+" ["+reason.code+"]";
            status.dataset.retry="1";
        } finally {
            busy=false;
            opener.disabled=false;
            if (pendingSend) {
                pendingSend=false;
                if (agreed && !stopped) return sync("send");
                field.readOnly=false;
                field.oninput();
            }
            if (sending) {
                field.readOnly=false;
                if (legacy && selected) send.disabled=false;
                else field.oninput();
            }
            if (!stopped && agreed) {
                if (queued) {queued=false;queueMicrotask(invalidate);}
                else timer=setTimeout(invalidate,bridge?.subscribe?30000:4000);
            }
        }
    }
    if (shared) {
        observer.observe(document.getElementById("team-app"),{childList:true,subtree:true});
        document.addEventListener("visibilitychange",invalidate);
        window.addEventListener("focus",invalidate);
        if (bridge?.subscribe) unsubscribe=bridge.subscribe(String(team),invalidate);
        opener.hidden=true;
        sync("check");
    }

    // Use the site's shared Lenis loop and ScrollTrigger registration.
    function reveal() {
        if (!root.isConnected || reduced() || !window.ScrollTrigger) return;
        window.gsap.from(root,{opacity:.5,y:15,duration:.38,clearProps:"transform,opacity",
            scrollTrigger:{trigger:root,start:"top 96%",once:true}});
    }
    if (window.ScrollTrigger) reveal();
    else window.addEventListener("voluntree:scroll-driver",reveal,{once:true});
}
