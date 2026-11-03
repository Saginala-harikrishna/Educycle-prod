import { useState, useRef, type TouchEvent } from 'react'
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew'
import ArrowForwardIosIcon from '@mui/icons-material/ArrowForwardIos'
import {
  imageLoadingAttributes,
  responsiveCloudinarySources,
} from '../../../lib/cloudinaryImages'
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
  const touchStartX = useRef<number | null>(null)
  const touchEndX = useRef<number | null>(null)

  function showImage(index: number) {
    if (images.length === 0) return
    setActiveIndex((index + images.length) % images.length)
  }

  function handleTouchStart(e: TouchEvent) {
    touchStartX.current = e.targetTouches[0].clientX
    touchEndX.current = null
  }

  function handleTouchMove(e: TouchEvent) {
    touchEndX.current = e.targetTouches[0].clientX
  }

  function handleTouchEnd() {
    if (touchStartX.current === null || touchEndX.current === null) return
    const diff = touchStartX.current - touchEndX.current
    if (diff > 45) {
      // Swiped left -> next
      showImage(activeIndex + 1)
    } else if (diff < -45) {
      // Swiped right -> prev
      showImage(activeIndex - 1)
    }
    touchStartX.current = null
    touchEndX.current = null
  }

  return (
    <section className="product-gallery" aria-label="Product images">
      <div
        className="product-gallery-viewport"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {images.length > 0 ? (
          <div
            className="product-gallery-track"
            style={{
              width: `${images.length * 100}%`,
              transform: `translateX(-${activeIndex * (100 / images.length)}%)`,
            }}
            aria-live="polite"
          >
            {images.map((image, index) => {
              const imageSources = responsiveCloudinarySources(
                image.image_url,
                [400, 800, 1200],
              )
              const imageLoading = imageLoadingAttributes(index === 0)

              return (
                <div
                  className="product-gallery-slide"
                  key={image.id}
                  style={{ flexBasis: `${100 / images.length}%` }}
                >
                  <img
                    {...imageSources}
                    sizes="(max-width: 720px) calc(100vw - 32px), (max-width: 1000px) 55vw, (max-width: 1600px) 60vw, 900px"
                    alt={`${title}, image ${index + 1} of ${images.length}`}
                    width={1200}
                    height={900}
                    {...imageLoading}
                    onError={(event) => {
                      event.currentTarget.style.visibility = 'hidden'
                    }}
                  />
                </div>
              )
            })}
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