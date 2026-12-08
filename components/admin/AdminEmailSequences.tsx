'use client'

import { useMemo, useState } from 'react'
import { Check, Lightbulb, Mail, X } from 'lucide-react'
import {
  EMAIL_FLOW_CRONS,
  EMAIL_FLOW_GUIDES,
  EMAIL_FLOW_SCENARIO_OPTIONS,
  filterEmailFlowCatalog,
  type EmailAudience,
  type EmailFlowScenarioId,
} from '@/lib/emailFlowCatalog'
import { adminKeys } from '@/lib/admin/data'
import { setQueryData, useAdminQuery } from '@/lib/admin/cache'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  SectionTitle,
  SkeletonRows,
  cx,
  useToast,
} from './ui'

type Suggestion = {
  id: string
  body: string
  scenario: string | null
  email_ref: string | null
  status: 'open' | 'done' | 'dismissed'
  created_at: string
  resolved_at: string | null
  admin_note: string | null
}

type SuggestionTab = 'open' | 'done' | 'all'

async function fetchSuggestions(): Promise<Suggestion[]> {
  const res = await fetch('/api/admin/email-flow-suggestions', { cache: 'no-store' })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || 'Impossible de charger les suggestions')
  }
  const data = await res.json()
  return (data.suggestions ?? []) as Suggestion[]
}

function audienceClass(audience: EmailAudience) {
  if (audience === 'Client') return 'bg-[#E8F1FF] text-[#0A2540]'
  if (audience === 'Chef') return 'bg-[#FFF6CC] text-[#7A5B00]'
  return 'bg-[#EEF1F5] text-[#425466]'
}

