import { supabase } from "../supabase.js";

const CONFIG = {
    "voluntree-opportunity-covers": {
        maxBytes: 5 * 1024 * 1024,
        maxSide: 1600,
        output: "image/webp"
    },
    avatars: {
        maxBytes: 2 * 1024 * 1024,
        maxSide: 512
    },

    "experience-images": {
        maxBytes: 5 * 1024 * 1024,
        maxSide: 1600
    }
};

const EXTENSIONS = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
};

const PROFILE_FIELDS =
    "id,avatar_url,avatar_path";

const POST_FIELDS =
    "id,author_id,title,content,post_type,category_id,image_url,image_path,status,created_at";

/* ==========================================
   INTERNAL HELPERS
   ========================================== */

function bucketConfig(bucket) {

    if (!Object.hasOwn(CONFIG, bucket)) {
        throw new Error("Invalid image bucket.");
    }

    return CONFIG[bucket];
}

function safeHttpUrl(value) {

    try {

        const url = new URL(value);

        return ["http:", "https:"].includes(
            url.protocol
        ) ? url.href : null;

    } catch {

        return null;

    }
}

async function requireUser() {

    const { data, error } =
        await supabase.auth.getUser();

    if (error || !data?.user) {
        throw error ||
            new Error("Authentication required.");
    }

    return data.user;
}

/* ==========================================
   IMAGE VALIDATION AND COMPRESSION
   ========================================== */

export async function prepareImage(
    file,
    bucket
) {

    const config = bucketConfig(bucket);

    if (!(file instanceof Blob) || file.size === 0) {
        throw new Error("Please select an image.");
    }

    if (!Object.hasOwn(EXTENSIONS, file.type)) {
        throw new Error(
            "Only JPEG, PNG and WebP are allowed."
        );
    }

    if (file.size > config.maxBytes) {
        throw new Error(
            "Image exceeds the allowed file size."
        );
    }

    const bitmap = await createImageBitmap(file);

    try {

        const scale = Math.min(
            1,
            config.maxSide /
                Math.max(bitmap.width, bitmap.height)
        );

        const canvas =
            document.createElement("canvas");

        canvas.width = Math.max(
            1,
            Math.round(bitmap.width * scale)
        );

        canvas.height = Math.max(
            1,
            Math.round(bitmap.height * scale)
        );

        const context = canvas.getContext("2d");

        if (!context) {
            throw new Error(
                "Image processing unavailable."
            );
        }

        context.drawImage(
            bitmap,
            0,
            0,
            canvas.width,
            canvas.height
        );

        const blob = await new Promise(
            (resolve, reject) => {

                canvas.toBlob(
                    result => {

                        if (result) {
                            resolve(result);
                        } else {
                            reject(
                                new Error(
                                    "Image encoding failed."
                                )
                            );
                        }

                    },
                    config.output || file.type,
                    0.85
                );

            }
        );

        if (
            !Object.hasOwn(EXTENSIONS, blob.type) ||
            blob.size > config.maxBytes ||
            blob.size === 0
        ) {

            throw new Error(
                "Processed image exceeds the allowed limits."
            );

        }

        return blob;

    } finally {

        bitmap.close();

    }
}

/* ==========================================
   PRIVATE STORAGE UPLOAD
   ========================================== */

async function uploadImage(
    user,
    bucket,
    file
) {

    const image = await prepareImage(
        file,
        bucket
    );

    const path =
        user.id +
        "/" +
        crypto.randomUUID() +
        "." +
        EXTENSIONS[image.type];

    const { error } = await supabase.storage
        .from(bucket)
        .upload(path, image, {
            upsert: false,
            contentType: image.type,
            cacheControl: "300"
        });

    if (error) throw error;

    return path;
}

/* ==========================================
   TEMPORARY SIGNED IMAGE URL
   ========================================== */

export async function createImageUrl(
    bucket,
    path
) {

    bucketConfig(bucket);

    if (!path) return null;

    const { data, error } =
        await supabase.storage
            .from(bucket)
            .createSignedUrl(path, 300);

    if (error) throw error;

    if (!data?.signedUrl) {
        throw new Error("Image URL unavailable.");
    }

    return data.signedUrl;
}

/* ==========================================
   PROFILE HELPERS
   ========================================== */

async function readProfile(userId) {

    const { data, error } = await supabase
        .from("profiles")
        .select(PROFILE_FIELDS)
        .eq("id", userId)
        .single();

    if (error) throw error;

    return data;
}

