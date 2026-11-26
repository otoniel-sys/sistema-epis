import { STATUS_LABEL } from '@/lib/format'

interface StatusBadgeProps {
  status: string
  isExpired?: boolean
}

export function StatusBadge({ status, isExpired }: StatusBadgeProps) {
  if (status === 'ACTIVE') {
    return isExpired
      ? <span className="badge badge-danger">Vencido</span>
      : <span className="badge badge-warning">Em uso</span>
  }
  if (status === 'DISCARDED') return <span className="badge badge-muted">Descartado</span>
  if (status === 'RETURNED') return <span className="badge badge-success">Devolvido</span>
  return <span className="badge badge-muted">{STATUS_LABEL[status] ?? status}</span>
}

interface ClosureInfoProps {
  status: string
  reason: string | null
  date: string | null
  notes: string | null
}

/** Motivo + data de baixa (devolução ou descarte) de uma entrega encerrada. */
export function ClosureInfo({ status, reason, date, notes }: ClosureInfoProps) {
  if (status === 'ACTIVE') {
    return <span className="cell-muted">{notes || '—'}</span>
  }
  const verb = status === 'DISCARDED' ? 'Descartado' : 'Devolvido'
  return (
    <div className="closure">
      <strong>{reason || (status === 'DISCARDED' ? 'Descarte' : 'Devolução ao estoque')}</strong>
      <span>{verb} em {date ?? '—'}</span>
      {notes && <em>{notes}</em>}
    </div>
  )
}
