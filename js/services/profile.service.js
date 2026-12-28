
import { supabase } from "../supabase.js";

import { requireUser } from "../core/session.js";

import {
    AppError,
    normalizeError
} from "../core/errors.js";

const PROFILE_COLUMNS = [
    "id",
    "display_name",
    "avatar_url",
    "role",
    "created_at",
    "updated_at"
].join(",");

export async function getMyProfile() {

    const user = await requireUser();

    const { data, error } =
        await supabase
            .from("profiles")
            .select(PROFILE_COLUMNS)
            .eq("id", user.id)
            .single();

    if (error) {
        throw normalizeError(error);
    }

    return data;

}

export async function updateMyProfile(values) {

    const user = await requireUser();

    if (
        !values ||
        typeof values !== "object" ||
        Array.isArray(values)
    ) {
        throw new AppError("INVALID_DATA");
    }

    const allowedFields = [
        "display_name",
        "avatar_url"
    ];

    const keys = Object.keys(values);

    if (
        !keys.length ||
        keys.some(key => !allowedFields.includes(key))
    ) {
        throw new AppError("INVALID_DATA");
    }

    const payload = {};

    if ("display_name" in values) {

        if (typeof values.display_name !== "string") {
            throw new AppError("INVALID_DATA");
        }

        const name = values.display_name.trim();

        if (name.length < 2 || name.length > 80) {
            throw new AppError("INVALID_DATA");
        }

        payload.display_name = name;

    }

    if ("avatar_url" in values) {

        if (values.avatar_url === null) {

            payload.avatar_url = null;

        } else {

            if (typeof values.avatar_url !== "string") {
                throw new AppError("INVALID_DATA");
            }

            let url;

            try {

                url = new URL(
                    values.avatar_url.trim()
                );

            } catch {

                throw new AppError("INVALID_DATA");

            }

            if (
                url.protocol !== "https:" ||
                url.username ||
                url.password
            ) {
                throw new AppError("INVALID_DATA");
            }

            payload.avatar_url = url.href;

        }

    }

    const { data, error } =
        await supabase
            .from("profiles")
            .update(payload)
            .eq("id", user.id)
            .select(PROFILE_COLUMNS)
            .single();

    if (error) {
        throw normalizeError(error);
    }

    return data;

}
