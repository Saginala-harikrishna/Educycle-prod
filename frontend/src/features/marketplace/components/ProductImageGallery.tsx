import { useState } from 'react'
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew'
import ArrowForwardIosIcon from '@mui/icons-material/ArrowForwardIos'
import type { ListingImage } from '../types/listingDetail'

type ProductImageGalleryProps = {
  title: string
  images: ListingImage[]
}

export default function ProductImageGallery({
  title,
  images,
}: ProductImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0)

  function showImage(index: number) {
    if (images.length === 0) return
    setActiveIndex((index + images.length) % images.length)
  }

  return (
    <section className="product-gallery" aria-label="Product images">
      <div className="product-gallery-viewport">
        {images.length > 0 ? (
          <div
            className="product-gallery-track"
            style={{
              width: `${images.length * 100}%`,
              transform: `translateX(-${activeIndex * (100 / images.length)}%)`,
            }}
            aria-live="polite"
          >
            {images.map((image, index) => (
              <div
                className="product-gallery-slide"
                key={image.id}
                style={{ flexBasis: `${100 / images.length}%` }}
              >
                <img
                  src={image.image_url}
                  alt={`${title}, image ${index + 1} of ${images.length}`}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  onError={(event) => {
                    event.currentTarget.style.visibility = 'hidden'
                  }}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="product-image-placeholder">No image available</div>
        )}
      </div>

      <div className="product-gallery-controls" aria-label="Image navigation">
        <button
          type="button"
          className="product-gallery-arrow"
          onClick={() => showImage(activeIndex - 1)}
          disabled={images.length < 2}
          aria-label="Previous image"
        >
          <ArrowBackIosNewIcon fontSize="small" />
        </button>

        <div className="product-gallery-dots" aria-label="Choose image">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              className={
                index === activeIndex
                  ? 'product-gallery-dot is-active'
                  : 'product-gallery-dot'
              }
              onClick={() => showImage(index)}
              aria-label={`Show image ${index + 1} of ${images.length}`}
              aria-pressed={index === activeIndex}
            />
          ))}
        </div>

        <button
          type="button"
          className="product-gallery-arrow"
          onClick={() => showImage(activeIndex + 1)}
          disabled={images.length < 2}
          aria-label="Next image"
        >
          <ArrowForwardIosIcon fontSize="small" />
        </button>
      </div>
    </section>
  )
}