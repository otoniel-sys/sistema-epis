import prisma from '@/lib/prisma'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Trash2, ClipboardCheck } from 'lucide-react'
import { deleteEmployee } from '@/app/actions'
import { AssignmentActions } from '@/components/AssignmentActions'
import { StatusBadge, ClosureInfo } from '@/components/StatusBadge'
import { formatDate, daysUntil } from '@/lib/format'

export const revalidate = 0;

export default async function EmployeeProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;

  const employee = await prisma.employee.findUnique({
    where: { id: resolvedParams.id },
    include: {
      assignments: {
        include: { equipment: true },
        orderBy: { assignedDate: 'desc' }
      }
    }
  })

  if (!employee) notFound()

  const now = new Date().getTime()
  const active = employee.assignments.filter(a => a.status === 'ACTIVE')
  const history = employee.assignments.filter(a => a.status !== 'ACTIVE')
  const expiredCount = active.filter(a => a.expirationDate.getTime() < now).length
  const dueSoonCount = active.filter(a => {
    const d = daysUntil(a.expirationDate.getTime(), now)
    return d >= 0 && d <= 30
  }).length
  const discardedCount = history.filter(a => a.status === 'DISCARDED').length

  // EPIs em uso: vencidos primeiro, depois os que vencem antes
  active.sort((a, b) => a.expirationDate.getTime() - b.expirationDate.getTime())

  const initials = employee.name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase()

  return (
    <>
      <div className="page-header">
        <div className="profile-head">
          <Link href="/employees" className="icon-btn icon-btn-boxed" aria-label="Voltar para colaboradores">
            <ArrowLeft size={18} />
          </Link>
          <div className="avatar" aria-hidden>{initials}</div>
          <div>
            <h1>{employee.name}</h1>
            <p className="page-sub">{employee.role} · {employee.department}</p>
          </div>
        </div>

        <div className="header-actions">
          <Link href={`/assignments/new?employee=${employee.id}`} className="btn-primary">
            <ClipboardCheck size={18} /> Entregar EPI
          </Link>
          <form action={async () => {
            'use server';
            await deleteEmployee(employee.id);
          }}>
            <button
              type="submit"
              className="btn-secondary btn-ghost-danger"
              disabled={active.length > 0}
              title={active.length > 0 ? 'Dê baixa (devolver ou descartar) nos EPIs em uso antes de excluir' : 'Excluir colaborador'}
            >
              <Trash2 size={18} /> Excluir
            </button>
          </form>
        </div>
      </div>

      <div className="stat-row">
        <div className="stat"><span>EPIs em uso</span><b>{active.length}</b></div>
        <div className={`stat ${expiredCount > 0 ? 'stat-bad' : ''}`}><span>Vencidos</span><b>{expiredCount}</b></div>
        <div className={`stat ${dueSoonCount > 0 ? 'stat-warn' : ''}`}><span>Vencem em 30 dias</span><b>{dueSoonCount}</b></div>
        <div className="stat"><span>Descartados (histórico)</span><b>{discardedCount}</b></div>
      </div>

      {expiredCount > 0 && (
        <div className="hazard-note">
          <strong>{expiredCount === 1 ? '1 EPI vencido' : `${expiredCount} EPIs vencidos`} com este colaborador.</strong>{' '}
          Use <em>Descartar</em> para tirar de uso. Marque &ldquo;Entregar um novo&rdquo; para registrar a troca no mesmo passo.
        </div>
      )}

      <section className="card card-flush" style={{ marginTop: '1.25rem' }}>
        <h2 className="card-title">EPIs em uso</h2>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>EPI</th>
                <th>Entrega</th>
                <th>Vencimento</th>
                <th>Status</th>
                <th>Observações</th>
                <th style={{ textAlign: 'right' }}>Baixa</th>
              </tr>
            </thead>
            <tbody>
              {active.map(a => {
                const days = daysUntil(a.expirationDate.getTime(), now)
                const isExpired = a.expirationDate.getTime() < now
                return (
                  <tr key={a.id} className={isExpired ? 'row-expired' : undefined}>
                    <td>
                      <div className="cell-strong">{a.equipment.description}</div>
                      <div className="cell-muted">{a.equipment.ca ? `CA ${a.equipment.ca}` : a.equipment.type}</div>
                    </td>
                    <td className="cell-nowrap">{formatDate(a.assignedDate)}</td>
                    <td className="cell-nowrap">
                      <div className={isExpired ? 'text-bad cell-strong' : undefined}>{formatDate(a.expirationDate)}</div>
                      <div className={`cell-muted ${isExpired ? 'text-bad' : days <= 30 ? 'text-warn' : ''}`}>
                        {isExpired ? (days >= 0 ? 'venceu hoje' : `vencido há ${Math.abs(days)} ${Math.abs(days) === 1 ? 'dia' : 'dias'}`) : days === 0 ? 'vence hoje' : `faltam ${days} dias`}
                      </div>
                    </td>
                    <td><StatusBadge status={a.status} isExpired={isExpired} /></td>
                    <td><span className="cell-muted">{a.notes || '—'}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <AssignmentActions
                        emphasis={isExpired ? 'discard' : undefined}
                        target={{
                          id: a.id,
                          employeeName: employee.name,
                          equipmentDescription: a.equipment.description,
                          equipmentCa: a.equipment.ca,
                          currentStock: a.equipment.currentStock,
                          assignedDate: formatDate(a.assignedDate),
                          expirationDate: formatDate(a.expirationDate),
                          isExpired,
                        }}
                      />
                    </td>
                  </tr>
                )
              })}
              {active.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-cell">Nenhum EPI em uso. Use &ldquo;Entregar EPI&rdquo; para registrar uma entrega.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card card-flush" style={{ marginTop: '1.25rem' }}>
        <h2 className="card-title">Histórico de baixas</h2>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>EPI</th>
                <th>Entrega</th>
                <th>Vencimento</th>
                <th>Status</th>
                <th>Motivo</th>
              </tr>
            </thead>
            <tbody>
              {history.map(a => (
                <tr key={a.id}>
                  <td>
                    <div className="cell-strong">{a.equipment.description}</div>
                    <div className="cell-muted">{a.equipment.ca ? `CA ${a.equipment.ca}` : a.equipment.type}</div>
                  </td>
                  <td className="cell-nowrap">{formatDate(a.assignedDate)}</td>
                  <td className="cell-nowrap">{formatDate(a.expirationDate)}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td>
                    <ClosureInfo status={a.status} reason={a.returnReason} date={a.returnDate ? formatDate(a.returnDate) : null} notes={a.notes} />
                  </td>
                </tr>
              ))}
              {history.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-cell">Nenhuma devolução ou descarte registrado.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
