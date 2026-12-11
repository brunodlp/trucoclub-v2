import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./components/Login";
import Registro from "./components/Register";
import Inicio from "./components/Inicio";
import Juego from "./components/Game";
import Movimientos from "./components/Movimientos";
import Premios from "./components/Premios";
import CompletarPerfil from "./components/CompletarPerfil";
import PantallaError from "./components/PantallaError";
import Reglamento from "./components/Reglamento";
import { RecuperarContrasena, NuevaContrasena, EscucharRecuperacion } from "./components/EmailCuenta";

// El panel de Admin se baja solo cuando un admin entra (los jugadores no cargan ese código).
// Si justo hubo un deploy y el archivo viejo ya no existe, recarga una vez para traer la versión nueva.
const Admin = lazy(() =>
  import("./components/Admin")
    .then((modulo) => {
      sessionStorage.removeItem("trucoRecargoPorVersion");
      return modulo;
    })
    .catch((error) => {
      if (!sessionStorage.getItem("trucoRecargoPorVersion")) {
        sessionStorage.setItem("trucoRecargoPorVersion", "1");
        window.location.reload();
        return new Promise(() => {}); // mientras recarga
      }
      throw error; // ya recargó y sigue fallando: lo muestra la pantalla de error
    })
);

/** Lo que se ve el ratito que tarda en bajar una pantalla. */
function Cargando() {
  return (
    <div className="min-h-[100dvh] bg-app grid place-items-center">
      <span className="w-8 h-8 rounded-full border-[3px] border-white/15 border-t-amber-300 animate-spin" aria-label="Cargando" />
    </div>
  );
}

function App() {
  return (
    // Si una pantalla se rompe, muestra "Algo salió mal" con botón para recargar (en vez de quedar en negro)
    <PantallaError>
      <BrowserRouter>
        {/* Si entra por el link de "olvidé mi contraseña", lo lleva a elegir la nueva */}
        <EscucharRecuperacion />
        <Routes>
          {/* Iniciar sesión y registro */}
          <Route path="/" element={<Login />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/recuperar" element={<RecuperarContrasena />} /> {/* olvidé mi contraseña */}
          <Route path="/nueva-contrasena" element={<NuevaContrasena />} /> {/* adonde llega el link del email */}

          {/* Secciones con la barra de navegación de abajo */}
          <Route path="/inicio" element={<Inicio />} />
          <Route path="/juego" element={<Juego />} /> {/* Mesas (y la partida en pantalla completa) */}
          <Route path="/completar-perfil" element={<CompletarPerfil />} /> {/* después de entrar con Google */}
          <Route path="/premios" element={<Premios />} /> {/* Ranking y Objetivos */}
          <Route path="/ranking" element={<Navigate to="/premios" replace />} />
          <Route path="/movimientos" element={<Movimientos />} />
          <Route path="/reglamento" element={<Reglamento />} /> {/* "¿Cómo se juega?" (se ve sin sesión también) */}
          {/* solo admins (el servidor lo chequea) */}
          <Route
            path="/admin"
            element={
              <Suspense fallback={<Cargando />}>
                <Admin />
              </Suspense>
            }
          />

          {/* Cualquier otra dirección vuelve al inicio */}
          <Route path="*" element={<Navigate to="/inicio" replace />} />
        </Routes>
      </BrowserRouter>
    </PantallaError>
  );
}

export default App;
