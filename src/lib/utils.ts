export const formatFcfa = (value: number) =>
  `${new Intl.NumberFormat('fr-FR').format(Math.round(value))} FCFA`

export const formatDate = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(value))
    : '—'

export const monthInputValue = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

export const firstDayOfMonth = (value: string) => `${value}-01`

export const getFriendlyError = (error: unknown) => {
  const message = error instanceof Error ? error.message : ''
  if (/row-level security|permission|policy/i.test(message)) return "Vous n’avez pas l’autorisation de faire cette action."
  return 'Une erreur est survenue. Vérifie ta connexion et réessaie.'
}
