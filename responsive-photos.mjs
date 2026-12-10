import { promises as fs } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

// Work from local originals. User uploads and URLs supplied by Supabase keep
// their existing source selection and never pass through this build.
export function photoOptimizer(root, sharp) {
    const dir = path.join(root, "assets/images/voluntree-responsive");
    const cache = new Map();
    async function variants(src) {
        const file = path.resolve(root, "html", src);
        const base = path.join(root,"assets","images") + path.sep;
        if (!file.startsWith(base)) return "";
        let data;
        try { data = await fs.readFile(file); }
        catch (e) { if (e.code === "ENOENT") return ""; throw e; }
        const meta = await sharp(data).metadata();
        if (meta.pages > 1) return "";
        const originalWidth = meta.autoOrient?.width ?? meta.width;
        const widths = [...new Set([480, 960, 1600, 2400].map(w => Math.min(w,originalWidth)))];
        const hash = createHash("sha256").update(data).digest("hex").slice(0,20);
        await fs.mkdir(dir,{recursive:true});
        const entries = [];
        for (const width of widths) {
            const name = hash + "-" + width + ".webp";
            const out = path.join(dir,name);
            let bytes;
            try { bytes = (await fs.stat(out)).size; }
            catch (e) {
                if (e.code !== "ENOENT") throw e;
                const encoded = await sharp(data).rotate().resize({width,withoutEnlargement:true}).webp({quality:81}).toBuffer();
                bytes = encoded.length;
                if (bytes < data.length) await fs.writeFile(out,encoded);
            }
            if (bytes < data.length) entries.push("../assets/images/voluntree-responsive/" + name + " " + width + "w");
            else break;
        }
        if (!entries.length) return "";
        if (!entries.at(-1).endsWith(" "+originalWidth+"w")) entries.push(src + " "+originalWidth+"w");
        return entries.join(", ");
    }
    return async function optimize(html) {
        // Match only the known photographic regions, so an outer navigation
        // list or an unrelated figure cannot capture a different component.
        const regions = /<(ul|figure)\b[^>]*\bclass="(hero-track|image-slider|about-image|quiz-background|experience-background)"[^>]*>[\s\S]*?<\/\1>/gi;
        let result = "", end = 0;
        for (const block of html.matchAll(regions)) {
            result += html.slice(end,block.index);
            let content = "", cursor = 0;
            for (const match of block[0].matchAll(/<img\b[^>]*>/gi)) {
                content += block[0].slice(cursor,match.index);
                let tag = match[0];
                if (tag.includes(" data-vt-responsive")) {
                    tag = tag.replace(/ data-vt-responsive sizes="[^"]*" srcset="[^"]*"/, "");
                }
                const src = tag.match(/\bsrc="([^"]+\.(?:jpe?g|png|webp))"/i)?.[1];
                if (src && !/\bsrcset\s*=/.test(tag)) {
                    if (!cache.has(src)) cache.set(src,await variants(src));
                    const candidates = cache.get(src);
                    const sizes = block[2]==="image-slider" ? "(max-width: 700px) 200px, max(260px, 17vw)" :
                        block[2]==="about-image" ? "(max-width: 700px) 90vw, 400px" : "100vw";
                    if (candidates) tag = tag.replace("<img",`<img data-vt-responsive sizes="${sizes}" srcset="${candidates}"`);
                }
                content += tag;
                cursor = match.index + match[0].length;
            }
            result += content + block[0].slice(cursor);
            end = block.index + block[0].length;
        }
        return result + html.slice(end);
    };
}
