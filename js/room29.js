import {supabase} from "./supabase.js";
import {phrases} from "./phrase-library.js";

export function mountRoom(host, team, owner, lang) {
    const t=(en,id)=>lang==="id"?id:en;
    const phrase=p=>lang==="id"?p.idn:p.en;
    const make=(tag,label="")=>Object.assign(document.createElement(tag),{textContent:label});
    const button=(label,fn)=>Object.assign(make("button",label),{type:"button",className:"vt-button secondary",onclick:fn});
    const title=make("h2",t("Team discussion","Diskusi tim"));
    // Short comparison labels only. Never transmit a diagnostic or log user content.
    const tag=value=>{
        let h=2166136261;
        for(const ch of String(value)) h=Math.imul(h^ch.charCodeAt(0),16777619);
        return (h>>>0).toString(16).padStart(8,"0").toUpperCase();
    };
    const banner=make("p", "R34 · "+t("Room ","Ruang ")+tag(team)+" · "+t("Session account ","Akun ")+tag(team+"/"+owner));
    const summary=make("p");
    const status=make("p"), log=make("ol"), controls=make("div"), rules=make("div");
    status.role="status";
    log.role="log";
    log.style.cssText="max-height:340px;overflow:auto;list-style:none;padding:0";
    log.setAttribute("data-lenis-prevent","");
    const select=make("select");
    select.style.cssText="padding:12px;max-width:100%;border-radius:12px;color:inherit;background:inherit";
    select.setAttribute("aria-label",t("Quick phrase","Ungkapan cepat"));
    select.add(new Option(t("Choose a phrase","Pilih ungkapan"),""));
    for(const p of phrases) select.add(new Option(phrase(p),p.id));
    let canText=false,reply=null,channel=null,legacy=false;
    const input=make("textarea"),quote=make("p"),counter=make("small");
    input.rows=2; input.maxLength=500;input.value="";
    input.placeholder=t("Write a team message…","Tulis pesan untuk tim…");
    input.setAttribute("aria-label",input.placeholder);
    input.style.cssText="display:block;width:100%;box-sizing:border-box;margin:12px 0 6px;cursor:text";
    const cancel=button(t("Cancel reply","Batal membalas"),()=>setReply(null));
    function textFor(row){
        if(row.blocked)return t("Blocked","Diblokir");
        const quick=phrases.find(p=>p.id===row.phrase);
        return quick?phrase(quick):String(row.body||"");
    }
    function setReply(row){
        reply=row;update();
        quote.textContent=row?t("Replying to ","Membalas ")+(row.mine?t("you","kamu"):row.sender||t("member","anggota"))+" · "+textFor(row).slice(0,80):"";
        quote.hidden=cancel.hidden=!row;
    }
    quote.hidden=cancel.hidden=true;
    const send=button(t("Send","Kirim"),()=>{
        if(send.disabled)return;
        const text=canText?input.value.trim():"";
        if(reply?.body&&!text){
            status.textContent=t("Reply to a text with text to keep the same audience.","Balas pesan teks dengan teks agar penerimanya tetap sama.");
            return;
        }
        if(text||select.value) return sync("send",null,text?null:Number(select.value),text||null);
    });
    const audience=make("p");
    audience.style.cssText="font-weight:600;font-size:.9rem;padding:8px 0;color:#365629";
    controls.append(quote,cancel,select,input,audience,send,counter);
    function update(){
        const text=canText?input.value.trim():"";
        send.disabled=writing||(!select.value&&!text);
        counter.textContent=canText?input.value.length+" / 500":"";
        input.readOnly=writing;
        audience.textContent=text||reply?.body?
            t("Text · Verified teammates in your age group only","Teks · Hanya rekan terverifikasi di kelompok usiamu"):
            select.value?t("Quick Chat · All eligible teammates","Quick Chat · Semua anggota tim yang punya akses"):
            t("Choose a phrase or type to see the audience.","Pilih ungkapan atau ketik untuk melihat penerima.");
    }
    select.onchange=()=>{if(select.value)input.value="";update()};
    input.oninput=()=>{if(input.value.trim())select.value="";update()};
    input.onkeydown=e=>{
        if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){
            e.preventDefault();
            if(!e.repeat&&!send.disabled)send.onclick();
        }
    };
    send.disabled=true;
    controls.style.cssText="margin:12px 0";
    send.style.margin="8px 0";
    rules.append(make("p",t("Be respectful. Keep personal information private. Report pressure or harassment.","Gunakan bahasa yang sopan. Rahasiakan informasi pribadi. Laporkan tekanan atau pelecehan.")),
        button(t("I understand","Saya mengerti"),()=>sync("accept")));
    const retry=button(t("Refresh","Muat ulang"),()=>sync(ready?"read":"check"));
    const passport=Object.assign(make("a",t("Complete Passport","Lengkapi Paspor")),{href:"./passport.html"});
    passport.hidden=controls.hidden=rules.hidden=true;
    const header=make("header"), body=make("div");
    body.className="talk-pad";
    header.append(title,banner);
    const help=make("p",t("Choose a phrase and press Send to share it with your team.","Pilih ungkapan lalu tekan Kirim untuk membagikannya ke tim."));
    send.className="primary";
    select.style.cssText="max-width:100%;width:min(100%,32rem);margin-right:10px";
    const verify=make("span");
    body.append(summary,rules,log,help,verify,controls,status,retry,passport);
    const accessPanel=make("div");
    body.insertBefore?.(accessPanel,summary);
    const showMembership=membership34(accessPanel,supabase,t,owner);
    host.append(header,body);
    // Old local entries stay private, read-only and separate from the RPC payload.
    try {
        const key="vt:discussion:1:"+encodeURIComponent(owner)+":"+encodeURIComponent(team);
        const saved=JSON.parse(localStorage.getItem(key));
        const posts=Array.isArray(saved?.posts)?saved.posts.filter(p=>p&&typeof p.text==="string"&&!p.author&&!p.blocked&&!saved.hidden?.includes(p.uid)):[];
        if(posts.length){
            const archive=make("details");
            archive.style.cssText="margin-top:24px;padding-top:16px;border-top:1px solid #c9d0bb";
            archive.append(make("summary",t("Private archive · read only","Arsip pribadi · hanya baca")),
                make("p",t("Old notes stay in this browser. They are never sent to the team.","Catatan lama tetap di browser ini dan tidak dikirim ke tim.")));
            for(const post of posts)archive.append(make("p",[post.time,post.text].filter(Boolean).join(" · ")));
            body.append(archive);
        }
    }catch{ /* Local storage is optional. */ }
    help.hidden=true;
    status.textContent=t("Connecting to your team…","Menghubungkan ke tim…");
    let busy=false,ready=false,timer,previous="",disposed=false;
    let rows=[],generation=0,controller,writing=false;
    const refresh=()=>{if(!document.hidden && !busy && !writing)sync(ready?"read":"check")};
    document.addEventListener?.("visibilitychange",refresh);
    globalThis.addEventListener?.("focus",refresh);
    globalThis.addEventListener?.("online",refresh);
    function draw(rows){
        const stayBottom=!previous || log.scrollHeight-log.scrollTop-log.clientHeight<80 || writing;
        const position=log.scrollTop;
        const signature=JSON.stringify(rows);
        if(signature===previous)return;
        previous=signature;
        log.replaceChildren();
        if(!rows.length)log.append(make("li",t("No messages yet.","Belum ada pesan.")));
        const faces=[];
        for(const row of rows){
            const item=make("li");
            item.style.cssText="padding:12px 16px;width:fit-content;max-width:88%;min-width:120px;box-sizing:border-box;border:1px solid #c7d4bc;overflow-wrap:anywhere;box-shadow:0 2px 5px #17341709;"+
                (row.mine?"margin:10px 0 10px auto;border-radius:18px 18px 4px 18px;background:#dceec8":"margin:10px auto 10px 0;border-radius:18px 18px 18px 4px;background:#fffef9");
            const label=row.mine?t("You","Kamu"):row.sender||t("Member","Anggota");
            const face=make("span",String(label).slice(0,1).toUpperCase());
            face.className="avatar";face.style.cssText="display:inline-grid;vertical-align:middle;margin-right:10px;overflow:hidden";
            if(!row.blocked)faces.push([face,row.seq]);
            item.append(face,make("strong",label));
            const parent=rows.find(r=>r.seq===row.reply_to&&!r.blocked);
            if(parent&&!row.blocked){
                const context=make("blockquote","↳ "+textFor(parent).slice(0,100));
                context.style.cssText="margin:8px 0;padding-left:12px;border-left:3px solid #809567;font-size:.9em";
                item.append(context);
            }
            item.append(make("p",textFor(row)));
            if(!legacy&&!row.blocked)item.append(button(t("Reply","Balas"),()=>{setReply(row);(canText?input:select).focus()}));
            if(row.sent && Number.isFinite(Date.parse(row.sent)))item.append(make("small",new Date(row.sent).toLocaleTimeString(lang==="id"?"id-ID":"en-GB",{hour:"2-digit",minute:"2-digit"})));
            if(!row.mine){
                if(!row.blocked)item.append(button(t("Report","Laporkan"),()=>{if(confirm(t("Report this message?","Laporkan pesan ini?"))) sync("report",row.seq)}));
                item.append(button(row.blocked?t("Unblock","Buka blokir"):t("Block","Blokir"),()=>sync(row.blocked?"unblock":"block",row.seq)));
            }
            log.append(item);
        }
        log.scrollTop=stayBottom?log.scrollHeight:position;
        if(faces.length&&typeof Image!=="undefined")import("./portraits.js").then(async ({pictures,setPhoto})=>{
            const photos=await pictures(supabase,"chat",faces.map(x=>x[1]));
            for(const [node,id] of faces)if(node.isConnected&&!disposed){
                const url=photos.get(String(id))?.avatar;
                if(url&&(url.startsWith("data:image/")||new URL(url).origin===new URL(supabase.supabaseUrl).origin))setPhoto(node,url);
            }
        }).catch(()=>{ /* initials remain available */ });
    }
    function stop(){
        if(disposed)return;
        disposed=true;
        generation++;
        controller?.abort();
        globalThis.removeEventListener?.("online",refresh);
        globalThis.removeEventListener?.("focus",refresh);
        document.removeEventListener?.("visibilitychange",refresh);
        clearTimeout(timer);
        watch.disconnect();
        subscription.unsubscribe();
        if(channel)supabase.removeChannel(channel);
        host.replaceChildren();
    }
    const watch=new MutationObserver(()=>{if(!host.isConnected)stop()});
    watch.observe(document.body,{subtree:true,childList:true});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
        if(event==="SIGNED_OUT"||session?.user?.id!==owner)queueMicrotask(stop);
    });
    function show(snapshot) {
        rows=snapshot;
        draw(rows);
        const mine=rows.filter(r=>r.mine===true).length;
        const others=rows.filter(r=>r.mine===false&&!r.blocked).length;
        const clock=new Date().toLocaleTimeString(lang==="id"?"id-ID":"en-GB");
        summary.textContent=t("Server","Server")+" "+clock+" · "+t("You ","Kamu ")+mine+" · "+t("Others ","Anggota lain ")+others;
    }
    function explain(e){
        const msg=e?.message||"", code=String(e?.code||"");
        if(/unsafe_text/i.test(msg))return t("Please rewrite this message respectfully.","Gunakan bahasa yang sopan.");
        if(/private_contact/i.test(msg))return t("Remove personal details and links.","Hapus kontak pribadi, alamat, atau tautan.");
        if(/verified_circle_required/i.test(msg))return t("Verify membership first.","Verifikasi keanggotaan terlebih dahulu.");
        if(/reply_unavailable/i.test(msg))return t("Reply unavailable. Cancel the reply or use text.","Balasan tidak tersedia. Batalkan balasan atau gunakan teks.");
        if(/membership_suspended/i.test(msg))return t("Membership suspended.","Keanggotaan ditangguhkan.");
        if(/membership/i.test(msg))return t("Team changed. Reopen Teams.","Keanggotaan berubah. Buka kembali Tim.");
        if(/passport/i.test(msg))return t("Complete Passport first.","Lengkapi Paspor lebih dulu.");
        if(/guidelines/i.test(msg))return t("Review the rules and accept first.","Baca dan setujui aturan terlebih dahulu.");
        if(/wait a moment/i.test(msg))return t("Wait three seconds before sending again.","Tunggu tiga detik sebelum mengirim lagi.");
        if(code==="PGRST202")return t("Team chat RPC unavailable.","Fungsi obrolan tim tidak tersedia.");
        if(code==="42501")return t("Access denied. Check the account and team.","Akses ditolak. Periksa akun dan tim.");
        if(/jwt|unauthorized/i.test(msg)||code==="PGRST301")return t("Sign in again.","Masuk ulang.");
        return t("Could not confirm. Refresh before retrying.","Belum terkonfirmasi. Muat ulang sebelum mencoba lagi.");
    }
    function schedule(){
        clearTimeout(timer);
        if(disposed||!ready)return;
        timer=setTimeout(()=>{if(document.hidden)schedule();else refresh()},5000);
    }
    async function sync(action,message_id=null,phrase_id=null,text=null){
        const write=action!=="read"&&action!=="check";
        if(disposed||!host.isConnected||writing||(!write&&busy))return;
        // A send takes priority over an old read. A stale response must never replace it.
        const ticket=++generation;
        clearTimeout(timer);
        controller?.abort();
        const current=new AbortController();
        controller=current;
        const timeout=setTimeout(()=>current.abort(),15000);
        const oldIds=new Set(rows.map(r=>String(r.seq)));
        busy=true; writing=write;
        if(write){
            input.readOnly=true;
            host.querySelectorAll("button,select").forEach(b=>b.disabled=true);
            status.textContent=action==="send"?t("Sending…","Mengirim…"):t("Saving…","Menyimpan…");
        }
        async function request(op){
            const params={p_team:team,action:op,
                message_id:op===action?message_id:null,phrase_id:op==="send"?phrase_id:null};
            if(!legacy)Object.assign(params,{p_text:op==="send"?text:null,p_reply:op==="send"?reply?.seq??null:null});
            const q=supabase.rpc(legacy?"vt_room29":"vt_room33",params);
            const {data,error}=await (q.abortSignal?q.abortSignal(current.signal):q);
            if(!legacy&&op==="check"&&error?.code==="PGRST202"){legacy=true;return request(op)}
            if(error)throw error;
            if(typeof data?.accepted!=="boolean")throw {code:"FORMAT"};
            return data;
        }
        try{
            let data=await request(action);
            if(disposed||ticket!==generation)return;
            if(action==="check"&&data.accepted)data=await request("read");
            if(disposed||ticket!==generation)return;
            ready=data.accepted;
            canText=!legacy&&data.can_text===true;
            showMembership(canText);
            input.hidden=!canText;verify.hidden=legacy||!ready||canText;
            if(!canText)input.value="";
            help.textContent=legacy?t("Quick Chat only. Hybrid service not installed.","Hanya Quick Chat. Layanan hybrid belum terpasang."):
                canText?t("Quick Chat is for the team. Text is visible to verified teammates in your age group. Keep contact details private.","Quick Chat untuk seluruh tim. Teks terlihat oleh anggota terverifikasi di kelompok usia yang sama. Rahasiakan kontak pribadi."):
                t("Quick Chat available. Free text requires verified membership and a complete Passport.","Quick Chat tersedia. Pesan teks memerlukan keanggotaan terverifikasi dan Paspor lengkap.");
            if(ready&&!legacy&&!channel&&supabase.channel){
                try{
                    channel=supabase.channel("vt33-"+team).on("postgres_changes",{
                        event:"*",schema:"public",table:"vt_room_signal33",filter:"room_id=eq."+team
                    },refresh).subscribe();
                }catch{ /* five-second refresh stays active */ }
            }
            rules.hidden=ready;controls.hidden=help.hidden=!ready;passport.hidden=true;
            if(!ready){show([]);summary.textContent="";status.textContent=t("Read the rules to join.","Baca aturan agar bisa bergabung.");return}
            if(!Array.isArray(data.messages))throw {code:"FORMAT"};
            show(data.messages);
            if(reply&&!rows.some(row=>row.seq===reply.seq&&!row.blocked))setReply(null);
            if(action==="send"){
                const receipt=rows.find(r=>r.mine===true&&(legacy?Number(r.phrase)===phrase_id:String(r.seq)===String(data.receipt))&&!oldIds.has(String(r.seq)));
                if(!receipt)throw {code:"NO_RECEIPT"};
                select.value="";input.value="";setReply(null);
                status.textContent=t("Saved on server. Delivery to other members is not confirmed.","Tersimpan di server. Penerimaan anggota lain belum terkonfirmasi.");
            }else if(action==="report")status.textContent=t("Report sent.","Laporan terkirim.");
            else if(action!=="read"||status.dataset.error)status.textContent=t("Connected","Terhubung");
            delete status.dataset.error;
        }catch(e){
            if(disposed||ticket!==generation)return;
            if(/suspended/i.test(e?.message||""))showMembership(false);
            status.dataset.error="1";
            passport.hidden=!/passport/i.test(e?.message||"");
            if(/membership|unauthorized|passport|guidelines|jwt/i.test(e?.message||"")||["42501","PGRST301"].includes(e?.code)){
                ready=false;setReply(null);rows=[];previous="";log.replaceChildren();summary.textContent="";controls.hidden=help.hidden=true;rules.hidden=true;
            }
            const code=current.signal.aborted?"TIMEOUT":String(e?.code||"NETWORK");
            status.textContent=explain(e)+" ["+action+" / "+(/^[A-Z0-9_]{1,18}$/.test(code)?code:"RPC")+"]";
        }finally{
            clearTimeout(timeout);
            if(ticket===generation&&!disposed){
                writing=busy=false;
                if(write)host.querySelectorAll("button,select").forEach(b=>b.disabled=false);
                update();
                schedule();
            }
        }
    }
    sync("check");
}

