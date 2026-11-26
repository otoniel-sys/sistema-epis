import prisma from '@/lib/prisma'
import { Plus, Search } from 'lucide-react'
import Link from 'next/link'

export const revalidate = 0;

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const resolvedParams = await searchParams;
  const q = resolvedParams.q || '';
  const now = new Date()

  const employees = await prisma.employee.findMany({
    where: q ? { name: { contains: q, mode: 'insensitive' }, isActive: true } : { isActive: true },
    orderBy: { name: 'asc' },
    include: {
      assignments: {
        where: { status: 'ACTIVE' },
        select: { expirationDate: true }
      }
    }
  })

  const rows = employees.map(emp => ({
    ...emp,
    activeCount: emp.assignments.length,
    expiredCount: emp.assignments.filter(a => a.expirationDate < now).length,
  }))
  const withExpired = rows.filter(r => r.expiredCount > 0).length

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Colaboradores</h1>
          <p className="page-sub">
            {rows.length} {rows.length === 1 ? 'colaborador ativo' : 'colaboradores ativos'}
            {withExpired > 0 && <> · <span className="text-bad">{withExpired} com EPI vencido</span></>}
          </p>
        </div>

        <div className="header-actions">
          <form className="toolbar" method="GET">
            <input type="search" name="q" placeholder="Buscar por nome" defaultValue={q} aria-label="Buscar colaborador" />
            <button type="submit" className="btn-secondary" aria-label="Buscar"><Search size={18} /></button>
          </form>
          <Link href="/employees/new" className="btn-primary">
            <Plus size={18} /> Novo colaborador
          </Link>
        </div>
      </div>

      <div className="card card-flush">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Cargo</th>
                <th>Setor</th>
                <th>EPIs em uso</th>
                <th>Vencidos</th>
                <th style={{ textAlign: 'right' }}>Perfil</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(emp => (
                <tr key={emp.id} className={emp.expiredCount > 0 ? 'row-expired' : undefined}>
                  <td><Link href={`/employees/${emp.id}`} className="cell-strong link">{emp.name}</Link></td>
                  <td>{emp.role}</td>
                  <td>{emp.department}</td>
                  <td>{emp.activeCount}</td>
                  <td>
                    {emp.expiredCount > 0
                      ? <span className="badge badge-danger">{emp.expiredCount} {emp.expiredCount === 1 ? 'vencido' : 'vencidos'}</span>
                      : <span className="cell-muted">—</span>}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <Link href={`/employees/${emp.id}`} className="action-btn">Ver perfil</Link>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    {q ? `Nenhum colaborador encontrado para "${q}".` : 'Nenhum colaborador cadastrado. Use "Novo colaborador" para começar.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
