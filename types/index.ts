export type Role = 'admin' | 'manager' | 'operator'

export interface Profile {
  id: string
  email: string
  full_name: string | null
  role: Role
  is_active: boolean
  created_at: string
}

export interface Client {
  id: string
  full_name: string
  phone: string | null
  car_number: string | null
  email: string | null
  client_type: 'new' | 'migration' | 'returning'
  status: 'pending' | 'verified' | 'rejected'
  app_installed: boolean
  app_registered: boolean
  notes: string | null
  assigned_to: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  profiles?: Profile
}

export interface Contact {
  id: string
  client_id: string
  operator_id: string
  result: 'sale' | 'refused' | 'callback' | 'migration' | 'no_answer' | 'other'
  notes: string | null
  contact_date: string
  created_at: string
  clients?: Client
  profiles?: Profile
}

export interface Sale {
  id: string
  client_id: string | null
  operator_id: string
  sub_type: 'monthly' | 'quarterly'
  amount: number
  commission: number
  status: 'pending' | 'paid' | 'cancelled'
  sale_date: string
  paid_date: string | null
  verified_by: string | null
  verified_at: string | null
  notes: string | null
  created_at: string
  clients?: Client
  profiles?: Profile
}

export interface Migration {
  id: string
  client_id: string
  operator_id: string
  status: 'pending' | 'installed' | 'registered' | 'completed'
  completed_at: string | null
  notes: string | null
  created_at: string
  clients?: Client
  profiles?: Profile
}

export interface Bonus {
  id: string
  user_id: string
  bonus_type: 'sales' | 'kpi' | 'migration' | 'quarterly_share'
  amount: number
  period_month: string
  description: string | null
  approved_by: string | null
  approved_at: string | null
  created_at: string
  profiles?: Profile
}

export interface KpiResult {
  operator_id: string
  operator_name: string
  monthly_count: number
  quarterly_count: number
  sales_bonus: number
  kpi_percent: number
  migration_count: number
}

export interface Settings {
  subscription_prices: { monthly: number; quarterly: number }
  commission_rates: { monthly: number; quarterly: number }
  commission_amounts: { monthly: number; quarterly: number }
  kpi_plan: { monthly_per_operator: number; quarterly_per_operator: number }
  kpi_bonus: { [key: string]: number }
  quarterly_share_bonus: { [key: string]: number }
  migration_bonus_operator: { [key: string]: number }
  migration_bonus_manager: { [key: string]: number }
  operator_count: number
}
