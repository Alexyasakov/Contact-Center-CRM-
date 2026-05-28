'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { fmt, currentMonth, monthLabel, calcKpiBonus, calcQuarterlyShareBonus } from '@/lib/utils'
import type { Profile, KpiResult } from '@/types'

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [kpi, setKpi] = useState<KpiResult[]>([])
  const [loading, setLoading] = useState(true)
  const month = currentMonth()

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
      setProfile(prof)
      const { data: kpiData } = await supabase.rpc('calculate_kpi', { p_month: month })
      setKpi(kpiData || [])
      setLoading(false)
    }
    load()
  }, [month])

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>

  const isBoss = profile?.role !== 'operator'
  const myKpi = kpi.find(k => k.operator_id === profile?.id)
  const totalMonthly = kpi.reduce((s, k) => s + Number(k.monthly_count), 0)
  const totalQuarterly = kpi.reduce((s, k) => s + Number(k.quarterly_count), 0)
  const totalBonus = kpi.reduce((s, k) => s + Number(k.sales_bonus), 0)
  const share = totalMonthly + totalQuarterly > 0 ? Math.round(totalQuarterly / (totalMonthly + totalQuarterly) * 100) : 0
  const kpiPercent = isBoss ? (totalMonthly >= 56 && totalQuarterly >= 24 ? 200 : totalMonthly >= 42 && totalQuarterly >= 18 ? 150 : totalMonthly >= 28 && totalQuarterly >= 12 ? 100 : Math.round(Math.min(totalMonthly / 28, totalQuarterly / 12) * 100)) : 0
  const managerBonus = calcKpiBonus(kpiPercent) + calcQuarterlyShareBonus(totalMonthly, totalQuarterly)

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Огляд</h1>
        <p className="text-gray-500 text-sm mt-1">{monthLabel(month)}</p>
      </div>

      {/* Operator view */}
      {!isBoss && myKpi && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCard label="Місячних" value={String(myKpi.monthly_count)} sub="× 128 грн" />
            <MetricCard label="Квартальних" value={String(myKpi.quarterly_count)} sub="× 443 грн" />
            <MetricCard label="Моя премія" value={fmt(Number(myKpi.sales_bonus))} sub="підтверджені" green />
            <MetricCard label="Міграцій" value={String(myKpi.migration_count)} sub="завершено" />
          </div>
          <KpiBar monthly={Number(myKpi.monthly_count)} quarterly={Number(myKpi.quarterly_count)} />
        </div>
      )}

      {/* Manager/Admin view */}
      {isBoss && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCard label="Місячних (відділ)" value={String(totalMonthly)} sub={`план 28`} />
            <MetricCard label="Квартальних (відділ)" value={String(totalQuarterly)} sub={`план 12`} />
            <MetricCard label="Фонд премій" value={fmt(totalBonus)} sub="оператори" green />
            <MetricCard label="Частка квартальних" value={`${share}%`} sub={share >= 35 ? '+5000 грн бонус' : share >= 30 ? '+2000 грн бонус' : 'ціль 30%+'} />
          </div>

          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-gray-900">KPI відділу — {kpiPercent}%</h2>
              <span className={`badge ${kpiPercent >= 200 ? 'badge-green' : kpiPercent >= 100 ? 'badge-blue' : 'badge-red'}`}>
                {kpiPercent >= 200 ? '200%' : kpiPercent >= 150 ? '150%' : kpiPercent >= 100 ? '100%' : `${kpiPercent}%`}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 mb-2">
              <div className="bg-blue-600 h-3 rounded-full transition-all" style={{ width: `${Math.min(100, kpiPercent / 2)}%` }} />
            </div>
            <div className="flex justify-between text-xs text-gray-500">
              <span>0%</span><span>100%</span><span>150%</span><span>200%</span>
            </div>
            <div className="mt-4 p-3 bg-blue-50 rounded-lg">
              <p className="text-sm font-medium text-blue-800">Ваш бонус: {fmt(managerBonus)}</p>
              <p className="text-xs text-blue-600 mt-0.5">KPI {fmt(calcKpiBonus(kpiPercent))} + частка квартальних {fmt(calcQuarterlyShareBonus(totalMonthly, totalQuarterly))}</p>
            </div>
          </div>

          <div className="card">
            <h2 className="font-semibold text-gray-900 mb-4">Оператори — поточний місяць</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Оператор</th>
                    <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">Місячних</th>
                    <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">Квартальних</th>
                    <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">KPI</th>
                    <th className="text-right py-2 px-3 text-xs text-gray-500 font-semibold">Премія</th>
                  </tr>
                </thead>
                <tbody>
                  {kpi.map(k => {
                    const opKpi = Number(k.monthly_count) >= 14 && Number(k.quarterly_count) >= 6 ? 200 :
                      Number(k.monthly_count) >= 10 && Number(k.quarterly_count) >= 4 ? 150 :
                      Number(k.monthly_count) >= 7  && Number(k.quarterly_count) >= 3 ? 100 : null
                    return (
                      <tr key={k.operator_id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-2.5 px-3 font-medium">{k.operator_name}</td>
                        <td className="py-2.5 px-3 text-center">{k.monthly_count}</td>
                        <td className="py-2.5 px-3 text-center">{k.quarterly_count}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`badge ${opKpi === 200 ? 'badge-green' : opKpi ? 'badge-blue' : 'badge-red'}`}>
                            {opKpi ? `${opKpi}%` : '—'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold">{fmt(Number(k.sales_bonus))}</td>
                      </tr>
                    )
                  })}
                  <tr className="bg-gray-50 font-bold">
                    <td className="py-2.5 px-3">Разом</td>
                    <td className="py-2.5 px-3 text-center">{totalMonthly}</td>
                    <td className="py-2.5 px-3 text-center">{totalQuarterly}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`badge ${kpiPercent >= 100 ? 'badge-green' : 'badge-red'}`}>{kpiPercent}%</span>
                    </td>
                    <td className="py-2.5 px-3 text-right">{fmt(totalBonus)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function MetricCard({ label, value, sub, green }: { label: string; value: string; sub: string; green?: boolean }) {
  return (
    <div className="card">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className={`text-2xl font-bold ${green ? 'text-green-700' : 'text-gray-900'}`}>{value}</p>
      <p className="text-xs text-gray-400 mt-1">{sub}</p>
    </div>
  )
}

function KpiBar({ monthly, quarterly }: { monthly: number; quarterly: number }) {
  const planM = 7, planQ = 3
  const pct = Math.min(200, Math.round(Math.min(monthly / planM, quarterly / planQ) * 100))
  const level = monthly >= 14 && quarterly >= 6 ? '200%' : monthly >= 10 && quarterly >= 4 ? '150%' : monthly >= 7 && quarterly >= 3 ? '100%' : null
  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <span className="font-semibold text-gray-900">Мій KPI</span>
        <span className={`badge ${level === '200%' ? 'badge-green' : level ? 'badge-blue' : 'badge-red'}`}>
          {level || `${pct}%`}
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-3 mb-1">
        <div className="bg-blue-600 h-3 rounded-full transition-all" style={{ width: `${Math.min(100, pct / 2)}%` }} />
      </div>
      <p className="text-xs text-gray-500 mt-2">
        {!level ? `До 100%: ще ${Math.max(0, planM - monthly)} міс. та ${Math.max(0, planQ - quarterly)} кварт.` : 'Ціль виконано!'}
      </p>
    </div>
  )
}
