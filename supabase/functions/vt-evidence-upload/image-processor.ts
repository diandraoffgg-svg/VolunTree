import {
    inspectImageHeader,
    MAX_PIXELS
} from "./image-guard.ts";

// VT_IMAGE_SECURITY_HARDENING_V1

import {
    ImageMagick,
    MagickFormat,
    initializeImageMagick
} from "npm:@imagemagick/magick-wasm@0.0.47";

// VT_EVIDENCE_IMAGE_PROCESSOR_V1

export const MAX_INPUT_BYTES = 2097152;

export const MAX_OUTPUT_BYTES = 2097152;

export const MAX_INPUT_DIMENSION = 4096;

export const MAX_INPUT_PIXELS = MAX_PIXELS;

export const MAX_OUTPUT_DIMENSION = 1280;

type InputType =
    | "image/jpeg"
    | "image/png"
    | "image/webp";

let initialization: Promise<void> | undefined;

export function initializeProcessor(): Promise<void> {

    if (!initialization) {

        const wasmURL = new URL("./magick.wasm", import.meta.url);

        initialization =
            Deno.readFile(wasmURL)
                .then(bytes =>
                    initializeImageMagick(bytes)
                )
                .catch(error => {

                    initialization = undefined;

                    throw error;

                });

    }

    return initialization;

}

function ascii(
    bytes: Uint8Array,
    offset: number,
    length: number
): string {

    return String.fromCharCode(
        ...bytes.subarray(offset, offset + length)
    );

}

export function detectImageType(
    bytes: Uint8Array
): InputType {

    if (
        bytes.length >= 8 &&
        bytes[0] === 137 &&
        ascii(bytes, 1, 3) === "PNG" &&
        bytes[4] === 13 &&
        bytes[5] === 10 &&
        bytes[6] === 26 &&
        bytes[7] === 10
    ) {
        return "image/png";
    }

    if (
        bytes.length >= 3 &&
        bytes[0] === 255 &&
        bytes[1] === 216 &&
        bytes[2] === 255
    ) {
        return "image/jpeg";
    }

    if (
        bytes.length >= 12 &&
        ascii(bytes, 0, 4) === "RIFF" &&
        ascii(bytes, 8, 4) === "WEBP"
    ) {
        return "image/webp";
    }

    throw new Error("UNSUPPORTED_IMAGE_FORMAT");

}

function validateDimensions(
    width: number,
    height: number
) {

    if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width <= 0 ||
        height <= 0
    ) {
        throw new Error("INVALID_IMAGE_DIMENSIONS");
    }

    if (
        width > MAX_INPUT_DIMENSION ||
        height > MAX_INPUT_DIMENSION ||
        width * height > MAX_INPUT_PIXELS
    ) {
        throw new Error("IMAGE_DIMENSIONS_TOO_LARGE");
    }

}

export function inspectWebP(
    bytes: Uint8Array
) {

    if (detectImageType(bytes) !== "image/webp") {
        throw new Error("INVALID_WEBP_OUTPUT");
    }

    const view = new DataView(
        bytes.buffer,
        bytes.byteOffset,
        bytes.byteLength
    );

    const declaredSize =
        view.getUint32(4, true) + 8;

    if (declaredSize !== bytes.length) {
        throw new Error("INVALID_WEBP_CONTAINER");
    }

    const chunks: string[] = [];

    let offset = 12;

    while (offset + 8 <= bytes.length) {

        const name = ascii(bytes, offset, 4);

        const size = view.getUint32(
            offset + 4,
            true
        );

        const next =
            offset + 8 + size + (size % 2);

        if (next > bytes.length) {
            throw new Error("INVALID_WEBP_CHUNK");
        }

        chunks.push(name);

        offset = next;

    }

    if (offset !== bytes.length) {
        throw new Error("INVALID_WEBP_CONTAINER");
    }

    const forbidden = new Set([
        "EXIF",
        "XMP ",
        "ICCP",
        "ANIM",
        "ANMF"
    ]);

    const hasMetadataOrAnimation =
        chunks.some(
            chunk => forbidden.has(chunk)
        );

    return {
        chunks,
        hasMetadataOrAnimation
    };

}

export async function processEvidenceImage(
    bytes: Uint8Array,
    declaredType: string
) {

    if (
        !(bytes instanceof Uint8Array) ||
        bytes.length === 0 ||
        bytes.length > MAX_INPUT_BYTES
    ) {
        throw new Error("INVALID_IMAGE_SIZE");
    }

    const actualType = detectImageType(bytes);

    if (actualType !== declaredType) {
        throw new Error("IMAGE_TYPE_MISMATCH");
    }

    const headerDimensions =
        inspectImageHeader(bytes, actualType);

    await initializeProcessor();

    const formats = {

        "image/jpeg": MagickFormat.Jpeg,

        "image/png": MagickFormat.Png,

        "image/webp": MagickFormat.WebP

    };

    return ImageMagick.read(

        bytes,

        formats[actualType],

        image => {

            validateDimensions(
                image.width,
                image.height
            );

            if (
                image.width !== headerDimensions.width ||
                image.height !== headerDimensions.height
            ) {
                throw new Error(
                    "DECODED_DIMENSIONS_MISMATCH"
                );
            }

            image.autoOrient();

            image.strip();

            const scale = Math.min(

                1,

                MAX_OUTPUT_DIMENSION /
                    image.width,

                MAX_OUTPUT_DIMENSION /
                    image.height

            );

            if (scale < 1) {

                image.resize(

                    Math.max(
                        1,
                        Math.round(image.width * scale)
                    ),

                    Math.max(
                        1,
                        Math.round(image.height * scale)
                    )

                );

            }

            image.quality = 82;

            image.strip();

            const width = image.width;

            const height = image.height;

            const output = image.write(

                MagickFormat.WebP,

                data => new Uint8Array(data)

            );

            if (
                output.length === 0 ||
                output.length > MAX_OUTPUT_BYTES
            ) {

                throw new Error(
                    "OUTPUT_IMAGE_SIZE_INVALID"
                );

            }

            const inspection = inspectWebP(output);

            if (inspection.hasMetadataOrAnimation) {

                throw new Error(
                    "OUTPUT_METADATA_NOT_ALLOWED"
                );

            }

            return {

                bytes: output,

                mimeType: "image/webp" as const,

                width,

                height,

                originalBytes: bytes.length,

                outputBytes: output.length,

                metadataChunksRemoved: true

            };

        }

    );

}

// VT_WASM_LOCAL_BYTES_FIX
