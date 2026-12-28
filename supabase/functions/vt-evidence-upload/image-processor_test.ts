import {
    ImageMagick,
    MagickColors,
    MagickFormat
} from "npm:@imagemagick/magick-wasm@0.0.47";

import {

    initializeProcessor,
    processEvidenceImage,
    detectImageType,
    inspectWebP,
    MAX_INPUT_BYTES

} from "./image-processor.ts";

function assert(
    condition: unknown,
    message: string
): asserts condition {

    if (!condition) {
        throw new Error(message);
    }

}

async function expectRejection(
    action: () => Promise<unknown>,
    expected: string
) {

    let rejected = false;

    try {

        await action();

    } catch (error) {

        rejected = true;

        assert(

            error instanceof Error &&
            error.message === expected,

            `Unexpected rejection: ${error}`

        );

    }

    assert(
        rejected,
        "Expected rejection was missing"
    );

}

await initializeProcessor();

function syntheticImage(
    format: MagickFormat,
    width = 400,
    height = 300
) {

    return ImageMagick.read(

        MagickColors.Green,

        width,

        height,

        image => image.write(

            format,

            data => new Uint8Array(data)

        )

    );

}

Deno.test("01. JPEG to WebP", async () => {

    const source =
        syntheticImage(MagickFormat.Jpeg);

    const result = await processEvidenceImage(
        source,
        "image/jpeg"
    );

    assert(
        detectImageType(result.bytes) === "image/webp",
        "Expected WebP output"
    );

});

Deno.test("02. PNG to WebP", async () => {

    const source =
        syntheticImage(MagickFormat.Png);

    const result = await processEvidenceImage(
        source,
        "image/png"
    );

    assert(
        result.mimeType === "image/webp",
        "Expected WebP output"
    );

});

Deno.test("03. WebP re-encoding", async () => {

    const source =
        syntheticImage(MagickFormat.WebP);

    const result = await processEvidenceImage(
        source,
        "image/webp"
    );

    assert(
        result.outputBytes > 0,
        "Missing encoded output"
    );

});

Deno.test("04. Resize large image", async () => {

    const source = syntheticImage(
        MagickFormat.Png,
        2000,
        1000
    );

    const result = await processEvidenceImage(
        source,
        "image/png"
    );

    assert(
        result.width === 1280,
        "Incorrect output width"
    );

    assert(
        result.height === 640,
        "Incorrect output height"
    );

});

Deno.test("05. Preserve small image size", async () => {

    const source = syntheticImage(
        MagickFormat.Png,
        400,
        300
    );

    const result = await processEvidenceImage(
        source,
        "image/png"
    );

    assert(
        result.width === 400 &&
        result.height === 300,
        "Unexpected image enlargement"
    );

});

Deno.test("06. Empty input blocked", async () => {

    await expectRejection(

        () => processEvidenceImage(
            new Uint8Array(),
            "image/png"
        ),

        "INVALID_IMAGE_SIZE"

    );

});

Deno.test("07. Oversized input blocked", async () => {

    await expectRejection(

        () => processEvidenceImage(
            new Uint8Array(MAX_INPUT_BYTES + 1),
            "image/png"
        ),

        "INVALID_IMAGE_SIZE"

    );

});

Deno.test("08. Fake image blocked", async () => {

    await expectRejection(

        () => processEvidenceImage(

            new TextEncoder().encode(
                "This is not an image"
            ),

            "image/png"

        ),

        "UNSUPPORTED_IMAGE_FORMAT"

    );

});

Deno.test("09. MIME mismatch blocked", async () => {

    const source =
        syntheticImage(MagickFormat.Png);

    await expectRejection(

        () => processEvidenceImage(
            source,
            "image/jpeg"
        ),

        "IMAGE_TYPE_MISMATCH"

    );

});

Deno.test("10. Output metadata inspection", async () => {

    const source =
        syntheticImage(MagickFormat.Jpeg);

    const result = await processEvidenceImage(
        source,
        "image/jpeg"
    );

    const inspection =
        inspectWebP(result.bytes);

    assert(
        !inspection.hasMetadataOrAnimation,
        "Forbidden WebP chunks found"
    );

});

Deno.test("11. Output size limit", async () => {

    const source =
        syntheticImage(MagickFormat.Png);

    const result = await processEvidenceImage(
        source,
        "image/png"
    );

    assert(

        result.outputBytes <= 2097152,

        "Output exceeds storage limit"

    );

});
