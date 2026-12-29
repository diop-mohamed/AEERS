import { useState } from 'react'
import { supabase } from '../lib/supabase'
import Logo from '../components/Logo'

export default function Connexion() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const continuerAvecGoogle = async () => {
    setBusy(true)
    setError('')
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      })
      if (error) throw error
    } catch {
      setError('Impossible de démarrer la connexion avec Google. Sur iPhone, ouvre ce lien dans Safari puis réessaie.')
      setBusy(false)
    }
  }

  return <main className="relative isolate grid min-h-screen place-items-center overflow-hidden bg-white px-5 py-10 sm:px-8">
    <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-2/3 bg-gradient-to-b from-blue-50 to-white" />
    <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-28 w-full text-blue-100" preserveAspectRatio="none" viewBox="0 0 1440 160"><path fill="currentColor" d="M0 70c240 95 480 95 720 20s480-75 720 20v50H0Z" /></svg>
    <div className="w-full max-w-md text-center">
      <Logo className="mx-auto mb-7 h-44 w-44 border-blue-100 shadow-xl sm:mb-8 sm:h-52 sm:w-52" alt="Logo AEERS" imageClassName="p-1" />
      <p className="mb-2 text-xs font-extrabold uppercase tracking-[.24em] text-blue-700">Bienvenue</p>
      <h1 className="text-4xl font-black tracking-tight text-[#0B2A6F] sm:text-5xl">AEERS</h1>
      <p className="mx-auto mt-3 max-w-sm text-base leading-7 text-slate-600">Association des Élèves et Étudiants Ressortissants de Sokone</p>
      <div className="mt-8 rounded-3xl border border-blue-100 bg-white p-5 shadow-[0_20px_60px_-30px_rgba(30,64,175,0.3)] sm:mt-10 sm:p-7">
        <button className="flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-[#1E88E5] px-5 py-4 font-bold text-white transition hover:bg-blue-700 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-blue-300 disabled:cursor-wait disabled:opacity-60" type="button" onClick={continuerAvecGoogle} disabled={busy} aria-busy={busy}>
          <svg aria-hidden="true" className="h-5 w-5 rounded-full bg-white p-0.5" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18Z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3C14.2 15.7 18.7 12.1 24 12.1Z"/></svg>
          {busy ? 'Redirection vers Google…' : 'Continuer avec Google'}
        </button>
        {error && <p className="mt-4 text-sm font-semibold text-red-700" role="alert">{error}</p>}
        <p className="mt-5 text-sm leading-6 text-slate-600">Utilise ton compte Google pour te connecter ou commencer ton inscription.</p>
      </div>
    </div>
  </main>
}
