import type { Metadata } from 'next'
import { Barlow, Barlow_Condensed } from 'next/font/google'
import { Sidebar } from '@/components/Sidebar'
import { Topbar } from '@/components/Topbar'
import { THEME_INIT_SCRIPT } from '@/lib/theme'
import './globals.css'

// Barlow: desenho inspirado em placas de sinalização rodoviária.
const barlow = Barlow({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
})

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-display',
})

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
    // suppressHydrationWarning: o script abaixo define data-theme antes do React hidratar
    <html lang="pt-BR" className={`${barlow.variable} ${barlowCondensed.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <div className="app-container">
          <Sidebar />
          <main className="main-content">
            <Topbar />
            <div className="page-container">
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  )
}
