import { useEffect, useState } from 'react'
import { may2024Records, replaySteps } from '../data/may-2024'
import { Learn } from './Learn'
import { ObservatorySky } from './ObservatorySky'
import { StormReplay } from './StormReplay'
import { Today } from './Today'
import './update.css'

const pages = [
  { name: 'Today', hash: '#today' },
  { name: 'Replay', hash: '#storm-replay' },
  { name: 'Learn', hash: '#learn' },
] as const

const currentPage = () => pages.find(page => page.hash === window.location.hash) ?? pages[0]

export function App() {
  const [page, setPage] = useState(currentPage)

  useEffect(() => {
    const navigate = () => setPage(currentPage())
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  useEffect(() => {
    document.title = `${page.name} | Flarecast`
    window.scrollTo(0, 0)
  }, [page])

  return (
    <div className={page.name === 'Today' ? 'today-layout' : undefined}>
      {page.name === 'Today' && <ObservatorySky />}
      <header className="site-header">
        <div className="header-inner">
          <span className="brand"><span className="brand-mark" aria-hidden="true" />Flarecast</span>
          <nav className="main-nav" aria-label="Flarecast">
            {pages.map(item => (
              <a key={item.hash} href={item.hash} aria-current={page === item ? 'page' : undefined}>
                {item.name}
              </a>
            ))}
          </nav>
        </div>
      </header>

      {page.name === 'Replay' ? <StormReplay records={may2024Records} steps={replaySteps} />
        : page.name === 'Learn' ? <Learn /> : <Today />}
    </div>
  )
}