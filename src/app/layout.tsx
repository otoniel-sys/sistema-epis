import type { Metadata } from 'next'
import { Sidebar } from '@/components/Sidebar'
import { Topbar } from '@/components/Topbar'
import './globals.css'

export const metadata: Metadata = {
  title: 'SafeGuard EPI - Gestão e Controle de EPIs',
  description: 'Sistema completo de gestão de estoque, controle de entregas, auditoria de movimentações e alertas de vencimento de EPIs e Uniformes (NR-6).',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="app-container">
          <Sidebar />
          <main className="main-content">
            <Topbar />
            <div className="page-container">
              {children}
            </div>
          </main>
          <div className="watermark">
            Desenvolvido por <span className="watermark-brand">Otoniel Silva</span>
          </div>
        </div>
      </body>
    </html>
  )
}
