'use client'

import { useMemo, useRef, useState } from 'react'
import {
  MAX_MENUS_PER_CHEF,
  MENU_CATEGORY_KEYS,
  MENU_CATEGORY_LABELS,
  normalizeMenuDetails,
  type MenuCategoryKey,
  type MenuDetailCategory,
  type MenuSelectionMode,
} from '@/lib/menuDetails'
import { createClient } from '@/lib/supabase/client'

export type AdminChefMenu = {
  id: string
  chef_id: string
  name: string
  name_en: string | null
  description: string | null
  description_en: string | null
  price: number | null
  photo_url: string | null
  sort_order: number | null
  details: MenuDetailCategory[] | null
}

type Draft = {
  name: string
  name_en: string
  description: string
  description_en: string
  price: string
  photo_url: string
  details: MenuDetailCategory[]
}

const emptyDraft = (): Draft => ({
  name: '',
  name_en: '',
  description: '',
  description_en: '',
  price: '',
  photo_url: '',
  details: [],
})

function draftFromMenu(menu: AdminChefMenu): Draft {
  return {
    name: menu.name || '',
    name_en: menu.name_en || '',
    description: menu.description || '',
    description_en: menu.description_en || '',
    price: menu.price === null || menu.price === undefined ? '' : String(menu.price),
    photo_url: menu.photo_url || '',
    details: normalizeMenuDetails(menu.details).map((category) => ({
      ...category,
      items: category.items.map((item) => ({ ...item })),
    })),
  }
}

function parseDraft(draft: Draft): Omit<AdminChefMenu, 'id' | 'chef_id'> | null {
  const name = draft.name.trim()
  if (!name) return null
  const parsedPrice = draft.price.trim() === '' ? null : Number.parseFloat(draft.price)
  const price = parsedPrice !== null && Number.isFinite(parsedPrice) ? parsedPrice : null
  const details = normalizeMenuDetails(draft.details)
  return {
    name,
    name_en: draft.name_en.trim() || null,
    description: draft.description.trim() || null,
    description_en: draft.description_en.trim() || null,
    price,
    photo_url: draft.photo_url.trim() || null,
    sort_order: null,
    details: details.length > 0 ? details : null,
  }
}

type ChefMenuEditorProps = {
  menus: AdminChefMenu[]
  chefId: string | null
  onChange: (menus: AdminChefMenu[]) => void
}

