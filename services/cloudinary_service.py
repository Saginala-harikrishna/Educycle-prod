
import io
from typing import Any

import cloudinary.uploader
from fastapi import HTTPException, UploadFile, status
from starlette.concurrency import run_in_threadpool

# Importing this module configures the Cloudinary SDK.
from core import cloudinary_config  


MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
}

ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp"]

CLOUDINARY_FOLDER = "educycle/listings"


async def upload_listing_image(file: UploadFile) -> dict[str, Any]:
    """Validate and upload one listing image to Cloudinary."""

    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only JPEG, PNG, and WebP images are allowed.",
        )

    # Read at most 5 MB + 1 byte to detect oversized files.
    contents = await file.read(MAX_IMAGE_SIZE + 1)

    if not contents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded image is empty.",
        )

    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Each image must be 5 MB or smaller.",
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
