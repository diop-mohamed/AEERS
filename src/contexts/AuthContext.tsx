import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Membre } from '../types'

type AuthState = {
  session: Session | null
  membre: Membre | null
  loading: boolean
  authError: string | null
  refreshMember: () => Promise<void>
  retryAuth: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [membre, setMembre] = useState<Membre | null>(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)
  const requestId = useRef(0)
  const authEventRevision = useRef(0)

  const syncSession = useCallback(async (nextSession: Session | null) => {
    const request = ++requestId.current
    setSession(nextSession)
    setMembre(null)
    setAuthError(null)
    if (!nextSession) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const { data, error } = await supabase.from('membres')
        .select('id, email, nom, prenom, telephone, photo_path, situation, etablissement, filiere, localite, statut, role, numero_membre, date_inscription, date_validation')
        .eq('id', nextSession.user.id)
        .maybeSingle()
      if (request !== requestId.current) return
      if (error) {
        setMembre(null)
        setAuthError('Impossible de vérifier ton profil. Réessaie avant de continuer.')
      } else {
        setMembre(data)
      }
    } catch {
      if (request === requestId.current) {
        setMembre(null)
        setAuthError('Impossible de vérifier ton profil. Vérifie ta connexion puis réessaie.')
      }
    } finally {
      if (request === requestId.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventRevision.current += 1
      void syncSession(nextSession)
    })
    const initialRevision = authEventRevision.current
    let active = true
    void (async () => {
      try {
        const { data: sessionData, error } = await supabase.auth.getSession()
        if (!active || authEventRevision.current !== initialRevision) return
        if (error) {
          setSession(null)
          setMembre(null)
          setAuthError('Impossible de vérifier la session. Réessaie avant de continuer.')
          setLoading(false)
          return
        }
        await syncSession(sessionData.session)
      } catch {
        if (!active || authEventRevision.current !== initialRevision) return
        setSession(null)
        setMembre(null)
        setAuthError('Impossible de vérifier la session. Vérifie ta connexion puis réessaie.')
        setLoading(false)
      }
    })()
    return () => { active = false; data.subscription.unsubscribe(); requestId.current += 1 }
  }, [syncSession])

  const refreshMember = useCallback(async () => {
    if (session) await syncSession(session)
  }, [session, syncSession])

  const retryAuth = useCallback(async () => {
    const revision = authEventRevision.current
    setLoading(true)
    setAuthError(null)
    try {
      const { data, error } = await supabase.auth.getSession()
      if (revision !== authEventRevision.current) return
      if (error) throw error
      await syncSession(data.session)
    } catch {
      if (revision !== authEventRevision.current) return
      setSession(null)
      setMembre(null)
      setAuthError('Impossible de vérifier la session. Vérifie ta connexion puis réessaie.')
      setLoading(false)
    }
  }, [syncSession])

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }

  return <AuthContext.Provider value={{ session, membre, loading, authError, refreshMember, retryAuth, signOut }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth doit être utilisé dans AuthProvider')
  return value
}
