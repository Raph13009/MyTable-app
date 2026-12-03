'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Mini cache « stale-while-revalidate » pour l’admin.
 * - Les données déjà vues s’affichent instantanément, puis se rafraîchissent en arrière-plan.
 * - Les requêtes identiques en cours sont dédupliquées.
 * - `prefetch` réchauffe le cache avant même que l’onglet soit ouvert.
 */

type Entry<T> = { data?: T; ts: number; promise?: Promise<T> }

const store = new Map<string, Entry<unknown>>()
const listeners = new Map<string, Set<() => void>>()
const fetchers = new Map<string, () => Promise<unknown>>()

const DEFAULT_TTL = 60_000

function notify(key: string) {
  listeners.get(key)?.forEach((listener) => listener())
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Erreur inconnue'
}

export function loadQuery<T>(key: string, fetcher: () => Promise<T>, force = false): Promise<T> {
  const current = store.get(key) as Entry<T> | undefined
  if (!force && current?.promise) return current.promise
  fetchers.set(key, fetcher)

  const promise = fetcher().then(
    (data) => {
      store.set(key, { data, ts: Date.now() })
      notify(key)
      return data
    },
    (error) => {
      const latest = store.get(key) as Entry<T> | undefined
      if (latest) store.set(key, { data: latest.data, ts: latest.ts })
      notify(key)
      throw error
    }
  )

  store.set(key, { data: current?.data, ts: current?.ts ?? 0, promise })
  notify(key)
  return promise
}

export function prefetchQuery<T>(key: string, fetcher: () => Promise<T>, ttl = DEFAULT_TTL) {
  const entry = store.get(key)
  if (entry?.promise) return
  if (entry?.data !== undefined && Date.now() - entry.ts < ttl) return
  void loadQuery(key, fetcher).catch(() => undefined)
}

export function setQueryData<T>(key: string, updater: (previous: T | undefined) => T) {
  const entry = store.get(key) as Entry<T> | undefined
  store.set(key, { data: updater(entry?.data), ts: Date.now(), promise: entry?.promise })
  notify(key)
}

export function invalidateQuery(key: string) {
  const entry = store.get(key)
  if (entry) store.set(key, { ...entry, ts: 0 })
}

export function clearAdminCache() {
  store.clear()
  fetchers.clear()
}

/** Re-télécharge toutes les données actuellement affichées (bouton « Actualiser »). */
export async function refreshActiveQueries() {
  const keys = [...listeners.entries()].filter(([, set]) => set.size > 0).map(([key]) => key)
  await Promise.allSettled(
    keys.flatMap((key) => {
      const fetcher = fetchers.get(key)
      return fetcher ? [loadQuery(key, fetcher, true)] : []
    })
  )
}

type Options = { ttl?: number }

export function useAdminQuery<T>(key: string | null, fetcher: () => Promise<T>, options: Options = {}) {
  const ttl = options.ttl ?? DEFAULT_TTL
  const [, setTick] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  useEffect(() => {
    if (!key) return
    const set = listeners.get(key) ?? new Set<() => void>()
    const listener = () => setTick((n) => n + 1)
    set.add(listener)
    listeners.set(key, set)
    return () => {
      set.delete(listener)
    }
  }, [key])

  useEffect(() => {
    if (!key) return
    setError(null)
    const entry = store.get(key)
    const fresh = entry?.data !== undefined && Date.now() - entry.ts < ttl
    if (fresh) return
    loadQuery(key, () => fetcherRef.current()).catch((e) => setError(errorMessage(e)))
  }, [key, ttl])

  const refetch = useCallback(async () => {
    if (!key) return
    try {
      setError(null)
      await loadQuery(key, () => fetcherRef.current(), true)
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [key])

  const entry = key ? (store.get(key) as Entry<T> | undefined) : undefined
  return {
    data: entry?.data,
    loading: key !== null && entry?.data === undefined && !error,
    refreshing: Boolean(entry?.promise),
    error,
    refetch,
  }
}
