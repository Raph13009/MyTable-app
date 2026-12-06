# Pop-up Repas à domicile — quantités & description

## Objectif
Compléter #28 : client lecture seule convives ; chef maîtrise quantités menus/extras ; conserver `menuDetails.description` sous chaque ligne ; champ Quantité à l’ajout d’extra ; totaux = qté × PU ; sync + persistance JSONB.

## Non-objectifs
- Retirer les +/- convives côté chef
- Nouvelle migration SQL (JSONB `menu_lines` / `extras` déjà là)
- Changer la DA hors description + champ Quantité

## Design
- `BookingMenuLine.description?: string` optionnel, normalisé et persisté dans `menu_lines`
- UI : sous le nom du menu, `text-xs text-gray-600 line-clamp-2` si description
- Formulaire extra chef : Quantité (défaut 1) + normaliser via `normalizeExtraLines` à la sauvegarde API
- Client : déjà RO sur convives/enfants

## Vérifs
- Calculs unitaires `bookingMenuLines` / `calculateBookingTotal`
- POST `/api/booking-menu-lines` et `/api/booking-extras` chef-only
