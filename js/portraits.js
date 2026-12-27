// Sign only the current page's distinct files. Keep short-lived links in memory.
const links = new Map();
function safe(value) {
    if (!value) return "";
    if (/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(value)) return value;
    try {
        const url = new URL(value);
        if (url.protocol==="https:" && !url.username && !url.password) return url.href;
    } catch {}
    return "";
}
export async function pictures(client, scope, ids) {
    const chat = scope==="chat";
    let {data,error} = chat
        ? await client.rpc("vt_chat_pictures_27",{message_ids:ids})
        : await client.rpc("vt_story_pictures_29",{story_ids:ids});
    if (!chat && (error?.code==="PGRST202" || error?.code==="42883")) {
        ({data,error} = await client.rpc("vt_story_pictures_27",{story_ids:ids}));
    }
    if (error || !Array.isArray(data)) throw Error("Profile pictures unavailable");
    for (const [key,entry] of links) if (entry.until<Date.now()) links.delete(key);
    const paths = [...new Set(data.map(row=>row.avatar_path).filter(path=>path && !links.has(path)))];
    if (paths.length) {
        try {
            const result=await client.storage.from("avatars").createSignedUrls(paths,300);
            for (const item of result.data || []) {
                const src=safe(item.signedUrl);
                if (src && !item.error) links.set(item.path,{src,until:Date.now()+240000});
            }
        } catch { /* Older profile pictures and initials remain available. */ }
    }
    // Some storage clients support individual signatures but omit batch results.
    if (!chat) {
        const missing=paths.filter(path=>!links.has(path));
        for (let i=0;i<missing.length;i+=4) {
            await Promise.allSettled(missing.slice(i,i+4).map(async path=>{
                const result=await client.storage.from("avatars").createSignedUrl(path,300);
                const src=safe(result.data?.signedUrl);
                if (src && !result.error) links.set(path,{src,until:Date.now()+240000});
            }));
        }
    }
    return new Map(data.map(row=>[String(chat?row.seq:row.story_id), {
        display_name:row.display_name, avatar:links.get(row.avatar_path)?.src || safe(row.avatar)
    }]));
}

// Keep the initial visible until the browser has decoded the portrait.
export function portrait(name,src,cls) {
    const wrap=document.createElement("span");
    wrap.className=cls;
    wrap.setAttribute("aria-hidden","true");
    wrap.textContent=Array.from(String(name||"").trim())[0]?.toUpperCase() || "V";
    setPhoto(wrap,src);
    return wrap;
}
export function setPhoto(wrap,src) {
    const url=safe(src);
    if (!url || wrap.dataset.portrait===url) return;
    const img=new Image();
    img.alt="";
    img.referrerPolicy="no-referrer";
    img.decoding="async";
    wrap.dataset.portrait=url;
    img.onload=()=>{ if (wrap.dataset.portrait===url) wrap.replaceChildren(img); };
    img.onerror=()=>{ if (wrap.dataset.portrait===url) delete wrap.dataset.portrait; };
    img.src=url;
}
