import type { GlobalServiceType } from '@/lib/globalBooking'
import { GLOBAL_BUDGET_MIN } from '@/lib/globalBooking'

export const GLOBAL_SERVICE_SLUGS = [
  'repas-domicile',
  'cours-cuisine',
  'chef-a-demeure',
] as const

export type GlobalServiceSlug = (typeof GLOBAL_SERVICE_SLUGS)[number]

export const GLOBAL_SLUG_TO_SERVICE: Record<GlobalServiceSlug, GlobalServiceType> = {
  'repas-domicile': 'repas_domicile',
  'cours-cuisine': 'cours_cuisine',
  'chef-a-demeure': 'mise_en_demeure',
}

export const GLOBAL_SERVICE_TO_SLUG: Record<GlobalServiceType, GlobalServiceSlug> = {
  repas_domicile: 'repas-domicile',
  cours_cuisine: 'cours-cuisine',
  mise_en_demeure: 'chef-a-demeure',
}

export function isGlobalServiceSlug(value: string): value is GlobalServiceSlug {
  return (GLOBAL_SERVICE_SLUGS as readonly string[]).includes(value)
}

export type GlobalServiceCopy = {
  slug: GlobalServiceSlug
  serviceType: GlobalServiceType
  minBudget: number
  budgetUnitFr: string
  budgetUnitEn: string
  titleFr: string
  titleEn: string
  subtitleFr: string
  subtitleEn: string
  eyebrowFr: string
  eyebrowEn: string
}

export const GLOBAL_SERVICE_COPY: Record<GlobalServiceSlug, GlobalServiceCopy> = {
  'repas-domicile': {
    slug: 'repas-domicile',
    serviceType: 'repas_domicile',
    minBudget: GLOBAL_BUDGET_MIN.repas_domicile,
    budgetUnitFr: '€ / personne',
    budgetUnitEn: '€ / guest',
    titleFr: 'Repas à domicile',
    titleEn: 'Home dining',
    subtitleFr: 'Un chef vient cuisiner chez vous. Nous trouvons jusqu’à 3 profils adaptés à votre budget.',
    subtitleEn: 'A chef cooks at your place. We match up to 3 profiles to your budget.',
    eyebrowFr: 'Demande sans chef nommé',
    eyebrowEn: 'Request without a named chef',
  },
  'cours-cuisine': {
    slug: 'cours-cuisine',
    serviceType: 'cours_cuisine',
    minBudget: GLOBAL_BUDGET_MIN.cours_cuisine,
    budgetUnitFr: '€ / personne',
    budgetUnitEn: '€ / guest',
    titleFr: 'Cours de cuisine',
    titleEn: 'Cooking class',
    subtitleFr: 'Apprenez avec un chef chez vous. Nous contactons les meilleurs matchs près de chez vous.',
    subtitleEn: 'Learn with a chef at home. We contact the best matches near you.',
    eyebrowFr: 'Demande sans chef nommé',
    eyebrowEn: 'Request without a named chef',
  },
  'chef-a-demeure': {
    slug: 'chef-a-demeure',
    serviceType: 'mise_en_demeure',
    minBudget: GLOBAL_BUDGET_MIN.mise_en_demeure,
    budgetUnitFr: '€ / jour',
    budgetUnitEn: '€ / day',
    titleFr: 'Chef à demeure',
    titleEn: 'Private chef',
    subtitleFr: 'Un chef pour plusieurs jours. Décrivez votre séjour — nous faisons le matching.',
    subtitleEn: 'A chef for several days. Describe your stay — we handle the matching.',
    eyebrowFr: 'Demande sans chef nommé',
    eyebrowEn: 'Request without a named chef',
  },
}
