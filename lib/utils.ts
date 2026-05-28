import { type ClassValue, clsx } from 'clsx'

export function cn(...inputs: ClassValue[]) {
  return inputs.filter(Boolean).join(' ')
}

export const fmt = (n: number) =>
  new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n) + ' грн'

export const fmtDate = (iso: string) => {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}.${m}.${y}`
}

export const currentMonth = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export const monthLabel = (ym: string) => {
  const [y, m] = ym.split('-')
  const d = new Date(Number(y), Number(m) - 1, 1)
  return d.toLocaleString('uk-UA', { month: 'long', year: 'numeric' })
}

export const CLIENT_TYPE_LABELS = {
  new: 'Новий',
  migration: 'Міграція',
  returning: 'Повторний',
}

export const CLIENT_STATUS_LABELS = {
  pending: 'На перевірці',
  verified: 'Підтверджено',
  rejected: 'Відхилено',
}

export const CONTACT_RESULT_LABELS = {
  sale: 'Продаж',
  refused: 'Відмова',
  callback: 'Передзвонити',
  migration: 'Міграція',
  no_answer: 'Не відповів',
  other: 'Інше',
}

export const SALE_STATUS_LABELS = {
  pending: 'Очікує',
  paid: 'Оплачено',
  cancelled: 'Скасовано',
}

export const MIGRATION_STATUS_LABELS = {
  pending: 'Очікує',
  installed: 'Встановив',
  registered: 'Зареєструвався',
  completed: 'Завершено',
}

export function calcKpiBonus(kpiPercent: number): number {
  if (kpiPercent >= 200) return 15000
  if (kpiPercent >= 150) return 10000
  if (kpiPercent >= 100) return 5000
  return 0
}

export function calcQuarterlyShareBonus(monthly: number, quarterly: number): number {
  const total = monthly + quarterly
  if (total === 0) return 0
  const share = (quarterly / total) * 100
  if (share >= 35) return 5000
  if (share >= 30) return 2000
  return 0
}

export function calcMigrationBonusOperator(percent: number): number {
  if (percent >= 90) return 3000
  if (percent >= 80) return 2000
  if (percent >= 70) return 1000
  return 0
}

export function calcMigrationBonusManager(percent: number): number {
  if (percent >= 90) return 12000
  if (percent >= 80) return 7000
  if (percent >= 70) return 3000
  return 0
}
