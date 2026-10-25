
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { listingKeys } from '../api/listingKeys'
import { apiFetch } from '../../../lib/api'
import Skeleton from '../../../components/common/Skeleton'
import './CreateListingPage.css'

type Category = {
  id: string
  name: string
  slug: string
  parent_id: string | null
  is_active: boolean
  created_at: string
}

type CreateListingPageProps = {
  embedded?: boolean
}

export default function CreateListingPage({
  embedded = false,
}: CreateListingPageProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [categories, setCategories] = useState<Category[]>([])
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [categoryError, setCategoryError] = useState('')

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [listingType, setListingType] = useState<'sale' | 'free'>('sale')
  const [condition, setCondition] = useState<
    'new' | 'like_new' | 'good' | 'fair'
  >('good')
  const [categoryId, setCategoryId] = useState('')
  const [images, setImages] = useState<(File | null)[]>([
    null,
    null,
    null,
  ])
  const [imagePreviews, setImagePreviews] = useState<(string | null)[]>([
    null,
    null,
    null,
  ])
  const previewsRef = useRef(imagePreviews)

  useEffect(() => {
    previewsRef.current = imagePreviews
  }, [imagePreviews])

  const [imageError, setImageError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    return () => {
      previewsRef.current.forEach((url) => {
        if (url) URL.revokeObjectURL(url)
      })
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    async function fetchCategories() {
      setLoadingCategories(true)
      setCategoryError('')

      try {
        const response = await apiFetch('/categories/', {
          method: 'GET',
          credentials: 'include',
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`Unable to load categories (${response.status}).`)
        }

        const data: Category[] = await response.json()
        setCategories(data)
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          return
        }

        setCategoryError(
          error instanceof Error
            ? error.message
            : 'Unable to load categories.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoadingCategories(false)
        }
      }
    }

    void fetchCategories()

    return () => controller.abort()
  }, [])

  function handleImageChange(index: number, file: File | null) {
    setImageError('')

    if (!file) {
      setImagePreviews((previous) => {
        const next = [...previous]
        if (next[index]) URL.revokeObjectURL(next[index]!)
        next[index] = null
        return next
      })
      setImages((previous) =>
        previous.map((image, i) => (i === index ? null : image)),
      )
      return
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
    const maxSize = 5 * 1024 * 1024

    if (!allowedTypes.includes(file.type)) {
      setImageError('Choose a JPEG, PNG, or WebP image.')
      return
    }

    if (file.size === 0 || file.size > maxSize) {
      setImageError('Each image must be non-empty and no larger than 5 MB.')
      return
    }

    const objectUrl = URL.createObjectURL(file)
    setImagePreviews((previous) => {
      const next = [...previous]
      if (next[index]) URL.revokeObjectURL(next[index]!)
      next[index] = objectUrl
      return next
    })

    setImages((previous) =>
      previous.map((image, i) => (i === index ? file : image)),
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedDescription = description.trim()
    if (!trimmedDescription) {
      setSubmitError('Please add a description for your item.')
      return
    }

    const selectedImages = images.filter(
      (image): image is File => image !== null,
    )

    if (selectedImages.length < 1 || selectedImages.length > 3) {
      setImageError('Please select between 1 and 3 images.')
      return
    }

    setImageError('')
    setSubmitError('')
    setIsSubmitting(true)

    const formData = new FormData()
    formData.append('title', title.trim())
    formData.append('description', trimmedDescription)
    formData.append(
      'price',
      String(listingType === 'free' ? 0 : Number(price)),
    )
    formData.append('listing_type', listingType)
    formData.append('item_condition', condition)
    if (categoryId) formData.append('category_id', categoryId)
    selectedImages.forEach((image) => formData.append('images', image))

    try {
      const response = await apiFetch('/listings/', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      })

      if (!response.ok) {
        const result: unknown = await response.json().catch(() => null)
        let message = `Unable to create listing (${response.status}).`

        if (
          typeof result === 'object' &&
          result !== null &&
          'detail' in result
        ) {
          const detail = result.detail
          if (typeof detail === 'string') {
            message = detail
          } else if (Array.isArray(detail)) {
            message = detail
              .map((item) =>
                typeof item === 'object' &&
                item !== null &&
                'msg' in item
                  ? String(item.msg)
                  : String(item),
              )
              .join('. ')
          }
        }

        throw new Error(message)
      }

      await queryClient.invalidateQueries({ queryKey: listingKeys.all })
      navigate('/my-listings')
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Unable to create listing. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main
      className={`create-listing-page${embedded ? ' is-embedded' : ''}`}
    >
      {!embedded && (
        <header className="create-listing-header">
          <Link to="/marketplace" className="create-listing-back">
            <span aria-hidden="true">←</span>
            Back to Marketplace
          </Link>

          <span className="create-listing-brand">EduCycle</span>
        </header>
      )}

      <section className="create-listing-container">
        <div className="create-listing-intro">
          <p className="create-listing-eyebrow">SELL · SHARE · RECYCLE</p>
          <h1>List a new item</h1>
          <p>
            Give your unused books, gadgets, and student essentials a new home.
          </p>
        </div>

        <form className="create-listing-form" onSubmit={handleSubmit}>
          <div className="create-listing-section-heading">
            <h2>Item details</h2>
            <p>Fields marked with * are required.</p>
          </div>

          <div className="create-listing-field">
            <label htmlFor="listing-title">Item title *</label>
            <input
              id="listing-title"
              name="title"
              type="text"
              placeholder="e.g. Engineering Mathematics textbook"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              minLength={3}
              maxLength={150}
              required
            />
          </div>

          <div className="create-listing-field">
            <label htmlFor="listing-description">Description *</label>
            <textarea
              id="listing-description"
              name="description"
              placeholder="Describe the item's condition, features, and anything a buyer should know."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={5}
              maxLength={2000}
              required
            />
          </div>

          <div className="create-listing-field">
            <label htmlFor="listing-category">Category *</label>
            {loadingCategories ? (
              <Skeleton variant="rounded" width="100%" height={44} borderRadius={6} />
            ) : (
              <select
                id="listing-category"
                name="category_id"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                required
                disabled={categories.length === 0}
              >
                <option value="">Select a category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            )}

            {categoryError && (
              <p className="create-listing-error" role="alert">
                {categoryError}
              </p>
            )}

            {!loadingCategories &&
              !categoryError &&
              categories.length === 0 && (
                <p className="create-listing-hint">
                  No active categories are available yet.
                </p>
              )}
          </div>

          <div className="create-listing-two-column">
            <div className="create-listing-field">
              <label htmlFor="listing-condition">Item condition *</label>
              <select
                id="listing-condition"
                name="item_condition"
                value={condition}
                onChange={(event) =>
                  setCondition(
                    event.target.value as
                      | 'new'
                      | 'like_new'
                      | 'good'
                      | 'fair',
                  )
                }
              >
                <option value="new">New</option>
                <option value="like_new">Like new</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
              </select>
            </div>

            <div className="create-listing-field">
              <label htmlFor="listing-type">Listing type *</label>
              <select
                id="listing-type"
                name="listing_type"
                value={listingType}
                onChange={(event) => {
                  const nextType = event.target.value as 'sale' | 'free'
                  setListingType(nextType)

                  if (nextType === 'free') {
                    setPrice('0')
                  } else if (price === '0') {
                    setPrice('')
                  }
                }}
              >
                <option value="sale">For sale</option>
                <option value="free">Free</option>
              </select>
            </div>
          </div>

          <div className="create-listing-field">
            <label htmlFor="listing-price">
              Price (₹) {listingType === 'sale' ? '*' : ''}
            </label>
            <input
              id="listing-price"
              name="price"
              type="number"
              min="0"
              step="0.01"
              placeholder="Enter price in rupees"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              disabled={listingType === 'free'}
              required={listingType === 'sale'}
            />
            {listingType === 'free' && (
              <p className="create-listing-hint">
                This item will be listed for free.
              </p>
            )}
          </div>

          <div className="create-listing-photo-section">
            <div className="create-listing-photo-heading">
              <div>
                <h2>Item photos</h2>
                <p>Add 1–3 clear images of your item.</p>
              </div>
              <span>{images.filter(Boolean).length}/3 selected</span>
            </div>

            <div className="create-listing-photo-grid">
              {[0, 1, 2].map((index) => (
                <div className="create-listing-photo-slot" key={index}>
                  <input
                    id={`listing-image-${index}`}
                    className="create-listing-file-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      handleImageChange(
                        index,
                        event.target.files?.[0] ?? null,
                      )

                      event.target.value = ''
                    }}
                  />

                  {imagePreviews[index] ? (
                    <div className="create-listing-photo-preview">
                      <img
                        src={imagePreviews[index]!}
                        alt={`Preview of item photo ${index + 1}`}
                      />

                      <button
                        type="button"
                        className="create-listing-photo-remove"
                        onClick={() => handleImageChange(index, null)}
                        aria-label={`Remove photo ${index + 1}`}
                      >
                        ×
                      </button>

                      <span className="create-listing-photo-number">
                        Photo {index + 1}
                      </span>
                    </div>
                  ) : (
                    <label
                      htmlFor={`listing-image-${index}`}
                      className="create-listing-photo-placeholder"
                    >
                      <span className="create-listing-photo-plus">+</span>
                      <strong>
                        {index === 0 ? 'Main photo' : `Photo ${index + 1}`}
                      </strong>
                      <span>Choose image</span>
                    </label>
                  )}
                </div>
              ))}
            </div>

            <p className="create-listing-photo-hint">
              JPEG, PNG or WebP · Maximum 5 MB per image.
            </p>

            {imageError && (
              <p className="create-listing-error" role="alert">
                {imageError}
              </p>
            )}
          </div>

          {submitError && (
            <p className="create-listing-error" role="alert">
              {submitError}
            </p>
          )}

          <div className="create-listing-actions">
            <Link to="/marketplace" className="create-listing-cancel">
              Cancel
            </Link>
            <button
              type="submit"
              className={`create-listing-submit ${
                isSubmitting ? 'is-uploading' : ''
              }`}
              disabled={
                isSubmitting || loadingCategories || categories.length === 0
              }
            >
              {isSubmitting ? (
                <>
                  <span className="create-listing-spinner" aria-hidden="true" />
                  Uploading your listing...
                </>
              ) : (
                <>
                  Create listing
                  <span aria-hidden="true">→</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {isSubmitting && (
        <div
          className="create-listing-loading-overlay"
          role="status"
          aria-live="polite"
          aria-label="Creating your listing"
        >
          <div className="create-listing-loading-content">
            <div className="create-listing-loading-spinner" />

            <h2>Creating your listing</h2>

            <p>
              Uploading your photos and saving your item.
              Please don't close this page.
            </p>

            <span className="create-listing-loading-caption">
              This may take a few moments...
            </span>
          </div>
        </div>
      )}
    </main>
  )
}
