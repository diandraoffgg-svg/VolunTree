import {
    ImageMagick,
    MagickColors,
    MagickFormat
} from "npm:@imagemagick/magick-wasm@0.0.47";

import {
    inspectImageHeader
} from "./image-guard.ts";

import {
    initializeProcessor,
    processEvidenceImage,
    inspectWebP
} from "./image-processor.ts";

function assert(
    condition: unknown,
    message: string
): asserts condition {

    if (!condition) {
        throw new Error(message);
    }
}

function reject(
    action: () => unknown,
    expected: string
) {

    try {
        action();
    } catch (error) {

        assert(
            error instanceof Error &&
            error.message === expected,
            `Unexpected error: ${error}`
        );

        return;
    }

    throw new Error("EXPECTED_REJECTION_MISSING");
}

await initializeProcessor();

function synthetic(format: MagickFormat) {

    return ImageMagick.read(

        MagickColors.Green,

        400,
        300,

        image => image.write(
            format,
            bytes => new Uint8Array(bytes)
        )
    );
}

Deno.test("12. PNG header dimensions", () => {

    const result = inspectImageHeader(
        synthetic(MagickFormat.Png),
        "image/png"
    );

    assert(
        result.width === 400 &&
        result.height === 300,
        "PNG dimensions mismatch"
    );
});

Deno.test("13. JPEG header dimensions", () => {

    const result = inspectImageHeader(
        synthetic(MagickFormat.Jpeg),
        "image/jpeg"
    );

    assert(
        result.width === 400 &&
        result.height === 300,
        "JPEG dimensions mismatch"
    );
});

Deno.test("14. WebP header dimensions", () => {

    const result = inspectImageHeader(
        synthetic(MagickFormat.WebP),
        "image/webp"
    );

    assert(
        result.width === 400 &&
        result.height === 300,
        "WebP dimensions mismatch"
    );
});

Deno.test("15. Excessive PNG dimensions blocked", () => {

    const source = synthetic(MagickFormat.Png);

    const view = new DataView(
        source.buffer,
        source.byteOffset,
        source.byteLength
    );

    view.setUint32(16, 50000);

    reject(
        () => inspectImageHeader(
            source,
            "image/png"
        ),
        "IMAGE_DIMENSIONS_TOO_LARGE"
    );
});

Deno.test("16. Total pixel limit blocked", () => {

    const source = synthetic(MagickFormat.Png);

    const view = new DataView(
        source.buffer,
        source.byteOffset,
        source.byteLength
    );

    view.setUint32(16, 3000);
    view.setUint32(20, 3000);

    reject(
        () => inspectImageHeader(
            source,
            "image/png"
        ),
        "IMAGE_DIMENSIONS_TOO_LARGE"
    );
});

Deno.test("17. Truncated PNG blocked", () => {

    reject(
        () => inspectImageHeader(
            synthetic(MagickFormat.Png).slice(0, 25),
            "image/png"
        ),
        "INVALID_IMAGE_HEADER"
    );
});

Deno.test("18. Truncated JPEG blocked", () => {

    reject(
        () => inspectImageHeader(
            synthetic(MagickFormat.Jpeg).slice(0, 8),
            "image/jpeg"
        ),
        "INVALID_IMAGE_HEADER"
    );
});

Deno.test("19. Truncated WebP blocked", () => {

    const source = synthetic(MagickFormat.WebP);

    reject(
        () => inspectImageHeader(
            source.slice(0, source.length - 1),
            "image/webp"
        ),
        "INVALID_IMAGE_HEADER"
    );
});

Deno.test("20. APNG control chunk blocked", () => {

    const source = synthetic(MagickFormat.Png);

    const chunk = new Uint8Array(20);

    const view = new DataView(chunk.buffer);

    view.setUint32(0, 8);

    chunk.set(
        new TextEncoder().encode("acTL"),
        4
    );

    view.setUint32(8, 2);

    const result = new Uint8Array(
        source.length + chunk.length
    );

    result.set(source.subarray(0, 33));

    result.set(chunk, 33);

    result.set(
        source.subarray(33),
        33 + chunk.length
    );

    reject(
        () => inspectImageHeader(
            result,
            "image/png"
        ),
        "ANIMATED_IMAGE_NOT_ALLOWED"
    );
});

Deno.test("21. Animated WebP flag blocked", () => {

    const source = synthetic(MagickFormat.WebP);

    const result = new Uint8Array(
        source.length + 18
    );

    result.set(source.subarray(0, 12));

    result.set(
        new TextEncoder().encode("VP8X"),
        12
    );

    const view = new DataView(result.buffer);

    view.setUint32(
        4,
        result.length - 8,
        true
    );

    view.setUint32(16, 10, true);

    result[20] = 2;

    result.set(source.subarray(12), 30);

    reject(
        () => inspectImageHeader(
            result,
            "image/webp"
        ),
        "ANIMATED_IMAGE_NOT_ALLOWED"
    );
});

Deno.test("22. Metadata-free WebP output", async () => {

    const result = await processEvidenceImage(

        synthetic(MagickFormat.Jpeg),

        "image/jpeg"
    );

    assert(
        !inspectWebP(result.bytes)
            .hasMetadataOrAnimation,

        "Forbidden metadata detected"
    );
});

Deno.test("23. Processor rejects dimensions before decode", async () => {

    const source = synthetic(MagickFormat.Png);

    const view = new DataView(
        source.buffer,
        source.byteOffset,
        source.byteLength
    );

    view.setUint32(16, 10000);

    try {

        await processEvidenceImage(
            source,
            "image/png"
        );

    } catch (error) {

        assert(
            error instanceof Error &&
            error.message ===
                "IMAGE_DIMENSIONS_TOO_LARGE",

            `Unexpected error: ${error}`
        );

        return;
    }

    throw new Error("EXPECTED_REJECTION_MISSING");
});
