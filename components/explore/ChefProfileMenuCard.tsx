'use client'

/** Expandable menu card used inside ChefProfilePanel. */

import { useState } from 'react'
import { ChefProfileMenu } from '@/lib/chefProfile'
import { categoryLabel, resolveLocalizedText } from '@/lib/menuDetails'
import { FramedPhoto } from './FramedPhoto'
import { formatPricePerPerson } from './formatChef'

type MenuCourse = { label: string; body: string }

/** Prefer structured Entrées/Plat/Dessert blocks when present in free description (#24). */
export function parseMenuCourses(description: string | null, locale: string): MenuCourse[] {
  if (!description?.trim()) return []
  const text = description.trim()
  const labels =
    locale === 'en'
      ? [
          { key: 'starters', re: /(?:^|\n)\s*(?:starters?|entr(?:ée|ee)s?)\s*[:：\-–]?\s*/i },
          { key: 'main', re: /(?:^|\n)\s*(?:mains?|plat(?:s)?)\s*[:：\-–]?\s*/i },
          { key: 'dessert', re: /(?:^|\n)\s*(?:desserts?)\s*[:：\-–]?\s*/i },
        ]
      : [
          { key: 'starters', re: /(?:^|\n)\s*(?:entr(?:ée|ee)s?)\s*[:：\-–]?\s*/i },
          { key: 'main', re: /(?:^|\n)\s*(?:plats?)\s*[:：\-–]?\s*/i },
          { key: 'dessert', re: /(?:^|\n)\s*(?:desserts?)\s*[:：\-–]?\s*/i },
        ]

  const hits: Array<{ key: string; index: number; length: number }> = []
  for (const label of labels) {
    const match = label.re.exec(text)
    if (match) hits.push({ key: label.key, index: match.index, length: match[0].length })
  }
  if (hits.length < 2) return []

  hits.sort((a, b) => a.index - b.index)
  const titleByKey: Record<string, string> =
    locale === 'en'
      ? { starters: 'Starters', main: 'Main', dessert: 'Dessert' }
      : { starters: 'Entrées', main: 'Plat', dessert: 'Dessert' }

  return hits
    .map((hit, i) => {
      const start = hit.index + hit.length
      const end = i + 1 < hits.length ? hits[i + 1].index : text.length
      const body = text.slice(start, end).trim().replace(/^[\n\-–•]+/, '').trim()
      if (!body) return null
      return { label: titleByKey[hit.key] || hit.key, body }
    })
    .filter((item): item is MenuCourse => !!item)
}

export function MenuCard({
  menu,
  cover,
  locale,
  t,
}: {
  menu: ChefProfileMenu
  cover: string | null
  locale: string
  t: (key: string, params?: Record<string, string | number>) => string
}) {
  const [open, setOpen] = useState(false)
  const details = menu.details ?? []
  const title = resolveLocalizedText(menu.name, menu.nameEn, locale) || menu.name
  const description = resolveLocalizedText(menu.description, menu.descriptionEn, locale)
  const legacyCourses = details.length === 0 ? parseMenuCourses(description, locale) : []
  const priceLabel = formatPricePerPerson(menu.price, locale)
  const hasExpandableContent = details.length > 0 || legacyCourses.length > 0

  return (
    <article className="flex w-[min(82%,330px)] shrink-0 snap-start flex-col overflow-hidden rounded-[18px] border border-[#E8E6E1] bg-white">
      {cover ? (
        <div className="relative aspect-[4/3] bg-[#F4F4F4]">
          <FramedPhoto
            src={cover}
            alt=""
            width={640}
            quality={78}
            variant="thumb"
            fit="cover"
          />
          {priceLabel && (
            <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1.5 text-[14px] font-extrabold text-[#1A2332] shadow-sm">
              {priceLabel}
            </span>
          )}
        </div>
      ) : (
        priceLabel && (
          <div className="px-5 pt-5">
            <span className="inline-block rounded-full bg-[#F4F4F4] px-3 py-1 text-[13px] font-extrabold text-[#1A2332]">
              {priceLabel}
            </span>
          </div>
        )
      )}
      <div className={`flex flex-1 flex-col px-5 pb-5 ${cover ? 'pt-4' : 'pt-3'}`}>
        <h4 className="text-[18px] font-bold leading-snug text-[#1A2332]">{title}</h4>
        {description && (
          <p className="mt-2 text-[14px] leading-relaxed text-[#4B5160]">{description}</p>
        )}

        {hasExpandableContent && (
          <div className="mt-4 border-t border-[#EFEDE8] pt-3">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
              className="group inline-flex w-full items-center justify-between gap-3 rounded-[10px] py-1.5 text-left transition hover:bg-[#FAFAF8]"
            >
              <span className="text-[13px] font-semibold tracking-[0.01em] text-[#1A2332]">
                {open ? t('explore.profile.collapseMenu') : t('explore.profile.discoverMenu')}
              </span>
              <span
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E8E6E1] bg-white text-[#1A2332] transition-transform duration-300 ${
                  open ? 'rotate-180' : ''
                }`}
                aria-hidden
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 7.5 10 12.5 15 7.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </button>

            <div
              className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
              }`}
            >
              <div className="overflow-hidden">
                <div className="space-y-4 pb-1 pt-3">
                  {details.map((category) => {
                    const items = category.items
                      .map((item) => resolveLocalizedText(item.name_fr, item.name_en, locale))
                      .filter((value): value is string => Boolean(value))
                    if (items.length === 0) return null
                    return (
                      <div key={`${menu.id}-${category.key}`} className="border-b border-[#F1EEE8] pb-3 last:border-b-0 last:pb-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#1A2332]">
                            {categoryLabel(category.key, locale)}
                          </p>
                          {category.selection === 'choice' && (
                            <span className="rounded-full bg-[#FFF6D6] px-2 py-0.5 text-[11px] font-semibold text-[#8A7400]">
                              {t('explore.profile.menuChoice')}
                            </span>
                          )}
                        </div>
                        <ul className="mt-2 space-y-1.5">
                          {items.map((item) => (
                            <li
                              key={`${menu.id}-${category.key}-${item}`}
                              className="flex gap-2 text-[14px] leading-relaxed text-[#2B2F36]"
                            >
                              <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-[#D4B014]" aria-hidden />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )
                  })}

                  {details.length === 0 &&
                    legacyCourses.map((course) => (
                      <div key={`${menu.id}-${course.label}`}>
                        <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#1A2332]">
                          {course.label}
                        </p>
                        <p className="mt-1.5 text-[14px] leading-relaxed text-[#2B2F36]">{course.body}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}
