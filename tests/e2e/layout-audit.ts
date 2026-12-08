/**
 * Generic layout audit for Playwright (from app-polish). Copy to tests/e2e/, then write a walk that visits every
 * screen of YOUR app and calls `auditScreen(page, view, "screen-name")` on each. It reports, per screen:
 * - the page scrolls sideways (document.scrollWidth > innerWidth);
 * - a visible element sticks out of the viewport (unless a scrolling/clipping parent narrower than the screen holds it);
 * - inside a fixed layer (app shell, sheet), something is cut off below/above (a fixed layer never scrolls the page);
 * - on touch views, a control whose hit area is under 44 px (probes a 44 px square around its centre, so ::after halos count);
 * - KEY elements (pass selectors: composer, primary CTA, mascot…) covered by something of their own layer.
 * Mark decoration that may bleed (shadows, glows) with data-layout-ignore. With LAYOUT_SHOTS=<dir>, screenshots each screen.
 */
import type { Page } from "@playwright/test";

export interface View { name: string; touch: boolean }
const MIN_TAP = 44;
const SHOTS = process.env.LAYOUT_SHOTS;

function audit(args: { minTap: number | null; keys: string[] }) {
  const { minTap, keys } = args;
  const vw = window.innerWidth, vh = window.innerHeight, out: string[] = [];
  const name = (el: Element) => {
    const cls = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).join(".") : "";
    const label = el.getAttribute("aria-label") ?? (el.textContent ?? "").trim().slice(0, 24);
    return `${el.tagName.toLowerCase()}${cls}${label ? ` "${label}"` : ""}`;
  };
  if (document.documentElement.scrollWidth > vw) out.push(`page scrolls sideways: ${document.documentElement.scrollWidth} > ${vw}`);
  const held = (el: Element, axis: "overflowX" | "overflowY") => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ov = getComputedStyle(p)[axis];
      if (ov === "auto" || ov === "scroll") return true;
      if (ov === "hidden" || ov === "clip") {
        const r = p.getBoundingClientRect();
        if (axis === "overflowX" ? r.left >= -1 && r.right <= vw + 1 && r.width < vw - 1 : r.top >= -1 && r.bottom <= vh + 1 && r.height < vh - 1) return true;
      }
    }
    return false;
  };
  const layer = (el: Element) => { for (let p: Element | null = el; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === "fixed") return p; return null; };
  const visible = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest("[data-layout-ignore]") || !visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if ((r.left < -1 || r.right > vw + 1) && !held(el, "overflowX")) out.push(`sticks out: ${name(el)} [${Math.round(r.left)}, ${Math.round(r.right)}]`);
    else if ((r.top < -1 || r.bottom > vh + 1) && layer(el) && !held(el, "overflowY")) out.push(`cut off: ${name(el)} [${Math.round(r.top)}, ${Math.round(r.bottom)}]`);
  }
  if (minTap) {
    const half = minTap / 2 - 1;
    for (const el of document.body.querySelectorAll("button, a[href], input, select, textarea, [role=button], [role=slider], [role=tab], summary")) {
      if (el.closest("[data-layout-ignore]") || !visible(el) || (el as HTMLButtonElement).disabled) continue;
      if (el.tagName === "A" && getComputedStyle(el).display === "inline") continue; // link inside a sentence (WCAG inline exception)
      const r = el.getBoundingClientRect();
      if ((r.width >= minTap && r.height >= minTap) || !r.width || !r.height || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const top = document.elementFromPoint(cx, cy);
      if (!top || !(el === top || el.contains(top) || top.contains(el))) continue; // covered right now: not tappable
      const ok = [[cx - half, cy], [cx + half, cy], [cx, cy - half], [cx, cy + half]].every(([x, y]) => {
        if (x < 0 || x >= vw || y < 0 || y >= vh) return true;
        const hit = document.elementFromPoint(x, y);
        if (!hit) return false;
        if (layer(hit) !== layer(el) || (hit.closest("[role=menu],[role=dialog]") && !el.closest("[role=menu],[role=dialog]"))) return true;
        return el === hit || el.contains(hit);
      });
      if (!ok) out.push(`tap target < ${minTap}px: ${name(el)} (${Math.round(r.width)}×${Math.round(r.height)})`);
    }
  }
  for (const sel of keys) {
    const el = document.querySelector(sel);
    if (!el || !visible(el)) continue;
    const r = el.getBoundingClientRect();
    for (const [x, y] of [[r.left + r.width / 2, r.top + 4], [r.left + r.width / 2, r.top + r.height / 2]]) {
      const hit = document.elementFromPoint(x, y);
      if (hit && layer(hit) === layer(el) && !hit.closest("[role=menu]") && !(el === hit || el.contains(hit) || hit.contains(el))) { out.push(`covered: ${name(el)} by ${name(hit)}`); break; }
    }
  }
  return out;
}

/** Waits for arrival animations (≤2.5 s, loops ignored), audits, optionally screenshots. Returns "screen: problem" lines. */
export async function auditScreen(page: Page, view: View, screen: string, keys: string[] = []): Promise<string[]> {
  await page.waitForTimeout(300);
  const left = await page.evaluate(() => Math.max(0, ...document.getAnimations().map((a) => (a.effect?.getComputedTiming().endTime as number) - Number(a.currentTime)).filter((t) => t <= 2500)));
  await page.waitForTimeout(left + 50);
  const problems = await page.evaluate(audit, { minTap: view.touch ? MIN_TAP : null, keys });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${view.name}/${screen}.png` });
  return problems.map((p) => `${screen}: ${p}`);
}

/** The viewport matrix every app must pass (phones portrait + landscape, tablets, laptops, large). */
export const VIEWPORTS = [
  { width: 320, height: 568, touch: true }, { width: 360, height: 740, touch: true }, { width: 390, height: 844, touch: true },
  { width: 430, height: 932, touch: true }, { width: 844, height: 390, touch: true }, { width: 768, height: 1024, touch: false },
  { width: 1024, height: 768, touch: false }, { width: 1280, height: 800, touch: false }, { width: 1920, height: 1080, touch: false },
];

/** Simulated on-screen keyboard: shrink the viewport as iOS/Android would, while an input has focus. */
export async function withKeyboard(page: Page, focusSelector: string, keyboardPx = 300) {
  const vp = page.viewportSize()!;
  await page.locator(focusSelector).focus();
  await page.setViewportSize({ width: vp.width, height: vp.height - keyboardPx });
  return async () => page.setViewportSize(vp);
}
