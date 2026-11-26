'use client'

import { useState, useTransition } from 'react'
import { Trash2 } from 'lucide-react'
import { deleteStockTransaction } from '@/app/actions'

export function DeleteTransactionButton({ id }: { id: string }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="estorno">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          if (!confirm('Estornar esta entrada de estoque? A quantidade será retirada do saldo do EPI.')) return
          setError(null)
          startTransition(async () => {
            const result = await deleteStockTransaction(id)
            if (!result.ok) setError(result.error)
          })
        }}
        className="action-btn action-btn-bad"
        title="Estornar entrada"
      >
        <Trash2 size={12} /> {isPending ? 'Estornando…' : 'Estornar'}
      </button>
      {error && <p className="estorno-error" role="alert">{error}</p>}
    </div>
  )
}
