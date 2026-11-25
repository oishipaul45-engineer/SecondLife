from io import BytesIO
from uuid import uuid4
import warnings

from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_IMAGES = 4

MAX_FILE_SIZE = 8 * 1024 * 1024

MAX_PIXELS = 25_000_000

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}

Image.MAX_IMAGE_PIXELS = MAX_PIXELS


def process_image(raw: bytes):

    if not raw:
        raise HTTPException(
            status_code=400,
            detail="An uploaded photograph is empty."
        )

    if len(raw) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Each photograph must be smaller than 8 MB."
        )

    try:
        with warnings.catch_warnings():
            warnings.simplefilter(
                "error",
                Image.DecompressionBombWarning
            )

            with Image.open(BytesIO(raw)) as original:

                if original.format not in ALLOWED_FORMATS:
                    raise HTTPException(
                        status_code=400,
                        detail="Only JPEG, PNG and WebP photographs are supported."
                    )

                if original.width * original.height > MAX_PIXELS:
                    raise HTTPException(
                        status_code=400,
                        detail="This photograph has too many pixels."
                    )

                original.load()

                image = ImageOps.exif_transpose(original)

                image.thumbnail(
                    (1400, 1400),
                    Image.Resampling.LANCZOS
                )

                if image.mode in ("RGBA", "LA") or "transparency" in image.info:
                    rgba = image.convert("RGBA")

                    background = Image.new(
                        "RGB",
                        rgba.size,
                        (244, 237, 218)
                    )

                    background.paste(
                        rgba,
                        mask=rgba.getchannel("A")
                    )

                    image = background

                else:
                    image = image.convert("RGB")

                # Copy pixels into a fresh image without source metadata.
                clean = Image.new("RGB", image.size)
                clean.paste(image)

                output = BytesIO()

                clean.save(
                    output,
                    format="WEBP",
                    quality=82,
                    method=4
                )

                return uuid4().hex, output.getvalue()

    except HTTPException:
        raise

    except (
        UnidentifiedImageError,
        OSError,
        ValueError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid or unsupported photograph."
        )
