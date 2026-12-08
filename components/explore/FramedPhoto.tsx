'use client'

import { getOptimizedSupabaseImageUrl } from '@/lib/image-utils'

type FramedPhotoVariant = 'hero' | 'thumb'

interface FramedPhotoProps {
  src: string
  alt: string
  width: number
  quality?: number
  variant?: FramedPhotoVariant
  /** thumb only — cover fills the tile (default); contain keeps letterboxing. */
  fit?: 'cover' | 'contain'
  className?: string
}

/** Hero sizes to the photo itself. Thumbs fill their tile without stretching. */
export function FramedPhoto({
  src,
  alt,
  width,
  quality = 75,
  variant = 'hero',
  fit = 'cover',
  className = '',
}: FramedPhotoProps) {
  const optimized = getOptimizedSupabaseImageUrl(src, width, quality) ?? src

  if (variant === 'thumb') {
    const fitClass = fit === 'contain' ? 'object-contain object-center' : 'object-cover object-center'
    return (
      <img
        src={optimized}
        alt={alt}
        draggable={false}
        className={`absolute inset-0 h-full w-full ${fitClass} ${className}`}
      />
    )
  }

  return (
    <img
      src={optimized}
      alt={alt}
      draggable={false}
      className={`max-h-full max-w-full object-contain object-center rounded-[18px] shadow-[0_10px_32px_rgba(17,17,17,0.10)] ${className}`}
    />
  )
}
