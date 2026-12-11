import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { aplicarMovimiento } from './movimiento.js'
import './anclarInicio.js' // escucha a Chrome para poder ofrecer "Agregar al inicio"

aplicarMovimiento()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
