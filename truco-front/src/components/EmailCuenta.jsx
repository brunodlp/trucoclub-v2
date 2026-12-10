import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { linkSoporte } from "../config";
import { supabase } from "../supabase";
import { Campo, BotonPrincipal } from "./plata";
import { PantallaAcceso, Mensaje, traducirError, cargarPerfil, PERFIL_INCOMPLETO } from "./Acceso";

// Esperas entre reenvíos del mismo link (anti-troleo): 1 min, después 2 y después 5. Supabase además
// tiene su propio límite, así que aunque alguien toque el código no puede mandar emails sin parar.
const ESPERAS_SEG = [60, 120, 300];
const MAX_REENVIOS = ESPERAS_SEG.length;
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Segundos que faltan hasta `hasta` (un Date.now() futuro); se actualiza solo cada segundo. */
function useCuentaAtras(hasta) {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => {
    if (hasta <= Date.now()) return undefined;
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [hasta]);
  return Math.max(0, Math.round((hasta - ahora) / 1000));
}

const textoEspera = (seg) => (seg >= 60 ? `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")}` : `${seg} s`);

/** Botón "Reenviar el link" con su espera. `enviar` manda el email y devuelve un error o null. */
function BotonReenviar({ enviar, reinicio }) {
  const [veces, setVeces] = useState(0);
  const [hasta, setHasta] = useState(() => Date.now() + ESPERAS_SEG[0] * 1000);
  const [estado, setEstado] = useState({ tipo: "", texto: "" });
  const [cargando, setCargando] = useState(false);
  const falta = useCuentaAtras(hasta);

  // Si cambia el email (o se pide un link nuevo), arranca de cero con la espera de 1 minuto
  useEffect(() => {
    setVeces(0);
    setHasta(Date.now() + ESPERAS_SEG[0] * 1000);
    setEstado({ tipo: "", texto: "" });
  }, [reinicio]);

  const reenviar = async () => {
    setCargando(true);
    const error = await enviar();
    setCargando(false);
    if (error) {
      setEstado({ tipo: "error", texto: error });
      setHasta(Date.now() + 30 * 1000);
      return;
    }
    const n = veces + 1;
    setVeces(n);
    setEstado({ tipo: "ok", texto: "Listo, te lo mandamos de nuevo." });
    setHasta(Date.now() + (ESPERAS_SEG[n] ?? ESPERAS_SEG[ESPERAS_SEG.length - 1]) * 1000);
  };

  if (veces >= MAX_REENVIOS) {
    return (
      <div className="space-y-3">
        <Mensaje tipo="ok" texto="Ya te lo mandamos varias veces." />
        <p className="text-sm text-white/60 text-center">
          ¿Sigue sin llegar?{" "}
          <a href={linkSoporte("Hola! No me llega el email de TrucoClub.")} target="_blank" rel="noopener noreferrer" className="font-semibold text-amber-200">
            Escribinos por WhatsApp
          </a>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Mensaje tipo={estado.tipo || "error"} texto={estado.texto} />
      <button
        type="button"
        onClick={reenviar}
        disabled={falta > 0 || cargando}
        className="w-full h-12 rounded-full font-semibold bg-white/10 hover:bg-white/15 disabled:opacity-50 disabled:hover:bg-white/10 active:scale-[.98] disabled:active:scale-100 transition tabular-nums"
      >
        {cargando ? "Enviando..." : falta > 0 ? `Reenviar el link en ${textoEspera(falta)}` : "Reenviar el link"}
      </button>
    </div>
  );
}

const ERRORES_CAMBIO = {
  CLAVE_INCORRECTA: "No pudimos cambiar el email. Volvé a registrarte o escribinos por WhatsApp.",
  YA_CONFIRMADA: "Esta cuenta ya está activada. Iniciá sesión.",
  VENCIDA: "Pasaron más de 24 horas. Escribinos por WhatsApp y lo arreglamos.",
  DEMASIADOS_CAMBIOS: "Ya cambiaste el email muchas veces. Escribinos por WhatsApp.",
  BLOQUEADA: "Por seguridad no se puede cambiar el email de esta cuenta. Escribinos por WhatsApp.",
  EMAIL_INVALIDO: "Revisá el email, parece que está mal escrito.",
  EMAIL_OCUPADO: "Ya hay una cuenta con ese email.",
};

/**
 * Pantalla después de crear la cuenta: "te mandamos un link". Deja reenviarlo (con espera) y, si el email
 * estaba mal escrito, cambiarlo por otro (usa la contraseña recién elegida para que nadie toque cuentas ajenas).
 */
export function RevisarEmail({ email: emailInicial, password }) {
  const [email, setEmail] = useState(emailInicial);
  const [cambiando, setCambiando] = useState(false);
  const [nuevo, setNuevo] = useState("");
  const [errorNuevo, setErrorNuevo] = useState("");
  const [cargando, setCargando] = useState(false);
  const [reinicio, setReinicio] = useState(0);
  const [aviso, setAviso] = useState("");

  const mandarLink = async (destino) => {
    const { error } = await supabase.auth.resend({ type: "signup", email: destino, options: { emailRedirectTo: window.location.origin } });
    return error ? traducirError(error) : null;
  };

  const cambiarEmail = async (e) => {
    e.preventDefault();
    const destino = nuevo.trim().toLowerCase();
    if (!EMAIL_VALIDO.test(destino)) return setErrorNuevo("Revisá el email, parece que está mal escrito.");
    if (destino === email.toLowerCase()) return setErrorNuevo("Es el mismo email de antes.");
    setErrorNuevo("");
    setCargando(true);
    try {
      const { data, error } = await supabase.rpc("corregir_email_registro", { email_anterior: email, clave: password, email_nuevo: destino });
      if (error) throw error;
      if (data !== "OK") {
        setErrorNuevo(ERRORES_CAMBIO[data] ?? "No pudimos cambiar el email. Probá de nuevo.");
        return;
      }
      const problema = await mandarLink(destino);
      setEmail(destino);
      setCambiando(false);
      setNuevo("");
      setReinicio((n) => n + 1);
      if (problema) setErrorNuevo(problema);
      else setAviso("Listo, te mandamos el link al email nuevo.");
    } catch (err) {
      setErrorNuevo(traducirError(err));
    } finally {
      setCargando(false);
    }
  };

  return (
    <PantallaAcceso titulo="Revisá tu email" pie={<Link to="/" className="font-semibold text-amber-200">Volver a iniciar sesión</Link>}>
      <div className="space-y-5">
        <p className="text-center text-white/70">
          Te mandamos un link a<br />
          <b className="text-white break-all">{email}</b>
          <br />
          Abrilo para activar tu cuenta. Si no lo ves, fijate en <b className="text-white">spam</b>.
        </p>

        <Mensaje tipo="ok" texto={aviso} />
        <BotonReenviar enviar={() => mandarLink(email)} reinicio={reinicio} />

        {!cambiando ? (
          <p className="text-sm text-center text-white/60">
            ¿Lo escribiste mal?{" "}
            <button
              type="button"
              onClick={() => {
                setCambiando(true);
                setAviso("");
              }}
              className="font-semibold text-amber-200 hover:text-amber-100"
            >
              Cambiar el email
            </button>
          </p>
        ) : (
          <form onSubmit={cambiarEmail} noValidate className="space-y-3 rounded-2xl bg-white/[.04] ring-1 ring-white/10 p-4">
            <Campo
              etiqueta="Email correcto"
              type="email"
              autoComplete="email"
              placeholder="Ej: juan@gmail.com"
              error={errorNuevo}
              value={nuevo}
              onChange={(e) => {
                setNuevo(e.target.value);
                if (errorNuevo) setErrorNuevo("");
              }}
            />
            <BotonPrincipal cargando={cargando} className="bg-amber-300 text-neutral-900 hover:bg-amber-200">
              Mandar el link a este email
            </BotonPrincipal>
            <button type="button" onClick={() => setCambiando(false)} className="w-full text-sm text-white/60 hover:text-white">
              Cancelar
            </button>
          </form>
        )}
        {!cambiando && errorNuevo && <Mensaje texto={errorNuevo} />}
      </div>
    </PantallaAcceso>
  );
}

/** Botón para reenviar la confirmación desde el login, cuando dice "todavía no confirmaste tu email". */
export function ReenviarConfirmacion({ email }) {
  const enviar = async () => {
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: window.location.origin } });
    return error ? traducirError(error) : null;
  };
  return <BotonReenviarInmediato enviar={enviar} />;
}

