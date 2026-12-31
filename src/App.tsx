import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { supabase } from './lib/supabase'
import Layout from './components/Layout'
import OfflineBanner from './components/OfflineBanner'
import Connexion from './pages/Connexion'
import Inscription from './pages/Inscription'
import Statut from './pages/Statut'
import Accueil from './pages/Accueil'
import Annuaire from './pages/Annuaire'
import Depenses from './pages/Depenses'
import Profil from './pages/Profil'
import Tresorerie from './pages/Tresorerie'
import Membres from './pages/Membres'
import HistoriqueMembre from './pages/HistoriqueMembre'
import Bureau from './pages/Bureau'

const TableauDeBord = lazy(() => import('./pages/TableauDeBord'))

function AppRoutes() {
  const { session, membre, loading, authError, retryAuth } = useAuth()
  const [tutorCheck, setTutorCheck] = useState<{ memberId: string; exists: boolean } | null>(null)

  useEffect(() => {
    let active = true
    if (!membre) {
      setTutorCheck(null)
      return () => { active = false }
    }
    setTutorCheck(null)
    void supabase.from('tuteurs').select('membre_id').eq('membre_id', membre.id).maybeSingle()
      .then(({ data, error }) => {
        if (active) setTutorCheck({ memberId: membre.id, exists: !error && Boolean(data) })
      })
    return () => { active = false }
  }, [membre?.id])

  if (loading || (membre && tutorCheck?.memberId !== membre.id)) return <div className="grid min-h-screen place-items-center"><p className="font-bold text-[#0B2A6F]">Chargement…</p></div>
  if (authError) return <main className="grid min-h-screen place-items-center bg-slate-50 p-5"><section className="card w-full max-w-md text-center"><h1 className="text-xl font-black text-blue-950">Vérification requise</h1><p className="mt-2 text-sm text-slate-600" role="alert">{authError}</p><button className="primary mt-5 w-full" onClick={() => void retryAuth()}>Réessayer</button></section></main>
  if (!session) return <Routes><Route path="*" element={<Connexion />} /></Routes>
  if (!membre) return <Routes><Route path="*" element={<Inscription />} /></Routes>
  if (!membre.photo_path || !tutorCheck?.exists) return <Routes><Route path="*" element={<Inscription />} /></Routes>
  if (membre.statut !== 'valide') return <Routes><Route path="*" element={<Statut />} /></Routes>
  return <Routes><Route element={<Layout />}>
    <Route index element={<Accueil />} /><Route path="carte" element={<Navigate to="/profil" replace />} /><Route path="depenses" element={<Depenses />} /><Route path="membres" element={(membre.role === 'tresorier' || membre.role === 'president' || membre.role === 'adjoint') ? <Membres /> : <Navigate to="/" replace />} /><Route path="membres/:memberId" element={(membre.role === 'tresorier' || membre.role === 'president' || membre.role === 'adjoint') ? <HistoriqueMembre /> : <Navigate to="/" replace />} /><Route path="tableau-de-bord" element={<Suspense fallback={<p className="card text-sm text-slate-600" role="status">Chargement du tableau de bord…</p>}><TableauDeBord /></Suspense>} /><Route path="profil" element={<Profil />} />
    {(membre.role === 'tresorier' || membre.role === 'president' || membre.role === 'adjoint') && <Route path="annuaire" element={<Annuaire />} />}
    {(membre.role === 'tresorier' || membre.role === 'president' || membre.role === 'adjoint') && <Route path="tresorerie" element={<Tresorerie />} />}
    {(membre.role === 'president' || membre.role === 'adjoint') && <Route path="bureau" element={<Bureau />} />}
    <Route path="*" element={<Navigate to="/" replace />} /></Route></Routes>
}

export default function App() {
  return <AuthProvider><OfflineBanner /><AppRoutes /></AuthProvider>
}
