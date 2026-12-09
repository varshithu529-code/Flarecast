import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import './ui/styles.css'
import './ui/observatory.css'

createRoot(document.getElementById('root')!).render(<App />)