import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { leerAvisoLogin } from "../config";
import { supabase } from "../supabase";
import { Campo, BotonPrincipal } from "./plata";
import { PantallaAcceso, Mensaje, traducirError, cargarPerfil, BotonGoogle, PERFIL_INCOMPLETO } from "./Acceso";
import { ReenviarConfirmacion, estaRecuperando } from "./EmailCuenta";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [linkVencido] = useState(() => {
    // Volvió de un link del email que ya se usó o venció (ver supabase.js)
    const codigo = sessionStorage.getItem("trucoErrorLink");
    sessionStorage.removeItem("trucoErrorLink");
    return !!codigo;
  });
  const [error, setError] = useState(() => leerAvisoLogin() ?? "");
  const [cargando, setCargando] = useState(false);
  const [sinConfirmar, setSinConfirmar] = useState(false); // "todavía no confirmaste tu email": ofrece reenviar el link

  // Si ya hay sesión (o vuelve del link de confirmación del email), entra directo
  useEffect(() => {
    let activo = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!activo || !data.session) return;
      // Vino del link de "olvidé mi contraseña": primero elige la nueva
      if (estaRecuperando()) return navigate("/nueva-contrasena", { replace: true });
      const problema = await cargarPerfil();
      if (!activo) return;
      if (problema === PERFIL_INCOMPLETO) navigate("/completar-perfil", { replace: true });
      else if (problema) setError(problema);
      else navigate("/inicio", { replace: true });
    });
    return () => {
      activo = false;
    };
  }, [navigate]);

  const entrar = async (e) => {
    e.preventDefault();
    setError("");
    setSinConfirmar(false);
    setCargando(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (err) {
      setError(traducirError(err));
      setSinConfirmar((err.message ?? "").toLowerCase().includes("email not confirmed"));
      setCargando(false);
      return;
    }
    const problema = await cargarPerfil();
    if (problema === PERFIL_INCOMPLETO) return navigate("/completar-perfil", { replace: true });
    if (problema) {
      setError(problema);
      setCargando(false);
      return;
    }
    navigate("/inicio", { replace: true });
  };

  return (
    <PantallaAcceso
      titulo="Iniciá sesión"
      pie={
        <>
          ¿No tenés cuenta?{" "}
          <Link to="/registro" className="font-semibold text-amber-200 hover:text-amber-100">
            Registrate
          </Link>
        </>
      }
    >
      {linkVencido && (
        <div className="mb-5 rounded-2xl bg-amber-300/10 ring-1 ring-amber-300/30 px-4 py-3 text-sm">
          <b className="text-amber-100">Ese link ya se usó o venció.</b>
          <span className="block text-white/70 mt-0.5">
            Cada link sirve una sola vez.{" "}
            <Link to="/recuperar" className="font-semibold text-amber-200 underline">
              Pedí uno nuevo
            </Link>{" "}
            si querías cambiar la contraseña.
          </span>
        </div>
      )}
      <form onSubmit={entrar} className="space-y-4">
        <Campo etiqueta="Email" type="email" autoComplete="email" placeholder="tu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Campo
          etiqueta="Contraseña"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <div className="-mt-1 text-right">
          <Link to="/recuperar" className="text-sm font-semibold text-amber-200 hover:text-amber-100">
            ¿Olvidaste tu contraseña?
          </Link>
        </div>
        <Mensaje texto={error} />
        {sinConfirmar && <ReenviarConfirmacion email={email} />}
        <BotonPrincipal cargando={cargando} className="bg-amber-300 text-neutral-900 hover:bg-amber-200">
          Entrar
        </BotonPrincipal>
      </form>
      <BotonGoogle onError={setError} />
    </PantallaAcceso>
  );
}
