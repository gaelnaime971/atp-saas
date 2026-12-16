import { notFound, redirect } from 'next/navigation'
import AdminDashboard from '@/components/admin/AdminDashboard'
import { ADMIN_HOME, isAdminPage } from '@/lib/nav/admin-pages'

/**
 * Adresse directe d'une page admin (ex. /admin/dashboard/productivite).
 * Même protection que /admin/dashboard : proxy.ts exige une session admin
 * sur tout /admin.
 */
export default async function AdminPageRoute({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params
  if (page === 'overview') redirect(ADMIN_HOME)
  if (!isAdminPage(page)) notFound()
  return <AdminDashboard initialPage={page} />
}
