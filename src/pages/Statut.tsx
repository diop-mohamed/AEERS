import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import Logo from '../components/Logo'

export default function Statut() {
  const { membre, signOut } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const refuse = membre?.statut === 'refuse'
  const handleSignOut = async () => {
    setBusy(true)
    setError(false)
    try { await signOut() }
    catch { setError(true) }
    finally { setBusy(false) }
  }
  return <main className="relative isolate grid min-h-screen place-items-center overflow-hidden bg-gradient-to-b from-blue-50 to-white px-4 py-10">
    <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-28 w-full text-blue-100" preserveAspectRatio="none" viewBox="0 0 1440 160"><path fill="currentColor" d="M0 70c240 95 480 95 720 20s480-75 720 20v50H0Z" /></svg>
    <div className="w-full max-w-md text-center">
      <Logo className="mx-auto mb-7 h-36 w-36 border-blue-100 shadow-lg sm:h-44 sm:w-44" alt="Logo AEERS" />
      <div className="rounded-3xl border border-blue-100 bg-white p-6 shadow-[0_20px_60px_-35px_rgba(30,64,175,0.35)] sm:p-8">
        <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-blue-50 text-2xl font-black text-blue-700" aria-hidden="true">{refuse ? '!' : '◷'}</div>
        <p className="text-xs font-extrabold uppercase tracking-[.18em] text-blue-700">AEERS · Sokone</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-[#0B2A6F]">{refuse ? 'Inscription refusée' : 'Ton inscription est en attente de validation'}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">{refuse ? 'Contacte le bureau de l’Amicale pour plus d’informations sur ta demande.' : 'Le bureau doit valider ton inscription avant que tu puisses accéder à l’application.'}</p>
        {error && <p className="mt-4 text-sm text-slate-700" role="alert">La déconnexion n’a pas abouti. Vérifie ta connexion puis réessaie.</p>}
        <button disabled={busy} className="mt-7 w-full rounded-2xl bg-[#1E88E5] px-5 py-4 font-bold text-white transition hover:bg-blue-700 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-blue-300 disabled:opacity-50" onClick={() => void handleSignOut()}>{busy ? 'Déconnexion…' : 'Se déconnecter'}</button>
      </div>
    </div>
  </main>
}
