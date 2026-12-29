import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import Layout from './components/Layout'
import OfflineBanner from './components/OfflineBanner'
import Connexion from './pages/Connexion'
import Inscription from './pages/Inscription'
import Statut from './pages/Statut'
import Accueil from './pages/Accueil'
import Carte from './pages/Carte'
import Annuaire from './pages/Annuaire'
import Depenses from './pages/Depenses'
import Profil from './pages/Profil'
import Tresorerie from './pages/Tresorerie'
import Bureau from './pages/Bureau'

function GuardedApp() {
  const { session, membre, loading } = useAuth()
  if (loading) return <div className="grid min-h-screen place-items-center"><p className="font-bold text-teal-800">Chargement…</p></div>
  if (!session) return <Connexion />
  if (!membre) return <Inscription />
  if (membre.statut === 'en_attente' || membre.statut === 'refuse') return <Statut />
  const isTresorerie = membre.role === 'tresorier'
  const isBureau = membre.role === 'president' || membre.role === 'adjoint'
  return <Layout />
}

function AppRoutes() {
  const { session, membre, loading } = useAuth()
  if (loading) return <div className="grid min-h-screen place-items-center"><p className="font-bold text-teal-800">Chargement…</p></div>
  if (!session) return <Routes><Route path="*" element={<Connexion />} /></Routes>
  if (!membre) return <Routes><Route path="*" element={<Inscription />} /></Routes>
  if (membre.statut !== 'valide') return <Routes><Route path="*" element={<Statut />} /></Routes>
  return <Routes><Route element={<Layout />}>
    <Route index element={<Accueil />} /><Route path="carte" element={<Carte />} /><Route path="annuaire" element={<Annuaire />} /><Route path="depenses" element={<Depenses />} /><Route path="profil" element={<Profil />} />
    {(membre.role === 'tresorier') && <Route path="tresorerie" element={<Tresorerie />} />}
    {(membre.role === 'president' || membre.role === 'adjoint') && <Route path="bureau" element={<Bureau />} />}
    <Route path="*" element={<Navigate to="/" replace />} /></Route></Routes>
}

export default function App() {
  return <AuthProvider><OfflineBanner /><AppRoutes /></AuthProvider>
}
