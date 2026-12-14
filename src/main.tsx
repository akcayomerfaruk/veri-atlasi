import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import './styles.css'
import App from './App'

class RootBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    try {
      localStorage.removeItem('veri-atlasi.active.v1')
    } catch {
      // Storage may be blocked in restricted contexts.
    }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="content">
        <p className="error-message" role="alert">Kayıtlı çalışma verisi okunamadığı için uygulama sıfırlandı.</p>
        <button type="button" className="primary-button" onClick={() => this.setState({ failed: false })}>
          Örnek veriyle devam et
        </button>
      </main>
    )
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><RootBoundary><App /></RootBoundary></StrictMode>,
)
