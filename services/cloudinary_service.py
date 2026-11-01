
import io
import warnings
from typing import Any

import cloudinary.uploader
from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

# Importing this module configures the Cloudinary SDK.
from core import cloudinary_config  # noqa: F401

MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB

ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp"]
MAX_IMAGE_PIXELS = 25_000_000
SUPPORTED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}

CLOUDINARY_FOLDER = "educycle/listings"


def _prepare_image_contents(contents: bytes) -> bytes:
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(contents)) as image:
                image_format = image.format
                if image_format not in SUPPORTED_IMAGE_FORMATS:
                    raise HTTPException(
                        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                        detail="Only JPEG, PNG, and WebP images are allowed.",
                    )
                if image.width * image.height > MAX_IMAGE_PIXELS:
                    raise HTTPException(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        detail="Image dimensions exceed the 25-megapixel limit.",
                    )
                image.verify()

            with Image.open(io.BytesIO(contents)) as image:
                if image.width * image.height > MAX_IMAGE_PIXELS:
                    raise HTTPException(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        detail="Image dimensions exceed the 25-megapixel limit.",
                    )
                image.load()
                oriented_image = ImageOps.exif_transpose(image)

                if image_format == "JPEG" and oriented_image.mode not in {
                    "L",
                    "RGB",
                    "CMYK",
                }:
                    oriented_image = oriented_image.convert("RGB")
                elif image_format == "WEBP":
                    has_transparency = (
                        "A" in oriented_image.getbands()
                        or "transparency" in oriented_image.info
                    )
                    oriented_image = oriented_image.convert(
                        "RGBA" if has_transparency else "RGB"
                    )

                output = io.BytesIO()
                save_options: dict[str, Any] = {}
                if image_format == "JPEG":
                    save_options.update(quality=95, optimize=True)
                if "icc_profile" in oriented_image.info:
                    save_options["icc_profile"] = oriented_image.info["icc_profile"]
                if image_format == "PNG" and "transparency" in oriented_image.info:
                    save_options["transparency"] = oriented_image.info["transparency"]
                oriented_image.save(output, format=image_format, **save_options)
                return output.getvalue()
    except HTTPException:
        raise
    except (Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Image dimensions exceed the safe processing limit.",
        ) from None
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is not a valid supported image.",
        ) from None


async def upload_listing_image(file: UploadFile) -> dict[str, Any]:
    """Validate and upload one listing image to Cloudinary."""
    # Read at most 5 MB + 1 byte to detect oversized files.
    contents = await file.read(MAX_IMAGE_SIZE + 1)

    if not contents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded image is empty.",
        )

    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Each image must be 5 MB or smaller.",
        )

    contents = await run_in_threadpool(_prepare_image_contents, contents)
    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Each image must be 5 MB or smaller after image processing.",
        )

    try:
        result = await run_in_threadpool(
            cloudinary.uploader.upload,
            io.BytesIO(contents),
            folder=CLOUDINARY_FOLDER,
            resource_type="image",
            allowed_formats=ALLOWED_FORMATS,
            unique_filename=True,
            use_filename=False,
        )

    except Exception as exc:
        # Keep credentials and provider internals out of the response.
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Image upload to Cloudinary failed.",
        ) from exc

    return {
        "image_url": result["secure_url"],
        "storage_key": result["public_id"],
        "format": result.get("format"),
        "bytes": result.get("bytes"),
    }
