/** Pure scroll affordance for annex chef carousel arrows (mobile only). */
export function annexCarouselAffordance(
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number,
  isDesktop: boolean
): { canPrev: boolean; canNext: boolean } {
  if (isDesktop) return { canPrev: false, canNext: false }
  const maxScroll = scrollWidth - clientWidth
  const eps = 6
  if (maxScroll <= eps) return { canPrev: false, canNext: false }
  return {
    canPrev: scrollLeft > eps,
    canNext: scrollLeft < maxScroll - eps,
  }
}