/** Igual que BotonReenviar pero se puede tocar enseguida (la primera vez). */
function BotonReenviarInmediato({ enviar }) {
  const [hasta, setHasta] = useState(0);
  const [veces, setVeces] = useState(0);
  const [estado, setEstado] = useState({ tipo: "", texto: "" });
  const [cargando, setCargando] = useState(false);
  const falta = useCuentaAtras(hasta);
  const clic = async () => {
    setCargando(true);
    const error = await enviar();
    setCargando(false);
    if (error) {
      setEstado({ tipo: "error", texto: error });
      setHasta(Date.now() + 30 * 1000);
      return;
    }
    setEstado({ tipo: "ok", texto: "Te mandamos el link de nuevo. Revisá tu email (y el spam)." });
    setHasta(Date.now() + (ESPERAS_SEG[veces] ?? ESPERAS_SEG[ESPERAS_SEG.length - 1]) * 1000);
    setVeces((v) => v + 1);
  };
  return (
    <div className="space-y-3">
      {estado.texto && <Mensaje tipo={estado.tipo} texto={estado.texto} />}
      <button
        type="button"
        onClick={clic}
        disabled={falta > 0 || cargando || veces >= MAX_REENVIOS}
        className="w-full h-11 rounded-full text-sm font-semibold bg-white/10 hover:bg-white/15 disabled:opacity-50 active:scale-[.98] disabled:active:scale-100 transition tabular-nums"
      >
        {cargando ? "Enviando..." : falta > 0 ? `Reenviar el link en ${textoEspera(falta)}` : "Reenviar el link de activación"}
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ olvidé mi contraseña

/** Pantalla "¿Olvidaste tu contraseña?": manda un link al email para elegir una nueva. */
export function RecuperarContrasena() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [errorGeneral, setErrorGeneral] = useState("");
  const [enviadoA, setEnviadoA] = useState("");
  const [cargando, setCargando] = useState(false);
  const [reinicio, setReinicio] = useState(0);

  const mandar = async (destino) => {
    // Vuelve a la raíz del sitio (ya está permitida en Supabase); de ahí la app lo lleva a "Nueva contraseña"
    const { error: err } = await supabase.auth.resetPasswordForEmail(destino, { redirectTo: window.location.origin });
    return err ? traducirError(err) : null;
  };

  const enviar = async (e) => {
    e.preventDefault();
    const destino = email.trim().toLowerCase();
    if (!destino) return setError("Poné tu email.");
    if (!EMAIL_VALIDO.test(destino)) return setError("Revisá el email, parece que está mal escrito.");
    setError("");
    setErrorGeneral("");
    setCargando(true);
    const problema = await mandar(destino);
    setCargando(false);
    if (problema) return setErrorGeneral(problema);
    setEnviadoA(destino);
    setReinicio((n) => n + 1);
  };

  if (enviadoA) {
    return (
      <PantallaAcceso titulo="Revisá tu email" pie={<Link to="/" className="font-semibold text-amber-200">Volver a iniciar sesión</Link>}>
        <div className="space-y-5">
          {/* No decimos si el email existe o no: así nadie puede averiguar quién tiene cuenta */}
          <p className="text-center text-white/70">
            Si hay una cuenta con<br />
            <b className="text-white break-all">{enviadoA}</b>
            <br />
            te llega un link para elegir una contraseña nueva. Si no lo ves, fijate en <b className="text-white">spam</b>.
          </p>
          <BotonReenviar enviar={() => mandar(enviadoA)} reinicio={reinicio} />
          <p className="text-sm text-center text-white/60">
            ¿Lo escribiste mal?{" "}
            <button type="button" onClick={() => setEnviadoA("")} className="font-semibold text-amber-200 hover:text-amber-100">
              Probar con otro email
            </button>
          </p>
        </div>
      </PantallaAcceso>
    );
  }

  return (
    <PantallaAcceso
      titulo="¿Olvidaste tu contraseña?"
      subtitulo="Te mandamos un link para que elijas una nueva."
      pie={<Link to="/" className="font-semibold text-amber-200">Volver a iniciar sesión</Link>}
    >
      <form onSubmit={enviar} noValidate className="space-y-4">
        <Campo
          etiqueta="Email de tu cuenta"
          type="email"
          autoComplete="email"
          placeholder="Ej: juan@gmail.com"
          error={error}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError("");
          }}
        />
        <Mensaje texto={errorGeneral} />
        <BotonPrincipal cargando={cargando} className="bg-amber-300 text-neutral-900 hover:bg-amber-200">
          Mandar link
        </BotonPrincipal>
      </form>
    </PantallaAcceso>
  );
}

