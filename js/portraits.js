// Sign only the current page's distinct files. Keep short-lived links in memory.
const links = new Map();
function safe(value) {
    if (!value) return "";
    if (/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(value)) return value;
    try {
        const url = new URL(value);
        if (url.protocol === "https:" && !url.username && !url.password) return url.href;
    } catch { }
    return "";
}
// VT44: Only use portraits authorized for these visible messages.
async function chat44(client, ids) {
    const result = new Map();
    const want = [...new Set(ids.map(String).filter(x => /^\d{1,19}$/.test(x)))].slice(-40);
    if (!want.length) return result;
    let rows;
    try {
        const { data, error } = await client.rpc("vt_chat_pictures_27", { message_ids: want });
        if (error || !Array.isArray(data)) throw error || Error();
        rows = data.filter(r => want.includes(String(r.seq)));
    } catch (e) {
        const code = String(e?.code || "");
        console.warn("VT44 RPC", /^[A-Z0-9]{3,12}$/.test(code) ? code : "FAILED");
        return result;
    }
    const origin = new URL(client.supabaseUrl).origin;
    const trusted = value => {
        const src = safe(value);
        if (!src) return "";
        if (src.startsWith("data:image/")) return src;
        return new URL(src).origin === origin ? src : "";
    };
    const test = async src => {
        if (!src) return "";
        const img = new Image();
        img.referrerPolicy = "no-referrer";
        img.src = src;
        try { await img.decode(); return src; } catch { return ""; }
    };
    const files = new Map();
    let failed = 0, external = 0;
    async function resolve(path) {
        const bucket = client.storage.from("avatars");
        try {
            const { data, error } = await bucket.createSignedUrl(path, 240);
            if (!error) {
                const src = await test(trusted(data?.signedUrl));
                if (src) return src;
            }
        } catch { }
        try {
            const { data, error } = await bucket.download(path);
            if (error || !data?.size || data.size > 2097152 || !/^image\/(png|jpeg|webp)$/i.test(data.type)) throw Error();
            const src = await new Promise((ok, no) => {
                const reader = new FileReader();
                reader.onload = () => ok(reader.result);
                reader.onerror = no;
                reader.readAsDataURL(data);
            });
            const checked = await test(trusted(src));
            if (checked) return checked;
        } catch { }
        failed++;
        return "";
    }
    const paths = [...new Set(rows.map(r => r.avatar_path).filter(p => typeof p === "string" && /^[a-z0-9_-]+\/[a-z0-9_.-]+$/i.test(p) && !p.includes("..")))];
    for (let i = 0; i < paths.length; i += 4) {
        await Promise.all(paths.slice(i, i + 4).map(async p => files.set(p, await resolve(p))));
    }
    for (const r of rows) {
        let avatar = files.get(r.avatar_path);
        if (!avatar && !r.avatar_path && r.avatar) {
            const candidate = trusted(r.avatar);
            if (!candidate) external++;
            else avatar = await test(candidate);
        }
        if (avatar) result.set(String(r.seq), { avatar });
    }
    console.info("VT44 messages=" + want.length + " rows=" + rows.length + " files=" + paths.length + " shown=" + result.size + " failed=" + failed + " external=" + external);
    return result;
}
export async function pictures(client, scope, ids) {
    if (scope === "chat") return chat44(client, ids);
    const chat = scope === "chat";
    let { data, error } = chat
        ? await client.rpc("vt_chat_pictures_27", { message_ids: ids })
        : await client.rpc("vt_story_pictures_29", { story_ids: ids });
    // Do not fall back to a legacy story portrait endpoint without verified consent semantics.
    if (error || !Array.isArray(data)) throw Error("Profile pictures unavailable");
    for (const [key, entry] of links) if (entry.until < Date.now()) links.delete(key);
    const paths = [...new Set(data.map(row => row.avatar_path).filter(path => path && !links.has(path)))];
    if (paths.length) {
        try {
            const result = await client.storage.from("avatars").createSignedUrls(paths, 300);
            for (const item of result.data || []) {
                const src = safe(item.signedUrl);
                if (src && !item.error) links.set(item.path, { src, until: Date.now() + 240000 });
            }
        } catch { /* Older profile pictures and initials remain available. */ }
    }
    // Some storage clients support individual signatures but omit batch results.
    if (!chat) {
        const missing = paths.filter(path => !links.has(path));
        for (let i = 0; i < missing.length; i += 4) {
            await Promise.allSettled(missing.slice(i, i + 4).map(async path => {
                const result = await client.storage.from("avatars").createSignedUrl(path, 300);
                const src = safe(result.data?.signedUrl);
                if (src && !result.error) links.set(path, { src, until: Date.now() + 240000 });
            }));
        }
    }
    return new Map(data.map(row => [String(chat ? row.seq : row.story_id), {
        display_name: row.display_name, avatar: links.get(row.avatar_path)?.src || safe(row.avatar)
    }]));
}

// Keep the initial visible until the browser has decoded the portrait.
export function portrait(name, src, cls) {
    const wrap = document.createElement("span");
    wrap.className = cls;
    wrap.setAttribute("aria-hidden", "true");
    wrap.textContent = Array.from(String(name || "").trim())[0]?.toUpperCase() || "V";
    setPhoto(wrap, src);
    return wrap;
}
export function setPhoto(wrap, src) {
    const url = safe(src);
    if (!url || wrap.dataset.portrait === url) return;
    const img = new Image();
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.decoding = "async";
    wrap.dataset.portrait = url;
    img.onload = () => { if (wrap.dataset.portrait === url) wrap.replaceChildren(img); };
    img.onerror = () => { if (wrap.dataset.portrait === url) delete wrap.dataset.portrait; };
    img.src = url;
}
