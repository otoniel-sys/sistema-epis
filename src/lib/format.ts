// O servidor da Vercel roda em UTC. Sem fixar o fuso, entregas feitas à noite
// (após 21h em Brasília) apareciam com a data do dia seguinte.
export const APP_TIME_ZONE = 'America/Sao_Paulo'

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '—'
  const d = typeof date === 'string' ? new Date(date) : date
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('pt-BR', { timeZone: APP_TIME_ZONE })
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

export const DAY_MS = 24 * 60 * 60 * 1000

/** Dias inteiros até o vencimento (negativo = já vencido). */
export function daysUntil(expirationTimestamp: number, nowTimestamp: number): number {
  return Math.ceil((expirationTimestamp - nowTimestamp) / DAY_MS)
}

export type AssignmentStatus = 'ACTIVE' | 'RETURNED' | 'DISCARDED' | string

export const STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Em uso',
  RETURNED: 'Devolvido',
  DISCARDED: 'Descartado',
  REPLACED: 'Substituído',
}

// Brasil não tem horário de verão desde 2019: Brasília = UTC-3 o ano todo.
const BR_OFFSET_MS = 3 * 60 * 60 * 1000

/** Ano/mês(0-11)/dia de uma data no calendário de Brasília. */
export function brDateParts(date: Date) {
  const shifted = new Date(date.getTime() - BR_OFFSET_MS)
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth(), day: shifted.getUTCDate() }
}

/** Início (meia-noite) de um dia do calendário de Brasília, como instante UTC. */
export function brStartOfDay(year: number, month0: number, day: number): Date {
  return new Date(Date.UTC(year, month0, day) + BR_OFFSET_MS)
}

/** Intervalo [início, fim] de um mês (1-12) no horário de Brasília. */
export function brMonthRange(year: number, month1: number) {
  const start = brStartOfDay(year, month1 - 1, 1)
  const end = new Date(brStartOfDay(year, month1, 1).getTime() - 1)
  return { start, end }
}
