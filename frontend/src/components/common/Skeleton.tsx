import type { CSSProperties, ReactNode } from 'react'

export type SkeletonVariant =
  | 'text'
  | 'rectangular'
  | 'rect'
  | 'circular'
  | 'circle'
  | 'rounded'

export type SkeletonAnimation = 'wave' | 'pulse' | false

export type SkeletonProps = {
  /** Visual shape: text, rectangular (sharp corners), rounded, or circular */
  variant?: SkeletonVariant
  /** Animation type: 'wave' (default shimmer), 'pulse' (opacity fading), or false */
  animation?: SkeletonAnimation
  /** Width in pixels (number) or CSS string (e.g. '100%', '80px') */
  width?: string | number
  /** Height in pixels (number) or CSS string (e.g. '100%', '1.5em') */
  height?: string | number
  /** Custom border radius override */
  borderRadius?: string | number
  /** Additional CSS class names */
  className?: string
  /** Additional inline styles */
  style?: CSSProperties
  /** Wrap children and conditionally show skeleton while loading is true */
  loading?: boolean
  /** Wrapped content: rendered when loading is false */
  children?: ReactNode
}

/**
 * Material-UI inspired Skeleton placeholder component.
 * Displays a placeholder preview of your content before the data has finished loading.
 * Reference: https://mui.com/material-ui/react-skeleton/
 */
export default function Skeleton({
  variant = 'rect',
  animation = 'wave',
  width,
  height,
  borderRadius,
  className = '',
  style,
  loading,
  children,
}: SkeletonProps) {
  // If loading is explicitly false, render children
  if (loading === false && children !== undefined) {
    return <>{children}</>
  }

  // Determine variant class
  let variantClass = 'skeleton-rounded'
  if (variant === 'text') {
    variantClass = 'skeleton-text'
  } else if (variant === 'circular' || variant === 'circle') {
    variantClass = 'skeleton-circular'
  } else if (variant === 'rectangular' || variant === 'rect') {
    variantClass = 'skeleton-rect'
  } else if (variant === 'rounded') {
    variantClass = 'skeleton-rounded'
  }

  // Determine animation class
  const animationClass =
    animation === false
      ? 'skeleton-animation-none'
      : animation === 'pulse'
        ? 'skeleton-pulse'
        : 'skeleton-wave'

  const inlineStyle: CSSProperties = {
    width: width !== undefined ? (typeof width === 'number' ? `${width}px` : width) : undefined,
    height:
      height !== undefined ? (typeof height === 'number' ? `${height}px` : height) : undefined,
    borderRadius:
      borderRadius !== undefined
        ? typeof borderRadius === 'number'
          ? `${borderRadius}px`
          : borderRadius
        : undefined,
    ...style,
  }

  const skeletonElement = (
    <span
      className={`skeleton ${variantClass} ${animationClass}${className ? ` ${className}` : ''}`}
      style={inlineStyle}
      aria-hidden="true"
    />
  )

  // If children are supplied and loading is undefined or true, wrap them so skeleton matches content size
  if (children !== undefined && loading !== false) {
    return (
      <span className="skeleton-wrapper">
        <span className="skeleton-hidden-content">{children}</span>
        <span className="skeleton-overlay">{skeletonElement}</span>
      </span>
    )
  }

  return skeletonElement
}
