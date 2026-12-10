import { createClient } from "@supabase/supabase-js";

// Proyecto de Supabase. La clave "publishable" es pública a propósito (va en el navegador):
// sola no permite leer nada, porque las tablas del juego están en un esquema cerrado y
// todo pasa por el backend.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://wnywcpoplqzsdanywgdg.supabase.co";
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_LOEUpDf5YcZ5nuFa5ZEbkg_0oSuvzBn";

// La sesión se guarda en el navegador (localStorage): si cerrás y volvés a abrir, seguís adentro.
// Mientras la usás, supabase-js renueva el token solo. Igual, a los DIAS_SESION días desde que
// iniciaste sesión te pide entrar de nuevo (ver config.js).
//
// Si se abrió desde el link de "olvidé mi contraseña" (la dirección trae type=recovery), lo anotamos ANTES de
// crear el cliente (que limpia la dirección), así la app lleva a "Nueva contraseña" y no entra directo.
if (typeof window !== "undefined" && /type=recovery/.test(window.location.hash + window.location.search)) {
  sessionStorage.setItem("trucoRecuperando", "1");
}
// Si el link del email ya se usó o venció, Supabase vuelve con #error_code=...: lo anotamos para avisarlo en el login
if (typeof window !== "undefined") {
  const codigo = new URLSearchParams(window.location.hash.slice(1)).get("error_code");
  if (codigo) sessionStorage.setItem("trucoErrorLink", codigo);
}
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
