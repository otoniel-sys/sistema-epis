'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Package, Users, ClipboardList, ArrowLeftRight, HardHat } from 'lucide-react'

const navItems = [
  { name: 'Painel', href: '/', icon: LayoutDashboard },
  { name: 'Entregas e baixas', href: '/assignments', icon: ClipboardList },
  { name: 'Colaboradores', href: '/employees', icon: Users },
  { name: 'EPIs e estoque', href: '/inventory', icon: Package },
  { name: 'Movimentações', href: '/reports', icon: ArrowLeftRight },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <span className="brand-mark" aria-hidden><HardHat size={20} /></span>
        <span className="brand-text">
          <b>SafeGuard EPI</b>
          <span>Controle de EPIs</span>
        </span>
      </div>
      <nav className="sidebar-nav" aria-label="Navegação principal">
        {navItems.map((item) => {
          const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
            >
              <item.icon size={19} />
              <span>{item.name}</span>
            </Link>
          )
        })}
      </nav>
      <div className="sidebar-foot">
        Desenvolvido por <b>Otoniel Fraga</b>
      </div>
    </aside>
  )
}
