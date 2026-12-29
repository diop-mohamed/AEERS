import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ReceiptText } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { formatDate, formatFcfa } from '../lib/utils'
import type { FinancesResume, Recette } from '../types'

type Summary = Pick<FinancesResume, 'solde' | 'total_cotisations' | 'total_recettes' | 'total_depenses'>
type ExpenseChartRow = { categorie: string | null; montant: number; date_depense: string }
type IncomeChartRow = Pick<Recette, 'id' | 'intitule' | 'provenance' | 'categorie' | 'montant' | 'date_recette'>
type CategoryTotal = { name: string; total: number }
const pageSize = 500

async function fetchExpenses(): Promise<ExpenseChartRow[]> {
  const result: ExpenseChartRow[] = []
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from('depenses').select('categorie, montant, date_depense').order('date_depense', { ascending: true }).range(offset, offset + pageSize - 1)
    if (error) throw error
    const batch = data ?? []
    result.push(...batch)
    if (batch.length < pageSize) return result
  }
}

async function fetchIncome(): Promise<IncomeChartRow[]> {
  const result: IncomeChartRow[] = []
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from('recettes').select('id, intitule, provenance, categorie, montant, date_recette').order('date_recette', { ascending: false }).range(offset, offset + pageSize - 1)
    if (error) throw error
    const batch = data ?? []
    result.push(...batch)
    if (batch.length < pageSize) return result
  }
}

const categoryTotals = (rows: { categorie: string | null; montant: number }[]): CategoryTotal[] => {
  const totals = new Map<string, number>()
  rows.forEach(row => {
    const name = row.categorie?.trim() || 'Sans catégorie'
    totals.set(name, (totals.get(name) ?? 0) + row.montant)
  })
  return [...totals].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total)
}
const formatAxisAmount = (value: number) => new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(value)

