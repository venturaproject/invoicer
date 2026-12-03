import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './App'
import './index.css'

function showFatalError(text: string) {
  const el = document.createElement('pre')
  el.style.cssText =
    'position:fixed;inset:0;background:#fff;color:#c00;padding:24px;font:12px monospace;white-space:pre-wrap;z-index:99999;overflow:auto;margin:0'
  el.textContent = text
  document.body.appendChild(el)
}

window.addEventListener('error', (e) => {
  showFatalError(`window.onerror:\n${e.error?.stack ?? e.message}`)
})
window.addEventListener('unhandledrejection', (e) => {
  const reason = e.reason
  showFatalError(`unhandledrejection:\n${reason?.stack ?? String(reason)}`)
})

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state = { error: null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (this.state.error) {
      const err = this.state.error as Error
      return (
        <div style={{ padding: 24, color: 'red', fontFamily: 'monospace', fontSize: 13 }}>
          <strong>Error:</strong> {err.message}
          <pre style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{err.stack}</pre>
        </div>
      )
    }
    return this.props.children
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
)
