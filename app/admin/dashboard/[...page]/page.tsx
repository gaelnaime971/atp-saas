import { notFound, redirect } from 'next/navigation'
import AdminDashboard from '@/components/admin/AdminDashboard'
import { ADMIN_HOME, adminPageFromSegments } from '@/lib/nav/admin-pages'

/**
 * Adresse directe d'une page admin (ex. /admin/dashboard/productivite,
 * /admin/dashboard/contenu-rs/studio).
 * Même protection que /admin/dashboard : proxy.ts exige une session admin
 * (rôle admin) sur tout /admin.
 */
export default async function AdminPageRoute({ params }: { params: Promise<{ page: string[] }> }) {
  const { page } = await params
  const rest = page.join('/')
  const target = adminPageFromSegments(rest)
  if (target === 'overview' || rest === 'overview') redirect(ADMIN_HOME)
  if (!target) notFound()
  return <AdminDashboard initialPage={target} />
}
