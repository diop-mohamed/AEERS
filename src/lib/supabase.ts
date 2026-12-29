import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!supabaseUrl || !publishableKey) {
  throw new Error("Configuration Supabase manquante. Copie .env.example vers .env puis renseigne les variables publiques.")
}

export const supabase = createClient<Database>(supabaseUrl, publishableKey)
