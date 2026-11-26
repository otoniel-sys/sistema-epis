'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { Search, Printer, ShieldCheck, PackageX, PackagePlus } from 'lucide-react'
import { AssignmentActions } from './AssignmentActions'
import { daysUntil } from '@/lib/format'

export interface ExpiringAssignment {
  id: string
  assignedDate: string
  expirationDate: string
  expirationTimestamp: number
  status: string
  employee: {
    id: string
    name: string
    role: string
    department: string
  }
  equipment: {
    id: string
    description: string
    ca: string | null
    type: string
    currentStock: number
    lifespanMonths: number
  }
}

interface ExpirationAlertsCardProps {
  assignments: ExpiringAssignment[]
  /** Momento de referência calculado no servidor (evita divergência servidor/cliente). */
  nowTimestamp: number
}

type Bucket = 'expired' | 'week' | 'month' | 'quarter' | 'all'

const BUCKETS: { key: Bucket; label: string; tone: string; empty: string }[] = [
  { key: 'expired', label: 'Vencidos', tone: 'bad', empty: 'Nenhum EPI vencido em uso.' },
  { key: 'week', label: 'Até 7 dias', tone: 'orange', empty: 'Nada vence nos próximos 7 dias.' },
  { key: 'month', label: '8 a 30 dias', tone: 'warn', empty: 'Nada vence entre 8 e 30 dias.' },
  { key: 'quarter', label: '31 a 90 dias', tone: 'neutral', empty: 'Nada vence entre 31 e 90 dias.' },
  { key: 'all', label: 'Todos em uso', tone: 'neutral', empty: 'Nenhum EPI em uso.' },
]

function bucketOf(days: number, isExpired: boolean): Exclude<Bucket, 'all'> | 'later' {
  if (isExpired) return 'expired'
  if (days <= 7) return 'week'
  if (days <= 30) return 'month'
  if (days <= 90) return 'quarter'
  return 'later'
}

function countdownText(days: number, isExpired: boolean): string {
  if (isExpired && days >= 0) return 'Venceu hoje'
  if (days < -1) return `Vencido há ${Math.abs(days)} dias`
  if (days === -1) return 'Venceu ontem'
  if (days === 0) return 'Vence hoje'
  if (days === 1) return 'Vence amanhã'
  return `Faltam ${days} dias`
}

