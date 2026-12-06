'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChefHat, Copy, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import { adminKeys, fetchChefs, type AdminChef } from '@/lib/admin/data'
import { setQueryData, useAdminQuery } from '@/lib/admin/cache'
import { shortDate } from '@/lib/admin/format'
import { buildChefMapProfileUrl } from '@/lib/chefPublicUrl'
import AdminDrawer from './AdminDrawer'
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FilterTabs,
  IconButton,
  PageHeader,
  SearchInput,
  SkeletonRows,
  useDebounced,
  useToast,
} from './ui'

type Filter = 'all' | 'visible' | 'hidden'

export default function AdminChefs() {
  const router = useRouter()
  const toast = useToast()
  const { data: chefs, loading, error, refetch } = useAdminQuery(adminKeys.chefs, fetchChefs)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [toDelete, setToDelete] = useState<AdminChef | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [drawer, setDrawer] = useState<{ title: string; path: string } | null>(null)
  const debounced = useDebounced(query, 150)

  const counts = useMemo(() => {
    const list = chefs ?? []
    return {
      all: list.length,
      visible: list.filter((c) => c.is_publicly_visible).length,
      hidden: list.filter((c) => !c.is_publicly_visible).length,
    }
  }, [chefs])

  const filtered = useMemo(() => {
    const q = debounced.trim().toLowerCase()
    return (chefs ?? []).filter((chef) => {
      if (filter === 'visible' && !chef.is_publicly_visible) return false
      if (filter === 'hidden' && chef.is_publicly_visible) return false
      if (!q) return true
      return [chef.name, chef.email, chef.city, chef.slug].some((v) => v?.toLowerCase().includes(q))
    })
  }, [chefs, debounced, filter])

  const openChef = (chef?: AdminChef) =>
    setDrawer(
      chef
        ? { title: chef.name, path: `/admin/chef-form?id=${chef.id}` }
        : { title: 'Nouveau chef', path: '/admin/chef-form' }
    )

  const closeDrawer = () => {
    setDrawer(null)
    void refetch() // la fiche a pu être modifiée dans le panneau
  }

  /** Public WordPress link → map + profile open (production domain). */
  const profileLink = (chef: AdminChef) => buildChefMapProfileUrl(chef.slug)

  const copyLink = async (chef: AdminChef) => {
    try {
      await navigator.clipboard.writeText(profileLink(chef))
      toast(`Lien profil de ${chef.name} copié`)
    } catch {
      toast('Impossible de copier le lien', 'error')
    }
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      const response = await fetch('/api/admin/delete-chef', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chefId: toDelete.id }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body.error || 'Erreur lors de la suppression')
      }
      const deletedId = toDelete.id
      setQueryData<AdminChef[]>(adminKeys.chefs, (prev) => (prev ?? []).filter((c) => c.id !== deletedId))
      toast(`${toDelete.name} supprimé`)
      setToDelete(null)
    } catch (e: any) {
      toast(e.message || 'Erreur lors de la suppression', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Chefs"
        description="Fiches, menus et liens publics vers la carte (profil)."
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => openChef()}>
            Ajouter un chef
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={filter}
          onChange={setFilter}
          tabs={[
            { id: 'all', label: 'Tous', count: chefs ? counts.all : undefined },
            { id: 'visible', label: 'Visibles', count: chefs ? counts.visible : undefined },
            { id: 'hidden', label: 'Masqués', count: chefs ? counts.hidden : undefined },
          ]}
        />
        <SearchInput value={query} onChange={setQuery} placeholder="Rechercher nom, e-mail, ville…" className="sm:w-72" />
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={7} />
        ) : error && !chefs ? (
          <ErrorState message={error} onRetry={() => void refetch()} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ChefHat className="h-5 w-5" />}
            title={chefs && chefs.length > 0 ? 'Aucun chef ne correspond' : 'Aucun chef pour le moment'}
            description={chefs && chefs.length > 0 ? 'Essayez une autre recherche ou un autre filtre.' : 'Ajoutez votre premier chef pour commencer.'}
          />
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_70px_100px_120px_130px] gap-4 border-b border-[#E3E8EE] bg-[#F6F8FA] px-5 py-2.5 text-xs font-medium uppercase tracking-wide text-[#697386] md:grid">
              <span>Chef</span>
              <span>Ville</span>
              <span>Menus</span>
              <span>Statut</span>
              <span>Créé le</span>
              <span className="text-right">Actions</span>
            </div>
            <ul className="divide-y divide-[#EEF1F5]">
              {filtered.map((chef) => (
                <li
                  key={chef.id}
                  onClick={() => openChef(chef)}
                  className={`cursor-pointer grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 transition hover:bg-[#FAFBFC] md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_70px_100px_120px_130px] ${
                    drawer?.path.endsWith(chef.id) ? 'bg-[#FFFBE6]' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={chef.name} src={chef.profile_picture} size={36} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#0A2540]">{chef.name}</p>
                      <p className="truncate text-xs text-[#697386]">{chef.email}</p>
                      <p className="truncate text-[11px] text-[#8792A2]" title={profileLink(chef)}>
                        /explore?chef={chef.slug}
                      </p>
                      <p className="truncate text-xs text-[#8792A2] md:hidden">
                        {[chef.city, `${chef.menuCount} menu${chef.menuCount > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </div>
                  <span className="hidden truncate text-sm text-[#425466] md:block">{chef.city || '—'}</span>
                  <span className="hidden text-sm tabular-nums text-[#425466] md:block">{chef.menuCount}</span>
                  <span className="hidden md:block">
                    <Badge tone={chef.is_publicly_visible ? 'success' : 'neutral'}>
                      {chef.is_publicly_visible ? 'Visible' : 'Masqué'}
                    </Badge>
                  </span>
                  <span className="hidden text-sm text-[#697386] md:block">{shortDate(chef.created_at)}</span>
                  <div className="flex items-center justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
                    <IconButton label="Copier le lien public du profil" onClick={() => void copyLink(chef)}>
                      <Copy className="h-4 w-4" />
                    </IconButton>
                    <IconButton
                      label="Ouvrir le profil sur la carte"
                      onClick={() => window.open(profileLink(chef), '_blank', 'noopener,noreferrer')}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </IconButton>
                    <IconButton label="Modifier" onClick={() => openChef(chef)}>
                      <Pencil className="h-4 w-4" />
                    </IconButton>
                    <IconButton label="Supprimer" className="hover:!bg-red-50 hover:!text-red-600" onClick={() => setToDelete(chef)}>
                      <Trash2 className="h-4 w-4" />
                    </IconButton>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <AdminDrawer
        open={Boolean(drawer)}
        title={drawer?.title ?? ''}
        path={drawer?.path ?? null}
        onClose={closeDrawer}
        onFullScreen={() => drawer && router.push(drawer.path)}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={`Supprimer ${toDelete?.name ?? 'ce chef'} ?`}
        description="Le chef, ses menus et sa page de réservation seront définitivement supprimés. Cette action est irréversible."
        confirmLabel="Supprimer"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => !deleting && setToDelete(null)}
      />
    </div>
  )
}
