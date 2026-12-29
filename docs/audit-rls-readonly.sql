-- Audit strictement en lecture seule. À exécuter dans le SQL Editor Supabase.
-- Ne crée ni ne modifie aucune table, politique, donnée ou permission.

-- 1) Tables et vues documentées : existence, RLS, FORCE RLS, options de vue.
WITH cible(schema_name, relation_name) AS (
  VALUES
    ('public', 'membres'),
    ('public', 'tuteurs'),
    ('public', 'annuaire'),
    ('public', 'cotisations'),
    ('public', 'parametres_cotisation'),
    ('public', 'depenses'),
    ('public', 'finances_resume'),
    ('public', 'historique'),
    ('public', 'etat_mensuel'),
    ('public', 'etat_dettes'),
    ('storage', 'objects')
)
SELECT
  cible.schema_name,
  cible.relation_name,
  (c.oid IS NOT NULL) AS relation_existe,
  c.relkind AS type_relation,
  c.relrowsecurity AS rls_active,
  c.relforcerowsecurity AS force_rls,
  c.reloptions AS options
FROM cible
LEFT JOIN pg_namespace n ON n.nspname = cible.schema_name
LEFT JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = cible.relation_name
ORDER BY cible.schema_name, cible.relation_name;

-- 2) Contraintes de clés étrangères et règles de suppression/conservation.
-- À examiner notamment pour vérifier que supprimer un membre n'efface pas ses paiements.
SELECT
  tc.table_schema,
  tc.table_name,
  tc.constraint_name,
  kcu.column_name,
  ccu.table_name AS referenced_table,
  ccu.column_name AS referenced_column,
  rc.delete_rule,
  rc.update_rule
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON kcu.constraint_catalog = tc.constraint_catalog
  AND kcu.constraint_schema = tc.constraint_schema
  AND kcu.constraint_name = tc.constraint_name
JOIN information_schema.constraint_column_usage ccu
  ON ccu.constraint_catalog = tc.constraint_catalog
  AND ccu.constraint_schema = tc.constraint_schema
  AND ccu.constraint_name = tc.constraint_name
JOIN information_schema.referential_constraints rc
  ON rc.constraint_catalog = tc.constraint_catalog
  AND rc.constraint_schema = tc.constraint_schema
  AND rc.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND tc.table_schema = 'public'
  AND tc.table_name IN ('membres', 'cotisations', 'tuteurs', 'depenses', 'parametres_cotisation')
ORDER BY tc.table_name, tc.constraint_name;

-- 3) Contraintes CHECK/UNIQUE (validation des montants et unicité métier).
SELECT
  n.nspname AS schema_name,
  c.relname AS relation_name,
  con.conname AS constraint_name,
  con.contype AS constraint_type,
  pg_get_constraintdef(con.oid, true) AS definition
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('membres', 'cotisations', 'parametres_cotisation', 'depenses')
  AND con.contype IN ('c', 'u', 'p')
ORDER BY c.relname, con.contype, con.conname;

-- 4) Déclencheurs non internes associés aux opérations financières et membres.
SELECT
  n.nspname AS schema_name,
  c.relname AS relation_name,
  t.tgname AS trigger_name,
  pg_get_triggerdef(t.oid, true) AS definition,
  p.proname AS function_name,
  pg_get_functiondef(p.oid) AS function_definition
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_proc p ON p.oid = t.tgfoid
WHERE NOT t.tgisinternal
  AND n.nspname = 'public'
  AND c.relname IN ('membres', 'cotisations', 'parametres_cotisation', 'depenses', 'historique')
ORDER BY c.relname, t.tgname;

-- 5) Politiques des relations ciblées, y compris les objets Storage.
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual AS using_expression,
  with_check AS check_expression
FROM pg_policies
WHERE (schemaname = 'public' AND tablename IN (
  'membres', 'tuteurs', 'annuaire', 'cotisations', 'parametres_cotisation',
  'depenses', 'finances_resume', 'historique', 'etat_mensuel', 'etat_dettes'
))
OR (schemaname = 'storage' AND tablename = 'objects')
ORDER BY schemaname, tablename, policyname;

-- 6) Configuration des buckets privés et limites/types autorisés.
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id IN ('photos', 'recus')
ORDER BY id;

-- 7) Privilèges SQL accordés aux rôles applicatifs sur les relations publiques ciblées.
SELECT
  grantee,
  table_schema,
  table_name,
  privilege_type,
  is_grantable
FROM information_schema.role_table_grants
WHERE grantee IN ('anon', 'authenticated')
  AND table_schema = 'public'
  AND table_name IN (
    'membres', 'tuteurs', 'annuaire', 'cotisations', 'parametres_cotisation',
    'depenses', 'finances_resume', 'historique', 'etat_mensuel', 'etat_dettes'
  )
ORDER BY table_name, grantee, privilege_type;
