import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!supabaseUrl || !publishableKey) {
  throw new Error("Configuration Supabase manquante. Copie .env.example vers .env puis renseigne les variables publiques.")
}

export const supabase = createClient(supabaseUrl, publishableKey)