function formatWhen(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function scenarioLabel(value: string | null) {
  if (!value) return null
  return EMAIL_FLOW_SCENARIO_OPTIONS.find((o) => o.value === value)?.label ?? value
}

export default function AdminEmailSequences() {
  const toast = useToast()
  const {
    data: suggestions,
    loading,
    error,
    refetch,
  } = useAdminQuery(adminKeys.emailFlowSuggestions, fetchSuggestions, { ttl: 15_000 })

  const [scenario, setScenario] = useState<EmailFlowScenarioId>('all')
  const [draft, setDraft] = useState('')
  const [emailRef, setEmailRef] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [suggestionTab, setSuggestionTab] = useState<SuggestionTab>('open')
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const catalog = useMemo(() => filterEmailFlowCatalog(scenario), [scenario])
  const guide = EMAIL_FLOW_GUIDES[scenario]

  const filteredSuggestions = useMemo(() => {
    const rows = suggestions ?? []
    if (suggestionTab === 'all') return rows
    if (suggestionTab === 'open') return rows.filter((s) => s.status === 'open')
    return rows.filter((s) => s.status === 'done' || s.status === 'dismissed')
  }, [suggestions, suggestionTab])

  const openCount = (suggestions ?? []).filter((s) => s.status === 'open').length

  const submitSuggestion = async () => {
    const body = draft.trim()
    if (body.length < 3) {
      toast('Écrivez une suggestion avant d’envoyer', 'error')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/email-flow-suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body,
          scenario: scenario === 'all' ? null : scenario,
          email_ref: emailRef || null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Envoi impossible')
      setDraft('')
      setEmailRef('')
      setQueryData<Suggestion[]>(adminKeys.emailFlowSuggestions, (prev) => [
        data.suggestion as Suggestion,
        ...(prev ?? []),
      ])
      setSuggestionTab('open')
      toast('Suggestion enregistrée')
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'Erreur', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const updateStatus = async (id: string, status: 'open' | 'done' | 'dismissed') => {
    setUpdatingId(id)
    try {
      const res = await fetch('/api/admin/email-flow-suggestions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Mise à jour impossible')
      const next = data.suggestion as Suggestion
      setQueryData<Suggestion[]>(adminKeys.emailFlowSuggestions, (prev) =>
        (prev ?? []).map((s) => (s.id === id ? next : s))
      )
      toast(status === 'done' ? 'Marquée comme traitée' : status === 'dismissed' ? 'Ignorée' : 'Réouverte')
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'Erreur', 'error')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Séquences e-mail"
        description="Catalogue des emails transactionnels par scénario. Ajoutez une suggestion pour noter une rectification à traiter ensuite."
      />

      <Card className="mb-4 border-[#F0E2A0] bg-[#FFF9E6]">
        <div className="px-5 py-4 text-sm text-[#5C4A00]">
          <strong className="font-semibold text-[#0A2540]">À retenir :</strong> exclusivité chef
          principal <strong>3 h</strong> ; formulaire global sans email client à la soumission s’il y a
          des matchs ; plus de relance email automatique au chef à J+1 (Ops uniquement).
        </div>
      </Card>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm font-medium text-[#0A2540]">
          Scénario
          <select
            value={scenario}
            onChange={(e) => setScenario(e.target.value as EmailFlowScenarioId)}
            className="h-9 rounded-lg border border-[#D5DBE1] bg-white px-3 text-sm outline-none focus:border-[#FBCF03] focus:ring-2 focus:ring-[#FBCF03]/30"
          >
            {EMAIL_FLOW_SCENARIO_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm text-[#697386]">
          {catalog.length} email{catalog.length > 1 ? 's' : ''}
          {scenario !== 'all' ? ' pour ce scénario' : ''}
        </p>
      </div>

      {guide ? (
        <Card className="mb-4">
          <SectionTitle>{guide.title}</SectionTitle>
          <ol className="space-y-2 px-5 pb-5 text-sm text-[#425466]">
            {guide.steps.map((step, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FBCF03]/35 text-[11px] font-bold text-[#0A2540]">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      <div className="mb-6 space-y-3">
        {catalog.map((item) => (
          <Card key={item.id} className="overflow-hidden">
            <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#EEF1F5] px-2 py-0.5 text-[11px] font-semibold text-[#425466]">
                    #{item.id} · {item.timing}
                  </span>
                  <span
                    className={cx(
                      'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                      audienceClass(item.audience)
                    )}
                  >
                    {item.audience}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEmailRef(item.id)}
                    className="text-[11px] font-medium text-[#697386] underline-offset-2 hover:text-[#0A2540] hover:underline"
                  >
                    Lier à une suggestion
                  </button>
                </div>
                <h3 className="text-sm font-semibold text-[#0A2540]">{item.name}</h3>
                <p className="mt-1 text-sm font-medium text-[#0A2540]">{item.subjectFr}</p>
                {item.subjectEn ? (
                  <p className="mt-0.5 text-xs text-[#697386]">EN · {item.subjectEn}</p>
                ) : null}
                <p className="mt-2 text-sm leading-relaxed text-[#425466]">{item.when}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="mb-6 overflow-hidden">
        <SectionTitle>Planning automatique</SectionTitle>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-y border-[#E3E8EE] bg-[#F6F8FA] text-xs font-medium uppercase tracking-wide text-[#697386]">
              <tr>
                <th className="px-5 py-2.5">Job</th>
                <th className="px-5 py-2.5">Quand</th>
                <th className="px-5 py-2.5">Effet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {EMAIL_FLOW_CRONS.map((row) => (
                <tr key={row.job}>
                  <td className="px-5 py-2.5 font-medium text-[#0A2540]">{row.job}</td>
                  <td className="whitespace-nowrap px-5 py-2.5 text-[#697386]">{row.schedule}</td>
                  <td className="px-5 py-2.5 text-[#425466]">{row.effect}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mb-6">
        <SectionTitle aside={emailRef ? <span className="text-xs text-[#697386]">Lié à #{emailRef}</span> : null}>
          Suggestion / rectification
        </SectionTitle>
        <div className="space-y-3 px-5 pb-5">
          <p className="text-sm text-[#697386]">
            Notez ici ce qui doit être corrigé (objet, timing, destinataire, scénario manquant…). On
            pourra traiter la liste ensuite.
          </p>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={4}
            maxLength={4000}
            placeholder="Ex. : le mail #6 devrait aussi partir quand… / corriger l’objet FR…"
            className="w-full rounded-lg border border-[#D5DBE1] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#FBCF03] focus:ring-2 focus:ring-[#FBCF03]/30"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" loading={submitting} onClick={() => void submitSuggestion()}>
              Enregistrer la suggestion
            </Button>
            {emailRef ? (
              <Button variant="ghost" onClick={() => setEmailRef('')}>
                Retirer le lien #{emailRef}
              </Button>
            ) : null}
            <span className="ml-auto text-xs text-[#8792A2]">{draft.length}/4000</span>
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle
          aside={
            <div className="flex gap-1 rounded-lg bg-[#F6F8FA] p-0.5">
              {(
                [
                  { id: 'open', label: `Ouvertes${openCount ? ` (${openCount})` : ''}` },
                  { id: 'done', label: 'Traitées' },
                  { id: 'all', label: 'Toutes' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSuggestionTab(tab.id)}
                  className={cx(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition',
                    suggestionTab === tab.id
                      ? 'bg-white text-[#0A2540] shadow-sm'
                      : 'text-[#697386] hover:text-[#0A2540]'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          }
        >
          Suggestions enregistrées
        </SectionTitle>

        {loading && !suggestions ? (
          <SkeletonRows rows={4} />
        ) : error && !suggestions ? (
          <ErrorState message={error} onRetry={() => void refetch()} />
        ) : filteredSuggestions.length === 0 ? (
          <EmptyState
            icon={<Lightbulb className="h-5 w-5" />}
            title="Aucune suggestion"
            description="Les rectifications notées ici apparaîtront dans cette liste."
          />
        ) : (
          <ul className="divide-y divide-[#EEF1F5]">
            {filteredSuggestions.map((s) => (
              <li key={s.id} className="px-5 py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#697386]">
                      <span
                        className={cx(
                          'rounded-full px-2 py-0.5',
                          s.status === 'open'
                            ? 'bg-[#FFF6CC] text-[#7A5B00]'
                            : s.status === 'done'
                              ? 'bg-[#E6F6ED] text-[#0B6B3A]'
                              : 'bg-[#EEF1F5] text-[#697386]'
                        )}
                      >
                        {s.status === 'open' ? 'Ouverte' : s.status === 'done' ? 'Traitée' : 'Ignorée'}
                      </span>
                      <span>{formatWhen(s.created_at)}</span>
                      {scenarioLabel(s.scenario) ? <span>· {scenarioLabel(s.scenario)}</span> : null}
                      {s.email_ref ? <span>· email #{s.email_ref}</span> : null}
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#0A2540]">{s.body}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {s.status === 'open' ? (
                      <>
                        <Button
                          variant="primary"
                          icon={<Check className="h-4 w-4" />}
                          loading={updatingId === s.id}
                          onClick={() => void updateStatus(s.id, 'done')}
                        >
                          Traité
                        </Button>
                        <Button
                          variant="ghost"
                          icon={<X className="h-4 w-4" />}
                          disabled={updatingId === s.id}
                          onClick={() => void updateStatus(s.id, 'dismissed')}
                        >
                          Ignorer
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="secondary"
                        disabled={updatingId === s.id}
                        onClick={() => void updateStatus(s.id, 'open')}
                      >
                        Réouvrir
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="mt-4 flex items-center gap-2 text-xs text-[#8792A2]">
        <Mail className="h-3.5 w-3.5" />
        Les listes d’adresses clients/chefs restent dans l’onglet E-mails.
      </p>
    </div>
  )
}