async function changeAvatarPath(
    profile,
    nextPath
) {

    let query = supabase
        .from("profiles")
        .update({
            avatar_path: nextPath
        })
        .eq("id", profile.id);

    query = profile.avatar_path === null

        ? query.is("avatar_path", null)

        : query.eq(
            "avatar_path",
            profile.avatar_path
        );

    const { data, error } = await query
        .select(PROFILE_FIELDS)
        .single();

    if (error) throw error;

    return data;
}

async function cleanupAvatar(path) {

    if (!path) return false;

    try {

        const { data, error } =
            await supabase.storage
                .from("avatars")
                .remove([path]);

        return Boolean(
            error || !data?.length
        );

    } catch {

        return true;

    }
}

/* ==========================================
   GET CURRENT AVATAR
   ========================================== */

export async function getMyAvatar(verifyImage = false) {

    const user = await requireUser();

    const profile = await readProfile(user.id);

    // VT41: use an authenticated download if the signed image cannot be opened.
    let url = safeHttpUrl(profile.avatar_url);
    if (profile.avatar_path) {
        try {
            url = await createImageUrl("avatars", profile.avatar_path);
            if (!verifyImage) return { ...profile, url };
            const check = new Image();
            check.referrerPolicy = "no-referrer";
            check.src = url;
            await check.decode();
        } catch (cause) {
            if (!verifyImage) throw cause;
            const { data, error } = await supabase.storage.from("avatars").download(profile.avatar_path);
            if (error) throw error;
            if (!data?.size || data.size > CONFIG.avatars.maxBytes || !Object.hasOwn(EXTENSIONS,data.type))
                throw new Error("AVATAR_FORMAT");
            url = URL.createObjectURL(data);
            try {
                const check = new Image();
                check.src = url;
                await check.decode();
            } catch (err) { URL.revokeObjectURL(url); throw err; }
            window.addEventListener("pagehide", () => URL.revokeObjectURL(url), { once:true });
        }
    }

    return {
        ...profile,
        url
    };
}

/* ==========================================
   UPLOAD OR REPLACE AVATAR
   ========================================== */

export async function uploadAvatar(file) {

    const user = await requireUser();

    const profile = await readProfile(user.id);

    const path = await uploadImage(
        user,
        "avatars",
        file
    );

    let updated;

    try {

        updated = await changeAvatarPath(
            profile,
            path
        );

    } catch (cause) {

        throw Object.assign(

            new Error(
                "Avatar update failed. Reload the profile before retrying.",
                { cause }
            ),

            {
                uploadedPath: path
            }

        );
    }

    const cleanupPending =
        await cleanupAvatar(profile.avatar_path);

    return {
        ...updated,
        cleanupPending
    };
}

/* ==========================================
   REMOVE CUSTOM AVATAR
   ========================================== */

export async function removeAvatar() {

    const user = await requireUser();

    const profile = await readProfile(user.id);

    if (!profile.avatar_path) {

        return {
            ...profile,
            cleanupPending: false
        };

    }

    const updated = await changeAvatarPath(
        profile,
        null
    );

    const cleanupPending =
        await cleanupAvatar(profile.avatar_path);

    return {
        ...updated,
        cleanupPending
    };
}

/* ==========================================
   RESOLVE EXPERIENCE IMAGE
   ========================================== */

export async function resolveExperienceImage(post) {

    if (post?.image_path) {

        return createImageUrl(
            "experience-images",
            post.image_path
        );

    }

    return safeHttpUrl(post?.image_url);
}

/* ==========================================
   SUBMIT EXPERIENCE WITH OPTIONAL IMAGE
   ========================================== */

export async function submitExperienceWithImage({

    title,
    content,
    postType,
    categoryId,
    imageFile = null

}) {

    const user = await requireUser();

    if (
        typeof title !== "string" ||
        !title.trim() ||
        typeof content !== "string" ||
        !content.trim()
    ) {

        throw new Error(
            "Title and content are required."
        );

    }

    if (!["experience", "tips"].includes(postType)) {

        throw new Error("Invalid post type.");

    }

    if (
        typeof categoryId !== "string" ||
        !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(categoryId)
    ) {

        throw new Error(
            "Please select a valid category."
        );

    }

    const imagePath = imageFile

        ? await uploadImage(
            user,
            "experience-images",
            imageFile
        )

        : null;

    const { data, error } = await supabase
        .from("experience_posts")
        .insert({

            author_id: user.id,
            title: title.trim(),
            content: content.trim(),
            post_type: postType,
            category_id: categoryId,
            image_url: null,
            image_path: imagePath

        })
        .select(POST_FIELDS)
        .single();

    if (error) {

        throw Object.assign(

            new Error(
                "Experience submission failed. Check your submissions before retrying.",
                { cause: error }
            ),

            {
                uploadedPath: imagePath
            }

        );

    }

    return data;
}