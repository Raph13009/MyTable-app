'use client'

import { useMemo, useState } from 'react'
import { Copy, Mail } from 'lucide-react'
import { adminKeys, fetchEmails } from '@/lib/admin/data'
import { useAdminQuery } from '@/lib/admin/cache'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  FilterTabs,
  PageHeader,
  SearchInput,
  SkeletonRows,
  useDebounced,
  useToast,
} from './ui'

type Tab = 'clients' | 'chefs'

function formatWhen(iso: string | null) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function AdminEmails() {
  const toast = useToast()
  const { data, loading, error, refetch } = useAdminQuery(adminKeys.emails, fetchEmails)
  const [tab, setTab] = useState<Tab>('clients')
  const [query, setQuery] = useState('')
  const debounced = useDebounced(query, 150)

  const needle = debounced.trim().toLowerCase()
  const filteredClients = useMemo(
    () => (data?.clients ?? []).filter((r) => !needle || r.email.toLowerCase().includes(needle)),
    [data, needle]
  )
  const filteredChefs = useMemo(
    () => (data?.chefs ?? []).filter((r) => !needle || r.email.toLowerCase().includes(needle)),
    [data, needle]
  )
  const rows = tab === 'clients' ? filteredClients : filteredChefs

  const copy = async (label: string, emails: string[]) => {
    try {
      await navigator.clipboard.writeText(emails.join(', '))
      toast(`${label} (${emails.length})`)
    } catch {
      toast('Copie impossible (permissions navigateur)', 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="E-mails"
        description="Clients : réservations et participants messagerie. Chefs : fiches en base."
        actions={
          <>
            <Button
              icon={<Copy className="h-4 w-4" />}
              disabled={!data}
              onClick={() =>
                void copy(`${tab === 'clients' ? 'Clients' : 'Chefs'} copiés`, rows.map((r) => r.email))
              }
            >
              Copier la liste
            </Button>
            <Button
              variant="primary"
              icon={<Copy className="h-4 w-4" />}
              disabled={!data}
              onClick={() =>
                void copy('Tous les e-mails copiés', [...filteredClients, ...filteredChefs].map((r) => r.email))
              }
            >
              Copier tout
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'clients', label: 'Clients', count: data ? filteredClients.length : undefined },
            { id: 'chefs', label: 'Chefs', count: data ? filteredChefs.length : undefined },
          ]}
        />
        <SearchInput value={query} onChange={setQuery} placeholder="Rechercher un e-mail…" className="sm:w-72" />
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={8} />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={() => void refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<Mail className="h-5 w-5" />} title="Aucun résultat" description="Aucune adresse ne correspond à la recherche." />
        ) : (
          <div className="max-h-[36rem] overflow-y-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="sticky top-0 border-b border-[#E3E8EE] bg-[#F6F8FA] text-xs font-medium uppercase tracking-wide text-[#697386]">
                <tr>
                  <th className="px-5 py-2.5">E-mail</th>
                  <th className="px-5 py-2.5">{tab === 'clients' ? 'Première trace' : 'Créé le'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {rows.map((row) => (
                  <tr key={`${row.role}-${row.email}`} className="hover:bg-[#FAFBFC]">
                    <td className="px-5 py-2.5 font-mono text-[13px] text-[#0A2540]">{row.email}</td>
                    <td className="whitespace-nowrap px-5 py-2.5 text-[#697386]">{formatWhen(row.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
