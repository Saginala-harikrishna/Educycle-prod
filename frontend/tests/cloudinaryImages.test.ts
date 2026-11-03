import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer, type ViteDevServer } from 'vite'
import {
  cloudinaryImageUrl,
  imageLoadingAttributes,
  responsiveCloudinarySources,
} from '../src/lib/cloudinaryImages.ts'

const originalUrl =
  'https://res.cloudinary.com/demo-cloud/image/upload/v1234567890/items/book.webp'

let viteServer: ViteDevServer
let MarketplaceContent: React.ComponentType<Record<string, unknown>>
let ProductImageGallery: React.ComponentType<Record<string, unknown>>

before(async () => {
  viteServer = await createServer({
    configFile: 'vite.config.ts',
    server: { middlewareMode: true },
    appType: 'custom',
  })
  const marketplaceModule = await viteServer.ssrLoadModule(
    '/src/features/marketplace/components/MarketplaceContent.tsx',
  )
  const galleryModule = await viteServer.ssrLoadModule(
    '/src/features/marketplace/components/ProductImageGallery.tsx',
  )
  MarketplaceContent = marketplaceModule.default
  ProductImageGallery = galleryModule.default
})

after(async () => {
  await viteServer.close()
})

test('builds a validated Cloudinary transformation with automatic format and quality', () => {
  const transformed = cloudinaryImageUrl(originalUrl, 800)

  assert.equal(
    transformed,
    'https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto,c_limit,w_800/v1234567890/items/book.webp',
  )
})

test('preserves existing transformations and URL query parameters', () => {
  const transformed = cloudinaryImageUrl(
    'https://res.cloudinary.com/demo-cloud/image/upload/c_fill,w_1000/v123/items/a%20book.png?download=1&token=a%2Bb',
    400,
  )

  assert.equal(
    transformed,
    'https://res.cloudinary.com/demo-cloud/image/upload/c_fill,w_1000/f_auto,q_auto,c_limit,w_400/v123/items/a%20book.png?download=1&token=a%2Bb',
  )
})

test('creates responsive source variants for the requested widths', () => {
  const sources = responsiveCloudinarySources(originalUrl, [400, 800, 1200])

  assert.equal(sources.src.endsWith('f_auto,q_auto,c_limit,w_1200/v1234567890/items/book.webp'), true)
  assert.deepEqual(
    sources.srcSet?.match(/\b\d+w/g),
    ['400w', '800w', '1200w'],
  )
  assert.equal(sources.srcSet?.match(/f_auto/g)?.length, 3)
  assert.equal(sources.srcSet?.match(/q_auto/g)?.length, 3)
})

test('falls back unchanged for non-Cloudinary, malformed, and unsupported URLs', () => {
  for (const url of [
    'https://images.example.com/book.png',
    'not a URL',
    'http://res.cloudinary.com/demo/image/upload/v1/book.jpg',
    'https://res.cloudinary.com.evil.example/demo/image/upload/v1/book.jpg',
    'https://res.cloudinary.com/demo/video/upload/v1/book.jpg',
    'https://res.cloudinary.com/demo/image/upload/v1',
  ]) {
    assert.equal(cloudinaryImageUrl(url, 800), null)
    assert.deepEqual(responsiveCloudinarySources(url), { src: url })
  }
})

test('rejects invalid widths and safely falls back when a source set has no valid widths', () => {
  assert.equal(cloudinaryImageUrl(originalUrl, 0), null)
  assert.equal(cloudinaryImageUrl(originalUrl, 2401), null)
  assert.equal(cloudinaryImageUrl(originalUrl, 800.5), null)
  assert.deepEqual(responsiveCloudinarySources(originalUrl, []), {
    src: originalUrl,
  })
})

test('only priority images are eager and receive high fetch priority', () => {
  assert.deepEqual(imageLoadingAttributes(true), {
    loading: 'eager',
    decoding: 'async',
    fetchPriority: 'high',
  })
  assert.deepEqual(imageLoadingAttributes(false), {
    loading: 'lazy',
    decoding: 'async',
  })
})

test('marketplace renders first card as priority and later cards lazily', () => {
  const listings = [
    { id: 'one', title: 'First item', category: 'Books', price: 10, condition: 'Good', location: 'Campus', image: originalUrl },
    { id: 'two', title: 'Second item', category: 'Books', price: 20, condition: 'Good', location: 'Campus', image: originalUrl },
  ]
  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(MarketplaceContent, {
        listings,
        loading: false,
        error: '',
        onRetry: () => undefined,
        sort: 'newest',
        favorites: [],
        mobileFiltersOpen: false,
        activeFilterCount: 0,
        onSortChange: () => undefined,
        onToggleMobileFilters: () => undefined,
        onToggleFavorite: () => undefined,
        onClearFilters: () => undefined,
      }),
    ),
  )

  assert.match(markup, /loading="eager" decoding="async" fetchPriority="high"/)
  assert.match(markup, /loading="lazy" decoding="async"/)
  assert.match(markup, /srcSet="[^"]+400w, [^"]+800w"/)
  assert.match(markup, /sizes="\(max-width: 380px\)/)
})

test('gallery renders only its first image as eager/high priority and keeps fallback', () => {
  const images = [
    { id: 'one', image_url: originalUrl, sort_order: 1, created_at: '2026-01-01' },
    { id: 'two', image_url: originalUrl, sort_order: 2, created_at: '2026-01-01' },
  ]
  const markup = renderToStaticMarkup(
    React.createElement(ProductImageGallery, { title: 'Book', images }),
  )
  const emptyMarkup = renderToStaticMarkup(
    React.createElement(ProductImageGallery, { title: 'Book', images: [] }),
  )

  assert.match(markup, /loading="eager" decoding="async" fetchPriority="high"/)
  assert.match(markup, /loading="lazy" decoding="async"/)
  assert.match(markup, /srcSet="[^"]+400w, [^"]+800w, [^"]+1200w"/)
  assert.match(markup, /sizes="\(max-width: 720px\)/)
  assert.match(emptyMarkup, /No image available/)
})

test('marketplace keeps an empty-image fallback without requesting an image', () => {
  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(MarketplaceContent, {
        listings: [
          { id: 'empty', title: 'No photo', category: 'Books', price: 0, condition: 'Good', location: 'Campus', image: '' },
        ],
        loading: false,
        error: '',
        onRetry: () => undefined,
        sort: 'newest',
        favorites: [],
        mobileFiltersOpen: false,
        activeFilterCount: 0,
        onSortChange: () => undefined,
        onToggleMobileFilters: () => undefined,
        onToggleFavorite: () => undefined,
        onClearFilters: () => undefined,
      }),
    ),
  )

  assert.doesNotMatch(markup, /<img\b/)
})

test('marketplace leaves non-Cloudinary image URLs unchanged', () => {
  const fallbackUrl = 'https://images.example.com/listing.png?size=original'
  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(MarketplaceContent, {
        listings: [
          { id: 'fallback', title: 'External image', category: 'Books', price: 0, condition: 'Good', location: 'Campus', image: fallbackUrl },
        ],
        loading: false,
        error: '',
        onRetry: () => undefined,
        sort: 'newest',
        favorites: [],
        mobileFiltersOpen: false,
        activeFilterCount: 0,
        onSortChange: () => undefined,
        onToggleMobileFilters: () => undefined,
        onToggleFavorite: () => undefined,
        onClearFilters: () => undefined,
      }),
    ),
  )

  assert.match(markup, /src="https:\/\/images\.example\.com\/listing\.png\?size=original"/)
  assert.doesNotMatch(markup, /srcSet=/)
})