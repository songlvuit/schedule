import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Trang tài chính chỉ mở bằng đường dẫn, mã của trang chỉ tải khi vào đúng đường dẫn
const FinancePage = lazy(() => import('./FinancePage.jsx'))
const isFinance = window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/taichinh'
document.title = isFinance ? 'Tài chính' : 'Lịch làm việc nhóm'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isFinance ? (
      <Suspense fallback={null}>
        <FinancePage />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
