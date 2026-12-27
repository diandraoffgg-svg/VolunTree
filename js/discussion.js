import { categories, phrases } from "./phrase-library.js";
import { animate } from "./voluntree-motion.js?v=willow21";

// Keep drafts and posts private to this local profile. No chat API or network writes.
export function mountDiscussion(host, team, user, language) {
    const id = language === "id";
    const t = (en, indo) => id ? indo : en;
    const prefix = "vt:discussion:1:" + encodeURIComponent(user);
    const key = prefix + ":" + encodeURIComponent(team);
    const accepted = prefix + ":accepted";
    const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motion = (node, props) => {
        if (!reduced()) animate(node, props, {duration:.19, ease:"easeOut"});
    };
    // Only fixed application strings go into markup. User text uses textContent.
    host.innerHTML = `
    <section class="vt-talk" aria-labelledby="talk-heading">
      <header><h2 id="talk-heading">${t("Team discussion","Diskusi tim")}</h2>
      <p>${t("Only in this browser. Teammates won’t see these comments.","Hanya di peramban ini. Anggota lain tidak bisa melihat komentar ini.")}</p></header>
      <div class="talk-pad">
        <button type="button" data-open class="primary">${t("Open discussion","Buka diskusi")}</button>
        <div data-panel hidden>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label class="flex items-center gap-2"><input type="checkbox" data-demo>${t("Show sample conversation","Tampilkan contoh percakapan")}</label>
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
            <output>0 / 500</output>
          </form>
        </div>
        <p role="status"></p>
      </div>
      <dialog aria-labelledby="talk-title" data-lenis-prevent>
        <strong id="talk-title"></strong><p></p>
        <div class="flex flex-wrap gap-2 justify-end"></div>
      </dialog>
    </section>`;
    const root = host.firstElementChild;
    const $ = selector => root.querySelector(selector);
    const dialog = $("dialog"), list = $("ol"), field = $("textarea"), demo = $("[data-demo]");
    const opener = $("[data-open]"), manage = $("[data-manage]");
    const status = $('[role="status"]');
    const warn = () => status.textContent = t("Browser storage unavailable. Changes are temporary.","Penyimpanan tidak tersedia. Perubahan hanya sementara.");
    let state = {posts:[], hidden:[], blocked:[], demo:false};
    let agreed = false;
    try {
        agreed = localStorage.getItem(accepted) === "yes";
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved && ["posts","hidden","blocked"].every(k=>Array.isArray(saved[k]))) state = saved;
    } catch { warn(); }
    function save() {
        try { localStorage.setItem(key, JSON.stringify(state)); }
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
        if (mine) actions.push([t("Delete my comment","Hapus komentar saya"),()=>{
            state.posts = state.posts.filter(p=>p.uid!==post.uid);refresh();
        }]);
        else actions.push([t("Block ","Blokir ")+post.author,()=>modal(
            t("Block ","Blokir ")+post.author+"?",
            t("Their comments will be hidden in this browser.","Komentarnya akan disembunyikan di peramban ini."),
            [cancel,[t("Block","Blokir"),()=>{state.blocked.push(post.author);refresh();},"primary"]])]);
        modal(t("Comment options","Opsi komentar"),"",[...actions,cancel]);
    }
    function render() {
        list.replaceChildren();
        const posts = demo.checked ? [...samples,...state.posts] : state.posts;
        for (const post of posts) {
            if (state.blocked.includes(post.author)) continue;
            const row = element("li","","flex items-start gap-3");
            list.append(row);
            if (state.hidden.includes(post.uid)) {
                row.append(element("span",t("Comment hidden","Komentar disembunyikan"),"flex-1"),button(t("Undo","Urungkan"),()=>{
                    state.hidden = state.hidden.filter(uid=>uid!==post.uid);refresh();
                }));
                continue;
            }
            const name = post.author || t("You","Anda");
            const body = element("div","","min-w-0 flex-1");
            body.append(element("strong",name),element("small",(post.author?t("Sample · ","Contoh · "):"")+post.time),element("p",post.text));
            const more = button("•••",()=>menu(post));
            more.setAttribute("aria-label",t("Comment options for ","Opsi komentar untuk ")+name);
            row.append(element("span",name[0],"avatar"),body,more);
        }
        if (!list.children.length) list.append(element("li",t("No comments yet. What does your team need?","Belum ada komentar. Apa yang dibutuhkan timmu?")));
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
            agreed = true;
            try { localStorage.setItem(accepted,"yes"); } catch { warn(); }
            open();field.focus({preventScroll:true});
        },"primary"]]);
    if (agreed) open();

    const select = $("select"), send = $('[type="submit"]');
    const narrow = matchMedia("(max-width:600px)");
    $("details").open = !narrow.matches;
    field.oninput = ()=>{
        send.disabled = !field.value.trim();
        $("output").textContent = field.value.length+" / 500";
    };
    for (const [value,label] of Object.entries(categories)) select.add(new Option(label[id?"id":"en"],value));
    select.value = "teamwork";
    select.onchange = ()=>{
        $("[data-options]").querySelectorAll("button").forEach(b=>b.remove());
        for (const phrase of phrases.filter(p=>p.category===select.value)) {
            const text = id ? phrase.idn : phrase.en;
            const chip = button(text,()=>{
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
        if (!agreed || !text || text.length>500) return;
        status.textContent="";
        const time = new Date().toLocaleTimeString(id?"id-ID":"en-GB",{hour:"2-digit",minute:"2-digit"});
        state.posts.push({uid:Date.now().toString(36),text,time});
        save();render();field.value="";field.oninput();
        list.scrollTop=list.scrollHeight;
        if (!reduced()) window.gsap?.from(list.lastElementChild,{opacity:.3,y:8,duration:.24});
        field.focus({preventScroll:true});
    };
    // Use the site's shared Lenis loop and ScrollTrigger registration.
    function reveal() {
        if (!root.isConnected || reduced() || !window.ScrollTrigger) return;
        window.gsap.from(root,{opacity:.5,y:15,duration:.38,clearProps:"transform,opacity",
            scrollTrigger:{trigger:root,start:"top 96%",once:true}});
    }
    if (window.ScrollTrigger) reveal();
    else window.addEventListener("voluntree:scroll-driver",reveal,{once:true});
}
