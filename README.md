# IFP Management — MVP Foundation

Application administrative de l'Institut de Formation Professionnelle (IFP).

## Décisions de projet intégrées

- Première formation : Informatique et bureautique.
- Début prévu : **6 février 2027**.
- Durée : **4 mois**, jusqu'au **6 juin 2027**.
- Groupes : samedi et dimanche.
- Frais : inscription 500 HTG ; formation 2 500 HTG.
- Accès initial : administrateur et secrétaire.
- Pas de comptes étudiants, de portail instructeur ou d'inscription publique dans le MVP.
- Langues prévues : français et anglais.
- Thèmes prévus : clair et sombre.
- Identité visuelle : bleu marine et turquoise.

## Stack

- React + TypeScript
- TanStack Start / TanStack Router
- Vite
- Tailwind CSS v4
- Supabase Auth + PostgreSQL + RLS
- Lucide React
- Vitest

## Démarrage local

Prérequis : Bun ou Node.js récent.

```bash
bun install
cp .env.example .env.local
bun run dev
```

Ouvrir http://localhost:3000.

Avec npm :

```bash
npm install
npm run dev
```

## Mode aperçu local

Pour voir l'interface avant de connecter Supabase, définir dans `.env.local` :

```env
VITE_DEMO_MODE=true
```

Identifiants de démonstration :
- E-mail : `demo@ifp.ht`
- Mot de passe : `ifp-demo-2027`

Le mode démo utilise des données locales en mémoire. Les changements disparaissent au rechargement et **ne doivent jamais être utilisés en production**.

Pour un vrai environnement, garder `VITE_DEMO_MODE=false`, puis renseigner les variables Supabase.

## Connexion Supabase

1. Utiliser exclusivement le projet Supabase Cloud dédié à IFP.
2. Copier `.env.example` vers `.env.local`.
3. Renseigner :
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
4. Appliquer la migration `supabase/migrations/202612260001_initial_ifp_schema.sql` après l'avoir relue.
5. Créer les comptes du personnel dans Supabase Auth depuis le Dashboard. L'inscription publique reste désactivée.
6. Attribuer `app_metadata.role` à chaque compte avec une opération d'administration sécurisée :
   - `admin`
   - `secretary`

**Ne jamais** utiliser `user_metadata` pour les rôles. Ne jamais mettre une clé `service_role` ou une clé secrète dans une variable `VITE_` ou dans le navigateur.

Exemple de métadonnées attendues dans le JWT :

```json
{
  "app_metadata": {
    "role": "admin"
  }
}
```

Après avoir modifié `app_metadata`, renouveler la session/le JWT du compte avant de tester les autorisations.

## Environnements

- Local : projet/configuration locale séparée.
- Preview : base de test distincte, jamais la base réelle de production.
- Production : projet Supabase Cloud IFP dédié, variables configurées dans l'environnement Production de Vercel.
- Ne jamais partager les identifiants de production dans GitHub, les prompts Copilot ou les captures d'écran.

## Modules présents dans le starter

| Module | État du starter |
|---|---|
| Connexion / rôles | Base Supabase Auth + contrôle de rôle côté client, RLS à appliquer |
| Tableau de bord | Interface initiale avec données d'exemple |
| Étudiants | Liste, recherche et formulaire de création connecté à Supabase |
| Groupes | Page de départ + schéma de données |
| Formations / modules / leçons | Page de départ + schéma de données + 5 modules initiaux |
| Calendrier / séances | Page de départ + schéma de données |
| Présences | Page de départ + schéma de données |
| Paiements | Page de départ + schéma de données |
| Rapports | Page de départ |
| Certificats | Page de départ |
| Notifications | Page de départ |
| Paramètres | Page de départ |

Les pages marquées « page de départ » sont des fondations UI, pas des fonctionnalités terminées. Ne pas utiliser ces écrans pour les opérations réelles avant leur implémentation et leurs tests.

## Structure

```text
src/
  components/       # Shell, navigation, login, UI primitives
  lib/              # Supabase, auth, types, data access, demo data
  routes/           # Pages TanStack Router
  styles/           # Tailwind CSS
supabase/
  migrations/       # Schéma initial et politiques RLS
public/
  ifp-mark.svg      # Logo original IFP
```

## Vérifications

```bash
bun run typecheck
bun run test
bun run build
```

La compilation et les tests doivent être exécutés localement après installation. Le ZIP est un scaffold source : aucune dépendance n'est préinstallée et aucun accès cloud n'est configuré.

## Sécurité — à vérifier avant toute donnée réelle

- Revoir la migration et toutes les politiques RLS.
- Tester les rôles administrateur et secrétaire séparément.
- Ajouter des tests RLS Supabase (`supabase test db`) pour SELECT/INSERT/UPDATE/DELETE.
- Vérifier que l'API Data expose uniquement les tables nécessaires et que les grants sont corrects.
- Garder les clés secrètes côté serveur uniquement.
- Configurer les environnements Preview et Production séparément.
- Activer des sauvegardes et définir une procédure de restauration.

## Roadmap conseillée avec Copilot

1. Vérifier l'installation, le routage et la compilation.
2. Finaliser Auth, profils staff et permissions.
3. Terminer CRUD étudiants et groupes.
4. Terminer programmes, modules, leçons et calendrier.
5. Construire l'appel de présence par séance.
6. Construire les paiements, reçus et soldes.
7. Ajouter rapports, certificats, notifications et journal d'activité.
8. Ajouter traductions complètes, thème persistant et accessibilité.
9. Ajouter tests unitaires, tests d'intégration et tests RLS.
10. Déployer d'abord en Preview avec une base de test, puis Production après validation.

## Notes

Ce projet est une première base de travail. Le contenu du ZIP n'a pas été connecté au compte Supabase, déployé sur Vercel ni validé contre un vrai jeu de données. Il faut installer les dépendances, appliquer la migration dans le bon projet, tester les permissions et terminer les modules avant utilisation opérationnelle.
