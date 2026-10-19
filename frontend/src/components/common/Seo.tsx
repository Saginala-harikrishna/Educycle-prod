import { useEffect } from 'react'

export interface SeoProps {
  title?: string
  description?: string
  keywords?: string
  canonical?: string
  ogImage?: string
  ogType?: 'website' | 'article' | 'product'
  noIndex?: boolean
  structuredData?: Record<string, unknown> | Array<Record<string, unknown>>
}

const DEFAULT_TITLE =
  'EduCycle | Campus Marketplace for Textbooks, Electronics & Student Essentials'
const DEFAULT_DESCRIPTION =
  'Buy, sell, and reuse academic essentials within your college community. Find textbooks, electronics, lab equipment, and study tools on EduCycle.'
const SITE_URL = 'https://educycle.tech'
const DEFAULT_OG_IMAGE = `${SITE_URL}/favicon.svg`

function setMetaTag(
  selector: string,
  attributeName: 'name' | 'property',
  attributeValue: string,
  content: string
) {
  let element = document.querySelector<HTMLMetaElement>(selector)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attributeName, attributeValue)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function setCanonicalTag(url: string) {
  let element = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', 'canonical')
    document.head.appendChild(element)
  }
  element.setAttribute('href', url)
}

export default function Seo({
  title,
  description,
  keywords,
  canonical,
  ogImage,
  ogType = 'website',
  noIndex = false,
  structuredData,
}: SeoProps) {
  useEffect(() => {
    // 1. Page Title
    const formattedTitle = title
      ? title.includes('EduCycle')
        ? title
        : `${title} | EduCycle`
      : DEFAULT_TITLE
    document.title = formattedTitle

    // 2. Meta Description & Keywords
    const metaDesc = description || DEFAULT_DESCRIPTION
    setMetaTag('meta[name="description"]', 'name', 'description', metaDesc)
    setMetaTag('meta[name="title"]', 'name', 'title', formattedTitle)

    if (keywords) {
      setMetaTag('meta[name="keywords"]', 'name', 'keywords', keywords)
    }

    // 3. Robots
    const robotsContent = noIndex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    setMetaTag('meta[name="robots"]', 'name', 'robots', robotsContent)

    // 4. Canonical URL
    const canonicalUrl = canonical
      ? canonical.startsWith('http')
        ? canonical
        : `${SITE_URL}${canonical.startsWith('/') ? '' : '/'}${canonical}`
      : `${SITE_URL}${window.location.pathname}`
    setCanonicalTag(canonicalUrl)

    // 5. Open Graph tags
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', formattedTitle)
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', metaDesc)
    setMetaTag('meta[property="og:type"]', 'property', 'og:type', ogType)
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl)
    setMetaTag(
      'meta[property="og:image"]',
      'property',
      'og:image',
      ogImage || DEFAULT_OG_IMAGE
    )

    // 6. Twitter tags
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', formattedTitle)
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', metaDesc)
    setMetaTag(
      'meta[name="twitter:image"]',
      'name',
      'twitter:image',
      ogImage || DEFAULT_OG_IMAGE
    )

    // 7. Dynamic JSON-LD Structured Data
    const scriptId = 'dynamic-seo-ldjson'
    const existingScript = document.getElementById(scriptId)
    if (existingScript) {
      existingScript.remove()
    }

    if (structuredData) {
      const script = document.createElement('script')
      script.id = scriptId
      script.type = 'application/ld+json'
      script.text = JSON.stringify(structuredData)
      document.head.appendChild(script)
    }

    return () => {
      // Clean up dynamic structured data script on unmount
      const script = document.getElementById(scriptId)
      if (script) {
        script.remove()
      }
    }
  }, [
    title,
    description,
    keywords,
    canonical,
    ogImage,
    ogType,
    noIndex,
    structuredData,
  ])

  return null
}