export default function TableauDeBord() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [expenses, setExpenses] = useState<ExpenseChartRow[]>([])
  const [income, setIncome] = useState<IncomeChartRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    void (async () => {
      setLoading(true)
      setError(false)
      try {
        const [summaryResult, expenseRows, incomeRows] = await Promise.all([
          supabase.from('finances_resume').select('solde, total_cotisations, total_recettes, total_depenses').limit(1).maybeSingle(),
          fetchExpenses(),
          fetchIncome(),
        ])
        if (!active) return
        if (summaryResult.error) throw summaryResult.error
        setSummary(summaryResult.data)
        setExpenses(expenseRows)
        setIncome(incomeRows)
      } catch {
        if (active) setError(true)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [])

  const expensesByCategory = useMemo(() => categoryTotals(expenses), [expenses])
  const incomeByCategory = useMemo(() => categoryTotals(income), [income])
  const expensesByMonth = useMemo(() => {
    const now = new Date()
    const months = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (11 - index), 1)
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      return { key, mois: new Intl.DateTimeFormat('fr-FR', { month: 'short', year: '2-digit' }).format(date), montant: 0 }
    })
    const values = new Map(months.map(month => [month.key, month]))
    expenses.forEach(row => {
      const key = row.date_depense.slice(0, 7)
      const month = values.get(key)
      if (month) month.montant += row.montant
    })
    return months
  }, [expenses])

  return <div className="space-y-5">
    <header className="rounded-[1.75rem] bg-gradient-to-br from-[#0B2A6F] to-[#1E88E5] p-5 text-white shadow-lg sm:p-7"><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-100">Finances de l’association</p><h1 className="mt-1 text-2xl font-black">Tableau de bord</h1><p className="mt-2 text-sm text-blue-50">Vue d’ensemble des cotisations, autres recettes et dépenses.</p></header>
    {error && <p className="card text-sm text-slate-700" role="alert">Impossible de charger le tableau de bord. Vérifie tes autorisations et ta connexion.</p>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Résumé financier">
      <article className="card"><p className="text-sm font-semibold text-slate-500">Solde</p><p className="mt-1 text-xl font-black text-blue-950">{loading ? 'Chargement…' : summary ? formatFcfa(summary.solde) : '—'}</p></article>
      <article className="card"><p className="text-sm font-semibold text-slate-500">Cotisations encaissées</p><p className="mt-1 text-xl font-black text-blue-950">{loading ? 'Chargement…' : summary ? formatFcfa(summary.total_cotisations) : '—'}</p></article>
      <article className="card"><p className="text-sm font-semibold text-slate-500">Autres entrées</p><p className="mt-1 text-xl font-black text-blue-950">{loading ? 'Chargement…' : summary ? formatFcfa(summary.total_recettes) : '—'}</p></article>
      <article className="card"><p className="text-sm font-semibold text-slate-500">Dépenses</p><p className="mt-1 text-xl font-black text-blue-950">{loading ? 'Chargement…' : summary ? formatFcfa(summary.total_depenses) : '—'}</p></article>
    </section>

    <section className="grid gap-4 xl:grid-cols-2" aria-label="Graphiques financiers">
      <article className="card space-y-3"><div><h2 className="font-black text-blue-950">Dépenses par catégorie</h2><p className="text-xs text-slate-500">Montants cumulés depuis le début</p></div>{loading ? <p className="py-8 text-center text-sm text-slate-500" role="status">Chargement du graphique…</p> : expensesByCategory.length ? <ResponsiveContainer width="100%" height={Math.max(220, expensesByCategory.length * 42)}><BarChart data={expensesByCategory} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 8 }}><CartesianGrid stroke="#eaf0fb" horizontal={false} /><XAxis type="number" tickFormatter={formatAxisAmount} tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="name" width={105} tick={{ fontSize: 11 }} /><Tooltip formatter={(value) => [formatFcfa(Number(value)), 'Montant']} /><Bar dataKey="total" name="Dépenses" fill="#1E88E5" radius={[0, 7, 7, 0]} maxBarSize={26} /></BarChart></ResponsiveContainer> : <p className="py-8 text-center text-sm text-slate-500">Aucune dépense à représenter.</p>}</article>
      <article className="card space-y-3"><div><h2 className="font-black text-blue-950">Dépenses par mois</h2><p className="text-xs text-slate-500">Évolution sur les douze derniers mois</p></div>{loading ? <p className="py-8 text-center text-sm text-slate-500" role="status">Chargement du graphique…</p> : <ResponsiveContainer width="100%" height={260}><BarChart data={expensesByMonth} margin={{ top: 8, right: 8, bottom: 6, left: 0 }}><CartesianGrid stroke="#eaf0fb" vertical={false} /><XAxis dataKey="mois" tick={{ fontSize: 10 }} interval={0} /><YAxis tickFormatter={formatAxisAmount} tick={{ fontSize: 10 }} width={48} /><Tooltip formatter={(value) => [formatFcfa(Number(value)), 'Dépenses']} /><Bar dataKey="montant" name="Dépenses" fill="#0B2A6F" radius={[6, 6, 0, 0]} maxBarSize={30} /></BarChart></ResponsiveContainer>}</article>
      <article className="card space-y-3 xl:col-span-2"><div><h2 className="font-black text-blue-950">Autres entrées par catégorie</h2><p className="text-xs text-slate-500">Montants cumulés depuis le début</p></div>{loading ? <p className="py-8 text-center text-sm text-slate-500" role="status">Chargement du graphique…</p> : incomeByCategory.length ? <ResponsiveContainer width="100%" height={Math.max(210, incomeByCategory.length * 42)}><BarChart data={incomeByCategory} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 8 }}><CartesianGrid stroke="#eaf0fb" horizontal={false} /><XAxis type="number" tickFormatter={formatAxisAmount} tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="name" width={105} tick={{ fontSize: 11 }} /><Tooltip formatter={(value) => [formatFcfa(Number(value)), 'Montant']} /><Bar dataKey="total" name="Autres entrées" fill="#1E88E5" radius={[0, 7, 7, 0]} maxBarSize={26} /></BarChart></ResponsiveContainer> : <p className="py-8 text-center text-sm text-slate-500">Aucune autre entrée à représenter.</p>}</article>
    </section>

    <section className="card space-y-3" aria-labelledby="income-list-title"><div><h2 id="income-list-title" className="font-black text-blue-950">Autres entrées enregistrées</h2><p className="text-sm text-slate-600">Liste en lecture seule des recettes de l’association.</p></div>{loading ? <p className="text-sm text-slate-500" role="status">Chargement des entrées…</p> : income.length ? <div className="space-y-2">{income.map(row => <article key={row.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-blue-50 p-4"><div className="min-w-0"><h3 className="break-words font-bold text-blue-950">{row.intitule}</h3><p className="mt-1 text-sm text-slate-600">{row.provenance} · {row.categorie || 'Sans catégorie'}</p><p className="mt-1 text-xs text-slate-500">{formatDate(row.date_recette)}</p></div><strong className="shrink-0 text-blue-950">{formatFcfa(row.montant)}</strong></article>)}</div> : <div className="rounded-2xl bg-slate-50 py-8 text-center"><ReceiptText size={23} className="mx-auto text-blue-700" aria-hidden="true" /><p className="mt-2 font-semibold text-slate-700">Aucune autre entrée enregistrée.</p></div>}</section>
  </div>
}
