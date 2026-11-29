# Suivi : fonctions masquées et points à reprendre

Ce qui est volontairement caché ou inachevé dans le dashboard, et ce qu'il faut pour le réactiver. Aucune donnée personnelle ici.

## Masqué

| Depuis | Quoi | Où | Pourquoi | Pour le réactiver |
|---|---|---|---|---|
| 29/11/2026 | 3 interrupteurs de notification de « Mon compte » (rappel checklist pré-open, rappel saisie de session, messages de Gaël) | `components/dashboard/pages/Compte.tsx`, constante `SHOW_NOTIFICATION_SETTINGS = false` (code conservé) | État local seulement : rien n'est enregistré et aucune notification n'est envoyée. Les afficher laissait croire qu'ils marchaient. | Créer la fonction d'envoi (rappels et messages), enregistrer les choix du membre (colonnes `profiles` ou table dédiée, non protégées), puis passer la constante à `true` et brancher les interrupteurs sur l'enregistrement (`lib/account/profile-update.ts`). Remettre « et tes notifications » dans l'étape « Paramètre ton compte » de `WelcomeModal.tsx`. |

## Migrations

- **29/11/2026, audit des migrations contre la prod** : une seule différence, la règle RLS « Admin manages own google tokens » de `google_calendar_tokens` (migration `20260511000001_coaching_video_system`) absente en prod. Sans effet : la table n'est lue et écrite qu'avec la clé service, et sans règle RLS aucun compte connecté n'y accède directement (plus strict que prévu).
- Avant chaque mise en prod qui ajoute une migration : appliquer le SQL dans le SQL Editor, puis vérifier (bug du 29/11 : colonnes `billing_*` de la migration du 31/03 jamais appliquées ; même cas en octobre pour la table `payouts`).
