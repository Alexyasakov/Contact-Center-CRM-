'use client'
import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

const ROLE_LABELS: Record<string, string> = { admin: 'Адмін', manager: 'Менеджер', operator: 'Оператор' }
const ROLE_COLORS: Record<string, string> = { admin: 'badge-purple', manager: 'badge-blue', operator: 'badge-gray' }

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, role, is_active')
        .eq('id', user.id)
        .single()

      if (error || !data) {
        console.error('Profile error:', error)
        router.push('/login')
        return
      }

      setProfile(data)
      setLoading(false)
    }
    load()
  }, [router])

  async function logout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f7f8fa' }}>
      <div style={{ width: 32, height: 32, border: '3px solid #e5e7eb', borderTopColor: '#2563eb', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )

  const isAdmin = profile?.role === 'admin'
  const isManager = profile?.role === 'manager' || isAdmin

  const NAV = [
    { href: '/dashboard',           icon: '📊', label: 'Огляд' },
    { href: '/dashboard/clients',   icon: '👥', label: 'Клієнти' },
    { href: '/dashboard/sales',     icon: '💰', label: 'Продажі' },
    { href: '/dashboard/migration', icon: '🔄', label: 'Міграція' },
    { href: '/dashboard/bonuses',   icon: '🏆', label: 'Премії' },
    ...(isManager ? [{ href: '/dashboard/settings', icon: '⚙️', label: 'Налаштування' }] : []),
  ]

  const initials = profile?.full_name?.[0]?.toUpperCase() || profile?.email?.[0]?.toUpperCase() || '?'

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#f7f8fa' }}>
      {/* Sidebar */}
      <aside style={{ width: 220, flexShrink: 0, background: 'white', borderRight: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Logo */}
        <div style={{ padding: '16px', borderBottom: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 20 }}>📞</span>
          <span style={{ fontWeight: 700, fontSize: 13, color: '#111' }}>CRM Контакт-центр</span>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '12px 8px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV.map(item => {
            const active = pathname === item.href
            return (
              <Link key={item.href} href={item.href} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '8px 12px', borderRadius: 8,
                fontSize: 13, fontWeight: active ? 600 : 400,
                color: active ? '#1d4ed8' : '#555',
                background: active ? '#eff6ff' : 'transparent',
                textDecoration: 'none',
                transition: 'all 0.15s',
              }}>
                <span>{item.icon}</span>
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* User */}
        <div style={{ padding: '12px 16px', borderTop: '1px solid #e5e7eb' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              background: '#dbeafe', color: '#1e40af',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 700, fontSize: 13, flexShrink: 0
            }}>
              {initials}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#111', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {profile?.full_name || profile?.email?.split('@')[0] || 'Користувач'}
              </div>
              <div style={{
                display: 'inline-flex', alignItems: 'center',
                padding: '1px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, marginTop: 2,
                background: isAdmin ? '#f5f3ff' : isManager ? '#eff6ff' : '#f3f4f6',
                color: isAdmin ? '#5b21b6' : isManager ? '#1e40af' : '#374151',
              }}>
                {ROLE_LABELS[profile?.role] || 'Оператор'}
              </div>
            </div>
          </div>
          <button onClick={logout} style={{
            width: '100%', padding: '6px 12px', borderRadius: 8,
            border: '1px solid #e5e7eb', background: 'white',
            fontSize: 12, fontWeight: 500, color: '#555',
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
          }}>
            Вийти
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main style={{ flex: 1, overflow: 'auto', padding: 24 }}>
        {children}
      </main>
    </div>
  )
}
