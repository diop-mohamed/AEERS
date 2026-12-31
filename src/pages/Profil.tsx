import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { HelpCircle, LogOut, ChevronRight, UserRound, CircleUserRound, Building2, CreditCard } from 'lucide-react'
import Logo from '../components/Logo'
import CarteMembre from '../components/CarteMembre'

const roleLabels = { membre: 'Membre', secretaire: 'Secrétaire', tresorier: 'Trésorier', adjoint: 'Adjoint', president: 'Président' } as const

export default function Profil() {
  const { membre, signOut } = useAuth()
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState(false)
  const [activeMenu, setActiveMenu] = useState<'infos' | 'carte' | 'aide' | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState(false)
  useEffect(() => {
    let active = true
    const photoPath = membre?.photo_path
    setPhotoUrl(null)
    setPhotoError(false)
    if (photoPath) void (async () => {
      try {
        const { data, error } = await supabase.storage.from('photos').createSignedUrl(photoPath, 60 * 60)
        if (active) {
          setPhotoUrl(error ? null : data.signedUrl)
          setPhotoError(Boolean(error))
        }
      } catch {
        if (active) setPhotoError(true)
      }
    })()
    return () => { active = false }
  }, [membre?.photo_path])
  const handleSignOut = async () => {
    setSigningOut(true)
    setSignOutError(false)
    try { await signOut() }
    catch { setSignOutError(true) }
    finally { setSigningOut(false) }
  }

  if (!membre) return null
  return <div className="mx-auto max-w-lg space-y-5"><h1 className="text-2xl font-black text-blue-950">Profil</h1>
    <section className="flex flex-col items-center rounded-[2rem] bg-white px-5 py-8 text-center shadow-sm ring-1 ring-slate-200/80">
      <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-full bg-blue-50 ring-4 ring-white shadow-md">{photoUrl ? <img src={photoUrl} alt={`Photo de ${membre.prenom} ${membre.nom}`} className="h-full w-full object-cover" /> : <CircleUserRound size={48} className="text-blue-300" aria-hidden="true" />}</div>
      {photoError && <p className="mt-2 text-xs text-slate-500" role="status">La photo n’est pas disponible pour le moment.</p>}
      <h2 className="mt-4 text-xl font-black text-blue-950">{membre.prenom} {membre.nom}</h2>
      <span className="mt-2 inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">{roleLabels[membre.role]}</span>
      <p className="mt-3 text-sm text-slate-500">N° de membre : <span className="font-bold text-slate-700">{membre.numero_membre || '—'}</span></p>
    </section>
    <nav aria-label="Menu du profil" className="overflow-hidden rounded-[1.5rem] bg-white shadow-sm ring-1 ring-slate-200/80">
      <button type="button" onClick={() => setActiveMenu(activeMenu === 'infos' ? null : 'infos')} className="flex min-h-14 w-full items-center gap-3 border-b border-slate-100 px-4 text-left hover:bg-slate-50"><UserRound size={19} className="text-blue-700" aria-hidden="true"/><span className="flex-1 font-semibold text-slate-800">Mes informations</span><ChevronRight size={18} className="text-slate-400" aria-hidden="true"/></button>
      {activeMenu === 'infos' && <div className="border-b border-slate-100 bg-slate-50 px-4 py-4"><div className="flex items-center gap-3"><Logo className="h-10 w-10"/><div><p className="font-bold text-blue-950">Bientôt disponible</p><p className="text-sm text-slate-600">La gestion des informations du profil sera ajoutée prochainement.</p></div></div></div>}
      <button type="button" onClick={() => setActiveMenu(activeMenu === 'carte' ? null : 'carte')} className="flex min-h-14 w-full items-center gap-3 border-b border-slate-100 px-4 text-left hover:bg-slate-50"><CreditCard size={19} className="text-blue-700" aria-hidden="true"/><span className="flex-1 font-semibold text-slate-800">Ma carte membre</span><ChevronRight size={18} className="text-slate-400" aria-hidden="true"/></button>
      {activeMenu === 'carte' && <div className="border-b border-slate-100 bg-slate-50 p-3"><CarteMembre /></div>}
      {(membre.role === 'president' || membre.role === 'adjoint') && <Link to="/bureau" className="flex min-h-14 items-center gap-3 border-b border-slate-100 px-4 hover:bg-blue-50 focus-visible:outline-blue-600"><Building2 size={19} className="text-blue-700" aria-hidden="true"/><span className="flex-1 font-semibold text-slate-800">Espace bureau</span><ChevronRight size={18} className="text-slate-400" aria-hidden="true"/></Link>}
      <button type="button" onClick={() => setActiveMenu(activeMenu === 'aide' ? null : 'aide')} className="flex min-h-14 w-full items-center gap-3 border-b border-slate-100 px-4 text-left hover:bg-slate-50"><HelpCircle size={19} className="text-blue-700" aria-hidden="true"/><span className="flex-1 font-semibold text-slate-800">Aide</span><ChevronRight size={18} className="text-slate-400" aria-hidden="true"/></button>
      {activeMenu === 'aide' && <p className="border-b border-slate-100 bg-slate-50 px-4 py-4 text-sm text-slate-600">Pour obtenir de l’aide, contacte un membre du bureau de l’AEERS.</p>}
      {signOutError && <p className="border-t border-slate-100 px-4 py-3 text-sm text-slate-700" role="alert">La déconnexion n’a pas abouti. Vérifie ta connexion puis réessaie.</p>}
      <button type="button" onClick={handleSignOut} disabled={signingOut} className="flex min-h-14 w-full items-center gap-3 px-4 text-left font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-50"><LogOut size={19} aria-hidden="true"/><span>{signingOut ? 'Déconnexion…' : 'Se déconnecter'}</span></button>
    </nav>
  </div>
}
