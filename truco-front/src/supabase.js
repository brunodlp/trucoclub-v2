import { createClient } from "@supabase/supabase-js";

// Proyecto de Supabase. La clave "publishable" es pública a propósito (va en el navegador):
// sola no permite leer nada, porque las tablas del juego están en un esquema cerrado y
// todo pasa por el backend.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://wnywcpoplqzsdanywgdg.supabase.co";
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_LOEUpDf5YcZ5nuFa5ZEbkg_0oSuvzBn";

// La sesión se guarda en el navegador (localStorage): si cerrás y volvés a abrir, seguís adentro.
// Mientras la usás, supabase-js renueva el token solo. Igual, a los DIAS_SESION días desde que
// iniciaste sesión te pide entrar de nuevo (ver config.js).
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