/** Pantalla a la que llega el link de recuperación: elegir la contraseña nueva. */
export function NuevaContrasena() {
  const navigate = useNavigate();
  const [sesion, setSesion] = useState(undefined); // undefined = cargando, null = el link no sirve
  const [form, setForm] = useState({ password: "", repetir: "" });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSesion(data.session ?? null));
  }, []);

  const cambiar = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errores[name]) setErrores((er) => ({ ...er, [name]: undefined }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    const encontrados = {};
    if (!form.password) encontrados.password = "Elegí una contraseña.";
    else if (form.password.length < 6) encontrados.password = "Tiene que tener al menos 6 caracteres.";
    if (!form.repetir) encontrados.repetir = "Escribila de nuevo.";
    else if (form.password && form.repetir !== form.password) encontrados.repetir = "No coincide con la de arriba.";
    setErrores(encontrados);
    setError("");
    if (Object.keys(encontrados).length) return;
    setCargando(true);
    const { error: err } = await supabase.auth.updateUser({ password: form.password });
    if (err) {
      setCargando(false);
      const t = traducirError(err);
      if ((err.message ?? "").toLowerCase().includes("password")) setErrores({ password: t });
      else setError(t);
      return;
    }
    sessionStorage.removeItem(CLAVE_RECUPERACION);
    const problema = await cargarPerfil();
    if (problema === PERFIL_INCOMPLETO) return navigate("/completar-perfil", { replace: true });
    if (problema) {
      setCargando(false);
      return setError(problema);
    }
    navigate("/inicio", { replace: true });
  };

  if (sesion === undefined) return <PantallaAcceso titulo="Un momento..." />;

  if (!sesion) {
    return (
      <PantallaAcceso titulo="El link ya no sirve" pie={<Link to="/" className="font-semibold text-amber-200">Volver a iniciar sesión</Link>}>
        <div className="space-y-4">
          <p className="text-center text-white/70">Puede que haya vencido o que ya lo hayas usado. Pedí uno nuevo.</p>
          <Link to="/recuperar" className="w-full h-12 rounded-full font-semibold grid place-items-center bg-amber-300 text-neutral-900 hover:bg-amber-200 transition">
            Pedir otro link
          </Link>
        </div>
      </PantallaAcceso>
    );
  }

  return (
    <PantallaAcceso titulo="Elegí tu contraseña nueva">
      <form onSubmit={guardar} noValidate className="space-y-4">
        <Campo
          etiqueta="Contraseña nueva"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="Mínimo 6 caracteres"
          error={errores.password}
          value={form.password}
          onChange={cambiar}
        />
        <Campo
          etiqueta="Repetila"
          name="repetir"
          type="password"
          autoComplete="new-password"
          placeholder="La misma de arriba"
          error={errores.repetir}
          value={form.repetir}
          onChange={cambiar}
        />
        <Mensaje texto={error} />
        <BotonPrincipal cargando={cargando} className="bg-amber-300 text-neutral-900 hover:bg-amber-200">
          Guardar y entrar
        </BotonPrincipal>
      </form>
    </PantallaAcceso>
  );
}

// ------------------------------------------------------------------ detectar que vino del link de recuperación

export const CLAVE_RECUPERACION = "trucoRecuperando";

/** true si la app se abrió desde el link de "olvidé mi contraseña" (y todavía no eligió la nueva). */
export const estaRecuperando = () => sessionStorage.getItem(CLAVE_RECUPERACION) === "1";

/** Va en App: cuando Supabase avisa que entró por el link de recuperación, lleva a "Nueva contraseña". */
export function EscucharRecuperacion() {
  const navigate = useNavigate();
  useEffect(() => {
    if (estaRecuperando()) navigate("/nueva-contrasena", { replace: true });
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "PASSWORD_RECOVERY") {
        sessionStorage.setItem(CLAVE_RECUPERACION, "1");
        navigate("/nueva-contrasena", { replace: true });
      }
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);
  return null;
}
