'use client'
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { fmtDate, calcMigrationBonusOperator, calcMigrationBonusManager, fmt } from '@/lib/utils'
import type { Migration, Profile } from '@/types'

const STATUS_LABELS = { pending: 'Очікує', installed: 'Встановив', registered: 'Зареєструвався', completed: 'Завершено' }
const STATUS_NEXT = { pending: 'installed', installed: 'registered', registered: 'completed' } as Record<string, string>

export default function MigrationPage() {
  const [migrations, setMigrations] = useState<Migration[]>([])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [totalClients, setTotalClients] = useState(0)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [clientSearch, setClientSearch] = useState('')
  const [clientResults, setClientResults] = useState<any[]>([])
  const [selectedClient, setSelectedClient] = useState<any>(null)

  const loadData = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
    setProfile(prof)

    let q = supabase.from('migration').select('*, clients(*), profiles!operator_id(full_name)')
    if (prof?.role === 'operator') q = q.eq('operator_id', session.user.id)
    const { data } = await q.order('created_at', { ascending: false })
    setMigrations(data || [])

    const { count } = await supabase.from('clients').select('*', { count: 'exact', head: true })
    setTotalClients(count || 0)
    setLoading(false)
  }, [])

  useEffect(() => { loadData() }, [loadData])

  async function searchClients(q: string) {
    if (!q) { setClientResults([]); return }
    const { data } = await supabase.from('clients').select('*')
      .or(`full_name.ilike.%${q}%,phone.ilike.%${q}%,car_number.ilike.%${q}%`)
      .eq('client_type', 'migration').limit(5)
    setClientResults(data || [])
  }

  async function addMigration() {
    if (!selectedClient) return
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    await supabase.from('migration').insert({ client_id: selectedClient.id, operator_id: session.user.id, status: 'pending' })
    setShowForm(false); setSelectedClient(null); setClientSearch(''); setClientResults([])
    loadData()
  }

  async function advanceStatus(id: string, current: string) {
    const next = STATUS_NEXT[current]
    if (!next) return
    await supabase.from('migration').update({
      status: next,
      completed_at: next === 'completed' ? new Date().toISOString() : null,
    }).eq('id', id)
    loadData()
  }

  const completed = migrations.filter(m => m.status === 'completed').length
  const migPct = totalClients > 0 ? Math.round(completed / totalClients * 100) : 0
  const opBonus = calcMigrationBonusOperator(migPct)
  const mgrBonus = calcMigrationBonusManager(migPct)

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Міграція бази</h1>
          <p className="text-sm text-gray-500 mt-1">Переведення клієнтів у новий додаток</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">+ Додати міграцію</button>
      </div>

      {/* Migration progress */}
      <div className="card mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-gray-900">Прогрес міграції</h2>
          <span className={`badge ${migPct >= 90 ? 'badge-green' : migPct >= 70 ? 'badge-blue' : 'badge-amber'}`}>{migPct}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-4 mb-3">
          <div className="bg-green-500 h-4 rounded-full transition-all" style={{ width: `${migPct}%` }} />
        </div>
        <div className="flex justify-between text-xs text-gray-500 mb-4">
          <span>0%</span><span className="text-amber-600">70% (+бонус)</span><span className="text-blue-600">80%</span><span className="text-green-600">90%</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-3 bg-gray-50 rounded-lg"><p className="text-2xl font-bold">{completed}</p><p className="text-xs text-gray-500">Завершено</p></div>
          <div className="text-center p-3 bg-gray-50 rounded-lg"><p className="text-2xl font-bold">{totalClients}</p><p className="text-xs text-gray-500">Всього клієнтів</p></div>
          <div className="text-center p-3 bg-green-50 rounded-lg"><p className="text-2xl font-bold text-green-700">{fmt(opBonus)}</p><p className="text-xs text-gray-500">Бонус оператора</p></div>
          <div className="text-center p-3 bg-blue-50 rounded-lg"><p className="text-2xl font-bold text-blue-700">{fmt(mgrBonus)}</p><p className="text-xs text-gray-500">Бонус начальника</p></div>
        </div>

        {/* Milestone table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-gray-200">
              <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Рівень</th>
              <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">Бонус оператора</th>
              <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">Бонус начальника</th>
              <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">Статус</th>
            </tr></thead>
            <tbody>
              {[70, 80, 90].map(lvl => (
                <tr key={lvl} className={`border-b border-gray-100 ${migPct >= lvl ? 'bg-green-50' : ''}`}>
                  <td className="py-2 px-3 font-medium">{lvl}% бази</td>
                  <td className="py-2 px-3 text-center">{fmt(calcMigrationBonusOperator(lvl))}</td>
                  <td className="py-2 px-3 text-center">{fmt(calcMigrationBonusManager(lvl))}</td>
                  <td className="py-2 px-3 text-center">
                    <span className={`badge ${migPct >= lvl ? 'badge-green' : 'badge-gray'}`}>{migPct >= lvl ? '✓ Досягнуто' : 'Не досягнуто'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="card mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">Додати клієнта до міграції</h2>
          <div className="relative mb-4">
            <label className="label">Пошук клієнта (migration-клієнт)</label>
            <input className="input" placeholder="ПІБ, телефон або авто..." value={clientSearch}
              onChange={e => { setClientSearch(e.target.value); searchClients(e.target.value) }} />
            {clientResults.length > 0 && (
              <div className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1">
                {clientResults.map(c => (
                  <button key={c.id} className="w-full text-left px-4 py-2 hover:bg-gray-50 text-sm border-b border-gray-100 last:border-0"
                    onClick={() => { setSelectedClient(c); setClientSearch(c.full_name); setClientResults([]) }}>
                    <span className="font-medium">{c.full_name}</span>
                    <span className="text-gray-400 ml-2">{c.phone} · {c.car_number}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {selectedClient && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 text-sm">
              <p className="font-medium text-blue-800">{selectedClient.full_name}</p>
              <p className="text-blue-600">{selectedClient.phone} · {selectedClient.car_number}</p>
            </div>
          )}
          <div className="flex gap-3">
            <button onClick={addMigration} disabled={!selectedClient} className="btn-primary">Додати</button>
            <button onClick={() => { setShowForm(false); setSelectedClient(null); setClientSearch('') }} className="btn">Скасувати</button>
          </div>
        </div>
      )}

      <div className="card">
        <h2 className="font-semibold text-gray-900 mb-4">Список міграцій ({migrations.length})</h2>
        {loading ? <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" /></div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-gray-200">
                <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Клієнт</th>
                {profile?.role !== 'operator' && <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Оператор</th>}
                <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Статус</th>
                <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Додано</th>
                <th className="py-2 px-3" />
              </tr></thead>
              <tbody>
                {migrations.map(m => (
                  <tr key={m.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-2.5 px-3">
                      <div className="font-medium">{(m as any).clients?.full_name || '—'}</div>
                      <div className="text-xs text-gray-400">{(m as any).clients?.phone} · {(m as any).clients?.car_number}</div>
                    </td>
                    {profile?.role !== 'operator' && <td className="py-2.5 px-3 text-gray-500">{(m as any).profiles?.full_name || '—'}</td>}
                    <td className="py-2.5 px-3">
                      <span className={`badge ${m.status === 'completed' ? 'badge-green' : m.status === 'registered' ? 'badge-blue' : m.status === 'installed' ? 'badge-amber' : 'badge-gray'}`}>
                        {STATUS_LABELS[m.status]}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-gray-400">{fmtDate(m.created_at)}</td>
                    <td className="py-2.5 px-3">
                      {m.status !== 'completed' && (
                        <button onClick={() => advanceStatus(m.id, m.status)} className="btn text-xs py-1 px-2">
                          → {STATUS_LABELS[STATUS_NEXT[m.status]]}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {!migrations.length && <tr><td colSpan={6} className="text-center py-8 text-gray-400">Міграцій немає</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