function membership34(host,client,t,owner){
    const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
    const card=el("section",""), badge=el("strong",""), note=el("p","");
    card.style.cssText="padding:14px 18px;background:#eaf1dd;border-radius:16px;margin:0 0 14px";
    note.role="status";
    const button=label=>Object.assign(el("button",label),{type:"button"});
    const ask=button(t("Request verification","Minta verifikasi"));
    const refresh=button(t("Check status","Cek status"));
    badge.setAttribute?.("aria-live","polite");
    const passport=Object.assign(el("a",t("Complete Passport","Lengkapi Paspor")),{href:"./passport.html"});
    const ref=el("small","");
    ask.className="primary";
    card.append(badge,note,ask,passport,refresh,ref);
    host.append(card);
    let busy=false,level=null;
    const hide=()=>{ask.hidden=passport.hidden=true;ref.textContent=""};
    hide();
    async function load(request=false){
        if(busy||!card.isConnected)return;
        busy=true;
        refresh.disabled=ask.disabled=true;
        try{
            const auth=await client.auth.getUser();
            if(auth.data?.user?.id!==owner)throw Error();
            if(request){
                const result=await client.rpc("vt_request34");
                if(result.error||!result.data?.status)throw Error();
            }
            const [age,member,queue]=await Promise.all(["vt_my_age_classification","vt_my_circle_status","vt_my_access_request"].map(name=>client.rpc(name)));
            if([age,member,queue].some(x=>x.error||!x.data))throw Error();
            if(!card.isConnected)return;
            hide();
            const group=age.data.age_group, state=member.data, pending=["pending","under_review"].includes(queue.data.status);
            const active=["adult","youth"].includes(state)&&state===group;
            const code=String(queue.data.request_id||"").slice(0,8);
            if(state==="suspended"){
                badge.textContent=t("Access suspended","Akses ditangguhkan");
                note.textContent=t("Contact a moderator.","Hubungi moderator.");
            }else if(!age.data.profile_complete||group==="unknown"){
                badge.textContent=t("Passport incomplete","Paspor belum lengkap");
                note.textContent=t("Complete your age profile to request verification.","Lengkapi data usia sebelum meminta verifikasi.");
                passport.hidden=false;
            }else if(group==="restricted"){
                badge.textContent=t("Free text unavailable","Teks bebas belum tersedia");
                note.textContent=t("This account does not meet the age requirement.","Akun ini belum memenuhi syarat usia.");
            }else if(active){
                badge.textContent=t("Verified","Terverifikasi")+" · "+(state==="youth"?t("Youth","Remaja"):t("Adult","Dewasa"));
                note.textContent=t("Free text is for verified teammates in your group.","Teks bebas untuk anggota tim terverifikasi di kelompokmu.");
            }else if(pending){
                badge.textContent=t("Verification requested","Verifikasi diajukan");
                note.textContent=t("Waiting for a Habitat admin. You can keep using Quick Chat.","Menunggu admin Habitat. Kamu tetap bisa menggunakan Quick Chat.");
                ref.textContent=code?"#"+code:"";
            }else{
                badge.textContent=state==="expired"?t("Verification expired","Verifikasi kedaluwarsa"):t("Quick Chat only","Hanya Quick Chat");
                note.textContent=t("Request a review for free text. Never send ID documents in chat.","Ajukan peninjauan untuk membuka teks bebas. Jangan kirim dokumen identitas di obrolan.");
                ask.hidden=false;
            }
            if(active && level===false && request) note.textContent=t("Refresh chat to check access.","Muat ulang obrolan untuk cek akses.");
        }catch{
            hide();
            badge.textContent=t("Status unavailable","Status belum tersedia");
            note.textContent=t("Check again before requesting verification.","Periksa kembali sebelum meminta verifikasi.");
        }finally{busy=false;refresh.disabled=ask.disabled=false}
    }
    ask.onclick=()=>load(true);
    refresh.onclick=()=>load(false);
    return active=>{
        if(level!==active){level=active;load()}
    };
}
