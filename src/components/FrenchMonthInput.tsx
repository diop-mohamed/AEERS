import { useEffect, useState } from 'react'

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: string
  onValueChange: (value: string) => void
}

const toDisplayMonth = (value: string) => {
  const match = value.match(/^(\d{4})-(\d{2})$/)
  if (!match) return ''
  const formatted = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${value}-01T00:00:00`))
  return formatted.charAt(0).toLocaleUpperCase('fr') + formatted.slice(1)
}

const formatMonth = (value: string) => {
  const normalized = value.trim().toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const match = normalized.match(/^([a-z]+)\s*(\d{4})$/)
  if (!match) return value
  const months = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre']
  const monthIndex = months.indexOf(match[1])
  if (monthIndex < 0) return value
  return `${String(monthIndex + 1).padStart(2, '0')}/${match[2]}`
}

export function FrenchMonthInput({ value, onValueChange, className = '', ...props }: Props) {
  const [text, setText] = useState(toDisplayMonth(value))
  useEffect(() => setText(toDisplayMonth(value)), [value])
  return <input {...props} type="text" maxLength={20} className={`field ${className}`} value={text} placeholder="Décembre 2026" onChange={event => {
    const raw = event.target.value
    const normalized = formatMonth(raw)
    const next = normalized
    setText(next === raw ? raw : toDisplayMonth(`${next.slice(3)}-${next.slice(0, 2)}`))
    const match = next.match(/^(\d{2})\/(\d{4})$/)
    if (match && Number(match[1]) >= 1 && Number(match[1]) <= 12) onValueChange(`${match[2]}-${match[1]}`)
  }} />
}