export function ExpirationAlertsCard({ assignments, nowTimestamp }: ExpirationAlertsCardProps) {
  const enriched = useMemo(() =>
    assignments
      .map(a => {
        const days = daysUntil(a.expirationTimestamp, nowTimestamp)
        const isExpired = a.expirationTimestamp < nowTimestamp
        return { ...a, days, isExpired, bucket: bucketOf(days, isExpired) }
      })
      .sort((a, b) => a.expirationTimestamp - b.expirationTimestamp),
    [assignments, nowTimestamp]
  )

  const counts = useMemo(() => {
    const c: Record<Bucket, number> = { expired: 0, week: 0, month: 0, quarter: 0, all: enriched.length }
    enriched.forEach(a => { if (a.bucket !== 'later') c[a.bucket]++ })
    return c
  }, [enriched])

  const [bucket, setBucket] = useState<Bucket>(() =>
    counts.expired > 0 ? 'expired' : counts.week > 0 ? 'week' : counts.month > 0 ? 'month' : 'quarter'
  )
  const [searchTerm, setSearchTerm] = useState('')

  const list = useMemo(() => {
    const base = bucket === 'all' ? enriched : enriched.filter(a => a.bucket === bucket)
    const term = searchTerm.trim().toLowerCase()
    if (!term) return base
    return base.filter(a =>
      a.employee.name.toLowerCase().includes(term) ||
      a.employee.department.toLowerCase().includes(term) ||
      a.equipment.description.toLowerCase().includes(term) ||
      (a.equipment.ca ?? '').toLowerCase().includes(term)
    )
  }, [bucket, enriched, searchTerm])

  // Trocas previstas (vencidos + próximos 30 dias) comparadas ao estoque atual
  const restock = useMemo(() => {
    const map = new Map<string, { id: string; description: string; needed: number; stock: number }>()
    enriched.forEach(a => {
      if (a.days > 30) return
      const item = map.get(a.equipment.id) ?? { id: a.equipment.id, description: a.equipment.description, needed: 0, stock: a.equipment.currentStock }
      item.needed++
      map.set(a.equipment.id, item)
    })
    return Array.from(map.values())
      .filter(i => i.needed > i.stock)
      .sort((a, b) => (b.needed - b.stock) - (a.needed - a.stock))
  }, [enriched])

  const nextUpcoming = enriched.find(a => !a.isExpired)
  const activeBucket = BUCKETS.find(b => b.key === bucket)!

  return (
    <section className="alerts" id="alertas" aria-labelledby="alerts-title">
      <header className="alerts-head">
        <div>
          <h2 id="alerts-title">Vencimentos de EPIs</h2>
          <p>Prazos dos EPIs em posse dos colaboradores. Descarte os vencidos e registre a troca no mesmo passo.</p>
        </div>
        <div className="alerts-tools no-print">
          <label className="search-field">
            <Search size={15} aria-hidden />
            <input
              type="search"
              placeholder="Colaborador, setor ou EPI"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Filtrar alertas"
            />
          </label>
          <button type="button" className="btn-secondary" onClick={() => window.print()} title="Imprimir a lista para conferência em campo">
            <Printer size={16} /> Imprimir lista
          </button>
        </div>
      </header>

      <div className="bucket-strip no-print" role="tablist" aria-label="Período de vencimento">
        {BUCKETS.map(b => (
          <button
            key={b.key}
            type="button"
            role="tab"
            aria-selected={bucket === b.key}
            className={`bucket tone-${b.tone} ${b.key === 'expired' && counts.expired > 0 ? 'has-hazard' : ''}`}
            onClick={() => setBucket(b.key)}
          >
            <b>{counts[b.key]}</b>
            <span>{b.label}</span>
          </button>
        ))}
      </div>

      {restock.length > 0 && (
        <div className="restock">
          <div className="restock-head">
            <PackagePlus size={18} aria-hidden />
            <div>
              <strong>Estoque insuficiente para as trocas dos próximos 30 dias</strong>
              <span>Inclui os vencidos. Compre antes para não deixar ninguém sem EPI.</span>
            </div>
          </div>
          <ul>
            {restock.map(i => (
              <li key={i.id}>
                <Link href={`/inventory/${i.id}`} className="link">{i.description}</Link>
                <span className="restock-math">
                  {i.needed} {i.needed === 1 ? 'troca' : 'trocas'} · {i.stock} em estoque · <b>faltam {i.needed - i.stock}</b>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {list.length === 0 ? (
        <div className="empty-state">
          <ShieldCheck size={26} aria-hidden />
          <strong>{searchTerm ? 'Nenhum resultado para essa busca.' : activeBucket.empty}</strong>
          {!searchTerm && nextUpcoming && bucket !== 'all' && (
            <p>
              Próximo vencimento: <b>{nextUpcoming.expirationDate}</b>, {nextUpcoming.equipment.description} de{' '}
              <Link href={`/employees/${nextUpcoming.employee.id}`} className="link">{nextUpcoming.employee.name}</Link>.
            </p>
          )}
        </div>
      ) : (
        <div className="alerts-table">
          <table>
            <thead>
              <tr>
                <th>Prazo</th>
                <th>Colaborador</th>
                <th>EPI</th>
                <th>Vencimento</th>
                <th>Estoque p/ troca</th>
                <th className="no-print" style={{ textAlign: 'right' }}>Baixa</th>
              </tr>
            </thead>
            <tbody>
              {list.map(a => {
                const isExpired = a.isExpired
                return (
                  <tr key={a.id} className={`urgency-${a.bucket}`}>
                    <td className="cell-nowrap">
                      <span className={`countdown countdown-${a.bucket}`}>{countdownText(a.days, a.isExpired)}</span>
                    </td>
                    <td>
                      <Link href={`/employees/${a.employee.id}`} className="cell-strong link">{a.employee.name}</Link>
                      <div className="cell-muted">{a.employee.department} · {a.employee.role}</div>
                    </td>
                    <td>
                      <div className="cell-strong">{a.equipment.description}</div>
                      <div className="cell-muted">
                        {a.equipment.ca ? `CA ${a.equipment.ca}` : a.equipment.type} · troca a cada {a.equipment.lifespanMonths || 6} meses
                      </div>
                    </td>
                    <td className="cell-nowrap">
                      <div className="cell-strong">{a.expirationDate}</div>
                      <div className="cell-muted">entregue {a.assignedDate}</div>
                    </td>
                    <td className="cell-nowrap">
                      {a.equipment.currentStock > 0
                        ? <span className="stock-ok">{a.equipment.currentStock} un.</span>
                        : <span className="stock-out"><PackageX size={14} aria-hidden /> Sem estoque</span>}
                    </td>
                    <td className="no-print" style={{ textAlign: 'right' }}>
                      <AssignmentActions
                        emphasis={isExpired ? 'discard' : undefined}
                        target={{
                          id: a.id,
                          employeeName: a.employee.name,
                          equipmentDescription: a.equipment.description,
                          equipmentCa: a.equipment.ca,
                          currentStock: a.equipment.currentStock,
                          assignedDate: a.assignedDate,
                          expirationDate: a.expirationDate,
                          isExpired,
                        }}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
