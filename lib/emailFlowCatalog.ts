export type EmailAudience = 'Client' | 'Chef' | 'Ops MyTable'
export type EmailTiming = 'Immédiat' | 'J+1' | '48 h' | 'Fenêtre 3 h' | 'Après événement'

export type EmailFlowScenarioId =
  | 'all'
  | 'direct'
  | 'annex'
  | 'global'
  | 'accept'
  | 'relay'
  | 'chat'
  | 'validate'
  | 'cron'

export type EmailFlowItem = {
  id: string
  name: string
  audience: EmailAudience
  timing: EmailTiming
  subjectFr: string
  subjectEn?: string
  when: string
  scenarios: Exclude<EmailFlowScenarioId, 'all'>[]
}

export const EMAIL_FLOW_SCENARIO_OPTIONS: Array<{
  value: EmailFlowScenarioId
  label: string
}> = [
  { value: 'all', label: 'Tous les emails' },
  { value: 'direct', label: 'Réservation chef (directe)' },
  { value: 'annex', label: 'Chefs annexés / course' },
  { value: 'global', label: 'Formulaire global' },
  { value: 'accept', label: 'Acceptation chef' },
  { value: 'relay', label: 'Relais MyTable' },
  { value: 'chat', label: 'Chat & menu' },
  { value: 'validate', label: 'Validation offre / paiement' },
  { value: 'cron', label: 'Rappels & jobs planifiés' },
]

