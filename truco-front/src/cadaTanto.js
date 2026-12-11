/**
 * Repite `tarea` cada `ms` milisegundos, pero solo mientras la pestaña está a la vista.
 * Si el usuario cambia de pestaña o minimiza, se pausa (no le pregunta nada al servidor);
 * cuando vuelve, la corre enseguida y sigue como antes.
 *
 * Se usa adentro de un useEffect en lugar de setInterval:
 *   useEffect(() => { cargar(); return cadaTanto(cargar, 5000); }, [cargar]);
 * Devuelve la función que la frena (la que tiene que devolver el useEffect).
 */
export function cadaTanto(tarea, ms) {
  let id = null;
  const arrancar = () => {
    if (id === null) id = setInterval(tarea, ms);
  };
  const parar = () => {
    if (id !== null) {
      clearInterval(id);
      id = null;
    }
  };
  const alCambiar = () => {
    if (document.hidden) {
      parar();
    } else {
      tarea(); // volvió: se pone al día enseguida
      arrancar();
    }
  };
  if (!document.hidden) arrancar();
  document.addEventListener("visibilitychange", alCambiar);
  return () => {
    parar();
    document.removeEventListener("visibilitychange", alCambiar);
  };
}
