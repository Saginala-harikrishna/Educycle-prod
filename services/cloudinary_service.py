
import io
import warnings
from typing import Any

import cloudinary.uploader
from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

# Importing this module configures the Cloudinary SDK.
from core import cloudinary_config  # noqa: F401

MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
}

ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp"]
MAX_IMAGE_PIXELS = 25_000_000
FORMAT_CONTENT_TYPES = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}

CLOUDINARY_FOLDER = "educycle/listings"


def _validate_image_contents(contents: bytes, content_type: str | None) -> None:
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only JPEG, PNG, and WebP images are allowed.",
        )

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(contents)) as image:
                detected_content_type = FORMAT_CONTENT_TYPES.get(image.format)
                if detected_content_type is None:
                    raise HTTPException(
                        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                        detail="Only JPEG, PNG, and WebP images are allowed.",
                    )
                if detected_content_type != content_type:
                    raise HTTPException(
                        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                        detail="Image content does not match its declared type.",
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

    await run_in_threadpool(
        _validate_image_contents,
        contents,
        file.content_type,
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
