import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_URL } from "../config";
import { supabase } from "../supabase";
import { Campo, BotonPrincipal, limpiarDni, MAX_NOMBRE, normalizarNombre, problemaNombre } from "./plata";
import { PantallaAcceso, Mensaje, traducirError, cargarPerfil, BotonGoogle } from "./Acceso";
import { RevisarEmail } from "./EmailCuenta";

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Lleva la pantalla hasta el primer campo marcado en rojo (en el celu puede quedar fuera de la vista). */
export function mostrarPrimerError() {
  setTimeout(() => document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
}

/** Revisa todos los campos juntos y devuelve { campo: "qué está mal" } (vacío si está todo bien). */
function revisar(form) {
  const errores = {};
  const nombre = problemaNombre(form.username);
  if (nombre) errores.username = nombre;
  const dni = limpiarDni(form.dni);
  if (!dni) errores.dni = "Poné tu DNI.";
  else if (!/^\d{7,8}$/.test(dni)) errores.dni = "Tiene que tener 7 u 8 números.";
  const email = form.email.trim();
  if (!email) errores.email = "Poné tu email.";
  else if (!EMAIL_VALIDO.test(email)) errores.email = "Revisá el email, parece que está mal escrito.";
  if (!form.password) errores.password = "Elegí una contraseña.";
  else if (form.password.length < 6) errores.password = "Tiene que tener al menos 6 caracteres.";
  return errores;
}

/** A qué campo corresponde un error de Supabase o de la base (para marcarlo en rojo). */
function campoDelError(err) {
  const m = (err?.message ?? String(err ?? "")).toLowerCase();
  if (m.includes("nombre_")) return "username";
  if (m.includes("dni_")) return "dni";
  if (m.includes("already registered") || m.includes("invalid email") || m.includes("validate email")) return "email";
  if (m.includes("password")) return "password";
  return null;
}

/**
 * Registro con Supabase Auth: nombre, DNI, email y contraseña (la fecha de nacimiento se pide recién al retirar).
 * El nombre de usuario viaja en los datos del registro y la base crea sola el perfil de TrucoClub.
 * Si algo está mal, se marcan en rojo TODOS los campos con problemas, cada uno con su explicación.
 */
export default function Registro() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", dni: "", email: "", password: "" });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(""); // errores generales (sin internet, etc.)
  const [enviado, setEnviado] = useState("");
  const [cargando, setCargando] = useState(false);

  const cambiar = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    // Al corregir un campo se le saca el rojo
    if (errores[name]) setErrores((er) => ({ ...er, [name]: undefined }));
  };

  const registrar = async (e) => {
    e.preventDefault();
    const encontrados = revisar(form);
    setError("");
    if (Object.keys(encontrados).length) {
      setErrores(encontrados);
      mostrarPrimerError();
      return;
    }
    setErrores({});
    const username = normalizarNombre(form.username);
    const email = form.email.trim();
    const dni = limpiarDni(form.dni);
    setCargando(true);
    try {
      // 1) ¿El nombre y el DNI están libres? (la base lo vuelve a chequear al crear la cuenta)
      const r = await fetch(`${API_URL}/api/auth/disponible?username=${encodeURIComponent(username)}&dni=${dni}`);
      if (r.ok) {
        const d = await r.json();
        if (!d.disponible) {
          setErrores(d.campos ?? { username: d.motivo });
          mostrarPrimerError();
          return;
        }
      }
      // 2) Crear la cuenta en Supabase Auth
      const { data, error: err } = await supabase.auth.signUp({
        email,
        password: form.password,
        options: { data: { username, dni }, emailRedirectTo: window.location.origin },
      });
      if (err) {
        const campo = campoDelError(err);
        if (campo) {
          setErrores({ [campo]: traducirError(err) });
          mostrarPrimerError();
        } else setError(traducirError(err));
        return;
      }
      // 3a) Si Supabase pide confirmar el email, avisamos
      if (!data.session) {
        setEnviado(email);
        return;
      }
      // 3b) Si no, ya queda logueado
      const problema = await cargarPerfil();
      if (problema) setError(problema);
      else navigate("/inicio", { replace: true });
    } catch (e2) {
      setError(traducirError(e2));
    } finally {
      setCargando(false);
    }
  };

  // Cuenta creada: "revisá tu email", con reenviar el link y cambiar el email si estaba mal escrito
  if (enviado) return <RevisarEmail email={enviado} password={form.password} />;

  return (
    <PantallaAcceso
      titulo="Creá tu cuenta"
      pie={
        <>
          ¿Ya tenés cuenta?{" "}
          <Link to="/" className="font-semibold text-amber-200 hover:text-amber-100">
            Iniciá sesión
          </Link>
        </>
      }
    >
      <form onSubmit={registrar} noValidate className="space-y-4">
        <Campo
          etiqueta="Nombre de usuario"
          name="username"
          ayuda="Es el nombre que ven los demás jugadores."
          error={errores.username}
          autoComplete="nickname"
          autoCorrect="off"
          maxLength={MAX_NOMBRE + 4}
          placeholder="Ej: Juan Pérez"
          value={form.username}
          onChange={cambiar}
        />
        <Campo
          etiqueta="DNI"
          name="dni"
          ayuda="Sin puntos. Sirve para que tus depósitos y retiros sean tuyos."
          error={errores.dni}
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          placeholder="Ej: 35123456"
          value={form.dni}
          onChange={cambiar}
        />
        <Campo
          etiqueta="Email"
          name="email"
          type="email"
          error={errores.email}
          autoComplete="email"
          placeholder="Ej: juan@gmail.com"
          value={form.email}
          onChange={cambiar}
        />
        <Campo
          etiqueta="Contraseña"
          name="password"
          type="password"
          error={errores.password}
          autoComplete="new-password"
          placeholder="Mínimo 6 caracteres"
          value={form.password}
          onChange={cambiar}
        />
        <Mensaje texto={error} />
        <BotonPrincipal cargando={cargando} className="bg-amber-300 text-neutral-900 hover:bg-amber-200">
          Crear cuenta
        </BotonPrincipal>
      </form>
      <BotonGoogle onError={setError} />
    </PantallaAcceso>
  );
}
