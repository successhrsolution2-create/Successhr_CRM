import { createContext, Suspense, useContext, useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { matchPath, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import './formWindow.css'

const FormOpen = createContext(false)

// Lists stay mounted behind routed windows. Refresh the current page on return
// without discarding the search, filters, selection or pagination.
export function useFormRefresh(refresh) {
  const open = useContext(FormOpen)
  const wasOpen = useRef(open)
  useEffect(() => {
    if (wasOpen.current && !open) refresh()
    wasOpen.current = open
  }, [open, refresh])
}

export function FormRoutes({ windows, children }) {
  const location = useLocation()
  const navigate = useNavigate()
  const lastPage = useRef(null)
  const active = windows.find(item => matchPath(item.path, location.pathname))
  useLayoutEffect(() => {
    if (!active) lastPage.current = location
  }, [location, active])
  const previous = lastPage.current
  const background = active && (previous && (previous.pathname === active.list || active.origins?.includes(previous.pathname))
    ? previous : { pathname: active.list })
  const close = () => navigate({ pathname: background.pathname, search: background.search, hash: background.hash },
    { replace: true, state: background.state })
  return (
    <FormOpen.Provider value={Boolean(active)}>
      <Routes location={background || location}>{children}</Routes>
      {active && (
        <FormWindow title={active.title} onClose={close} key={location.pathname}>
          <Suspense fallback={<p role="status">Loading…</p>}>
            <Routes location={location}>
              <Route path={active.path} element={active.element} />
            </Routes>
          </Suspense>
        </FormWindow>
      )}
    </FormOpen.Provider>
  )
}

export default function FormWindow({ title, onClose, children, busy = false, compact = false }) {
  const container = useRef(null)
  const closeButton = useRef(null)
  const callback = useRef(null)
  callback.current = busy ? null : onClose
  useLayoutEffect(() => {
    const root = document.getElementById('root')
    const node = container.current
    const focus = document.activeElement
    const overflow = document.body.style.overflow
    const inert = root?.inert
    document.body.style.overflow = 'hidden'
    if (root) root.inert = true
    closeButton.current?.focus({ preventScroll: true })
    const keydown = event => {
      if (event.defaultPrevented || [...document.querySelectorAll('.form-window')].at(-1) !== node) return
      // Let a document viewer or a confirmation inside the form handle Escape first.
      if (node.querySelector('.fixed.inset-0,dialog[open]')) return
      if (event.key === 'Escape') {
        event.preventDefault()
        callback.current?.()
      }
      if (event.key !== 'Tab') return
      const targets = [...node.querySelectorAll('a[href],button,input,textarea,select,[tabindex]')]
        .filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length)
      const first = targets[0], last = targets.at(-1)
      if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
        event.preventDefault()
        const next = event.shiftKey ? last : first
        next?.focus()
      }
    }
    document.addEventListener('keydown', keydown)
    return () => {
      document.removeEventListener('keydown', keydown)
      if (root) root.inert = inert
      document.body.style.overflow = overflow
      focus?.focus?.({ preventScroll: true })
    }
  }, [])
  return createPortal(
    <div className="form-window-shade">
      <section className={'form-window' + (compact ? ' form-window-small' : '')} role="dialog" aria-modal="true" aria-label={title} ref={container}>
        <button type="button" className="form-window-close" ref={closeButton} aria-label="Close window" title="Close (Esc)" onClick={onClose} disabled={busy}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
        <div className="form-window-scroll">
          <div className={'form-window-page ' + (compact ? 'form-window-compact' : 'admin-content')}>{children}</div>
        </div>
      </section>
    </div>, document.body
  )
}
