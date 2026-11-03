export type ResponsiveImageSources = {
  src: string
  srcSet?: string
}

export type ImageLoadingAttributes = {
  loading: 'eager' | 'lazy'
  decoding: 'async'
  fetchPriority?: 'high'
}

const CLOUDINARY_HOST = 'res.cloudinary.com'
const TRANSFORMATION = 'f_auto,q_auto,c_limit'
const DEFAULT_WIDTHS = [400, 800, 1200]

function parseCloudinaryUploadUrl(imageUrl: string): URL | null {
  try {
    const url = new URL(imageUrl)
    const segments = url.pathname.split('/').filter(Boolean)

    if (
      url.protocol !== 'https:' ||
      url.hostname !== CLOUDINARY_HOST ||
      url.username !== '' ||
      url.password !== '' ||
      url.port !== '' ||
      segments.length < 4 ||
      !/^[A-Za-z0-9_-]+$/.test(segments[0] ?? '') ||
      segments[1] !== 'image' ||
      segments[2] !== 'upload'
    ) {
      return null
    }

    const versionIndex = segments.findIndex((segment, index) =>
      index >= 3 && /^v\d+$/.test(segment),
    )
    if (versionIndex !== -1 && versionIndex === segments.length - 1) {
      return null
    }

    return url
  } catch {
    return null
  }
}

export function cloudinaryImageUrl(
  imageUrl: string,
  width: number,
): string | null {
  if (!Number.isSafeInteger(width) || width < 1 || width > 2400) return null

  const url = parseCloudinaryUploadUrl(imageUrl)
  if (!url) return null

  const segments = url.pathname.split('/').filter(Boolean)
  const versionIndex = segments.findIndex((segment, index) =>
    index >= 3 && /^v\d+$/.test(segment),
  )
  const insertAt = versionIndex === -1 ? 3 : versionIndex
  segments.splice(insertAt, 0, `${TRANSFORMATION},w_${width}`)
  url.pathname = `/${segments.join('/')}`
  return url.toString()
}

export function responsiveCloudinarySources(
  imageUrl: string,
  widths: readonly number[] = DEFAULT_WIDTHS,
): ResponsiveImageSources {
  const validWidths = [...new Set(widths)]
    .filter((width) => Number.isSafeInteger(width) && width > 0 && width <= 2400)
    .sort((first, second) => first - second)

  if (validWidths.length === 0) return { src: imageUrl }

  const variants = validWidths.map((width) => ({
    width,
    url: cloudinaryImageUrl(imageUrl, width),
  }))

  if (variants.some((variant) => variant.url === null)) {
    return { src: imageUrl }
  }

  const supportedVariants = variants as { width: number; url: string }[]
  const fallback = supportedVariants[supportedVariants.length - 1]
  if (!fallback) return { src: imageUrl }

  return {
    src: fallback.url,
    srcSet: supportedVariants
      .map(({ url, width }) => `${url} ${width}w`)
      .join(', '),
  }
}

export function imageLoadingAttributes(
  isPriority: boolean,
): ImageLoadingAttributes {
  return isPriority
    ? { loading: 'eager', decoding: 'async', fetchPriority: 'high' }
    : { loading: 'lazy', decoding: 'async' }
}