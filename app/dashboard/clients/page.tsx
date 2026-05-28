'use client'
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { fmtDate, CLIENT_TYPE_LABELS, CLIENT_STATUS_LABELS } from '@/lib/utils'
import type { Client, Profile } from '@/types'

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ full_name: '', phone: '', car_number: '', email: '', client_type: 'new', notes: '' })

  const loadClients = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
    setProfile(prof)

    let q = supabase.from('clients').select('*, profiles!assigned_to(full_name)').order('created_at', { ascending: false })
    if (prof?.role === 'operator') q = q.eq('created_by', session.user.id)
    if (filterType) q = q.eq('client_type', filterType)
    if (filterStatus) q = q.eq('status', filterStatus)

    const { data } = await q
    let result = data || []
    if (search) result = result.filter(c =>
      c.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      c.phone?.includes(search) ||
      c.car_number?.toLowerCase().includes(search.toLowerCase())
    )
    setClients(result)
    setLoading(false)
  }, [filterType, filterStatus, search])

  useEffect(() => { loadClients() }, [loadClients])

  async function addClient(e: React.FormEvent) {
    e.preventDefault()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    await supabase.from('clients').insert({ ...form, created_by: session.user.id, assigned_to: session.user.id })
    setShowForm(false)
    setForm({ full_name: '', phone: '', car_number: '', email: '', client_type: 'new', notes: '' })
    loadClients()
  }

  async function updateClientStatus(id: string, status: string) {
    await supabase.from('clients').update({ status }).eq('id', id)
    loadClients()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Клієнти</h1>
          <p className="text-sm text-gray-500 mt-1">{clients.length} клієнтів</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">+ Новий клієнт</button>
      </div>

      {showForm && (
        <div className="card mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">Новий клієнт</h2>
          <form onSubmit={addClient} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="label">ПІБ *</label><input className="input" required value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} placeholder="Іваненко Іван Іванович" /></div>
              <div><label className="label">Телефон</label><input className="input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="+380 XX XXX XX XX" /></div>
              <div><label className="label">Номер авто</label><input className="input" value={form.car_number} onChange={e => setForm({ ...form, car_number: e.target.value })} placeholder="AA 1234 BB" /></div>
              <div><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="client@email.com" /></div>
            </div>
            <div>
              <label className="label">Тип клієнта</label>
              <select className="select" value={form.client_type} onChange={e => setForm({ ...form, client_type: e.target.value })}>
                <option value="new">Новий</option>
                <option value="migration">Міграція</option>
                <option value="returning">Повторний</option>
              </select>
            </div>
            <div><label className="label">Нотатки</label><textarea className="input" rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary">Зберегти</button>
              <button type="button" onClick={() => setShowForm(false)} className="btn">Скасувати</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="flex gap-3 mb-4 flex-wrap">
          <input className="input w-auto flex-1 min-w-48" placeholder="Пошук за ПІБ, телефоном, авто..." value={search} onChange={e => setSearch(e.target.value)} />
          <select className="select w-auto" value={filterType} onChange={e => setFilterType(e.target.value)}>
            <option value="">Всі типи</option>
            {Object.entries(CLIENT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className="select w-auto" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
            <option value="">Всі статуси</option>
            {Object.entries(CLIENT_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>

        {loading ? <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" /></div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">ПІБ</th>
                  <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Телефон</th>
                  <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Авто</th>
                  <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Тип</th>
                  <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Статус</th>
                  <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Додано</th>
                  {profile?.role !== 'operator' && <th className="py-2 px-3" />}
                </tr>
              </thead>
              <tbody>
                {clients.map(c => (
                  <tr key={c.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-2.5 px-3 font-medium">{c.full_name}</td>
                    <td className="py-2.5 px-3 text-gray-500">{c.phone || '—'}</td>
                    <td className="py-2.5 px-3 text-gray-500">{c.car_number || '—'}</td>
                    <td className="py-2.5 px-3">
                      <span className={`badge ${c.client_type === 'new' ? 'badge-green' : c.client_type === 'migration' ? 'badge-purple' : 'badge-gray'}`}>
                        {CLIENT_TYPE_LABELS[c.client_type]}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`badge ${c.status === 'verified' ? 'badge-green' : c.status === 'rejected' ? 'badge-red' : 'badge-amber'}`}>
                        {CLIENT_STATUS_LABELS[c.status]}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-gray-400">{fmtDate(c.created_at)}</td>
                    {profile?.role !== 'operator' && (
                      <td className="py-2.5 px-3">
                        {c.status === 'pending' && (
                          <div className="flex gap-1">
                            <button onClick={() => updateClientStatus(c.id, 'verified')} className="btn text-xs py-1 px-2 bg-green-50 text-green-700 border-green-200">✓</button>
                            <button onClick={() => updateClientStatus(c.id, 'rejected')} className="btn text-xs py-1 px-2 bg-red-50 text-red-700 border-red-200">✕</button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                {!clients.length && <tr><td colSpan={8} className="text-center py-8 text-gray-400">Клієнтів немає</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
