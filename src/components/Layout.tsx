import { NavLink, Outlet } from 'react-router-dom'
import { Home, CreditCard, Users, ReceiptText, UserRound, Building2, WalletCards } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import Logo from './Logo'

export default function Layout() {
  const { membre } = useAuth()
  const isTreasurer = membre?.role === 'tresorier'
  const isOffice = membre?.role === 'president' || membre?.role === 'adjoint'

  const links = [
    { to: '/', label: 'Accueil', icon: Home },
    { to: '/carte', label: 'Ma carte', icon: CreditCard },
    { to: '/annuaire', label: 'Annuaire', icon: Users },
    { to: '/depenses', label: 'Dépenses', icon: ReceiptText },
    ...(isTreasurer ? [{ to: '/tresorerie', label: 'Cotisations', icon: WalletCards }] : []),
    ...(isOffice ? [{ to: '/bureau', label: 'Bureau', icon: Building2 }] : []),
    { to: '/profil', label: 'Profil', icon: UserRound }
  ]

  return <div className="app-shell min-h-screen pb-32 md:pb-0">
    <header className="app-header sticky top-0 z-20 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Logo className="h-12 w-12 shrink-0" />
          <div className="min-w-0"><p className="truncate font-black text-teal-950">Amicale de Sokone</p><p className="truncate text-xs text-slate-500">{membre?.prenom} {membre?.nom}</p></div>
        </div>
      </div>
      <nav aria-label="Navigation principale" className="mx-auto mt-3 hidden max-w-6xl flex-wrap gap-2 border-t border-slate-100 pt-3 md:flex">
        {links.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={({ isActive }) => `desktop-nav-link ${isActive ? 'desktop-nav-link--active' : ''}`}><Icon size={17} aria-hidden="true" /><span>{label}</span></NavLink>)}
      </nav>
    </header>
    <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7"><Outlet /></main>
    <nav aria-label="Navigation mobile" className="mobile-nav fixed bottom-0 left-0 right-0 z-30 px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-4 gap-1 py-2 min-[440px]:grid-cols-5">
        {links.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={({ isActive }) => `mobile-nav-link ${isActive ? 'mobile-nav-link--active' : ''}`}><Icon size={19} aria-hidden="true" /><span>{label}</span></NavLink>)}
      </div>
    </nav>
  </div>
}
