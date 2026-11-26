'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { RotateCcw, Trash2, X, AlertCircle, PackageCheck, PackageX, Repeat } from 'lucide-react'
import { returnAssignment, discardAssignment } from '@/app/actions'

export interface AssignmentActionTarget {
  id: string
  employeeName: string
  equipmentDescription: string
  equipmentCa?: string | null
  currentStock: number
  assignedDate: string
  expirationDate?: string
  isExpired?: boolean
}

type Mode = 'return' | 'discard'

const RETURN_REASONS = [
  'Entrega incorreta / EPI entregue errado',
  'Tamanho ou numeração incorreta',
  'Colaborador desligado / Saída da empresa',
  'Troca de função / Não necessita mais',
  'Item sem uso, em bom estado',
  'Outro motivo'
]

const DISCARD_REASONS = [
  'Vida útil vencida',
  'Desgaste pelo uso',
  'Dano ou avaria sem conserto',
  'Higienização inviável / contaminado',
  'Extravio ou perda',
  'Outro motivo'
]

const OTHER = 'Outro motivo'

interface Props {
  target: AssignmentActionTarget
  size?: 'sm' | 'md'
  /** Ação destacada visualmente (ex.: "discard" nos alertas de vencidos). */
  emphasis?: Mode
}

export function AssignmentActions({ target, size = 'sm', emphasis }: Props) {
  const [mode, setMode] = useState<Mode | null>(null)
  const [preset, setPreset] = useState('')
  const [customReason, setCustomReason] = useState('')
  const [notes, setNotes] = useState('')
  const [replace, setReplace] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hasStock = target.currentStock > 0

  const open = (m: Mode) => {
    setMode(m)
    setError(null)
    setCustomReason('')
    setNotes('')
    setPreset(m === 'discard' ? (target.isExpired ? DISCARD_REASONS[0] : DISCARD_REASONS[1]) : RETURN_REASONS[0])
    setReplace(m === 'discard' && hasStock)
  }

  const switchMode = (m: Mode) => {
    if (loading || m === mode) return
    open(m)
  }

  const close = () => {
    if (!loading) setMode(null)
  }

  useEffect(() => {
    if (!mode) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, loading])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const reason = preset === OTHER ? customReason.trim() : preset
    if (!reason) {
      setError('Informe o motivo para continuar.')
      return
    }
    setLoading(true)
    try {
      const result = mode === 'discard'
        ? await discardAssignment(target.id, reason, notes.trim(), replace)
        : await returnAssignment(target.id, reason, notes.trim())
      if (result.ok) setMode(null)
      else setError(result.error)
    } catch {
      // Falha de rede / servidor fora do ar
      setError('Sem conexão com o servidor. Verifique a internet e tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const reasons = mode === 'discard' ? DISCARD_REASONS : RETURN_REASONS
  const iconSize = size === 'sm' ? 14 : 16

  const modal = mode ? (
    <div className="modal-backdrop" onClick={close}>
      <div
        className={`modal modal-${mode}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="assignment-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h3 id="assignment-modal-title">
              {mode === 'discard' ? 'Descartar EPI' : 'Devolver EPI ao estoque'}
            </h3>
            <p>{target.employeeName}</p>
          </div>
          <button type="button" className="icon-btn" onClick={close} disabled={loading} aria-label="Fechar">
            <X size={18} />
          </button>
        </header>

        <div className="segmented" role="tablist" aria-label="Tipo de baixa">
          <button type="button" role="tab" aria-selected={mode === 'return'} onClick={() => switchMode('return')}>
            <RotateCcw size={15} /> Devolver
          </button>
          <button type="button" role="tab" aria-selected={mode === 'discard'} onClick={() => switchMode('discard')}>
            <Trash2 size={15} /> Descartar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <dl className="modal-summary">
            <div><dt>EPI</dt><dd>{target.equipmentDescription}{target.equipmentCa ? ` · CA ${target.equipmentCa}` : ''}</dd></div>
            <div><dt>Entregue em</dt><dd>{target.assignedDate}</dd></div>
            {target.expirationDate && (
              <div>
                <dt>Vencimento</dt>
                <dd className={target.isExpired ? 'text-bad' : undefined}>
                  {target.expirationDate}{target.isExpired ? ' (vencido)' : ''}
                </dd>
              </div>
            )}
          </dl>

          {mode === 'return' ? (
            <div className="callout callout-good">
              <PackageCheck size={20} />
              <div>
                <strong>Volta 1 unidade ao estoque.</strong>
                <span>Estoque: {target.currentStock} → {target.currentStock + 1}. Use quando o item ainda pode ser reutilizado.</span>
              </div>
            </div>
          ) : (
            <div className="callout callout-bad">
              <PackageX size={20} />
              <div>
                <strong>O item sai de uso e não volta ao estoque.</strong>
                <span>Use para EPI vencido, danificado ou perdido. O registro fica no histórico do colaborador.</span>
              </div>
            </div>
          )}

          <label className="field">
            <span>Motivo <em aria-hidden>*</em></span>
            <select value={preset} onChange={(e) => setPreset(e.target.value)} disabled={loading} required>
              {reasons.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>

          {preset === OTHER && (
            <label className="field">
              <span>Descreva o motivo</span>
              <input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                disabled={loading}
                required
                autoFocus
              />
            </label>
          )}

          {mode === 'discard' && (
            <label className={`check-card ${!hasStock ? 'is-disabled' : ''}`}>
              <input
                type="checkbox"
                checked={replace}
                onChange={(e) => setReplace(e.target.checked)}
                disabled={loading || !hasStock}
              />
              <div>
                <strong><Repeat size={14} /> Entregar um novo na mesma hora</strong>
                <span>
                  {hasStock
                    ? `Registra a entrega de 1 unidade nova (estoque: ${target.currentStock} → ${target.currentStock - 1}) com novo prazo de validade.`
                    : 'Sem estoque deste EPI. Registre uma entrada de estoque para poder substituir.'}
                </span>
              </div>
            </label>
          )}

          <label className="field">
            <span>Observações (opcional)</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={loading}
              placeholder={mode === 'discard' ? 'Ex.: solado descolado, lente riscada.' : 'Ex.: devolvido lacrado, sem uso.'}
            />
          </label>

          {error && (
            <div className="callout callout-error" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <footer className="modal-actions">
            <button type="button" className="btn-secondary" onClick={close} disabled={loading}>
              Cancelar
            </button>
            <button type="submit" className={mode === 'discard' ? 'btn-danger' : 'btn-primary'} disabled={loading}>
              {mode === 'discard'
                ? (loading ? 'Descartando…' : replace ? 'Descartar e entregar novo' : 'Descartar EPI')
                : (loading ? 'Devolvendo…' : 'Devolver ao estoque')}
            </button>
          </footer>
        </form>
      </div>
    </div>
  ) : null

  return (
    <>
      <div className={`row-actions row-actions-${size}`}>
        <button
          type="button"
          className={`action-btn ${emphasis === 'return' ? 'is-emphasis' : ''}`}
          onClick={() => open('return')}
          title="Item volta ao estoque"
        >
          <RotateCcw size={iconSize} /> Devolver
        </button>
        <button
          type="button"
          className={`action-btn action-btn-bad ${emphasis === 'discard' ? 'is-emphasis' : ''}`}
          onClick={() => open('discard')}
          title="Item vencido ou danificado: sai de uso sem voltar ao estoque"
        >
          <Trash2 size={iconSize} /> Descartar
        </button>
      </div>
      {modal && createPortal(modal, document.body)}
    </>
  )
}
