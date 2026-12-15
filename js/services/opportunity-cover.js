// One private file per opportunity. Existing image URLs keep their original behavior.
export const bucket = "voluntree-opportunity-covers";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const pathFor = id => {
    if (!uuid.test(id)) throw new Error("Invalid opportunity ID");
    return "covers/" + id + ".webp";
};

export async function uploadCover(client, id, file) {
    const store = client.storage.from(bucket);
    const path = pathFor(id);
    const { error } = await store.upload(path, file, {
        upsert: false, contentType: "image/webp", cacheControl: "60"
    });
    if (!error) return;
    // A dropped response can hide a successful upload. Verify the exact bytes before confirming.
    const { data } = await store.download(path);
    if (!data || data.size !== file.size) throw error;
    const expected = new Uint8Array(await file.arrayBuffer());
    const actual = new Uint8Array(await data.arrayBuffer());
    if (!expected.every((byte, index) => byte === actual[index])) throw error;
}

// Batch visible cards so a page of 12 results needs only one signing request.
let waiting = new Map();
let scheduled = false;
async function resolveBatch() {
    const items = waiting;
    waiting = new Map();
    scheduled = false;
    try {
        const { supabase } = await import("../supabase.js");
        const store = supabase.storage.from(bucket);
        const paths = [...items.keys()];
        for (let i = 0; i < paths.length; i += 50) {
            const { data, error } = await store.createSignedUrls(paths.slice(i, i + 50), 300);
            if (error) return;
            for (const entry of data || []) {
                if (!entry.signedUrl || entry.error) continue;
                for (const img of items.get(entry.path) || []) img.src = entry.signedUrl;
            }
        }
    } catch { /* Legacy listings and offline previews keep their fallback. */ }
}

function queue(img) {
    const name = img.dataset.cover;
    if (!waiting.has(name)) waiting.set(name, []);
    waiting.get(name).push(img);
    if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(resolveBatch);
    }
}

const near = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
    for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        near.unobserve(entry.target);
        queue(entry.target);
    }
}, { rootMargin: "400px" }) : null;

export function showCover(img, item) {
    if (item.image_url || !uuid.test(item.id)) return;
    img.dataset.cover = pathFor(item.id);
    if (near) near.observe(img);
    else queue(img);
}

// Habitat checks for a new attachment again immediately before approval.
export async function reviewCover(client, id) {
    const path = pathFor(id);
    const store = client.storage.from(bucket);
    const { data, error } = await store.list("covers", { search: id, limit: 2 });
    if (error || !Array.isArray(data)) throw error || new Error("Cover check failed");
    const file = data.find(item => "covers/" + item.name === path);
    if (!file) return null;
    const signed = await store.createSignedUrl(path, 120);
    if (signed.error || !signed.data?.signedUrl) throw signed.error || new Error("Preview unavailable");
    return { url: signed.data.signedUrl, version: file.id + "/" + file.updated_at };
}
