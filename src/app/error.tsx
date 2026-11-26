'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  // Em produção o Next.js troca a mensagem real por um texto genérico;
  // só mostramos a mensagem quando ela é uma das nossas (em português).
  const isGeneric = !error.message || /Server Components render|digest/i.test(error.message)

  return (
    <div className="error-page">
      <div className="error-card">
        <AlertTriangle size={28} aria-hidden />
        <h1>Não foi possível concluir a operação</h1>
        <p>
          {isGeneric
            ? 'Os dados podem ter mudado ou faltou estoque. Nada foi gravado pela metade: confira as informações e tente de novo.'
            : error.message}
        </p>
        <div className="error-actions">
          <button type="button" className="btn-primary" onClick={() => retry()}>Tentar de novo</button>
          <Link href="/" className="btn-secondary">Voltar ao painel</Link>
        </div>
        {error.digest && <small>Código para o suporte: {error.digest}</small>}
      </div>
    </div>
  )
}
