# MyTable · Plan Cursor pour la mise à jour fin 2026

Point d’entrée produit : [suivi GitHub #42](https://github.com/Raph13009/MyTable-app/issues/42). Les issues donnent les critères de validation, les pages du PDF annoté et les références au code. La maquette HTML est liée dans #32. Si une référence visuelle est inaccessible, signaler la page manquante et demander sa capture avant de figer le rendu.

## Réserver les tickets avec GitHub Issues

Raphaël distribue les tickets depuis #42. Un agent reçoit **un numéro explicite** et vérifie la réservation sur l’issue avant de coder. Les agents ne piochent pas dans la liste et ne se répartissent pas le travail entre eux. Cette règle évite que deux sessions Cursor qui utilisent le même compte GitHub se déclarent propriétaires en même temps. Un assignee GitHub peut être ajouté pour le suivi humain, mais la réservation identifie la session Cursor.

1. Raphaël vérifie que l’issue n’a ni réservation active ni branche/PR en cours, puis poste `RÉSERVÉ · Cursor A · mytable-2026/issue-27-cartes · 28/11` dans l’issue **avant** de lancer la session. Les commentaires servent de registre. Un même agent peut recevoir le ticket suivant après livraison ou libération du précédent.
2. L’agent relit l’issue et la dernière réservation. Si elle vise une autre session, si une PR existe déjà ou si l’état est ambigu, il s’arrête et demande à Raphaël de trancher.
3. L’agent signale `BLOQUÉ` ou `À RECETTER` dans l’issue, ou renvoie le texte à Raphaël s’il n’a pas les droits GitHub. La réservation reste active pendant la recette et les corrections.
4. Pour reprendre une tâche, Raphaël poste `LIBÉRÉ` après avoir arrêté l’ancienne session et indique la branche/PR à reprendre, puis inscrit la nouvelle réservation. Une ancienne date ne libère pas automatiquement un ticket.
5. Après fusion dans `end-2026`, ajouter `INTÉGRÉ · PR #…`. Garder les issues ouvertes jusqu’à la recette globale et l’intégration dans `main`. Utiliser `Refs #27` dans les PR de tickets et fermer les issues depuis la PR finale ou à la livraison.

## Branches, revue et fusion

- Base commune : `end-2026`, créée depuis `main`. Une branche par issue sous `mytable-2026/`. Exemple pour #27 : **`mytable-2026/issue-27-cartes`**. Reprendre ce nom dans la réservation.
- Chaque agent travaille dans sa propre session distante ou dans un worktree distinct. Démarrer depuis `origin/end-2026` à jour. En local, par exemple :

  ```bash
  git fetch origin
  git worktree add -b mytable-2026/issue-27-cartes ../mytable-issue-27 origin/end-2026
  ```

- Avant de modifier les fichiers, indiquer les zones touchées et les dépendances. Suivre `AGENTS.md` pour l’environnement et les tests ciblés. Si deux tickets touchent la même logique, les mettre en séquence. Signaler les blocages fonctionnels dans l’issue avec les options et leurs conséquences.
- Avant le feu vert produit, remettre le bloc de recette ci-dessous avec une démo locale, des captures ou une vidéo. Si Raphaël a besoin d’une preview hébergée, pousser uniquement la branche du ticket et ouvrir une PR brouillon vers `end-2026`.
- Après le feu vert de Raphaël, pousser la branche du ticket et ouvrir ou actualiser la PR vers `end-2026`. Raphaël valide la fusion. Les agents ne poussent pas directement sur `end-2026` ou `main`. Après une fusion qui touche leur périmètre, les agents concernés récupèrent la nouvelle base et rejouent leurs vérifications.
- Après la fusion de la PR dans `end-2026`, vérifier que GitHub affiche **Merged** et que la branche du ticket ne contient aucun travail restant. Supprimer alors la branche distante du ticket avec **Delete branch** si GitHub ne l’a pas déjà supprimée. Raphaël peut le faire au moment du merge. Si l’agent s’en charge, il attend la confirmation du merge. La PR fusionnée reste consultable.
- En local, retirer le worktree du ticket s’il est propre, puis supprimer sa branche locale. Si un squash merge empêche Git de reconnaître la branche comme fusionnée, vérifier le contenu de la PR et l’absence de commits hors PR avant toute suppression forcée. Garder la branche si la PR a été fermée sans fusion ou si du travail reste à récupérer.
- Poster `INTÉGRÉ · PR #…` sur l’issue après la fusion. L’issue reste ouverte jusqu’à la recette globale et la livraison dans `main`. Démarrer le ticket suivant sur une nouvelle branche depuis `origin/end-2026` à jour.
- En fin de mission, ouvrir une PR unique de `end-2026` vers `main`. Vérifier en préprod les parcours du #42 et l’ordre migrations, déploiement, cron, templates et bascule WordPress/GA4. Simuler les envois email/WhatsApp et le paiement. Garder les destinataires réels et Stripe production hors des essais.

## Démarrer avec deux agents

| Session | Premier ticket | Suite proposée |
| --- | --- | --- |
| Cursor A | #24 · édition des exemples de menus dans l’admin | #32 · fiche chef, puis #27 · cartes |
| Cursor B | #30 · tunnel individuel à quatre étapes | #31 · sélection des chefs annexes, puis #29 · préremplissage carte |
| Cursor C, si utile | #41 · performance de la messagerie admin | Attendre avant de prendre #21, qui peut toucher les mêmes surfaces |

Pour #30, utiliser l’étape 3 existante comme point d’intégration et convenir de son interface avec #31. Planifier ensuite #34 → #37 côté délai et attribution, #30 → #35 côté formulaires, puis la recette croisée avec #21 et #33. Répartir ces tickets après avoir vérifié leurs points communs dans `bookings`, la décision, la messagerie et les templates. #39 se valide sur les deux tunnels. Appliquer FR/EN dans chaque ticket concerné et utiliser #40 pour vérifier le passage WordPress → app et les notifications. Attendre les arbitrages consignés dans #42 avant d’activer les comportements concernés.

## Format de remise pour chaque agent

```text
Issue #XX · branche · état
Ce qui a changé
Ce que Raph doit checker (3 à 5 scénarios, résultat attendu pour chacun)
Démonstration (preview, captures ou instructions de test)
Vérifications techniques effectuées et limites
Décisions encore nécessaires et dépendances
```

Prompt de départ : « Lis `PLAN_END_2026.md`, `AGENTS.md` et l’issue #XX. Tu es Cursor A. Vérifie que la dernière réservation sur l’issue correspond à ta session et travaille uniquement sur ce ticket, dans ta branche depuis `origin/end-2026`. Fournis la remise de recette produit avant toute fusion. »
