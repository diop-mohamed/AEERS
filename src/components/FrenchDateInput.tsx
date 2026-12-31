import { useEffect, useState } from 'react'

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: string
  onValueChange: (value: string) => void
}

const toDisplayDate = (value: string) => {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : ''
}

const formatDate = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

const isValidDate = (value: string) => {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (!match) return false
  const [, day, month, year] = match
  const date = new Date(`${year}-${month}-${day}T00:00:00`)
  return !Number.isNaN(date.getTime()) && date.getFullYear() === Number(year) && date.getMonth() + 1 === Number(month) && date.getDate() === Number(day)
}

export function FrenchDateInput({ value, onValueChange, className = '', ...props }: Props) {
  const [text, setText] = useState(toDisplayDate(value))
  useEffect(() => setText(toDisplayDate(value)), [value])
  return <input {...props} type="text" inputMode="numeric" maxLength={10} className={`field ${className}`} value={text} placeholder="JJ/MM/AAAA" onChange={event => {
    const next = formatDate(event.target.value)
    setText(next)
    if (isValidDate(next)) onValueChange(`${next.slice(6)}-${next.slice(3, 5)}-${next.slice(0, 2)}`)
  }} />
}

