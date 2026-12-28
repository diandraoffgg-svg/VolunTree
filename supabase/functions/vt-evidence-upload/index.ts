import {
    processEvidenceImage
} from "./image-processor.ts";

import {
    ImageMagick,
    MagickColors,
    MagickFormat
} from "npm:@imagemagick/magick-wasm@0.0.47";

import {
    initializeProcessor
} from "./image-processor.ts";

// VT_SECURE_UPLOAD_V2

import {
    createClient
} from "npm:@supabase/supabase-js@2";

// VT_SECURE_EVIDENCE_WORKER_V1

const UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_BYTES = 2097152;

const ALLOWED_MIME = new Set([
    "image/jpeg",
    "image/png",
    "image/webp"
]);

const projectURL =
    Deno.env.get("SUPABASE_URL");

const anonKey =
    Deno.env.get("SUPABASE_ANON_KEY");

const serviceKey =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const allowedOrigins = new Set(
    (
        Deno.env.get("VT_EVIDENCE_ALLOWED_ORIGINS")
        || "http://127.0.0.1:5500,http://localhost:5500"
    )
        .split(",")
        .map(value => value.trim())
        .filter(Boolean)
);

function headersFor(req: Request) {

    const headers = new Headers({

        "Cache-Control": "no-store",

        "X-Content-Type-Options": "nosniff",

        "Vary": "Origin"

    });

    const origin = req.headers.get("origin");

    if (origin && allowedOrigins.has(origin)) {

        headers.set(
            "Access-Control-Allow-Origin",
            origin
        );

        headers.set(
            "Access-Control-Allow-Headers",
            "authorization, apikey, content-type, x-client-info, x-upload-id, x-evidence-mode"
        );

        headers.set(
            "Access-Control-Allow-Methods",
            "POST, OPTIONS"
        );

    }

    return headers;

}

function response(
    req: Request,
    payload: Record<string, unknown>,
    status = 200
) {

    const headers = headersFor(req);

    headers.set(
        "Content-Type",
        "application/json"
    );

    return new Response(

        JSON.stringify(payload),

        {
            status,
            headers
        }

    );

}

async function readLimitedBody(
    req: Request,
    limit: number
) {

    if (!req.body) {

        throw new Error("BODY_REQUIRED");

    }

    const reader = req.body.getReader();

    const chunks: Uint8Array[] = [];

    let total = 0;

    try {

        while (true) {

            const { done, value } =
                await reader.read();

            if (done) break;

            total += value.byteLength;

            if (total > limit) {

                await reader.cancel();

                throw new Error("BODY_TOO_LARGE");

            }

            chunks.push(value);

        }

    } finally {

        reader.releaseLock();

    }

    const result = new Uint8Array(total);

    let offset = 0;

    for (const chunk of chunks) {

        result.set(chunk, offset);

        offset += chunk.byteLength;

    }

    return result;

}

