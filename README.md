# Amicale de Sokone

Application PWA React + Vite + TypeScript pour l’Amicale des étudiants de Sokone.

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
- Ne modifier le schéma Supabase que sur demande explicite : la base, le RLS et les vues sont déjà configurés.
- Configurer dans Supabase le modèle e-mail OTP avec `{{ .Token }}` et un SMTP personnalisé avant le lancement réel.

## Assemblage restant

La structure couvre la connexion OTP, l’inscription, les statuts, la navigation par rôle, la carte membre, l’annuaire, les dépenses, le profil, le suivi trésorerie et l’espace bureau. Les écrans peuvent être enrichis avec les vues, écritures et fonctions SQL déjà disponibles sans modifier le schéma.