export const EMAIL_FLOW_CATALOG: EmailFlowItem[] = [
  {
    id: '1',
    name: 'Confirmation de demande',
    audience: 'Client',
    timing: 'Immédiat',
    subjectFr: 'Votre demande de réservation a été transmise au Chef avec succès',
    when: 'Dès la soumission d’une réservation sur un chef précis.',
    scenarios: ['direct'],
  },
  {
    id: '2',
    name: 'Nouvelle demande exclusive',
    audience: 'Chef',
    timing: 'Immédiat',
    subjectFr: 'Demande exclusive : {Prénom Nom} vous a choisi comme chef',
    when: 'En même temps que la confirmation client. Priorité sous 3 heures. Les chefs annexés ne sont pas contactés à ce stade.',
    scenarios: ['direct'],
  },
  {
    id: '3',
    name: 'Nouvelle demande (Ops)',
    audience: 'Ops MyTable',
    timing: 'Immédiat',
    subjectFr: 'Nouvelle demande de réservation',
    when: 'Copie Ops de chaque réservation chef directe.',
    scenarios: ['direct'],
  },
  {
    id: '4',
    name: 'Remplacement prioritaire / matching',
    audience: 'Chef',
    timing: 'Immédiat',
    subjectFr: 'Remplacement prioritaire - demande de réservation',
    when: 'Envoyé aux chefs de second rideau : annexes après refus/timeout 3 h ; matching formulaire global (jusqu’à 3) ; reprise manuelle Ops (1–2 chefs).',
    scenarios: ['annex', 'global', 'relay'],
  },
  {
    id: '5',
    name: 'Demande globale sans match',
    audience: 'Ops MyTable',
    timing: 'Immédiat',
    subjectFr: '[MyTable] Demande globale sans chef — {ville}',
    when: 'Formulaire global : aucun chef ne matche. Pas d’email client à la soumission dans ce cas.',
    scenarios: ['global'],
  },
  {
    id: '6',
    name: 'Relais MyTable',
    audience: 'Client',
    timing: 'Immédiat',
    subjectFr: 'Nous prenons le relais pour votre demande !',
    subjectEn: "We're taking over your request!",
    when: 'Refus/expiration du chef principal sans annexes, ou échec de tous les chefs du groupe.',
    scenarios: ['relay', 'annex', 'global'],
  },
  {
    id: '7',
    name: 'Relais à prendre (Ops)',
    audience: 'Ops MyTable',
    timing: 'Immédiat',
    subjectFr: '[MyTable] Relais à prendre — demande {id}',
    when: 'Même moment que le relais client : alerte pour sélectionner jusqu’à 2 profils.',
    scenarios: ['relay', 'annex', 'global'],
  },
  {
    id: '8a',
    name: 'Acceptation — parcours chef',
    audience: 'Client',
    timing: 'Immédiat',
    subjectFr: 'Réservation acceptée',
    subjectEn: 'Booking accepted',
    when: 'Le chef (principal ou annexé) accepte via le lien de décision.',
    scenarios: ['accept', 'direct', 'annex'],
  },
  {
    id: '8b',
    name: 'Acceptation — formulaire global',
    audience: 'Client',
    timing: 'Immédiat',
    subjectFr: 'Un chef est disponible pour votre événement !',
    subjectEn: 'A chef is available for your event!',
    when: 'Un chef matché via le formulaire global accepte (contenu enrichi).',
    scenarios: ['accept', 'global'],
  },
  {
    id: '8c',
    name: 'Acceptation — reprise manuelle',
    audience: 'Client',
    timing: 'Immédiat',
    subjectFr: 'Un chef est disponible pour votre événement !',
    subjectEn: 'A chef is available for your event!',
    when: 'Après relais Ops, un chef réassigné manuellement accepte. Présente le chef (photo, portrait, galerie).',
    scenarios: ['accept', 'relay'],
  },
  {
    id: '9',
    name: 'Offre validée',
    audience: 'Client',
    timing: 'Immédiat',
    subjectFr: 'Votre réservation est confirmée – paiement à venir',
    when: 'Le client valide l’offre du chef. Lien de paiement annoncé sous 24 h.',
    scenarios: ['validate'],
  },
  {
    id: '10',
    name: 'Offre validée (Ops)',
    audience: 'Ops MyTable',
    timing: 'Immédiat',
    subjectFr: 'Nouvelle offre validée !',
    when: 'Action Ops : envoyer le lien de paiement (après commission 15 %).',
    scenarios: ['validate'],
  },
  {
    id: '11',
    name: 'Finaliser — chef à demeure',
    audience: 'Ops MyTable',
    timing: 'Immédiat',
    subjectFr: '[Action requise] Lien de paiement à envoyer - {client}',
    when: 'Le client clique « Finaliser » sur une prestation chef à demeure.',
    scenarios: ['validate'],
  },
  {
    id: '12',
    name: 'Annulation',
    audience: 'Client',
    timing: 'Immédiat',
    subjectFr: 'Réservation annulée',
    when: 'Annulation client ou chef (si pas déjà validée par le client).',
    scenarios: ['direct', 'annex', 'global'],
  },
  {
    id: '13',
    name: 'Annulation (chef)',
    audience: 'Chef',
    timing: 'Immédiat',
    subjectFr: 'Réservation annulée',
    when: 'Notification chef que la demande est close.',
    scenarios: ['direct', 'annex', 'global'],
  },
  {
    id: '14',
    name: 'Menu mis à jour',
    audience: 'Client',
    timing: 'Immédiat',
    subjectFr: 'Votre menu a été mis à jour',
    when: 'Le chef enregistre une mise à jour de menu / prestation.',
    scenarios: ['chat'],
  },
  {
    id: '15',
    name: 'Nouveau message',
    audience: 'Client',
    timing: 'Immédiat',
    subjectFr: 'Nouveau message de {expéditeur}',
    when: 'Quand le chef écrit dans le chat.',
    scenarios: ['chat'],
  },
  {
    id: '15b',
    name: 'Nouveau message (chef)',
    audience: 'Chef',
    timing: 'Immédiat',
    subjectFr: 'Nouveau message de {expéditeur}',
    when: 'Quand le client écrit dans le chat.',
    scenarios: ['chat'],
  },
  {
    id: '16',
    name: 'Inactivité chef J+1',
    audience: 'Ops MyTable',
    timing: 'J+1',
    subjectFr: "Inactivité d'un chef - {chef} n'a pas répondu à {client}",
    when: 'Job 09:00 : demandes encore en attente créées la veille. Pas d’email au chef.',
    scenarios: ['cron', 'direct', 'annex', 'global'],
  },
  {
    id: '17',
    name: 'Conversation inactive 48 h',
    audience: 'Client',
    timing: '48 h',
    subjectFr: 'MyTable — Votre conversation vous attend',
    when: 'Job 11:00 : une seule fois si aucun chat depuis 48 h.',
    scenarios: ['cron', 'chat'],
  },
  {
    id: '18',
    name: 'Paiement chef après événement',
    audience: 'Ops MyTable',
    timing: 'Après événement',
    subjectFr: 'Paiement chef requis - {chef} - {client}',
    when: 'Job 10:00, le lendemain de la fin d’événement.',
    scenarios: ['cron', 'validate'],
  },
]

