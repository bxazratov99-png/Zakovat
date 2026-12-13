import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import AdminSite from './AdminSite.jsx'
import { isAdminSite } from './api.js'
import './styles.css'
createRoot(document.getElementById('root')).render(isAdminSite() ? <AdminSite /> : <App />)
