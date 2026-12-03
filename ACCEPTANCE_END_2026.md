# Acceptance produit — MyTable fin 2026

**Branche spéciale :** `end-2026`  
**PR livraison :** [#49](https://github.com/Raph13009/MyTable-app/pull/49) (`end-2026` → `main`)  
**Suivi :** [#42](https://github.com/Raph13009/MyTable-app/issues/42)

## Process

1. Recetter sur une **preview** branchée sur `end-2026` (+ base de test, Stripe test).
2. Pour chaque ticket : répondre dans le chat `OK #XX` ou `KO #XX — détail`.
3. Cursor marque **ACCEPTÉ PRODUIT** sur l’issue + ce fichier / canvas.
4. Quand le lot produit est OK → merge PR #49 → deploy prod.

> Tout le code est déjà sur `end-2026`. L’acceptance est un **gate**, pas un cherry-pick.

**Prérequis techniques avant prod :** migration Supabase `035_booking_menu_lines.sql` · cron `/api/check-fallback-bookings` · boîte `contact@` · Stripe test.

**Gate produit :** ACCEPTÉ LE 2026-12-03 — merge `end-2026` → `main` autorisé.  
**SQL hosted :** `034` déjà en place · `035_booking_menu_lines.sql` appliquée le 2026-12-03 (colonne `booking_requests.menu_lines` jsonb).

---

## Vague A — Carte / fiche

### #24 — Édition menus admin

- [x] Admin → chef → éditer un menu existant
- [x] Sauvegarder → recharger → menu à jour
- [x] Pas de doublon

**Statut :** ACCEPTÉ PRODUIT (2026-12-03)

### #32 — Fiche chef in-map

- [x] Explore → Voir le profil (drawer desktop / sheet mobile)
- [x] Portrait, galerie, menus, CTA book
- [x] Profil partiel OK (états vides)

**Statut :** ACCEPTÉ PRODUIT (2026-12-03) — badge « N photos de plats » retiré de la galerie

### #27 — Cartes mobile / desktop

- [x] Même design carte mobile et desktop
- [x] Cadre fermé en bas
- [x] Espace safe-area bas d’écran

**Statut :** ACCEPTÉ PRODUIT (2026-12-03) — card flottante + gap map restaurés

---

## Vague B — Réservation individuelle

### #30 — Tunnel 4 étapes

- [x] `/book/[slug]` : 4 étapes
- [x] Vignettes repas / menu
- [x] FR/EN, compte neuf + existant

**Statut :** ACCEPTÉ PRODUIT (2026-12-03) — meal time aligné hauteur date ; annexes maquette

### #31 — Chefs annexes

- [x] Cartes photo, max 3
- [x] Passer sans sélection
- [x] Retour arrière OK

**Statut :** ACCEPTÉ PRODUIT (2026-12-03)

### #29 — Préremplissage carte

- [x] Explore → popup événement
- [x] Passer / CTA → book prérempli
- [x] Champs éditables

**Statut :** ACCEPTÉ PRODUIT (2026-12-03)

---

## Vague C — Chat / prix / délais

### #28 — Maîtrise chef + quantités

- [x] Client : RO convives, pas de sous-texte format menu
- [x] Chef : qté menus / extras ; total = chat = Stripe test
- [x] Legacy sans `menu_lines` OK · mig **035** appliquée sur hosted

**Statut :** ACCEPTÉ PRODUIT (2026-12-03)

### #34 — Délais 3h + relais

- [x] Primary 3h → annexes 3h
- [x] Fin de chaîne : mail « Nous prenons le relais » + alerte `contact@`
- [x] **Pas** de mail « autres chefs à proximité »

**Statut :** ACCEPTÉ PRODUIT (2026-12-03)

### #33 — Mails accept + stop J+1 chef

- [x] Accept → mail p.34 + CTA chat
- [x] Profil partiel : sections omises si absentes
- [x] J+1 inactivité = **ops only** (pas de mail chef)

**Statut :** ACCEPTÉ PRODUIT (2026-12-03)

---

## Vague D — Admin / global / reprise

### #41 — Messagerie admin

- [x] Pas d’expirées par défaut
- [x] Filtres Expiré / Annulée
- [x] Charger plus + ouverture chat

**Statut :** ACCEPTÉ PRODUIT (2026-12-03)

### #35 — Formulaires globaux

- [x] 3 URLs : `/book/global/repas-domicile` · `/cours-cuisine` · `/chef-a-demeure` (+ hub `/book/global`)
- [x] Seuils 70 / 60 / 250 €
- [x] Tunnel détails → compte, pas d’annexes, pas de nom chef
- [x] UI alignée branding MyTable (bandeau jaune / logo)

**Statut :** ACCEPTÉ PRODUIT (2026-12-03)

### #37 — Matching global

- [x] ≤ 3 chefs contactés
- [x] 1er accept = seul chat ; 2e → indispo
- [x] 0 match → alerte ops

**Statut :** ACCEPTÉ PRODUIT (2026-12-03)

### #21 — Reprise admin

- [x] Admin → **Reprise** : demande expired / refused
- [x] 1–2 chefs ; 1er accept **in-app**
- [x] Mails chef sans compteur / sans phrases « 2 premiers »

**Statut :** ACCEPTÉ PRODUIT (2026-12-03)

---

## Vague E — Plus tard (hors gate si reportés)

### #38 — Resend / délivrabilité

- [ ] Se connecter à Resend MyTable
- [ ] 1 cas horodaté + logs

### #39 — GA4 / GTM publish

- [x] Code : funnel individuel 4 + global 3 (`form_type` / `funnel_version`) + explore brief events
- [x] Admin analytics : split individuel / global
- [ ] Console : dimensions `form_type`/`funnel_version`/`service_type`/`outcome` + key event `booking_completed` (scopes edit requis)
- [ ] GTM : publish workspace Booking Funnel (scopes Tag Manager requis)

### #40 — WordPress FR/EN + CTA

- [ ] Liens FR/EN WP → app
- [ ] CTA globaux après OK #35 / #37 (Camille / Isabelle)

---

## Tracker acceptance

| Ticket | Statut |
| --- | --- |
| #24 | ✅ ACCEPTÉ |
| #32 | ✅ ACCEPTÉ |
| #27 | ✅ ACCEPTÉ |
| #30 | ✅ ACCEPTÉ |
| #31 | ✅ ACCEPTÉ |
| #29 | ✅ ACCEPTÉ |
| #28 | ✅ ACCEPTÉ |
| #34 | ✅ ACCEPTÉ |
| #33 | ✅ ACCEPTÉ |
| #41 | ✅ ACCEPTÉ |
| #35 | ✅ ACCEPTÉ |
| #37 | ✅ ACCEPTÉ |
| #21 | ✅ ACCEPTÉ |
| #38 | reporté |
| #39 | 🟡 partiel (code livré, publish console en attente) |
| #40 | reporté |
