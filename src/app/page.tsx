import prisma from '@/lib/prisma'
import { TrendingUp, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { GaugeChart, LineChart } from '@/components/DashboardCharts'
import { ExpirationAlertsCard, ExpiringAssignment } from '@/components/ExpirationAlertsCard'
import { brDateParts, brStartOfDay, brMonthRange } from '@/lib/format'

export const revalidate = 0;

export default async function Dashboard() {
  const equipments = await prisma.equipment.findMany({
    where: { isActive: true }
  })
  
  // We include inactive equipment assignments too if they're still active status,
  // but let's just get all active assignments.
  const assignments = await prisma.assignment.findMany({
    where: { status: 'ACTIVE' },
    include: { employee: true, equipment: true },
    orderBy: { expirationDate: 'asc' }
  })

  // 1. Total Value & Health
  let totalValue = 0
  let healthyStockCount = 0
  
  equipments.forEach(eq => {
    totalValue += (eq.currentStock * eq.unitValue)
    if (eq.currentStock >= eq.idealStock && eq.currentStock > 0) healthyStockCount++
  })

  const stockHealthPercent = equipments.length > 0 ? Math.round((healthyStockCount / equipments.length) * 100) : 0

  // 2. Entregas (Line - Last 30 days)
  // Datas sempre no calendário de Brasília (o servidor da Vercel roda em UTC)
  const today = new Date()
  const todayBR = brDateParts(today)
  const thirtyDaysAgo = brStartOfDay(todayBR.year, todayBR.month, todayBR.day - 29)

  const recentAssignments = await prisma.assignment.findMany({
    where: {
      assignedDate: { gte: thirtyDaysAgo }
    }
  })

  // 3. Movimentação do Mês Atual (Entradas vs Saídas)
  const { start: currentMonthStart, end: currentMonthEnd } = brMonthRange(todayBR.year, todayBR.month + 1)

  const monthEntries = await prisma.stockTransaction.findMany({
    where: {
      type: { in: ['ENTRADA', 'DEVOLUCAO'] },
      date: { gte: currentMonthStart, lte: currentMonthEnd }
    },
    include: { equipment: true }
  })

  const monthAssignments = await prisma.assignment.findMany({
    where: {
      assignedDate: { gte: currentMonthStart, lte: currentMonthEnd }
    },
    include: { equipment: true }
  })

  let monthEntriesQty = 0
  let monthEntriesVal = 0
  monthEntries.forEach(e => {
    monthEntriesQty += e.quantity
    monthEntriesVal += e.quantity * (e.unitValue ?? e.equipment?.unitValue ?? 0)
  })

  const monthExitsQty = monthAssignments.length
  let monthExitsVal = 0
  monthAssignments.forEach(a => {
    monthExitsVal += (a.equipment?.unitValue ?? 0)
  })

  const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  const currentMonthName = monthNames[todayBR.month]

  // Entregas por dia (chave = dia no calendário de Brasília)
  const dayKey = (p: { year: number; month: number; day: number }) => `${p.year}-${p.month}-${p.day}`
  const countsByDay = new Map<string, number>()
  recentAssignments.forEach(a => {
    const key = dayKey(brDateParts(a.assignedDate))
    countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1)
  })

  const lineLabels: string[] = []
  const lineData: number[] = []
  for (let i = 0; i < 30; i++) {
    const p = brDateParts(brStartOfDay(todayBR.year, todayBR.month, todayBR.day - 29 + i))
    lineLabels.push(`${String(p.day).padStart(2, '0')}/${String(p.month + 1).padStart(2, '0')}`)
    lineData.push(countsByDay.get(dayKey(p)) ?? 0)
  }

  // 4. Top Departamentos (Bar List)
  const deptsMap: Record<string, number> = {}
  assignments.forEach(a => {
    const dept = a.employee.department || 'Outros'
    deptsMap[dept] = (deptsMap[dept] || 0) + 1
  })
  
  const topDepts = Object.entries(deptsMap)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 4)

  const totalActiveAssignments = assignments.length

  const formattedExpiringAssignments: ExpiringAssignment[] = assignments.map(a => ({
    id: a.id,
    assignedDate: a.assignedDate.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
    expirationDate: a.expirationDate.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
    expirationTimestamp: a.expirationDate.getTime(),
    status: a.status,
    employee: {
      id: a.employee.id,
      name: a.employee.name,
      role: a.employee.role,
      department: a.employee.department,
    },
    equipment: {
      id: a.equipment.id,
      description: a.equipment.description,
      ca: a.equipment.ca,
      type: a.equipment.type,
      currentStock: a.equipment.currentStock,
      lifespanMonths: a.equipment.lifespanMonths,
    }
  }))

  const formattedTotal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalValue)
  const formattedEntriesVal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(monthEntriesVal)
  const formattedExitsVal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(monthExitsVal)

  return (
    <>
      <div className="topo">
        <div className="marca">
          <h1>Dashboard de EPIs</h1>
          <p>Visão geral do estoque e entregas · Tempo Real</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Link href="/reports" className="btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
            Ver Movimentações do Mês <ArrowRight size={14} />
          </Link>
          <span className="periodo">Últimos 30 dias</span>
        </div>
      </div>

      <div className="grade">
        {/* Card Valor Total Estoque */}
        <div style={{ gridColumn: 'span 6' }}>
          <section style={{ background: 'var(--plane)', border: 'var(--bw) solid var(--stroke)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', padding: '20px 22px', display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '16px', marginBottom: '14px' }}>
              <div><b style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>Valor Total em Estoque</b></div>
            </div>
            
            <div style={{ fontSize: '38px', fontWeight: 800, letterSpacing: '-1.5px', lineHeight: 1, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>
              {formattedTotal}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '14px' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 700, padding: '4px 8px', borderRadius: 'var(--radius)', color: 'var(--good)', background: 'var(--good-bg)' }}>
                {equipments.length} EPIs cadastrados
              </span>
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                <TrendingUp size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }}/> Saldo atualizado
              </span>
            </div>
          </section>
        </div>

        {/* Card Entradas no Mês */}
        <div style={{ gridColumn: 'span 3' }}>
          <section style={{ background: 'var(--plane)', border: 'var(--bw) solid var(--stroke)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', padding: '20px 22px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'var(--good)' }} />
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <b style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>Entradas em {currentMonthName}</b>
                <span style={{ padding: '2px 6px', borderRadius: '4px', background: 'var(--good-bg)', color: 'var(--good)', fontSize: '10.5px', fontWeight: 700 }}>
                  COMPRAS
                </span>
              </div>
              <div style={{ fontSize: '26px', fontWeight: 800, letterSpacing: '-0.8px', color: 'var(--good)', fontVariantNumeric: 'tabular-nums' }}>
                {formattedEntriesVal}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--stroke)' }}>
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Peças recebidas:</span>
              <strong style={{ fontSize: '13px', color: 'var(--ink)' }}>+{monthEntriesQty} un.</strong>
            </div>
          </section>
        </div>

        {/* Card Saídas no Mês */}
        <div style={{ gridColumn: 'span 3' }}>
          <section style={{ background: 'var(--plane)', border: 'var(--bw) solid var(--stroke)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', padding: '20px 22px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'var(--bad)' }} />
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <b style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>Saídas em {currentMonthName}</b>
                <span style={{ padding: '2px 6px', borderRadius: '4px', background: 'var(--bad-bg)', color: 'var(--bad)', fontSize: '10.5px', fontWeight: 700 }}>
                  ENTREGAS
                </span>
              </div>
              <div style={{ fontSize: '26px', fontWeight: 800, letterSpacing: '-0.8px', color: 'var(--bad)', fontVariantNumeric: 'tabular-nums' }}>
                {formattedExitsVal}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--stroke)' }}>
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Peças entregues:</span>
              <strong style={{ fontSize: '13px', color: 'var(--ink)' }}>-{monthExitsQty} un.</strong>
            </div>
          </section>
        </div>

        <div style={{ gridColumn: 'span 4' }}>
          <section style={{ background: 'var(--plane)', border: 'var(--bw) solid var(--stroke)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', padding: '20px 22px', height: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '16px', marginBottom: '14px' }}>
              <div>
                <b style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>Saúde do Estoque</b>
                <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '3px' }}>itens no nível ideal</div>
              </div>
            </div>
            <GaugeChart 
              percent={stockHealthPercent} 
              label={`${healthyStockCount} de ${equipments.length} itens`}
              detail={`${equipments.length - healthyStockCount} EPIs precisam de reposição`} 
            />
          </section>
        </div>

        <div style={{ gridColumn: 'span 4' }}>
          <section style={{ background: 'var(--plane)', border: 'var(--bw) solid var(--stroke)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', padding: '20px 22px', height: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '16px', marginBottom: '14px' }}>
              <div>
                <b style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>Entregas Diárias</b>
                <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '3px' }}>volume de saídas</div>
              </div>
            </div>
            <LineChart data={lineData} labels={lineLabels} />
          </section>
        </div>

        <div style={{ gridColumn: 'span 4' }}>
          <section style={{ background: 'var(--plane)', border: 'var(--bw) solid var(--stroke)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', padding: '20px 22px', height: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '16px', marginBottom: '14px' }}>
              <div>
                <b style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>Setores por Consumo</b>
                <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '3px' }}>entregas ativas por depto.</div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
              {topDepts.map((dept, idx) => {
                const max = topDepts[0]?.value || 1;
                const percentage = Math.max(5, (dept.value / max) * 100);
                return (
                  <div key={dept.name}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '9px', color: 'var(--ink-2)' }}>
                        <b style={{ width: '19px', height: '19px', borderRadius: 'var(--radius)', background: 'var(--plane-2)', border: 'var(--bw) solid var(--stroke)', display: 'grid', placeItems: 'center', fontSize: '10.5px', color: 'var(--ink-2)' }}>
                          {idx + 1}
                        </b>
                        {dept.name}
                      </span>
                      <b style={{ color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>{dept.value} entregas</b>
                    </div>
                    <div style={{ height: '8px', borderRadius: 'var(--radius)', background: 'var(--track)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${percentage}%`, background: 'var(--acc)', borderRadius: 'var(--radius)' }}></div>
                    </div>
                  </div>
                )
              })}
              {topDepts.length === 0 && <div style={{ color: 'var(--muted)', fontSize: '13px' }}>Nenhum dado disponível.</div>}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '18px', paddingTop: '14px', borderTop: '2px solid var(--stroke)' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink-2)' }}>Total Ativo</span>
              <b style={{ fontSize: '21px', letterSpacing: '-.6px', color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>{totalActiveAssignments}</b>
            </div>
          </section>
        </div>

        <div style={{ gridColumn: 'span 12' }}>
          <ExpirationAlertsCard assignments={formattedExpiringAssignments} nowTimestamp={today.getTime()} />
        </div>

      </div>
    </>
  )
}
