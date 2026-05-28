'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types'

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [users, setUsers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [showInvite, setShowInvite] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('operator')
  const [invitePassword, setInvitePassword] = useState('')

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
      setProfile(prof)
      if (prof?.role === 'admin' || prof?.role === 'manager') {
        const { data } = await supabase.from('profiles').select('*').order('created_at')
        setUsers(data || [])
      }
      setLoading(false)
    }
    load()
  }, [])

  async function updateRole(uid: string, role: string) {
    await supabase.from('profiles').update({ role }).eq('id', uid)
    const { data } = await supabase.from('profiles').select('*').order('created_at')
    setUsers(data || [])
  }

  async function toggleActive(uid: string, current: boolean) {
    await supabase.from('profiles').update({ is_active: !current }).eq('id', uid)
    const { data } = await supabase.from('profiles').select('*').order('created_at')
    setUsers(data || [])
  }

  const ROLE_LABELS: Record<string, string> = { admin: 'Адмін', manager: 'Менеджер', operator: 'Оператор' }
  const ROLE_COLORS: Record<string, string> = { admin: 'badge-purple', manager: 'badge-blue', operator: 'badge-gray' }

  if (loading) return <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" /></div>

  if (profile?.role === 'operator') return (
    <div className="flex flex-col items-center justify-center h-64 text-gray-400">
      <span className="text-4xl mb-4">🔒</span>
      <p>Недостатньо прав для перегляду налаштувань</p>
    </div>
  )

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Налаштування</h1>
          <p className="text-sm text-gray-500 mt-1">Управління користувачами та системою</p>
        </div>
        {profile?.role === 'admin' && (
          <button onClick={() => setShowInvite(!showInvite)} className="btn-primary">+ Додати користувача</button>
        )}
      </div>

      {showInvite && (
        <div className="card mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">Новий користувач</h2>
          <p className="text-sm text-gray-500 mb-4">
            Після створення — надішліть email та пароль новому користувачу. Вони зможуть увійти через сторінку входу.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><label className="label">Email</label><input type="email" className="input" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="operator@company.com" /></div>
            <div><label className="label">Пароль</label><input type="text" className="input" value={invitePassword} onChange={e => setInvitePassword(e.target.value)} placeholder="мін. 6 символів" /></div>
            <div><label className="label">Роль</label>
              <select className="select" value={inviteRole} onChange={e => setInviteRole(e.target.value)}>
                <option value="operator">Оператор</option>
                <option value="manager">Менеджер</option>
                <option value="admin">Адмін</option>
              </select>
            </div>
          </div>
          <div className="flex gap-3 mt-4">
            <button onClick={async () => {
              if (!inviteEmail || !invitePassword) return alert('Заповніть email та пароль')
              const { error } = await supabase.auth.admin?.createUser?.({ email: inviteEmail, password: invitePassword, email_confirm: true }) || {}
              if (error) {
                // Fallback: просто зареєструвати через signUp
                alert(`Зверніться до Supabase Dashboard → Authentication → Users → Add user\nEmail: ${inviteEmail}\nPassword: ${invitePassword}`)
              } else {
                alert('Користувача створено!')
                setShowInvite(false)
              }
            }} className="btn-primary">Створити</button>
            <button onClick={() => setShowInvite(false)} className="btn">Скасувати</button>
          </div>
          <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
            💡 Або створіть користувача вручну: <strong>Supabase Dashboard → Authentication → Users → Add user</strong>
          </div>
        </div>
      )}

      <div className="card">
        <h2 className="font-semibold text-gray-900 mb-4">Користувачі системи ({users.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Ім'я</th>
                <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Email</th>
                <th className="text-left py-2 px-3 text-xs text-gray-500 font-semibold">Роль</th>
                <th className="text-center py-2 px-3 text-xs text-gray-500 font-semibold">Статус</th>
                {profile?.role === 'admin' && <th className="py-2 px-3" />}
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-xs">
                        {u.full_name?.[0] || u.email?.[0] || '?'}
                      </div>
                      <span className="font-medium">{u.full_name || '—'}</span>
                      {u.id === profile?.id && <span className="badge badge-gray text-xs">ви</span>}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-gray-500">{u.email}</td>
                  <td className="py-2.5 px-3">
                    {profile?.role === 'admin' && u.id !== profile?.id ? (
                      <select className="select w-auto text-xs py-1" value={u.role} onChange={e => updateRole(u.id, e.target.value)}>
                        <option value="operator">Оператор</option>
                        <option value="manager">Менеджер</option>
                        <option value="admin">Адмін</option>
                      </select>
                    ) : (
                      <span className={ROLE_COLORS[u.role]}>{ROLE_LABELS[u.role]}</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className={`badge ${u.is_active ? 'badge-green' : 'badge-red'}`}>
                      {u.is_active ? 'Активний' : 'Неактивний'}
                    </span>
                  </td>
                  {profile?.role === 'admin' && (
                    <td className="py-2.5 px-3">
                      {u.id !== profile?.id && (
                        <button onClick={() => toggleActive(u.id, u.is_active)} className={`btn text-xs py-1 px-2 ${u.is_active ? 'bg-red-50 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200'}`}>
                          {u.is_active ? 'Деактивувати' : 'Активувати'}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card mt-4">
        <h2 className="font-semibold text-gray-900 mb-3">Ставки комісій (згідно Положення)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="font-medium mb-2">Місячний абонемент</p>
            <p className="text-gray-500">Ціна: <strong>1 836 грн</strong></p>
            <p className="text-gray-500">Комісія оператора: <strong>128 грн (7%)</strong></p>
          </div>
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="font-medium mb-2">Квартальний абонемент</p>
            <p className="text-gray-500">Ціна: <strong>4 428 грн</strong></p>
            <p className="text-gray-500">Комісія оператора: <strong>443 грн (10%)</strong></p>
          </div>
        </div>
      </div>
    </div>
  )
}