Deno.serve(async req => {

    const origin = req.headers.get("origin");

    if (origin && !allowedOrigins.has(origin)) {

        return response(
            req,
            { error: "ORIGIN_NOT_ALLOWED" },
            403
        );

    }

    if (req.method === "OPTIONS") {

        return new Response(null, {

            status: 204,

            headers: headersFor(req)

        });

    }

    if (req.method !== "POST") {

        return response(
            req,
            { error: "METHOD_NOT_ALLOWED" },
            405
        );

    }

    if (!projectURL || !anonKey || !serviceKey) {

        return response(
            req,
            { error: "WORKER_CONFIGURATION_INVALID" },
            503
        );

    }

    const auth =
        req.headers.get("authorization") || "";

    if (!auth.startsWith("Bearer ")) {

        return response(
            req,
            { error: "AUTHENTICATION_REQUIRED" },
            401
        );

    }

    const token = auth.slice(7).trim();

    if (!token) {

        return response(
            req,
            { error: "AUTHENTICATION_REQUIRED" },
            401
        );

    }

    const client = createClient(

        projectURL,

        anonKey,

        {

            auth: {

                persistSession: false,

                autoRefreshToken: false

            }

        }

    );

    const admin = createClient(

        projectURL,

        serviceKey,

        {

            auth: {

                persistSession: false,

                autoRefreshToken: false

            }

        }

    );

    try {

        const { data, error } =
            await client.auth.getUser(token);

        if (error || !data.user?.id) {

            return response(
                req,
                { error: "INVALID_SESSION" },
                401
            );

        }

        const actor = data.user.id;

        // VT_CONTROLLED_WORKER_GATE_V1

        const testAccess = await admin.rpc(
            "vt_internal_mission_test_allowed",
            {
                p_actor_id: actor
            }
        );

        if (testAccess.error) {
            return response(
                req,
                {
                    error: "TEST_AUTHORIZATION_UNAVAILABLE"
                },
                503
            );
        }

        if (testAccess.data !== true) {
            return response(
                req,
                {
                    error: "MISSION_CONTROLLED_TEST_ONLY"
                },
                403
            );
        }


        if (
            req.headers.get("x-evidence-mode") === "upload"
        ) {

            if (
                Deno.env.get(
                    "VT_EVIDENCE_UPLOAD_ENABLED"
                ) !== "true"
            ) {

                return response(
                    req,
                    {
                        error: "UPLOAD_NOT_ENABLED",
                        points_awarded: 0
                    },
                    503
                );

            }

            const uploadId =
                req.headers.get("x-upload-id") || "";

            if (!UUID.test(uploadId)) {

                return response(
                    req,
                    { error: "INVALID_UPLOAD_ID" },
                    400
                );

            }

            const mimeType = (

                req.headers.get("content-type") || ""

            ).split(";")[0].trim().toLowerCase();

            if (!ALLOWED_MIME.has(mimeType)) {

                return response(
                    req,
                    { error: "INVALID_IMAGE_TYPE" },
                    415
                );

            }

            const authorization = await admin.rpc(

                "vt_internal_authorize_evidence_upload",

                {
                    p_upload_id: uploadId,
                    p_owner_id: actor
                }

            );

            const reservation = authorization.data;

            if (

                authorization.error ||

                reservation?.success !== true ||

                reservation.owner_id !== actor ||

                reservation.upload_id !== uploadId ||

                reservation.bucket !==
                    "voluntree-mission-evidence" ||

                !UUID.test(
                    reservation.request_id || ""
                )

            ) {

                return response(
                    req,
                    { error: "RESERVATION_UNAVAILABLE" },
                    403
                );

            }

            const objectPath =
                `${actor}/${reservation.request_id}/${uploadId}.webp`;

            if (
                reservation.object_path !== objectPath
            ) {

                return response(
                    req,
                    { error: "INVALID_STORAGE_PATH" },
                    403
                );

            }

            const bytes = await readLimitedBody(
                req,
                MAX_BYTES
            );

            const processed = await processEvidenceImage(
                bytes,
                mimeType
            );

            // Recheck authorization after processing.

            const recheck = await admin.rpc(

                "vt_internal_authorize_evidence_upload",

                {
                    p_upload_id: uploadId,
                    p_owner_id: actor
                }

            );

            if (

                recheck.error ||

                recheck.data?.success !== true ||

                recheck.data.object_path !== objectPath

            ) {

                return response(
                    req,
                    { error: "RESERVATION_EXPIRED" },
                    403
                );

            }

            const storage = admin.storage.from(
                "voluntree-mission-evidence"
            );

            const uploaded = await storage.upload(

                objectPath,

                processed.bytes,

                {
                    contentType: "image/webp",
                    cacheControl: "0",
                    upsert: false
                }

            );

            if (uploaded.error) {

                return response(
                    req,
                    { error: "PRIVATE_UPLOAD_FAILED" },
                    409
                );

            }

            const registered = await admin.rpc(

                "vt_internal_register_mission_evidence",

                {
                    p_upload_id: uploadId
                }

            );

            if (

                registered.error ||

                registered.data?.success !== true ||

                registered.data.registered !== true ||

                !UUID.test(
                    registered.data.evidence_id || ""
                ) ||

                registered.data.points_awarded !== 0

            ) {

                // Do not delete automatically when the
                // registration outcome is uncertain.
                // Reconciliation must check database state.

                return response(

                    req,

                    {
                        error: "REGISTRATION_UNCONFIRMED",
                        upload_id: uploadId,
                        retry_required: false,
                        points_awarded: 0
                    },

                    503

                );

            }

            return response(req, {

                success: true,

                upload_id: uploadId,

                evidence_id:
                    registered.data.evidence_id,

                registered: true,

                private_storage: true,

                review_status: "pending",

                mime_type: "image/webp",

                width: processed.width,

                height: processed.height,

                output_bytes: processed.outputBytes,

                points_awarded: 0

            });

        }

        const type =
            req.headers.get("content-type") || "";

        if (!type.startsWith("application/json")) {

            return response(
                req,
                { error: "INVALID_CONTENT_TYPE" },
                415
            );

        }

        const bytes =
            await readLimitedBody(req, 8192);

        const body = JSON.parse(
            new TextDecoder().decode(bytes)
        );

        if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body)
        ) {

            return response(
                req,
                { error: "INVALID_REQUEST" },
                400
            );

        }

        // Administrator-only synthetic test.

        if (body.mode === "synthetic_image_test") {

            if (
                Deno.env.get(
                    "VT_EVIDENCE_SYNTHETIC_TEST_ENABLED"
                ) !== "true"
            ) {

                return response(
                    req,
                    { error: "SYNTHETIC_TEST_DISABLED" },
                    403
                );

            }

            const profile = await admin.rpc(

                "vt_internal_is_admin",

                {
                    p_actor_id: actor
                }

            );

            if (

                profile.error ||

                profile.data !== true

            ) {

                return response(
                    req,
                    { error: "ADMIN_REQUIRED" },
                    403
                );

            }

            await initializeProcessor();

            const synthetic = ImageMagick.read(

                MagickColors.Green,

                320,

                240,

                image => image.write(

                    MagickFormat.Png,

                    bytes => new Uint8Array(bytes)

                )

            );

            const started = performance.now();

            const processed = await processEvidenceImage(

                synthetic,

                "image/png"

            );

            return response(req, {

                success: true,

                synthetic_test: true,

                image_processor_available: true,

                output_type: processed.mimeType,

                width: processed.width,

                height: processed.height,

                output_bytes: processed.outputBytes,

                metadata_chunks_removed:
                    processed.metadataChunksRemoved,

                processing_ms: Math.round(
                    performance.now() - started
                ),

                storage_written: false,

                database_written: false,

                points_awarded: 0

            });

        }

        // VT_EVIDENCE_RECONCILIATION_V1

        if (

            body.mode === "check_upload_status" ||

            body.mode === "recover_upload"

        ) {

            if (

                typeof body.upload_id !== "string" ||

                !UUID.test(body.upload_id)

            ) {

                return response(

                    req,

                    { error: "INVALID_UPLOAD_ID" },

                    400

                );

            }

            const uploadId = body.upload_id;

            const status = await admin.rpc(

                "vt_internal_evidence_reconciliation",

                {

                    p_upload_id: uploadId,

                    p_actor_id: actor

                }

            );

            if (

                status.error ||

                status.data?.success !== true ||

                status.data.upload_id !== uploadId

            ) {

                return response(

                    req,

                    { error: "UPLOAD_UNAVAILABLE" },

                    403

                );

            }

            const record = status.data;

            const allowedStates = new Set([

                "registered",

                "awaiting_upload",

                "registration_required",

                "cleanup_required",

                "expired",

                "cancelled",

                "integrity_review_required"

            ]);

            if (!allowedStates.has(record.state)) {

                return response(

                    req,

                    { error: "INVALID_UPLOAD_STATE" },

                    503

                );

            }

            const publicStatus = {

                success: true,

                upload_id: uploadId,

                state: record.state,

                registered: record.registered === true,

                evidence_id:

                    record.registered === true

                        ? record.evidence_id

                        : null,

                recovery_available:

                    record.registration_recovery_available === true &&

                    Deno.env.get(
                        "VT_EVIDENCE_UPLOAD_ENABLED"
                    ) === "true",

                private_storage: true,

                points_awarded: 0

            };

            if (

                body.mode === "check_upload_status" ||

                record.state === "registered"

            ) {

                return response(
                    req,
                    publicStatus
                );

            }

            if (

                Deno.env.get(
                    "VT_EVIDENCE_UPLOAD_ENABLED"
                ) !== "true"

            ) {

                return response(

                    req,

                    {

                        error: "UPLOAD_NOT_ENABLED",

                        points_awarded: 0

                    },

                    503

                );

            }

            if (

                record.state !==
                    "registration_required" ||

                record.registration_recovery_available
                    !== true

            ) {

                return response(

                    req,

                    {

                        error: "RECOVERY_NOT_AVAILABLE",

                        state: record.state,

                        points_awarded: 0

                    },

                    409

                );

            }

            // Recovery must pass the existing
            // ownership and mission authorization.

            const permission = await admin.rpc(

                "vt_internal_authorize_evidence_upload",

                {

                    p_upload_id: uploadId,

                    p_owner_id: actor

                }

            );

            if (

                permission.error ||

                permission.data?.success !== true ||

                permission.data.owner_id !== actor ||

                permission.data.upload_id !== uploadId ||

                permission.data.request_id !==
                    record.request_id ||

                permission.data.bucket !==
                    "voluntree-mission-evidence"

            ) {

                return response(

                    req,

                    { error: "RECOVERY_NOT_AUTHORIZED" },

                    403

                );

            }

            const expectedPath =

                `${actor}/${record.request_id}/${uploadId}.webp`;

            if (

                permission.data.object_path !== expectedPath

            ) {

                return response(

                    req,

                    { error: "INVALID_STORAGE_PATH" },

                    403

                );

            }

            // No file overwrite and no new upload.
            // The existing registration RPC performs
            // transactional validation.

            const registration = await admin.rpc(

                "vt_internal_register_mission_evidence",

                {
                    p_upload_id: uploadId
                }

            );

            if (

                registration.error ||

                registration.data?.success !== true ||

                registration.data.registered !== true ||

                registration.data.points_awarded !== 0

            ) {

                return response(

                    req,

                    {

                        error: "REGISTRATION_UNCONFIRMED",

                        upload_id: uploadId,

                        points_awarded: 0

                    },

                    503

                );

            }

            // Verify final state before confirming success.

            const verified = await admin.rpc(

                "vt_internal_evidence_reconciliation",

                {

                    p_upload_id: uploadId,

                    p_actor_id: actor

                }

            );

            if (

                verified.error ||

                verified.data?.success !== true ||

                verified.data.state !== "registered" ||

                verified.data.evidence_id !==
                    registration.data.evidence_id

            ) {

                return response(

                    req,

                    {

                        error: "REGISTRATION_UNCONFIRMED",

                        upload_id: uploadId,

                        points_awarded: 0

                    },

                    503

                );

            }

            return response(req, {

                success: true,

                recovered: true,

                registered: true,

                upload_id: uploadId,

                evidence_id:
                    verified.data.evidence_id,

                private_storage: true,

                points_awarded: 0

            });

        }

        // VT_EVIDENCE_RETENTION_V1

        if (body.mode === "retention_summary") {

            const authorization = await admin.rpc(

                "vt_internal_is_admin",

                {
                    p_actor_id: actor
                }

            );

            if (

                authorization.error ||

                authorization.data !== true

            ) {

                return response(

                    req,

                    { error: "ADMIN_REQUIRED" },

                    403

                );

            }

            const summary = await admin.rpc(

                "vt_internal_evidence_retention_summary",

                {
                    p_actor_id: actor
                }

            );

            if (

                summary.error ||

                summary.data?.success !== true ||

                summary.data.dry_run !== true ||

                summary.data.deletion_performed !== false ||

                summary.data.points_awarded !== 0

            ) {

                return response(

                    req,

                    { error: "RETENTION_SUMMARY_UNAVAILABLE" },

                    503

                );

            }

            return response(req, {

                success: true,

                dry_run: true,

                total_objects:
                    summary.data.total_objects,

                unknown_objects:
                    summary.data.unknown_objects,

                integrity_review_required:
                    summary.data.integrity_review_required,

                orphan_cleanup_candidates:
                    summary.data.orphan_cleanup_candidates,

                unregistered_objects:
                    summary.data.unregistered_objects,

                rejected_retention_candidates:
                    summary.data.rejected_retention_candidates,

                approved_retention_candidates:
                    summary.data.approved_retention_candidates,

                retained_objects:
                    summary.data.retained_objects,

                deletion_performed: false,

                points_awarded: 0

            });

        }

        // Authenticated health check.

        if (body.mode === "health") {

            return response(req, {

                success: true,

                worker: "vt-evidence-upload",

                authentication_verified: true,

                upload_enabled: false,

                preview_authorization_enabled: true,

                max_input_bytes: MAX_BYTES,

                accepted_input_types:
                    Array.from(ALLOWED_MIME),

                output_type: "image/webp",

                private_storage: true

            });

        }

        // Check a reservation without exposing its path.

        if (body.mode === "check_reservation") {

            if (
                typeof body.upload_id !== "string" ||
                !UUID.test(body.upload_id)
            ) {

                return response(
                    req,
                    { error: "INVALID_UPLOAD_ID" },
                    400
                );

            }

            const result = await admin.rpc(

                "vt_internal_authorize_evidence_upload",

                {

                    p_upload_id: body.upload_id,

                    p_owner_id: actor

                }

            );

            if (

                result.error ||

                result.data?.success !== true ||

                result.data.owner_id !== actor ||

                result.data.upload_id !== body.upload_id

            ) {

                return response(
                    req,
                    { error: "RESERVATION_UNAVAILABLE" },
                    403
                );

            }

            return response(req, {

                success: true,

                upload_id: body.upload_id,

                reservation_valid: true,

                upload_enabled: false

            });

        }

        // Private preview authorization.
        // Actual image delivery remains disabled.

        if (body.mode === "preview_image") {

            if (
                Deno.env.get(
                    "VT_EVIDENCE_PREVIEW_ENABLED"
                ) !== "true"
            ) {

                return response(
                    req,
                    { error: "PREVIEW_NOT_ENABLED" },
                    503
                );

            }

            if (

                typeof body.evidence_id !== "string" ||

                !UUID.test(body.evidence_id)

            ) {

                return response(
                    req,
                    { error: "INVALID_EVIDENCE_ID" },
                    400
                );

            }

            const permission = await admin.rpc(

                "vt_internal_authorize_evidence_preview",

                {
                    p_evidence_id: body.evidence_id,
                    p_actor_id: actor
                }

            );

            if (

                permission.error ||

                permission.data?.success !== true ||

                permission.data.evidence_id !==
                    body.evidence_id ||

                permission.data.bucket !==
                    "voluntree-mission-evidence"

            ) {

                return response(
                    req,
                    { error: "EVIDENCE_UNAVAILABLE" },
                    403
                );

            }

            const file = await admin.storage

                .from("voluntree-mission-evidence")

                .download(permission.data.object_path);

            if (

                file.error ||

                !file.data ||

                file.data.size <= 0 ||

                file.data.size > MAX_BYTES ||

                file.data.type !== "image/webp"

            ) {

                return response(
                    req,
                    { error: "EVIDENCE_UNAVAILABLE" },
                    404
                );

            }

            const headers = headersFor(req);

            headers.set(
                "Content-Type",
                "image/webp"
            );

            headers.set(
                "Content-Security-Policy",
                "default-src 'none'; sandbox"
            );

            headers.set(
                "Content-Disposition",
                "inline"
            );

            return new Response(
                file.data,
                {
                    status: 200,
                    headers
                }
            );

        }

        if (body.mode === "check_preview") {

            if (
                typeof body.evidence_id !== "string" ||
                !UUID.test(body.evidence_id)
            ) {

                return response(
                    req,
                    { error: "INVALID_EVIDENCE_ID" },
                    400
                );

            }

            const result = await admin.rpc(

                "vt_internal_authorize_evidence_preview",

                {

                    p_evidence_id: body.evidence_id,

                    p_actor_id: actor

                }

            );

            if (

                result.error ||

                result.data?.success !== true ||

                result.data.evidence_id !== body.evidence_id

            ) {

                return response(
                    req,
                    { error: "EVIDENCE_UNAVAILABLE" },
                    403
                );

            }

            return response(req, {

                success: true,

                evidence_id: body.evidence_id,

                preview_authorized: true,

                image_delivery_enabled: false

            });

        }

        if (body.mode === "upload") {

            return response(

                req,

                {

                    error: "UPLOAD_NOT_ENABLED",

                    points_awarded: 0

                },

                503

            );

        }

        return response(
            req,
            { error: "UNKNOWN_MODE" },
            400
        );

    } catch {

        return response(
            req,
            { error: "REQUEST_FAILED" },
            400
        );

    }

});

// VT_INTERNAL_ADMIN_AUTHORIZATION_V1
