
import io
import logging
import time
import warnings
from typing import Any, BinaryIO

import cloudinary.uploader
from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

# Importing this module configures the Cloudinary SDK.
from core import cloudinary_config  # noqa: F401
from core.logging_config import error_category

MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB

ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp"]
MAX_IMAGE_PIXELS = 25_000_000
SUPPORTED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}

CLOUDINARY_FOLDER = "educycle/listings"
logger = logging.getLogger(__name__)


def _prepare_image_contents(contents: bytes | BinaryIO) -> io.BytesIO:
    source = io.BytesIO(contents) if isinstance(contents, bytes) else contents
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            source.seek(0)
            with Image.open(source) as image:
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

            source.seek(0)
            with Image.open(source) as image:
                if image.width * image.height > MAX_IMAGE_PIXELS:
                    raise HTTPException(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        detail="Image dimensions exceed the 25-megapixel limit.",
                    )
                image.load()
                oriented_image = ImageOps.exif_transpose(image, in_place=True)
                assert oriented_image is None
                oriented_image = image

                if image_format == "JPEG" and oriented_image.mode not in {
                    "L",
                    "RGB",
                    "CMYK",
                }:
                    converted_image = oriented_image.convert("RGB")
                    oriented_image.close()
                    oriented_image = converted_image
                elif image_format == "WEBP":
                    has_transparency = (
                        "A" in oriented_image.getbands()
                        or "transparency" in oriented_image.info
                    )
                    converted_image = oriented_image.convert(
                        "RGBA" if has_transparency else "RGB"
                    )
                    oriented_image.close()
                    oriented_image = converted_image

                output = io.BytesIO()
                save_options: dict[str, Any] = {}
                if image_format == "JPEG":
                    save_options.update(quality=95, optimize=True)
                if "icc_profile" in oriented_image.info:
                    save_options["icc_profile"] = oriented_image.info["icc_profile"]
                if image_format == "PNG" and "transparency" in oriented_image.info:
                    save_options["transparency"] = oriented_image.info["transparency"]
                try:
                    oriented_image.save(output, format=image_format, **save_options)
                    output.seek(0)
                    return output
                except BaseException:
                    output.close()
                    raise
                finally:
                    if oriented_image is not image:
                        oriented_image.close()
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
    finally:
        if isinstance(contents, bytes):
            source.close()


async def upload_listing_image(file: UploadFile) -> dict[str, Any]:
    """Validate and upload one listing image to Cloudinary."""
    contents: bytes | BinaryIO
    if file.size is not None:
        if file.size == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The uploaded image is empty.",
            )
        if file.size > MAX_IMAGE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Each image must be 5 MB or smaller.",
            )
        await file.seek(0)
        contents = file.file
    else:
        # Fall back to a bounded read for UploadFiles without parser size metadata.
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

    processed: io.BytesIO | None = None
    try:
        processed = await run_in_threadpool(_prepare_image_contents, contents)
        del contents
        if processed.getbuffer().nbytes > MAX_IMAGE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Each image must be 5 MB or smaller after image processing.",
            )

        started = time.perf_counter()
        try:
            result = await run_in_threadpool(
                cloudinary.uploader.upload,
                processed,
                folder=CLOUDINARY_FOLDER,
                resource_type="image",
                allowed_formats=ALLOWED_FORMATS,
                unique_filename=True,
                use_filename=False,
            )
        except Exception as exc:
            logger.error(
                "cloudinary_operation_failed",
                extra={
                    "event": "cloudinary_operation",
                    "operation": "upload",
                    "outcome": "failure",
                    "duration_ms": round((time.perf_counter() - started) * 1000, 3),
                    "error_category": error_category(exc),
                },
            )
            raise
        logger.info(
            "cloudinary_operation_succeeded",
            extra={
                "event": "cloudinary_operation",
                "operation": "upload",
                "outcome": "success",
                "duration_ms": round((time.perf_counter() - started) * 1000, 3),
            },
        )

    except Exception as exc:
        if isinstance(exc, HTTPException):
            raise
        # Keep credentials and provider internals out of the response.
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Image upload to Cloudinary failed.",
        ) from exc
    finally:
        if processed is not None:
            processed.close()

    return {
        "image_url": result["secure_url"],
        "storage_key": result["public_id"],
        "format": result.get("format"),
        "bytes": result.get("bytes"),
    }
