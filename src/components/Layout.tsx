import { NavLink, Outlet } from 'react-router-dom'
import { Home, ReceiptText, UserRound, Bell, Wallet, UsersRound } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import Logo from './Logo'

export default function Layout() {
  const { membre } = useAuth()
  const peutVoirTresorerie = membre?.role === 'tresorier' || membre?.role === 'president' || membre?.role === 'adjoint'
  const links = [
    { to: '/', label: 'Accueil', icon: Home },
    { to: '/depenses', label: 'Dépenses', icon: ReceiptText },
    ...(peutVoirTresorerie ? [{ to: '/tresorerie', label: 'Trésorerie', icon: Wallet }] : []),
    ...(peutVoirTresorerie ? [{ to: '/membres', label: 'Membres', icon: UsersRound }] : []),
    { to: '/profil', label: 'Profil', icon: UserRound }
  ]

  return <div className="app-shell min-h-screen bg-slate-50 pb-24 md:pb-0">
    <header className="app-header sticky top-0 z-20 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Logo className="h-12 w-12 shrink-0" />
          <div className="min-w-0"><p className="truncate font-black text-blue-950">AEERS</p><p className="truncate text-xs text-slate-500">Association des Élèves et Étudiants Ressortissants de Sokone</p></div>
        </div>
        <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-blue-900 transition hover:bg-blue-50 focus-visible:outline-blue-600" aria-label="Notifications" title="Aucune nouvelle notification"><Bell size={21} aria-hidden="true" /></button>
      </div>
      <nav aria-label="Navigation principale" className="mx-auto mt-3 hidden max-w-6xl flex-wrap gap-2 border-t border-slate-100 pt-3 md:flex">
        {links.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={({ isActive }) => `desktop-nav-link ${isActive ? 'desktop-nav-link--active' : ''}`}><Icon size={17} aria-hidden="true" /><span>{label}</span></NavLink>)}
      </nav>
    </header>
    <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7"><Outlet /></main>
    <nav aria-label="Navigation mobile" className="mobile-nav fixed bottom-0 left-0 right-0 z-30 px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className={`mx-auto grid max-w-lg gap-1 py-2 ${peutVoirTresorerie ? 'grid-cols-5' : 'grid-cols-3'}`}>
        {links.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={({ isActive }) => `mobile-nav-link ${isActive ? 'mobile-nav-link--active' : ''}`}><Icon size={19} aria-hidden="true" /><span>{label}</span></NavLink>)}
      </div>
    </nav>
  </div>
}
