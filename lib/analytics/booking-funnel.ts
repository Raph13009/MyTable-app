/**
 * Booking funnel events for GTM → GA4.
 * Stable English step_name values (not UI translations).
 *
 * Individual (funnel_name=booking, form_type=individual, funnel_version=4):
 *   1 service_type → 2 service_details → 3 additional_info (annex) → 4 finalize
 * Global (funnel_name=global_booking, form_type=global, funnel_version=3):
 *   1 service_type (URL) → 2 service_details → 3 finalize
 *
 * Legacy 5-step names (personal_info / account as separate steps) are retired —
 * getBookingStepName(5) returns null so old step numbers are never emitted.
 */

import { pushDataLayer, pushDataLayerOnce } from './dataLayer'

export const BOOKING_FUNNEL_NAME = 'booking' as const
export const GLOBAL_BOOKING_FUNNEL_NAME = 'global_booking' as const

export const INDIVIDUAL_FUNNEL_VERSION = '4'
export const GLOBAL_FUNNEL_VERSION = '3'

export const BOOKING_STEP_NAMES = {
  1: 'service_type',
  2: 'service_details',
  3: 'additional_info',
  4: 'finalize',
} as const

/** Global: service fixed by URL (1) → details (2) → finalize (3). */
export const GLOBAL_BOOKING_STEP_NAMES = {
  1: 'service_type',
  2: 'service_details',
  3: 'finalize',
} as const

export type BookingStepNumber = keyof typeof BOOKING_STEP_NAMES
export type BookingStepName = (typeof BOOKING_STEP_NAMES)[BookingStepNumber]
export type GlobalBookingStepNumber = keyof typeof GLOBAL_BOOKING_STEP_NAMES
export type FormType = 'individual' | 'global'

/** Non-PII validation error classifications. */
export type BookingValidationErrorType =
  | 'missing_required'
  | 'invalid_format'
  | 'business_rule'
  | 'terms_not_accepted'
  | 'auth_invalid'
  | 'generic'

const FORMAT_FIELDS = new Set(['loginEmail', 'accountEmail', 'email'])

const AUTH_FIELDS = new Set([
  'loginEmail',
  'loginPassword',
  'accountEmail',
  'password',
])

const BUSINESS_RULE_FIELDS = new Set([
  'bookingDate',
  'alternativeDates',
  'selectedDates',
  'mealOptions',
  'childrenCount',
  'nearbyChefIds',
  'budget',
  'guestsCount',
  'city',
  'postalCode',
  'mealTime',
  'fullName',
  'phone',
])

export type FunnelMeta = {
  chef_id?: string
  chef_slug?: string
  service_type?: string
  form_type?: FormType
  funnel_version?: string
}

function withMeta(meta?: FunnelMeta): Record<string, string> {
  const out: Record<string, string> = {}
  if (meta?.chef_id) out.chef_id = meta.chef_id
  if (meta?.chef_slug) out.chef_slug = meta.chef_slug
  if (meta?.service_type) out.service_type = meta.service_type
  if (meta?.form_type) out.form_type = meta.form_type
  if (meta?.funnel_version) out.funnel_version = meta.funnel_version
  return out
}

export function getBookingStepName(stepNumber: number): BookingStepName | null {
  if (stepNumber >= 1 && stepNumber <= 4) {
    return BOOKING_STEP_NAMES[stepNumber as BookingStepNumber]
  }
  return null
}

export function getGlobalBookingStepName(
  stepNumber: number
): (typeof GLOBAL_BOOKING_STEP_NAMES)[GlobalBookingStepNumber] | null {
  if (stepNumber >= 1 && stepNumber <= 3) {
    return GLOBAL_BOOKING_STEP_NAMES[stepNumber as GlobalBookingStepNumber]
  }
  return null
}

/**
 * Classify validation error field keys into a single generic error_type.
 * Field keys only — never values.
 */
export function classifyBookingValidationError(
  errorFields: string[]
): BookingValidationErrorType {
  if (errorFields.length === 0) return 'generic'
  if (errorFields.includes('terms')) return 'terms_not_accepted'
  if (errorFields.some((f) => AUTH_FIELDS.has(f))) {
    if (errorFields.some((f) => FORMAT_FIELDS.has(f))) return 'invalid_format'
    return 'auth_invalid'
  }
  if (errorFields.some((f) => BUSINESS_RULE_FIELDS.has(f))) return 'business_rule'
  if (errorFields.some((f) => FORMAT_FIELDS.has(f))) return 'invalid_format'
  return 'missing_required'
}

function individualDefaults(meta?: FunnelMeta): FunnelMeta {
  return {
    form_type: 'individual',
    funnel_version: INDIVIDUAL_FUNNEL_VERSION,
    ...meta,
  }
}

function globalDefaults(meta?: FunnelMeta): FunnelMeta {
  return {
    form_type: 'global',
    funnel_version: GLOBAL_FUNNEL_VERSION,
    ...meta,
  }
}

export function trackBookingFormStarted(meta?: FunnelMeta): boolean {
  const m = individualDefaults(meta)
  return pushDataLayerOnce(`booking_form_started:${m.form_type}`, {
    event: 'booking_form_started',
    funnel_name: BOOKING_FUNNEL_NAME,
    ...withMeta(m),
  })
}

export function trackBookingStepView(opts: {
  step_number: number
  chef_id?: string
  chef_slug?: string
  service_type?: string
}): boolean {
  const step_name = getBookingStepName(opts.step_number)
  if (!step_name) return false
  const m = individualDefaults(opts)
  return pushDataLayer({
    event: 'booking_step_view',
    funnel_name: BOOKING_FUNNEL_NAME,
    step_number: opts.step_number,
    step_name,
    ...withMeta(m),
  })
}