export const EMAIL_FLOW_CRONS = [
  {
    job: 'Inactivité chef',
    schedule: 'Tous les jours · 09:00',
    effect: 'Email Ops si une demande est encore en attente depuis la veille (pas d’email au chef)',
  },
  {
    job: 'Paiement post-événement',
    schedule: 'Tous les jours · 10:00',
    effect: 'Email Ops le lendemain de l’événement (montant à verser au chef)',
  },
  {
    job: 'Conversation inactive',
    schedule: 'Tous les jours · 11:00',
    effect: 'Email client si aucun chat depuis 48 h (une seule fois)',
  },
  {
    job: 'Fenêtre d’exclusivité 3 h',
    schedule: 'Toutes les heures',
    effect: 'Expire le délai chef principal → contacte les annexes ou déclenche le relais',
  },
] as const

export const EMAIL_FLOW_GUIDES: Partial<
  Record<EmailFlowScenarioId, { title: string; steps: string[] }>
> = {
  direct: {
    title: 'Parcours — réservation sur un chef',
    steps: [
      'Le client réserve le chef A → emails confirmation client + demande exclusive chef (3 h) + copie Ops.',
      'A accepte → email « Réservation acceptée » au client.',
      'A refuse sans annexes → relais client + alerte Ops.',
      'A refuse avec annexes → chaque annexé reçoit « Remplacement prioritaire » (course 3 h).',
      'Silence 3 h de A → même logique (annexes ou relais) via le job horaire.',
      'Ensuite selon le cas : messages chat, menu, validation offre, annulation, rappels planifiés.',
    ],
  },
  annex: {
    title: 'Parcours — chefs annexés',
    steps: [
      'Les annexes ne sont jamais emailés à la création de la demande.',
      'Ils sont contactés seulement après refus ou timeout 3 h du chef principal.',
      'Chacun reçoit le mail « Remplacement prioritaire ».',
      'Si tous échouent → relais MyTable (client + Ops).',
    ],
  },
  global: {
    title: 'Parcours — formulaire global',
    steps: [
      'Soumission avec match : pas d’email client à cet instant.',
      '0 chef → email Ops uniquement.',
      '1 à 3 chefs → mail « Remplacement prioritaire » à chacun.',
      'Acceptation → « Un chef est disponible pour votre événement ! ».',
      'Échec du groupe → relais client + Ops.',
    ],
  },
  relay: {
    title: 'Parcours — relais & reprise manuelle',
    steps: [
      'Relais automatique : email client + alerte Ops.',
      'Ops choisit 1–2 chefs → mail remplacement (sans copy « course »).',
      'Acceptation → « Un chef est disponible pour votre événement ! ».',
    ],
  },
}

export function filterEmailFlowCatalog(scenario: EmailFlowScenarioId): EmailFlowItem[] {
  if (scenario === 'all') return EMAIL_FLOW_CATALOG
  return EMAIL_FLOW_CATALOG.filter((item) => item.scenarios.includes(scenario))
}
