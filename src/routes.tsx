import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from '@/components/AppLayout'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { OpportunityListPage } from '@/features/opportunities/OpportunityListPage'
import { OpportunityFormPage } from '@/features/opportunities/OpportunityFormPage'
import { OpportunityDetailPage } from '@/features/opportunities/OpportunityDetailPage'
import { CalendarPage } from '@/features/calendar/CalendarPage'
import { SettingsPage } from '@/features/settings/SettingsPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="opportunities" element={<OpportunityListPage />} />
        <Route path="opportunities/new" element={<OpportunityFormPage />} />
        <Route path="opportunities/:id/edit" element={<OpportunityFormPage />} />
        <Route path="opportunities/:id" element={<OpportunityDetailPage />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
