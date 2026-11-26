import prisma from '@/lib/prisma'
import { ClipboardCheck, Search } from 'lucide-react'
import Link from 'next/link'
import type { Prisma } from '@prisma/client'
import { AssignmentActions } from '@/components/AssignmentActions'
import { StatusBadge, ClosureInfo } from '@/components/StatusBadge'
import { formatDate } from '@/lib/format'

export const revalidate = 0;

const FILTERS = [
  { key: 'ALL', label: 'Todas', hint: 'Todas as entregas registradas', tone: '' },
  { key: 'ACTIVE', label: 'Em uso', hint: 'Em posse dos colaboradores', tone: 'warn' },
  { key: 'EXPIRED', label: 'Vencidos em uso', hint: 'Precisam de troca ou descarte', tone: 'bad' },
  { key: 'RETURNED', label: 'Devolvidos', hint: 'Voltaram ao estoque', tone: 'good' },
  { key: 'DISCARDED', label: 'Descartados', hint: 'Saíram de uso sem voltar ao estoque', tone: 'muted' },
] as const

export default async function AssignmentsPage({
  searchParams
}: {
  searchParams: Promise<{ employee?: string; date?: string; status?: string }>
}) {
  const resolvedParams = await searchParams;
  const employeeQ = resolvedParams.employee || '';
  const dateQ = resolvedParams.date || '';
  const statusQ = resolvedParams.status || 'ALL';
  const now = new Date()

  const where: Prisma.AssignmentWhereInput = {}

  if (employeeQ) {
    where.employee = { name: { contains: employeeQ, mode: 'insensitive' } }
  }

  if (dateQ) {
    const parts = dateQ.split('-').map(Number)
    if (parts.length === 3 && parts.every(n => !isNaN(n))) {
      const [year, month, day] = parts
      // Dia inteiro no horário de Brasília (UTC-3)
      const start = new Date(Date.UTC(year, month - 1, day, 3, 0, 0, 0))
      const end = new Date(Date.UTC(year, month - 1, day + 1, 2, 59, 59, 999))
      where.assignedDate = { gte: start, lte: end }
    }
  }

  if (statusQ === 'ACTIVE' || statusQ === 'RETURNED' || statusQ === 'DISCARDED') {
    where.status = statusQ
  } else if (statusQ === 'EXPIRED') {
    where.status = 'ACTIVE'
    where.expirationDate = { lt: now }
  }

  const [assignments, allStats, expiredCount] = await Promise.all([
    prisma.assignment.findMany({
      where,
      orderBy: { assignedDate: 'desc' },
      include: { employee: true, equipment: true }
    }),
    prisma.assignment.groupBy({ by: ['status'], _count: { id: true } }),
    prisma.assignment.count({ where: { status: 'ACTIVE', expirationDate: { lt: now } } })
  ])

  const countOf = (s: string) => allStats.find(x => x.status === s)?._count.id || 0
  const counts: Record<string, number> = {
    ALL: allStats.reduce((sum, s) => sum + s._count.id, 0),
    ACTIVE: countOf('ACTIVE'),
    EXPIRED: expiredCount,
    RETURNED: countOf('RETURNED'),
    DISCARDED: countOf('DISCARDED'),
  }

  const hrefFor = (status: string) =>
    `/assignments?${new URLSearchParams({
      ...(employeeQ ? { employee: employeeQ } : {}),
      ...(dateQ ? { date: dateQ } : {}),
      status
    }).toString()}`

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Entregas e baixas</h1>
          <p className="page-sub">Entregas de EPIs, devoluções ao estoque e descartes.</p>
        </div>
        <Link href="/assignments/new" className="btn-primary">
          <ClipboardCheck size={18} /> Registrar entrega
        </Link>
      </div>

      <nav className="filter-tiles" aria-label="Filtrar por status">
        {FILTERS.map(f => (
          <Link
            key={f.key}
            href={hrefFor(f.key)}
            className={`filter-tile ${f.tone ? `tone-${f.tone}` : ''} ${statusQ === f.key ? 'is-active' : ''}`}
            aria-current={statusQ === f.key ? 'page' : undefined}
          >
            <span className="filter-tile-label">{f.label}</span>
            <b>{counts[f.key]}</b>
            <span className="filter-tile-hint">{f.hint}</span>
          </Link>
        ))}
      </nav>

      <div className="card toolbar-card">
        <form className="toolbar" method="GET">
          <input type="hidden" name="status" value={statusQ} />
          <input type="text" name="employee" placeholder="Buscar colaborador" defaultValue={employeeQ} className="grow" aria-label="Buscar colaborador" />
          <input type="date" name="date" defaultValue={dateQ} aria-label="Data da entrega" />
          <button type="submit" className="btn-secondary"><Search size={16} /> Filtrar</button>
          {(employeeQ || dateQ || statusQ !== 'ALL') && (
            <Link href="/assignments" className="btn-link">Limpar filtros</Link>
          )}
        </form>
      </div>

      <div className="card card-flush">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Entrega</th>
                <th>Colaborador</th>
                <th>EPI</th>
                <th>Vencimento</th>
                <th>Status</th>
                <th>Motivo / observações</th>
                <th style={{ textAlign: 'right' }}>Baixa</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map(a => {
                const isExpired = a.status === 'ACTIVE' && a.expirationDate < now
                return (
                  <tr key={a.id} className={isExpired ? 'row-expired' : undefined}>
                    <td className="cell-nowrap">{formatDate(a.assignedDate)}</td>
                    <td>
                      <Link href={`/employees/${a.employee.id}`} className="cell-strong link">{a.employee.name}</Link>
                      <div className="cell-muted">{a.employee.department} · {a.employee.role}</div>
                    </td>
                    <td>
                      <div className="cell-strong">{a.equipment.description}</div>
                      <div className="cell-muted">{a.equipment.ca ? `CA ${a.equipment.ca}` : a.equipment.type}</div>
                    </td>
                    <td className={`cell-nowrap ${isExpired ? 'text-bad cell-strong' : ''}`}>{formatDate(a.expirationDate)}</td>
                    <td><StatusBadge status={a.status} isExpired={isExpired} /></td>
                    <td>
                      <ClosureInfo status={a.status} reason={a.returnReason} date={a.returnDate ? formatDate(a.returnDate) : null} notes={a.notes} />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {a.status === 'ACTIVE' ? (
                        <AssignmentActions
                          emphasis={isExpired ? 'discard' : undefined}
                          target={{
                            id: a.id,
                            employeeName: a.employee.name,
                            equipmentDescription: a.equipment.description,
                            equipmentCa: a.equipment.ca,
                            currentStock: a.equipment.currentStock,
                            assignedDate: formatDate(a.assignedDate),
                            expirationDate: formatDate(a.expirationDate),
                            isExpired,
                          }}
                        />
                      ) : (
                        <span className="cell-muted">{a.status === 'DISCARDED' ? 'Fora de uso' : 'No estoque'}</span>
                      )}
                    </td>
                  </tr>
                )
              })}
              {assignments.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-cell">Nenhuma entrega com esses filtros. Limpe os filtros para ver todas.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
