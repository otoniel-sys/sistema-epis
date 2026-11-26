export type Theme = 'dark' | 'light'

export const THEME_STORAGE_KEY = 'epi-theme'

/**
 * Roda no <head> antes da primeira pintura: aplica o tema salvo no navegador
 * para a página não "piscar" no tema errado. Padrão: escuro.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');document.documentElement.dataset.theme=(t==='light'||t==='dark')?t:'dark';}catch(e){document.documentElement.dataset.theme='dark';}})();`

export function getTheme(): Theme {
  if (typeof document === 'undefined') return 'dark'
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // modo anônimo / armazenamento bloqueado: vale só para esta aba
  }
}

/** Assinatura para useSyncExternalStore: avisa quando o atributo data-theme muda. */
export function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}
