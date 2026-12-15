/**
 * /api/admin/whoop/disconnect — « Déconnecter WHOOP ».
 * Admin uniquement (403 sinon). Révoque l'accès chez WHOOP (au mieux),
 * puis efface les jetons de l'admin dans whoop_tokens.
 */
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revokeAccess, supabaseTokenStore, WhoopError } from '@/lib/whoop/server'
import { resetWhoopCache } from '@/lib/whoop/cache'
import { adminUserId, forbidden, NO_STORE } from '@/lib/whoop/route-helpers'

export const runtime = 'nodejs'

export async function POST() {
  const userId = await adminUserId()
  if (!userId) return forbidden()
  try {
    const store = supabaseTokenStore(createAdminClient(), userId)
    const t = await store.read()
    if (t) await revokeAccess(t.access_token)
    await store.clear()
    resetWhoopCache(userId)
    return NextResponse.json({ ok: true }, { headers: NO_STORE })
  } catch (e) {
    console.warn(`[whoop] déconnexion en échec (${e instanceof WhoopError ? e.code : 'inconnu'})`)
    return NextResponse.json({ ok: false }, { status: 500, headers: NO_STORE })
  }
}