export function trackBookingStepCompleted(opts: {
  step_number: number
  chef_id?: string
  chef_slug?: string
  service_type?: string
}): boolean {
  const step_name = getBookingStepName(opts.step_number)
  if (!step_name) return false
  const m = individualDefaults(opts)
  return pushDataLayer({
    event: 'booking_step_completed',
    funnel_name: BOOKING_FUNNEL_NAME,
    step_number: opts.step_number,
    step_name,
    ...withMeta(m),
  })
}

export function trackBookingValidationError(opts: {
  step_number: number
  errorFields: string[]
  chef_id?: string
  chef_slug?: string
  service_type?: string
}): boolean {
  const step_name = getBookingStepName(opts.step_number)
  if (!step_name) return false
  const fields = Array.from(new Set(opts.errorFields.filter(Boolean))).sort()
  const m = individualDefaults(opts)
  return pushDataLayer({
    event: 'booking_validation_error',
    funnel_name: BOOKING_FUNNEL_NAME,
    step_number: opts.step_number,
    step_name,
    error_type: classifyBookingValidationError(fields),
    error_fields: fields,
    ...withMeta(m),
  })
}

export function trackBookingCompleted(opts: {
  chef_id?: string
  chef_slug?: string
  service_type?: string
  /** Opaque id only — not PII */
  booking_request_id?: string
  form_type?: FormType
}): boolean {
  const isGlobal = opts.form_type === 'global'
  const m = isGlobal
    ? globalDefaults(opts)
    : individualDefaults(opts)
  return pushDataLayerOnce(
    `booking_completed:${m.form_type}:${opts.booking_request_id || 'na'}`,
    {
      event: 'booking_completed',
      funnel_name: isGlobal ? GLOBAL_BOOKING_FUNNEL_NAME : BOOKING_FUNNEL_NAME,
      ...withMeta(m),
      ...(opts.booking_request_id
        ? { booking_request_id: opts.booking_request_id }
        : {}),
    }
  )
}

/* ───────────── Global funnel (3 steps) ───────────── */

export function trackGlobalBookingFormStarted(meta?: FunnelMeta): boolean {
  const m = globalDefaults(meta)
  return pushDataLayerOnce(`booking_form_started:${m.form_type}:${m.service_type || ''}`, {
    event: 'booking_form_started',
    funnel_name: GLOBAL_BOOKING_FUNNEL_NAME,
    ...withMeta(m),
  })
}

export function trackGlobalBookingStepView(opts: {
  step_number: number
  service_type?: string
}): boolean {
  const step_name = getGlobalBookingStepName(opts.step_number)
  if (!step_name) return false
  const m = globalDefaults(opts)
  return pushDataLayer({
    event: 'booking_step_view',
    funnel_name: GLOBAL_BOOKING_FUNNEL_NAME,
    step_number: opts.step_number,
    step_name,
    ...withMeta(m),
  })
}

export function trackGlobalBookingStepCompleted(opts: {
  step_number: number
  service_type?: string
}): boolean {
  const step_name = getGlobalBookingStepName(opts.step_number)
  if (!step_name) return false
  const m = globalDefaults(opts)
  return pushDataLayer({
    event: 'booking_step_completed',
    funnel_name: GLOBAL_BOOKING_FUNNEL_NAME,
    step_number: opts.step_number,
    step_name,
    ...withMeta(m),
  })
}

export function trackGlobalBookingValidationError(opts: {
  step_number: number
  errorFields: string[]
  service_type?: string
}): boolean {
  const step_name = getGlobalBookingStepName(opts.step_number)
  if (!step_name) return false
  const fields = Array.from(new Set(opts.errorFields.filter(Boolean))).sort()
  const m = globalDefaults(opts)
  return pushDataLayer({
    event: 'booking_validation_error',
    funnel_name: GLOBAL_BOOKING_FUNNEL_NAME,
    step_number: opts.step_number,
    step_name,
    error_type: classifyBookingValidationError(fields),
    error_fields: fields,
    ...withMeta(m),
  })
}

/* ───────────── Explore event brief popup ───────────── */

export function trackExploreBriefViewed(): boolean {
  return pushDataLayerOnce('explore_brief_viewed', {
    event: 'explore_brief_viewed',
    funnel_name: 'explore_brief',
  })
}

export function trackExploreBriefSubmitted(opts?: { dwell_ms?: number }): boolean {
  return pushDataLayer({
    event: 'explore_brief_submitted',
    funnel_name: 'explore_brief',
    outcome: 'submitted',
    ...(typeof opts?.dwell_ms === 'number' ? { dwell_ms: Math.max(0, Math.round(opts.dwell_ms)) } : {}),
  })
}

export function trackExploreBriefSkipped(opts?: { dwell_ms?: number }): boolean {
  return pushDataLayer({
    event: 'explore_brief_skipped',
    funnel_name: 'explore_brief',
    outcome: 'skipped',
    ...(typeof opts?.dwell_ms === 'number' ? { dwell_ms: Math.max(0, Math.round(opts.dwell_ms)) } : {}),
  })
}

/**
 * Active time on the interactive map (tab visible, map mode, brief closed).
 * One event per explore visit with total accumulated dwell_ms.
 */
export function trackExploreMapEngaged(opts: { dwell_ms: number }): boolean {
  const dwell_ms = Math.max(0, Math.round(opts.dwell_ms))
  if (dwell_ms < 1000) return false
  return pushDataLayer({
    event: 'explore_map_engaged',
    funnel_name: 'explore_map',
    dwell_ms,
  })
}
