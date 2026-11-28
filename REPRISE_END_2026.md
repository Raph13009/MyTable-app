# MyTable — Fiche de reprise fin 2026

État au 28 novembre 2026. Reprendre depuis `origin/end-2026` et le [suivi #42](https://github.com/Raph13009/MyTable-app/issues/42). La [PR #49](https://github.com/Raph13009/MyTable-app/pull/49) est un brouillon de `end-2026` vers `main`, non fusionné au moment du relevé. Tête de la PR vérifiée avant cette fiche : `62797ea`. Cursor est en pause faute de crédits. Les parcours ci-dessous peuvent être recettés en attendant sur une preview reliée à une base de test. Aucun déploiement ni changement externe n’a été effectué pour cette fiche.

## 10 tickets intégrés dans end-2026 sur 16

| Issue | PR | Changement intégré |
| --- | --- | --- |
| #24 | [#43](https://github.com/Raph13009/MyTable-app/pull/43) | Édition des menus existants depuis l’admin chef |
| #32 | [#44](https://github.com/Raph13009/MyTable-app/pull/44) | Fiche chef depuis la carte, galerie, portrait et menus |
| #27 | [#45](https://github.com/Raph13009/MyTable-app/pull/45) | Cartes chefs harmonisées mobile/desktop |
| #30 | [#46](https://github.com/Raph13009/MyTable-app/pull/46) | Réservation individuelle à 4 étapes |
| #31 | [#47](https://github.com/Raph13009/MyTable-app/pull/47) | Vignettes de chefs annexes, 3 maximum, possibilité de passer |
| #29 | [#48](https://github.com/Raph13009/MyTable-app/pull/48) | Popup Explore et préremplissage du formulaire individuel |
| #41 | [#50](https://github.com/Raph13009/MyTable-app/pull/50) | Pagination et filtres dans la messagerie admin |
| #34 | [#51](https://github.com/Raph13009/MyTable-app/pull/51) | Délai annexes 3 h, relais client et alerte ops en fin de chaîne |
| #28 | [#52](https://github.com/Raph13009/MyTable-app/pull/52) | Paramètres modifiables côté chef, quantités menus/extras et calcul des totaux |
| #33 | [#53](https://github.com/Raph13009/MyTable-app/pull/53) | Mail d’acceptation enrichi et fin des relances chefs J+1. Variante manuelle prête, branchement dépendant de #21 |

Les PR #50–#53 sont fusionnées dans `end-2026`. Cursor rapporte des builds, tests unitaires et tests navigateur sur la première vague. Plusieurs scénarios fonctionnels figurent encore comme cases à cocher dans les dernières PR. Cette fiche ne vaut pas validation de ces parcours.

## 6 tickets à terminer ou valider

| Ticket | État | Action à la reprise |
| --- | --- | --- |
| [#21](https://github.com/Raph13009/MyTable-app/issues/21) | Reprise manuelle à faire | Décider si le feu vert WhatsApp ouvre le chat ou si le chef doit accepter dans l’app sous 3 h, puis choisir le format du mail client si deux chefs sont proposés. Brancher la variante de #33. |
| [#37](https://github.com/Raph13009/MyTable-app/issues/37) | Matching global à faire | Fixer l’ordre budget/distance/convives et le comportement quand aucun menu ne tient dans le budget max. Diffusion en parallèle à trois chefs maximum et première acceptation gagnante déjà validées. |
| [#35](https://github.com/Raph13009/MyTable-app/issues/35) | 3 formulaires globaux à livrer | Reprendre les formulaires et seuils de l’issue. Recetter avec #37 avant de rediriger les CTA WordPress. |
| [#38](https://github.com/Raph13009/MyTable-app/issues/38) | Délivrabilité à diagnostiquer | Récupérer en privé un cas horodaté et les logs du fournisseur réellement utilisé (Resend/Make), idéalement l’identifiant du message ou l’erreur. Garder l’adresse client hors des issues. |
| [#39](https://github.com/Raph13009/MyTable-app/issues/39) | Partiel | Vérifier les événements individuels à 4 étapes, la popup Explore, la conversion unique et les stats admin. Le global à 3 étapes dépend de #35. Vérifier consentement, absence de données personnelles, historique à 5 étapes et séparation global/individuel. Identifier propriété GA4 et conteneur GTM, valider en Preview/DebugView, puis publier et vérifier les rapports. |
| [#40](https://github.com/Raph13009/MyTable-app/issues/40) | Partiel | Tester FR/EN depuis WordPress et en accès direct, puis jusqu’aux notifications. À coordonner avec Camille/Isabelle : configuration de la langue WordPress, liens et conservation du choix utilisateur. La bascule des CTA globaux dépend de #35/#37. |

« App OK » est le statut rapporté par Cursor pour #39/#40. Il reste à établir la couverture des critères de ces deux issues, y compris côté app. Fournir directement à Cursor le PDF annoté pour toute recette visuelle encore non recoupée, car son accès au lien Library a échoué.

## Recette fonctionnelle avant main

Utiliser une preview et une base de test avec trois rôles (client, chef, admin), plusieurs chefs, des demandes historiques et des notifications de test. Passer Stripe en test. Consigner environnement, résultat et preuve pour chaque échec.

- [ ] **Carte et fiche**. Desktop/mobile, fiche complète et partielle, galerie, fermeture et retour à la carte. Comparer aux sources. Modifier un menu en admin et vérifier qu’il réapparaît après sauvegarde et rechargement, sans doublon.
- [ ] **Réservation individuelle**. Réserver depuis une fiche et directement par URL. Tester popup avec/sans ville dans le slug, « Passer », préremplissage éditable, 4 étapes, vignettes, 0 à 3 annexes, retour arrière, note, compte neuf/existant, soumission répétée, FR/EN.
- [ ] **Prestation et paiement**. Le client lit les paramètres et garde la validation. Le chef modifie convives, menus enfants et extras, puis les quantités persistent. Recalculer un exemple à la main et comparer chat, récap et montant Stripe test. Vérifier aussi une ancienne demande sans `menu_lines` et empêcher les modifications après finalisation.
- [ ] **Délai et mails**. Tester chef principal seul, chaîne avec annexes, refus, acceptation proche de l’échéance, reprise du cron et absence de double envoi. Fin de chaîne sans chef : un mail relais client, une alerte ops, pas d’ancien mail « autres chefs ». Acceptation : mail p. 34 avec CTA utilisable, profil complet/partiel et FR/EN. À J+1, notifier la boîte ops uniquement.
- [ ] **Messagerie admin**. Liste par défaut, accès à l’historique via filtre, recherche, pagination au-delà de 40 résultats, ouverture du bon chat et contrôle avant/après du chargement.
- [ ] **À ajouter après #21/#35/#37**. Reprise au même client avec un ou deux chefs, droits et liens des mails. Formulaires globaux des trois services, seuils, cas sans chef éligible et acceptations concurrentes : une conversation gagnante et un seul mail client.
- [ ] **Analytics et langues**. Contrôler les événements en conditions de test, la distinction des formulaires et les transitions WordPress → app → mail en FR/EN.

## Actions externes et ordre de mise en production

1. **Supabase.** Valider `supabase/migrations/035_booking_menu_lines.sql` sur une base de recette, avec données anciennes. Vérifier son état puis l’appliquer sur la base hébergée cible **avant** de déployer le code #28. Si la base cible n’a pas la migration 034 de la fiche chef, vérifier aussi ce prérequis. Ne pas traiter une preview Vercel comme une sandbox si elle pointe sur la base ou les fournisseurs de production.
2. **Cron et notifications.** Vérifier sur l’environnement hébergé le job qui appelle `/api/check-fallback-bookings`, sa fréquence, son authentification et les logs. Le script Supabase du dépôt prévoit un passage horaire. Si la prod suit cette fréquence, le traitement et le mail peuvent attendre le prochain passage après l’échéance de 3 h. Vérifier la cadence réellement déployée et les liens de décision à l’échéance. Contrôler la boîte ops, les templates e-mail et le canal WhatsApp applicable avant activation.
3. **GA4/GTM et WordPress.** Valider d’abord les événements et URLs en recette. Publier les changements analytics après validation et vérifier la collecte. Basculer les CTA WordPress après mise en service des nouveaux formulaires. Coordonner les liens FR/EN et la langue avec Camille/Isabelle.
4. **Livraison.** Mettre à jour #42 et la PR #49 après recette. Décider explicitement si l’on livre un lot partiel ou le chantier complet. Fusionner dans `main` et déployer après feu vert de Raphaël. Faire une passe de contrôle après déploiement sur réservation, mail, cron, paiement et analytics.
