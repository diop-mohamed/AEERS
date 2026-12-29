# Amicale de Sokone

Application PWA React + Vite + TypeScript pour l’Association des Élèves et Étudiants Ressortissants de Sokone (AEERS).

## Installation

1. Copie `.env.example` vers `.env`.
2. Les variables Supabase publiques sont déjà indiquées dans `.env.example`.
3. Installe les dépendances avec `npm install`.
4. Lance l’application avec `npm run dev`.

## Génération des types Supabase

```powershell
npx supabase gen types typescript --project-id auknclripjxctymhvhge > src/types/database.ts
```

## Important

- Ne jamais ajouter de clé `service_role` dans l’application ou dans `.env`.
- Ne pas modifier le schéma Supabase, ses politiques RLS ou ses vues sans validation explicite. Leur état effectif doit être vérifié dans le projet Supabase avant la mise en production.
- La connexion utilise Google OAuth. Configure les URL de redirection dans Supabase Auth et dans Google Cloud avant le déploiement.
- Vérifier les politiques RLS et celles des buckets depuis le projet Supabase avant toute mise en production; le frontend ne constitue pas une frontière d'autorisation.

## Assemblage restant

Le projet comprend la connexion Google, l’inscription, les statuts, la navigation par rôle, l’annuaire réservé, les dépenses, le profil, le suivi trésorerie et l’espace bureau. La carte membre complète et plusieurs opérations de gestion restent à implémenter; toute évolution doit respecter le schéma et les autorisations existants.
