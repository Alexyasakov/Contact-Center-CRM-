'use client'
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { fmt, currentMonth, monthLabel, calcKpiBonus, calcQuarterlyShareBonus, calcMigrationBonusOperator, calcMigrationBonusManager } from '@/lib/utils'
import type { Profile, KpiResult } from '@/types'

export default function BonusesPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [kpi, setKpi] = useState<KpiResult[]>([])
  const [migPct, setMigPct] = useState(0)
  const [loading, setLoading] = useState(true)
  const [month, setMonth] = useState(currentMonth())

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(); d.setMonth(d.getMonth() - i)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })

  const loadData = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
    setProfile(prof)
    const { data: kpiData } = await supabase.rpc('calculate_kpi', { p_month: month })
    setKpi(kpiData || [])
    const { count: total } = await supabase.from('clients').select('*', { count: 'exact', head: true })
    const { count: done } = await supabase.from('migration').select('*', { count: 'exact', head: true }).eq('status', 'completed')
    setMigPct(total ? Math.round((done || 0) / total * 100) : 0)
    setLoading(false)
  }, [month])

  useEffect(() => { loadData() }, [loadData])

  const totalMonthly = kpi.reduce((s, k) => s + Number(k.monthly_count), 0)
  const totalQuarterly = kpi.reduce((s, k) => s + Number(k.quarterly_count), 0)
  const kpiPercent = totalMonthly >= 56 && totalQuarterly >= 24 ? 200 : totalMonthly >= 42 && totalQuarterly >= 18 ? 150 : totalMonthly >= 28 && totalQuarterly >= 12 ? 100 : Math.round(Math.min(totalMonthly / 28, totalQuarterly / 12) * 100)
  const kpiBonus = calcKpiBonus(kpiPercent)
  const shareBonus = calcQuarterlyShareBonus(totalMonthly, totalQuarterly)
  const managerMigBonus = calcMigrationBonusManager(migPct)
  const managerTotal = kpiBonus + shareBonus + managerMigBonus
  const opMigBonus = calcMigrationBonusOperator(migPct)

  const isBoss = profile?.role !== 'operator'
  const myKpi = kpi.find(k => k.operator_id === profile?.id)

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Премії та KPI</h1>
          <p className="text-sm text-gray-500 mt-1">{monthLabel(month)}</p>
        </div>
        <select className="select w-auto" value={month} onChange={e => setMonth(e.target.value)}>
          {months.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>

      {loading ? <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" /></div> : (
        <div className="space-y-6">

          {/* Operator own summary */}
          {!isBoss && myKpi && (
            <div className="card border-2 border-blue-200">
              <h2 className="font-semibold text-gray-900 mb-4">Моя премія — {monthLabel(month)}</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <SumRow label="Місячних" val={`${myKpi.monthly_count} × 128 грн`} amt={Number(myKpi.monthly_count) * 128} />
                <SumRow label="Квартальних" val={`${myKpi.quarterly_count} × 443 грн`} amt={Number(myKpi.quarterly_count) * 443} />
                <SumRow label="Міграційний бонус" val={`${migPct}% бази`} amt={opMigBonus} purple />
                <SumRow label="РАЗОМ" val="загальна премія" amt={Number(myKpi.sales_bonus) + opMigBonus} green total />
              </div>
            </div>
          )}

          {/* Manager summary */}
          {isBoss && (
            <div className="card border-2 border-purple-200">
              <h2 className="font-semibold text-gray-900 mb-4">Бонус начальника — {monthLabel(month)}</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <SumRow label="KPI бонус" val={`${kpiPercent}% виконання`} amt={kpiBonus} />
                <SumRow label="Частка квартальних" val={`${totalMonthly + totalQuarterly > 0 ? Math.round(totalQuarterly / (totalMonthly + totalQuarterly) * 100) : 0}%`} amt={shareBonus} />
                <SumRow label="Міграційний бонус" val={`${migPct}% бази`} amt={managerMigBonus} purple />
                <SumRow label="РАЗОМ" val="загальний бонус" amt={managerTotal} green total />
              </div>

              <div className="overflow-x-auto mt-4">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-gray-200">
                    <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Оператор</th>
                    <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">Місячних</th>
                    <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">Квартальних</th>
                    <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">Продажі</th>
                    <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">Міграція</th>
                    <th className="text-right py-2 px-3 text-xs text-gray-500 font-semibold">Разом</th>
                  </tr></thead>
                  <tbody>
                    {kpi.map(k => (
                      <tr key={k.operator_id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-2.5 px-3 font-medium">{k.operator_name}</td>
                        <td className="py-2.5 px-3 text-center">{k.monthly_count}</td>
                        <td className="py-2.5 px-3 text-center">{k.quarterly_count}</td>
                        <td className="py-2.5 px-3 text-center">{fmt(Number(k.sales_bonus))}</td>
                        <td className="py-2.5 px-3 text-center"><span className="badge badge-purple">+{fmt(opMigBonus)}</span></td>
                        <td className="py-2.5 px-3 text-right font-bold">{fmt(Number(k.sales_bonus) + opMigBonus)}</td>
                      </tr>
                    ))}
                    <tr className="bg-gray-50 font-bold border-t-2 border-gray-300">
                      <td className="py-2.5 px-3">Разом (оператори)</td>
                      <td className="py-2.5 px-3 text-center">{totalMonthly}</td>
                      <td className="py-2.5 px-3 text-center">{totalQuarterly}</td>
                      <td className="py-2.5 px-3 text-center">{fmt(kpi.reduce((s, k) => s + Number(k.sales_bonus), 0))}</td>
                      <td className="py-2.5 px-3 text-center">{fmt(opMigBonus * kpi.length)}</td>
                      <td className="py-2.5 px-3 text-right">{fmt(kpi.reduce((s, k) => s + Number(k.sales_bonus) + opMigBonus, 0))}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* KPI scale reference */}
          <div className="card">
            <h2 className="font-semibold text-gray-900 mb-4">Довідка — шкала KPI</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Премія оператора</p>
                <table className="w-full text-sm">
                  <thead><tr className="border-b"><th className="text-left py-1 text-xs text-gray-500">Тип</th><th className="text-right py-1 text-xs text-gray-500">Ціна</th><th className="text-right py-1 text-xs text-gray-500">Премія</th></tr></thead>
                  <tbody>
                    <tr className="border-b border-gray-100"><td className="py-1.5">Місячний</td><td className="text-right text-gray-500">1 836 грн</td><td className="text-right font-bold">128 грн</td></tr>
                    <tr><td className="py-1.5">Квартальний</td><td className="text-right text-gray-500">4 428 грн</td><td className="text-right font-bold">443 грн</td></tr>
                  </tbody>
                </table>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Бонус начальника</p>
                <table className="w-full text-sm">
                  <thead><tr className="border-b"><th className="text-left py-1 text-xs text-gray-500">KPI</th><th className="text-right py-1 text-xs text-gray-500">Бонус</th></tr></thead>
                  <tbody>
                    {[['100%', '5 000 грн'], ['150%', '10 000 грн'], ['200%', '15 000 грн']].map(([k, v]) => (
                      <tr key={k} className="border-b border-gray-100"><td className="py-1.5">{k}</td><td className="text-right font-bold">{v}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SumRow({ label, val, amt, green, purple, total }: { label: string; val: string; amt: number; green?: boolean; purple?: boolean; total?: boolean }) {
  return (
    <div className={`p-3 rounded-lg border ${total ? 'border-green-300 bg-green-50' : purple ? 'border-purple-200 bg-purple-50' : 'border-gray-200 bg-gray-50'}`}>
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className={`text-xl font-bold ${total ? 'text-green-700' : purple ? 'text-purple-700' : 'text-gray-900'}`}>{fmt(amt)}</p>
      <p className="text-xs text-gray-400 mt-0.5">{val}</p>
    </div>
  )
}
