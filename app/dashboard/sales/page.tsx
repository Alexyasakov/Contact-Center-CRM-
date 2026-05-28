'use client'
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { fmt, fmtDate, SALE_STATUS_LABELS, currentMonth } from '@/lib/utils'
import type { Sale, Profile } from '@/types'

const COMMISSION = { monthly: 128, quarterly: 443 }
const PRICES = { monthly: 1836, quarterly: 4428 }

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [filterMonth, setFilterMonth] = useState(currentMonth())
  const [filterStatus, setFilterStatus] = useState('')

  const [form, setForm] = useState({
    client_full_name: '', client_phone: '', client_car: '',
    sub_type: 'monthly' as 'monthly' | 'quarterly',
    sale_date: new Date().toISOString().slice(0, 10),
    status: 'pending' as 'pending' | 'paid' | 'cancelled',
    notes: '',
  })

  const loadSales = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
    setProfile(prof)

    let q = supabase.from('sales').select('*, clients(*), profiles(*)')
    if (prof?.role === 'operator') q = q.eq('operator_id', session.user.id)
    if (filterMonth) q = q.gte('sale_date', filterMonth + '-01').lte('sale_date', filterMonth + '-31')
    if (filterStatus) q = q.eq('status', filterStatus)
    q = q.order('sale_date', { ascending: false })

    const { data } = await q
    setSales(data || [])
    setLoading(false)
  }, [filterMonth, filterStatus])

  useEffect(() => { loadSales() }, [loadSales])

  async function addSale(e: React.FormEvent) {
    e.preventDefault()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return

    // Знайти або створити клієнта
    let clientId = null
    if (form.client_phone) {
      const { data: existing } = await supabase.from('clients').select('id').eq('phone', form.client_phone).single()
      if (existing) {
        clientId = existing.id
      } else {
        const { data: newClient } = await supabase.from('clients').insert({
          full_name: form.client_full_name || 'Без імені',
          phone: form.client_phone,
          car_number: form.client_car,
          client_type: 'new',
          status: 'pending',
          created_by: session.user.id,
        }).select().single()
        clientId = newClient?.id
      }
    }

    await supabase.from('sales').insert({
      client_id: clientId,
      operator_id: session.user.id,
      sub_type: form.sub_type,
      amount: PRICES[form.sub_type],
      commission: COMMISSION[form.sub_type],
      status: form.status,
      sale_date: form.sale_date,
      paid_date: form.status === 'paid' ? form.sale_date : null,
      notes: form.notes,
    })

    setShowForm(false)
    setForm({ client_full_name: '', client_phone: '', client_car: '', sub_type: 'monthly', sale_date: new Date().toISOString().slice(0, 10), status: 'pending', notes: '' })
    loadSales()
  }

  async function updateStatus(id: string, status: string) {
    await supabase.from('sales').update({
      status,
      paid_date: status === 'paid' ? new Date().toISOString().slice(0, 10) : null,
      verified_by: profile?.id,
      verified_at: status === 'paid' ? new Date().toISOString() : null,
    }).eq('id', id)
    loadSales()
  }

  const totalBonus = sales.filter(s => s.status === 'paid').reduce((sum, s) => sum + s.commission, 0)
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(); d.setMonth(d.getMonth() - i)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Продажі</h1>
          <p className="text-sm text-gray-500 mt-1">Облік продажів абонементів</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          + Новий продаж
        </button>
      </div>

      {showForm && (
        <div className="card mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">Новий продаж</h2>
          <form onSubmit={addSale} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="label">ПІБ клієнта</label>
                <input className="input" placeholder="Іваненко Іван" value={form.client_full_name} onChange={e => setForm({ ...form, client_full_name: e.target.value })} />
              </div>
              <div>
                <label className="label">Телефон</label>
                <input className="input" placeholder="+380 XX XXX XX XX" value={form.client_phone} onChange={e => setForm({ ...form, client_phone: e.target.value })} />
              </div>
              <div>
                <label className="label">Номер авто</label>
                <input className="input" placeholder="AA 1234 BB" value={form.client_car} onChange={e => setForm({ ...form, client_car: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="label">Тип абонемента</label>
                <select className="select" value={form.sub_type} onChange={e => setForm({ ...form, sub_type: e.target.value as 'monthly' | 'quarterly' })}>
                  <option value="monthly">Місячний — 128 грн</option>
                  <option value="quarterly">Квартальний — 443 грн</option>
                </select>
              </div>
              <div>
                <label className="label">Дата продажу</label>
                <input type="date" className="input" value={form.sale_date} onChange={e => setForm({ ...form, sale_date: e.target.value })} />
              </div>
              <div>
                <label className="label">Статус</label>
                <select className="select" value={form.status} onChange={e => setForm({ ...form, status: e.target.value as 'pending' | 'paid' | 'cancelled' })}>
                  <option value="pending">Очікує оплати</option>
                  <option value="paid">Оплачено</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Нотатки</label>
              <textarea className="input" rows={2} placeholder="Додаткова інформація..." value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
            </div>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary">Зберегти</button>
              <button type="button" onClick={() => setShowForm(false)} className="btn">Скасувати</button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
        <div className="card"><p className="text-xs text-gray-500 mb-1">Оплачено (місяць)</p><p className="text-2xl font-bold text-green-700">{fmt(totalBonus)}</p><p className="text-xs text-gray-400">премія оператора</p></div>
        <div className="card"><p className="text-xs text-gray-500 mb-1">Записів</p><p className="text-2xl font-bold text-gray-900">{sales.length}</p><p className="text-xs text-gray-400">за обраний період</p></div>
        <div className="card"><p className="text-xs text-gray-500 mb-1">Очікує</p><p className="text-2xl font-bold text-amber-600">{sales.filter(s => s.status === 'pending').length}</p><p className="text-xs text-gray-400">не підтверджено</p></div>
      </div>

      <div className="card">
        <div className="flex gap-3 mb-4 flex-wrap">
          <select className="select w-auto" value={filterMonth} onChange={e => setFilterMonth(e.target.value)}>
            {months.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          <select className="select w-auto" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
            <option value="">Всі статуси</option>
            {Object.entries(SALE_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>

        {loading ? <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" /></div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Дата</th>
                  {profile?.role !== 'operator' && <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Оператор</th>}
                  <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Клієнт</th>
                  <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Тип</th>
                  <th className="text-right py-2 px-3 text-xs text-gray-500 font-semibold">Премія</th>
                  <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">Статус</th>
                  {profile?.role !== 'operator' && <th className="py-2 px-3" />}
                </tr>
              </thead>
              <tbody>
                {sales.map(s => (
                  <tr key={s.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-2.5 px-3 text-gray-500">{fmtDate(s.sale_date)}</td>
                    {profile?.role !== 'operator' && <td className="py-2.5 px-3">{(s as any).profiles?.full_name || '—'}</td>}
                    <td className="py-2.5 px-3">
                      <div className="font-medium">{(s as any).clients?.full_name || '—'}</div>
                      <div className="text-xs text-gray-400">{(s as any).clients?.phone || ''}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`badge ${s.sub_type === 'quarterly' ? 'badge-amber' : 'badge-blue'}`}>
                        {s.sub_type === 'monthly' ? 'Місячний' : 'Квартальний'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold">{fmt(s.commission)}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`badge ${s.status === 'paid' ? 'badge-green' : s.status === 'cancelled' ? 'badge-red' : 'badge-amber'}`}>
                        {SALE_STATUS_LABELS[s.status]}
                      </span>
                    </td>
                    {profile?.role !== 'operator' && (
                      <td className="py-2.5 px-3">
                        {s.status === 'pending' && (
                          <div className="flex gap-1">
                            <button onClick={() => updateStatus(s.id, 'paid')} className="btn text-xs py-1 px-2 bg-green-50 text-green-700 border-green-200">✓</button>
                            <button onClick={() => updateStatus(s.id, 'cancelled')} className="btn text-xs py-1 px-2 bg-red-50 text-red-700 border-red-200">✕</button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                {!sales.length && (
                  <tr><td colSpan={8} className="text-center py-8 text-gray-400">Продажів немає</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