export function ChefMenuEditor({ menus, chefId, onChange }: ChefMenuEditorProps) {
  const supabase = createClient()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [error, setError] = useState('')

  const orderedMenus = useMemo(
    () =>
      [...menus].sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name)
      ),
    [menus]
  )

  const usedCategoryKeys = useMemo(
    () => new Set(draft.details.map((category) => category.key)),
    [draft.details]
  )
  const availableCategories = MENU_CATEGORY_KEYS.filter((key) => !usedCategoryKeys.has(key))
  const atLimit = orderedMenus.length >= MAX_MENUS_PER_CHEF && !editingId

  const resetDraft = () => {
    setDraft(emptyDraft())
    setEditingId(null)
    setError('')
  }

  const startEdit = (menu: AdminChefMenu) => {
    setEditingId(menu.id)
    setDraft(draftFromMenu(menu))
    setError('')
  }

  const renumber = (list: AdminChefMenu[]) =>
    list.map((menu, index) => ({ ...menu, sort_order: index }))

  const saveDraft = () => {
    const parsed = parseDraft(draft)
    if (!parsed) {
      setError('Le nom du menu est obligatoire.')
      return
    }
    if (editingId) {
      onChange(
        renumber(
          orderedMenus.map((menu) =>
            menu.id === editingId ? { ...menu, ...parsed } : menu
          )
        )
      )
    } else {
      if (orderedMenus.length >= MAX_MENUS_PER_CHEF) {
        setError(`Maximum ${MAX_MENUS_PER_CHEF} menus par chef.`)
        return
      }
      onChange(
        renumber([
          ...orderedMenus,
          {
            id: crypto.randomUUID(),
            chef_id: chefId || 'temp',
            ...parsed,
          },
        ])
      )
    }
    resetDraft()
  }

  const removeMenu = (menuId: string) => {
    onChange(renumber(orderedMenus.filter((menu) => menu.id !== menuId)))
    if (editingId === menuId) resetDraft()
  }

  const moveMenu = (menuId: string, direction: -1 | 1) => {
    const index = orderedMenus.findIndex((menu) => menu.id === menuId)
    const target = index + direction
    if (index < 0 || target < 0 || target >= orderedMenus.length) return
    const next = [...orderedMenus]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    onChange(renumber(next))
  }

  const addCategory = (key: MenuCategoryKey) => {
    setDraft((prev) => ({
      ...prev,
      details: [
        ...prev.details,
        { key, selection: 'included', items: [{ name_fr: '', name_en: '' }] },
      ],
    }))
  }

  const updateCategory = (index: number, patch: Partial<MenuDetailCategory>) => {
    setDraft((prev) => ({
      ...prev,
      details: prev.details.map((category, i) =>
        i === index ? { ...category, ...patch } : category
      ),
    }))
  }

  const removeCategory = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      details: prev.details.filter((_, i) => i !== index),
    }))
  }

  const moveCategory = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= draft.details.length) return
    setDraft((prev) => {
      const next = [...prev.details]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return { ...prev, details: next }
    })
  }

  const addItem = (categoryIndex: number) => {
    setDraft((prev) => ({
      ...prev,
      details: prev.details.map((category, i) =>
        i === categoryIndex
          ? { ...category, items: [...category.items, { name_fr: '', name_en: '' }] }
          : category
      ),
    }))
  }

  const updateItem = (
    categoryIndex: number,
    itemIndex: number,
    field: 'name_fr' | 'name_en',
    value: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      details: prev.details.map((category, i) => {
        if (i !== categoryIndex) return category
        return {
          ...category,
          items: category.items.map((item, j) =>
            j === itemIndex ? { ...item, [field]: value } : item
          ),
        }
      }),
    }))
  }

  const removeItem = (categoryIndex: number, itemIndex: number) => {
    setDraft((prev) => ({
      ...prev,
      details: prev.details.map((category, i) => {
        if (i !== categoryIndex) return category
        const items = category.items.filter((_, j) => j !== itemIndex)
        return { ...category, items: items.length > 0 ? items : [{ name_fr: '', name_en: '' }] }
      }),
    }))
  }

  const moveItem = (categoryIndex: number, itemIndex: number, direction: -1 | 1) => {
    setDraft((prev) => ({
      ...prev,
      details: prev.details.map((category, i) => {
        if (i !== categoryIndex) return category
        const target = itemIndex + direction
        if (target < 0 || target >= category.items.length) return category
        const items = [...category.items]
        const [item] = items.splice(itemIndex, 1)
        items.splice(target, 0, item)
        return { ...category, items }
      }),
    }))
  }

  const uploadPhoto = async (file: File) => {
    setUploadingPhoto(true)
    setError('')
    try {
      const ext = file.name.split('.').pop() || 'jpg'
      const path = `chef-menus/${chefId || 'temp'}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
      const { error: uploadError } = await supabase.storage.from('chef-profiles').upload(path, file, {
        cacheControl: '3600',
        upsert: false,
      })
      if (uploadError) throw uploadError
      const { data } = supabase.storage.from('chef-profiles').getPublicUrl(path)
      if (!data?.publicUrl) throw new Error('URL publique introuvable')
      setDraft((prev) => ({ ...prev, photo_url: data.publicUrl }))
    } catch (err: any) {
      console.error(err)
      setError(err?.message || 'Échec de l’upload de la photo')
    } finally {
      setUploadingPhoto(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[#6B7280]">
          Jusqu’à {MAX_MENUS_PER_CHEF} menus · catégories facultatives · FR / EN
        </p>
        <span className="rounded-full bg-[#FFF4CC] px-2.5 py-1 text-xs font-medium text-[#8A7400]">
          {orderedMenus.length}/{MAX_MENUS_PER_CHEF}
        </span>
      </div>

      {orderedMenus.length > 0 && (
        <div className="space-y-3">
          {orderedMenus.map((menu, index) => (
            <div
              key={menu.id}
              className={`rounded-[12px] border p-4 transition ${
                editingId === menu.id ? 'border-black bg-gray-50' : 'border-[#EAEAEA] hover:bg-gray-50'
              }`}
            >
              <div className="flex items-start gap-3">
                {menu.photo_url ? (
                  <img
                    src={menu.photo_url}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-[10px] object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[10px] bg-[#F4F4F4] text-[11px] text-[#9CA3AF]">
                    Photo
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-black">{menu.name}</h3>
                  {menu.name_en && <p className="text-xs text-[#6B7280]">EN · {menu.name_en}</p>}
                  {menu.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-[#6B7280]">{menu.description}</p>
                  )}
                  <p className="mt-1 text-xs text-[#6B7280]">
                    {menu.price != null ? `${menu.price.toFixed(2)} €/pers.` : 'Prix non renseigné'}
                    {menu.details && menu.details.length > 0
                      ? ` · ${menu.details.length} service${menu.details.length > 1 ? 's' : ''}`
                      : ''}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => moveMenu(menu.id, -1)}
                    disabled={index === 0}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#EAEAEA] bg-white text-sm disabled:opacity-40"
                    aria-label="Monter"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveMenu(menu.id, 1)}
                    disabled={index === orderedMenus.length - 1}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#EAEAEA] bg-white text-sm disabled:opacity-40"
                    aria-label="Descendre"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(menu)}
                    className="inline-flex h-9 items-center rounded-[8px] border border-[#EAEAEA] bg-white px-3 text-sm font-medium"
                  >
                    Modifier
                  </button>
                  <button
                    type="button"
                    onClick={() => removeMenu(menu.id)}
                    className="inline-flex h-9 items-center rounded-[8px] px-3 text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-[12px] border border-[#EAEAEA] bg-white p-4">
        <p className="mb-3 text-sm font-semibold">
          {editingId ? 'Modifier le menu' : 'Ajouter un menu'}
        </p>

        {atLimit ? (
          <p className="text-sm text-[#6B7280]">
            Limite de {MAX_MENUS_PER_CHEF} menus atteinte. Supprimez ou modifiez un menu existant.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  Nom (FR) *
                </label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="Ex: Menu Découverte"
                  className="h-11 w-full rounded-[10px] border border-[#EAEAEA] px-3 text-sm outline-none focus:border-black"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  Nom (EN)
                </label>
                <input
                  type="text"
                  value={draft.name_en}
                  onChange={(e) => setDraft({ ...draft, name_en: e.target.value })}
                  placeholder="e.g. Discovery menu"
                  className="h-11 w-full rounded-[10px] border border-[#EAEAEA] px-3 text-sm outline-none focus:border-black"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  Description courte (FR)
                </label>
                <textarea
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  rows={2}
                  placeholder="Sous-description affichée sur la carte"
                  className="w-full rounded-[10px] border border-[#EAEAEA] px-3 py-2.5 text-sm outline-none focus:border-black"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  Description courte (EN)
                </label>
                <textarea
                  value={draft.description_en}
                  onChange={(e) => setDraft({ ...draft, description_en: e.target.value })}
                  rows={2}
                  placeholder="Short card description"
                  className="w-full rounded-[10px] border border-[#EAEAEA] px-3 py-2.5 text-sm outline-none focus:border-black"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  Prix (€ / personne)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={draft.price}
                  onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                  placeholder="0.00"
                  className="h-11 w-full rounded-[10px] border border-[#EAEAEA] px-3 text-sm outline-none focus:border-black"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  Photo du menu
                </label>
                <div className="flex items-center gap-3">
                  {draft.photo_url ? (
                    <img
                      src={draft.photo_url}
                      alt=""
                      className="h-11 w-11 rounded-[8px] object-cover"
                    />
                  ) : null}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) void uploadPhoto(file)
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-11 items-center rounded-[10px] border border-[#EAEAEA] px-4 text-sm font-medium disabled:opacity-50"
                  >
                    {uploadingPhoto ? 'Upload…' : draft.photo_url ? 'Changer' : 'Ajouter'}
                  </button>
                  {draft.photo_url && (
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, photo_url: '' })}
                      className="text-sm text-red-600"
                    >
                      Retirer
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-[10px] border border-[#EAEAEA] bg-[#FAFAFA] p-3">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#111111]">Détail du menu (services)</p>
                {availableCategories.length > 0 && (
                  <select
                    className="h-9 rounded-[8px] border border-[#EAEAEA] bg-white px-2 text-sm"
                    defaultValue=""
                    onChange={(e) => {
                      const value = e.target.value as MenuCategoryKey
                      if (value) addCategory(value)
                      e.target.value = ''
                    }}
                  >
                    <option value="">Ajouter un service…</option>
                    {availableCategories.map((key) => (
                      <option key={key} value={key}>
                        {MENU_CATEGORY_LABELS[key].fr}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {draft.details.length === 0 ? (
                <p className="text-sm text-[#6B7280]">
                  Aucun service pour l’instant. Ajoutez Entrée, Plat, Dessert… selon le menu.
                </p>
              ) : (
                <div className="space-y-3">
                  {draft.details.map((category, categoryIndex) => (
                    <div
                      key={`${category.key}-${categoryIndex}`}
                      className="rounded-[10px] border border-[#EAEAEA] bg-white p-3"
                    >
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold">
                          {MENU_CATEGORY_LABELS[category.key].fr}
                        </p>
                        <select
                          value={category.selection}
                          onChange={(e) =>
                            updateCategory(categoryIndex, {
                              selection: e.target.value as MenuSelectionMode,
                            })
                          }
                          className="h-8 rounded-[8px] border border-[#EAEAEA] px-2 text-xs"
                        >
                          <option value="included">Tous inclus</option>
                          <option value="choice">Au choix</option>
                        </select>
                        <div className="ml-auto flex gap-1">
                          <button
                            type="button"
                            onClick={() => moveCategory(categoryIndex, -1)}
                            disabled={categoryIndex === 0}
                            className="h-8 w-8 rounded-[8px] border border-[#EAEAEA] text-xs disabled:opacity-40"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() => moveCategory(categoryIndex, 1)}
                            disabled={categoryIndex === draft.details.length - 1}
                            className="h-8 w-8 rounded-[8px] border border-[#EAEAEA] text-xs disabled:opacity-40"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() => removeCategory(categoryIndex)}
                            className="h-8 rounded-[8px] px-2 text-xs text-red-600"
                          >
                            Retirer
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {category.items.map((item, itemIndex) => (
                          <div
                            key={`${category.key}-item-${itemIndex}`}
                            className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]"
                          >
                            <input
                              type="text"
                              value={item.name_fr}
                              onChange={(e) =>
                                updateItem(categoryIndex, itemIndex, 'name_fr', e.target.value)
                              }
                              placeholder="Plat (FR)"
                              className="h-9 rounded-[8px] border border-[#EAEAEA] px-2.5 text-sm outline-none focus:border-black"
                            />
                            <input
                              type="text"
                              value={item.name_en}
                              onChange={(e) =>
                                updateItem(categoryIndex, itemIndex, 'name_en', e.target.value)
                              }
                              placeholder="Dish (EN)"
                              className="h-9 rounded-[8px] border border-[#EAEAEA] px-2.5 text-sm outline-none focus:border-black"
                            />
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => moveItem(categoryIndex, itemIndex, -1)}
                                disabled={itemIndex === 0}
                                className="h-9 w-8 rounded-[8px] border border-[#EAEAEA] text-xs disabled:opacity-40"
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                onClick={() => moveItem(categoryIndex, itemIndex, 1)}
                                disabled={itemIndex === category.items.length - 1}
                                className="h-9 w-8 rounded-[8px] border border-[#EAEAEA] text-xs disabled:opacity-40"
                              >
                                ↓
                              </button>
                              <button
                                type="button"
                                onClick={() => removeItem(categoryIndex, itemIndex)}
                                className="h-9 rounded-[8px] px-2 text-xs text-red-600"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => addItem(categoryIndex)}
                        className="mt-2 text-xs font-medium text-[#111111] underline underline-offset-2"
                      >
                        + Ajouter une proposition
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex flex-wrap gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetDraft}
                  className="inline-flex h-11 items-center rounded-[10px] border border-[#EAEAEA] px-4 text-sm font-medium"
                >
                  Annuler
                </button>
              )}
              <button
                type="button"
                onClick={saveDraft}
                disabled={!draft.name.trim()}
                className="inline-flex h-11 items-center rounded-[10px] bg-black px-5 text-sm font-medium text-white disabled:opacity-50"
              >
                {editingId ? 'Enregistrer le menu' : 'Ajouter le menu'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
