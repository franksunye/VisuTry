'use client'

import { signOut, useSession } from 'next-auth/react'
import { useParams, usePathname } from 'next/navigation'
import { User, LogOut, LayoutDashboard, ChevronDown, History, CreditCard, Coins, ChevronRight, X } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { useTestSession } from '@/hooks/useTestSession'
import { isConsumerPage } from '@/components/consumer/ConsumerShell'
import { useQuota } from '@/hooks/useQuota'
import styles from './AccountMenu.module.css'
import { accountCopy } from '@/components/dashboard/accountCopy'
import { localizedPath } from '@/lib/localized-path'

export function UserMenu() {
  const { data: session } = useSession()
  const { testSession, clearTestSession } = useTestSession()
  const params = useParams()
  const locale = params.locale as string | undefined
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  
  const pathname = usePathname()
  const dialog = useRef<HTMLDialogElement>(null)
  const quota = useQuota()
  const user = session?.user || testSession?.user
  const isTestMode = !!testSession
  
  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])
  
  // Close menu on Escape key
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }
    
    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
      return () => document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])
  
  if (isConsumerPage(pathname)) {
    const amount = quota.totalRemaining
    const balanceLabel = `${amount} ${amount === 1 ? 'credit' : 'credits'}`
    const name = user?.name?.trim() || 'My account'
    const avatar = user?.image
      ? <img src={user.image} alt="" />
      : name.charAt(0).toUpperCase()
    const close = () => dialog.current?.close()
    const links = [
      { href: '/dashboard', label: 'Dashboard', detail: `${balanceLabel} available`, Icon: LayoutDashboard },
      { href: '/dashboard/history', label: 'Try-on history', detail: 'View, download or delete', Icon: History },
      { href: '/payments', label: 'Payments', detail: 'Transactions and plans', Icon: CreditCard },
    ]
    return (
      <>
        <button className={styles.trigger} aria-label={`User menu, ${balanceLabel}`} aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}>
          <span><Coins size={16} />{balanceLabel}</span>
          <span className={styles.avatar}>{avatar}</span>
        </button>
        <dialog ref={dialog} className={styles.menu} aria-labelledby="account-name"
          onClick={event => { if (event.target === event.currentTarget) close() }}>
          <div className={styles.contents}>
            <button className={styles.close} aria-label="Close account" onClick={close}><X size={20} /></button>
            <span className={styles.avatar}>{avatar}</span>
            <small>{isTestMode ? 'Test Mode' : 'My account'}</small>
            <h2 id="account-name">{name}</h2>
            <p>{user?.email}</p>
            {links.map(({ href, label, detail, Icon }) => (
              <Link href={localizedPath(locale, href)} className={styles.item} key={href} onClick={close}>
                <Icon />
                <span>{label}<small>{detail}</small></span>
                <ChevronRight size={18} />
              </Link>
            ))}
            <button className={styles.signout} onClick={() => {
              close()
              if (isTestMode) clearTestSession()
              else void signOut()
            }}>Sign out <LogOut size={17} /></button>
          </div>
        </dialog>
      </>
    )
  }

  const t = accountCopy(locale ?? 'en')
  const signOutLabel: Record<string, string> = {
    en: 'Sign Out', ar: 'تسجيل الخروج', de: 'Abmelden', es: 'Cerrar sesión', fr: 'Se déconnecter',
    id: 'Keluar', ja: 'ログアウト', pt: 'Sair', ru: 'Выйти',
  }
  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-x-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={locale && locale !== 'en' ? t.account : 'User menu'}
      >
        {user?.image ? (
          <img
            src={user.image}
            alt={user.name || 'User'}
            className="w-8 h-8 rounded-full"
          />
        ) : (
          <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
            <User className="w-4 h-4 text-gray-500" />
          </div>
        )}
        <div className="hidden max-w-32 truncate sm:block text-start">
          <div className="text-sm font-medium text-gray-700">
            {user?.name || t.account}
          </div>
          {isTestMode && (
            <div className="text-xs text-orange-600">Test Mode</div>
          )}
        </div>
        <ChevronDown className="w-4 h-4 text-gray-500" />
      </button>
      
      {isOpen && (
        <div 
          className="absolute end-0 z-50 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 py-1"
          role="menu"
        >
          {/* User Info */}
          <div className="px-4 py-3 border-b border-gray-100">
            <div className="truncate text-sm font-medium text-gray-900">{user?.name || t.account}</div>
            <div className="text-xs text-gray-500 truncate">{user?.email}</div>
            {isTestMode && (
              <div className="text-xs text-orange-600 mt-1">🧪 Test Mode Active</div>
            )}
          </div>
          
          {/* Menu Items */}
          <Link
            href={localizedPath(locale, '/dashboard')}
            onClick={() => setIsOpen(false)}
            className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
            role="menuitem"
          >
            <LayoutDashboard className="w-4 h-4 me-3 text-gray-500" />
            {t.dashboard}
          </Link>

          <Link
            href={localizedPath(locale, '/dashboard/history')}
            onClick={() => setIsOpen(false)}
            className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
            role="menuitem"
          >
            <History className="w-4 h-4 me-3 text-gray-500" />
            {locale && locale !== 'en' ? t.history : 'History'}
          </Link>

          <Link
            href={localizedPath(locale, '/payments')}
            onClick={() => setIsOpen(false)}
            className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
            role="menuitem"
          >
            <CreditCard className="w-4 h-4 me-3 text-gray-500" />
            {t.payments}
          </Link>
          
          {/* Divider */}
          <div className="border-t border-gray-100 my-1"></div>
          
          {/* Sign Out */}
          <button
            onClick={() => {
              setIsOpen(false)
              if (isTestMode) {
                clearTestSession()
              } else {
                signOut()
              }
            }}
            className="w-full flex items-center px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
            role="menuitem"
          >
            <LogOut className="w-4 h-4 me-3" />
            {signOutLabel[locale ?? 'en'] ?? signOutLabel.en}
          </button>
        </div>
      )}
    </div>
  )
}
