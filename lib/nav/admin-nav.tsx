import type { ReactElement } from 'react'
import type { NavGroup } from '@/components/ui/AppSidebar'
import type { ShellTab } from '@/lib/ui/shell'

export type AdminPage =
  | 'overview' | 'traders' | 'results' | 'crm' | 'notes'
  | 'calendar' | 'sessions' | 'coaching' | 'revenus' | 'reports'
  | 'tasks' | 'broadcast' | 'bibliotheque' | 'bilan'
  | 'prospects' | 'pipeline' | 'content'
  | 'recap-live' | 'trading-perso' | 'settings'
  | 'terminal-agenda' | 'productivite'

// ═══════════════════════════════════════════════════════════════
// Icons (16×16 = w-4 h-4) — chemins SVG conservés à l'identique
// du monolithe AdminSidebar pour préserver l'apparence.
// ═══════════════════════════════════════════════════════════════

const IconHome     = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
const IconCalendar = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
const IconCheckbox = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
const IconUsers    = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
const IconChart    = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
const IconVideo    = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
const IconCoachVid = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" /></svg>
const IconCoin     = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
const IconReport   = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
const IconCRM      = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>
const IconNote     = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
const IconTarget   = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>
const IconPipeline = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 7.5h16.5m-16.5 4.5h16.5m-16.5 4.5h16.5M2.25 6.75A.75.75 0 003 7.5h.75a.75.75 0 000-1.5H3a.75.75 0 00-.75.75zm0 4.5a.75.75 0 00.75.75h.75a.75.75 0 000-1.5H3a.75.75 0 00-.75.75zm0 4.5a.75.75 0 00.75.75h.75a.75.75 0 000-1.5H3a.75.75 0 00-.75.75z" /></svg>
const IconMegaphone= <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" /></svg>
const IconCamera   = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" /></svg>
const IconBook     = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
const IconCheck    = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
const IconTrending = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.25 18L9 11.25l4.306 4.306a11.95 11.95 0 015.814-5.518l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" /></svg>
const IconLive     = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5m.75-9l3-1.5M12 12.75l3 1.5M12 12.75V18" /></svg>
const IconFocus    = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" strokeWidth={1.5} /><circle cx="12" cy="12" r="4.5" strokeWidth={1.5} /><circle cx="12" cy="12" r="1" strokeWidth={1.5} /></svg>
const IconSettings = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>

// ═══════════════════════════════════════════════════════════════
// Nav — 5 groupes, ACQUISITION en position 2 (priorité stratégique
// utilisateur : tunnel entrant avant les traders existants).
// ═══════════════════════════════════════════════════════════════

/** Ids du menu admin : pages du SPA admin + liens vers d'autres routes. */
export type AdminNavId = AdminPage | 'terminal-marches'

const IconGlobe = <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 21a9 9 0 100-18 9 9 0 000 18zm0 0c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3M3.5 9h17M3.5 15h17" /></svg>

export const ADMIN_NAV: NavGroup<AdminNavId>[] = [
  {
    id: 'today',
    label: 'Aujourd\'hui',
    items: [
      { id: 'overview', label: 'Vue globale', icon: IconHome },
      { id: 'productivite', label: 'Productivité', icon: IconFocus, badge: 'Nouveau' },
      { id: 'calendar', label: 'Calendrier',  icon: IconCalendar },
      { id: 'tasks',    label: 'Tâches',      icon: IconCheckbox },
    ],
  },
  {
    id: 'acquisition',
    label: 'Acquisition',
    items: [
      { id: 'prospects', label: 'Prospects',     icon: IconTarget },
      { id: 'pipeline',  label: 'Pipeline calls', icon: IconPipeline },
      { id: 'broadcast', label: 'Broadcast',     icon: IconMegaphone },
      { id: 'content',   label: 'Contenu RS',    icon: IconCamera },
    ],
  },
  {
    id: 'traders',
    label: 'Traders',
    items: [
      { id: 'traders',      label: 'Traders',            icon: IconUsers },
      { id: 'results',      label: 'Résultats',          icon: IconChart },
      { id: 'sessions',     label: 'Sessions',           icon: IconVideo },
      { id: 'coaching',     label: 'Coaching vidéo',     icon: IconCoachVid },
      { id: 'bilan',        label: 'Bilan compétences',  icon: IconCheck },
      { id: 'bibliotheque', label: 'Bibliothèque',       icon: IconBook },
    ],
  },
  {
    id: 'business',
    label: 'Business',
    items: [
      { id: 'revenus', label: 'Revenus',       icon: IconCoin },
      { id: 'reports', label: 'Rapports',      icon: IconReport },
      { id: 'crm',     label: 'Vue CRM',       icon: IconCRM },
      { id: 'notes',   label: 'Notes privées', icon: IconNote },
    ],
  },
  {
    // Espace Marchés (ATP Terminal) : vraie route, ouverte à l'admin même
    // quand TERMINAL_ACCESS le masque aux membres.
    id: 'terminal',
    label: 'Terminal',
    items: [
      { id: 'terminal-marches', label: 'Terminal Marchés', icon: IconGlobe, href: '/dashboard/marches' },
      { id: 'terminal-agenda', label: 'Agenda Terminal', icon: IconCalendar },
    ],
  },
]

// Items admin hors nav (footer sidebar).
// TRADING PERSO : décollé du flux business — c'est l'activité de trading
// perso du user, pas le suivi des élèves. Groupé avec Paramètres pour
// signaler "outils latéraux".
export const ADMIN_FOOTER_ITEMS: { id: AdminPage; label: string; icon: ReactElement }[] = [
  { id: 'trading-perso', label: 'Trading Perso',     icon: IconTrending },
  { id: 'recap-live',    label: 'Récap Trade Live',  icon: IconLive },
  { id: 'settings',      label: 'Paramètres',        icon: IconSettings },
]

/**
 * Barre d'onglets mobile (< 768 px) de l'admin : 4 raccourcis + Menu.
 * Les écrans du quotidien : vue globale, prospects, pipeline des calls,
 * traders.
 */
export const ADMIN_TABS: ShellTab<AdminNavId>[] = [
  { id: 'overview', label: 'Accueil' },
  { id: 'prospects', label: 'Prospects' },
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'traders', label: 'Traders' },
]
