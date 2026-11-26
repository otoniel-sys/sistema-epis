import Link from 'next/link'
import { Bell } from 'lucide-react'
import { connection } from 'next/server'
import prisma from '@/lib/prisma'
import { APP_TIME_ZONE, DAY_MS } from '@/lib/format'
import { ThemeToggle } from './ThemeToggle'

async function getAlertCounts() {
  const now = new Date()
  const in7Days = new Date(now.getTime() + 7 * DAY_MS)
  try {
    const [expired, dueSoon] = await Promise.all([
      prisma.assignment.count({ where: { status: 'ACTIVE', expirationDate: { lt: now } } }),
      prisma.assignment.count({ where: { status: 'ACTIVE', expirationDate: { gte: now, lte: in7Days } } }),
    ])
    return { expired, dueSoon }
  } catch {
    // A barra superior nunca deve derrubar a página se o banco oscilar
    return null
  }
}

export async function Topbar() {
  // Sempre por requisição: os contadores não podem ficar congelados no build
  await connection()
  const counts = await getAlertCounts()
  const today = new Date().toLocaleDateString('pt-BR', {
    timeZone: APP_TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  const total = counts ? counts.expired + counts.dueSoon : 0
  const tone = counts?.expired ? 'bad' : counts?.dueSoon ? 'warn' : 'ok'

  const summary = !counts
    ? 'Não foi possível carregar os alertas'
    : total === 0
    ? 'Nenhum EPI vencido ou vencendo em 7 dias'
    : [
        counts.expired ? `${counts.expired} vencido${counts.expired > 1 ? 's' : ''}` : null,
        counts.dueSoon ? `${counts.dueSoon} vence${counts.dueSoon > 1 ? 'm' : ''} em 7 dias` : null,
      ].filter(Boolean).join(', ')

  return (
    <header className="topbar">
      <span className="topbar-date">{today}</span>
      <div className="topbar-right">
        <Link href="/#alertas" className={`alert-pill tone-${tone}`} title="Ver vencimentos de EPIs">
          <Bell size={16} aria-hidden />
          <span>{summary}</span>
          {total > 0 && <b className="alert-count">{total}</b>}
        </Link>
        <ThemeToggle />
        <div className="user-chip">
          <div className="user-avatar" aria-hidden>TS</div>
          <span>Técnico de Segurança</span>
        </div>
      </div>
    </header>
  )
}
