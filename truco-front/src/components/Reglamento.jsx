import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { imagenCarta } from "./truco/Carta";

// Reglamento para el jugador: lo mismo que el reglamento oficial de TrucoClub, contado corto.
// Si cambia una regla del juego (Partida.java), hay que actualizar esto también.

const SECCIONES = [
  ["basico", "Lo básico"],
  ["cartas", "Cartas"],
  ["envido", "Envido"],
  ["truco", "Truco"],
  ["flor", "Flor"],
  ["puntos", "Puntos"],
];

// Orden de las cartas para el truco, de la más alta a la más baja
const PALOS = ["ESPADA", "BASTO", "ORO", "COPA"];
const ORDEN = [
  { nombre: "Ancho de espada", cartas: [[1, "ESPADA"]] },
  { nombre: "Ancho de basto", cartas: [[1, "BASTO"]] },
  { nombre: "7 de espada", cartas: [[7, "ESPADA"]] },
  { nombre: "7 de oro", cartas: [[7, "ORO"]] },
  { nombre: "Los 3", cartas: PALOS.map((p) => [3, p]) },
  { nombre: "Los 2", cartas: PALOS.map((p) => [2, p]) },
  { nombre: "Anchos falsos (1 de oro y de copa)", cartas: [[1, "ORO"], [1, "COPA"]] },
  { nombre: "Los 12", cartas: PALOS.map((p) => [12, p]) },
  { nombre: "Los 11", cartas: PALOS.map((p) => [11, p]) },
  { nombre: "Los 10", cartas: PALOS.map((p) => [10, p]) },
  { nombre: "7 de copa y de basto", cartas: [[7, "COPA"], [7, "BASTO"]] },
  { nombre: "Los 6", cartas: PALOS.map((p) => [6, p]) },
  { nombre: "Los 5", cartas: PALOS.map((p) => [5, p]) },
  { nombre: "Los 4", cartas: PALOS.map((p) => [4, p]) },
];

function Titulo({ children }) {
  return <h2 className="text-2xl font-extrabold tracking-tight mb-3">{children}</h2>;
}

function P({ children }) {
  return <p className="text-[15px] leading-relaxed text-white/80 mb-3">{children}</p>;
}

function B({ children }) {
  return <b className="font-semibold text-white">{children}</b>;
}

/** Recuadro de ejemplo o aclaración. */
function Nota({ children, color = "amber" }) {
  const colores = {
    amber: "bg-amber-300/10 ring-amber-300/25",
    sky: "bg-sky-400/10 ring-sky-400/25",
  };
  return <div className={`rounded-2xl ring-1 px-4 py-3 text-sm leading-relaxed text-white/85 mb-3 ${colores[color]}`}>{children}</div>;
}

/** Tabla simple: primera fila es el encabezado. */
function Tabla({ filas }) {
  const [enc, ...resto] = filas;
  return (
    <div className="rounded-2xl ring-1 ring-white/10 overflow-hidden mb-4 text-sm">
      <table className="w-full">
        <thead className="bg-white/[.06]">
          <tr>
            {enc.map((c) => (
              <th key={c} className="text-left font-semibold text-white/70 px-3 py-2">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[.07]">
          {resto.map((fila, i) => (
            <tr key={i}>
              {fila.map((c, j) => (
                <td key={j} className={`px-3 py-2.5 align-top ${j === 0 ? "font-semibold text-white" : "text-white/80"}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Lista({ items }) {
  return (
    <ul className="space-y-2 mb-3">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed text-white/80">
          <span className="mt-[9px] w-1.5 h-1.5 shrink-0 rounded-full bg-amber-300" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

function MiniCarta({ numero, palo }) {
  return (
    <img
      src={imagenCarta(numero, palo)}
      alt={`${numero} de ${palo.toLowerCase()}`}
      className="w-8 rounded-[9%/6%] shadow-md shadow-black/40"
      loading="lazy"
      draggable={false}
    />
  );
}

function Seccion({ id, children }) {
  return (
    <section id={id} data-seccion={id} className="scroll-mt-32 pt-6 pb-2 border-b border-white/[.06] last:border-0">
      {children}
    </section>
  );
}

export default function Reglamento() {
  const navigate = useNavigate();
  const [activa, setActiva] = useState("basico");
  const chips = useRef(null);

  // Marca en la barra la sección que se está leyendo
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entradas) => {
        const visible = entradas.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActiva(visible.target.dataset.seccion);
      },
      { rootMargin: "-140px 0px -55% 0px" }
    );
    document.querySelectorAll("[data-seccion]").forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, []);

  // Que el chip de la sección activa quede a la vista
  useEffect(() => {
    chips.current?.querySelector(`[data-chip="${activa}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [activa]);

  const ir = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="min-h-[100dvh] bg-app text-white pb-16">
      {/* Encabezado fijo: volver + título + secciones */}
      <div className="sticky top-0 z-20 bg-[#0c0f0d]/90 backdrop-blur-md border-b border-white/[.06]">
        <div className="max-w-md mx-auto px-4 pt-[max(env(safe-area-inset-top),12px)]">
          <div className="flex items-center gap-2 h-12">
            <button
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/inicio"))}
              aria-label="Volver"
              className="w-11 h-11 -ml-2.5 grid place-items-center rounded-full text-white/70 hover:text-white"
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <h1 className="text-lg font-extrabold">¿Cómo se juega?</h1>
          </div>
          <div ref={chips} className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-3 [scrollbar-width:none]">
            {SECCIONES.map(([id, texto]) => (
              <button
                key={id}
                data-chip={id}
                onClick={() => ir(id)}
                className={`shrink-0 h-9 px-4 rounded-full text-sm font-semibold transition ${
                  activa === id ? "bg-amber-300 text-neutral-900" : "bg-white/[.07] ring-1 ring-white/10 text-white/70"
                }`}
              >
                {texto}
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="max-w-md mx-auto px-4">
        <Seccion id="basico">
          <Titulo>Lo básico</Titulo>
          <Lista
            items={[
              <>Se juega <B>1 contra 1</B> con mazo español de 40 cartas (sin 8 ni 9).</>,
              <>El partido es <B>a 15 o a 30 puntos</B>: gana el primero que llega.</>,
              <>En cada mano se reparten <B>3 cartas</B> a cada uno. El que reparte va alternando.</>,
              <>
                El que no reparte es <B>el mano</B>: tira primero y gana los empates de envido y de flor. El otro es <B>el pie</B>.
              </>,
              <>
                Cada mano se juega en hasta <B>3 bazas</B>: cada uno tira una carta y gana la más alta. <B>Gana la mano el que gana 2 bazas.</B>
              </>,
              <>Quien crea la mesa elige si se juega <B>con flor o sin flor</B>.</>,
            ]}
          />
          <Nota>
            <B>¿Y si empatan una baza? Es parda.</B>
            <br />• Parda en la primera: gana el que gane la segunda (si también es parda, define la tercera).
            <br />• Parda en la segunda o en la tercera: gana el que ganó la primera.
            <br />• Si las tres son pardas, gana el mano.
          </Nota>
        </Seccion>

        <Seccion id="cartas">
          <Titulo>Valor de las cartas</Titulo>
          <P>Para el truco, de la más alta a la más baja. Dos cartas del mismo nivel empatan (parda).</P>
          <ol className="rounded-2xl ring-1 ring-white/10 divide-y divide-white/[.07] mb-4">
            {ORDEN.map((nivel, i) => (
              <li key={nivel.nombre} className="flex items-center gap-3 px-3 py-2">
                <span className="w-6 text-right text-xs font-bold tabular-nums text-white/45">{i + 1}</span>
                <div className="flex -space-x-3 shrink-0 w-[92px]">
                  {nivel.cartas.map(([n, p]) => (
                    <MiniCarta key={`${n}${p}`} numero={n} palo={p} />
                  ))}
                </div>
                <span className={`text-sm ${i < 4 ? "font-bold text-amber-200" : "text-white/85"}`}>{nivel.nombre}</span>
              </li>
            ))}
          </ol>
          <Nota color="sky">
            Para el <B>envido</B> y la <B>flor</B> cada carta vale su número, y <B>las figuras (10, 11 y 12) valen 0</B>.
          </Nota>
        </Seccion>

        <Seccion id="envido">
          <Titulo>Envido</Titulo>
          <P>
            Se canta <B>solo en la primera baza</B>, en tu turno. Gana el que tiene más tantos.
          </P>
          <Nota>
            <B>Cómo contar tus tantos</B>
            <br />• Dos cartas del mismo palo: <B>20 + las dos</B>. Ejemplo: 7 y 5 de espada = 32.
            <br />• Tres del mismo palo: cuentan las dos más altas.
            <br />• Sin dos del mismo palo: vale tu carta más alta. Ejemplo: 7 de oro, 4 de copa, 12 de basto = 7.
          </Nota>
          <Tabla
            filas={[
              ["Canto", "Vale"],
              ["Envido", "2"],
              ["Real envido", "3"],
              ["Falta envido", "Lo que le falta al que va ganando para terminar el partido"],
            ]}
          />
          <Lista
            items={[
              <>
                Se pueden encadenar: envido-envido, envido-real envido, y la falta envido sobre cualquiera. <B>Se suma todo</B>.
              </>,
              <>
                <B>Querido:</B> se dicen los tantos (primero el mano). El que tiene más se anota lo que valía todo. Si empatan, gana el mano.
              </>,
              <>
                <B>No querido:</B> el que cantó se anota 1, o lo que valía todo antes del último canto.
              </>,
              <>
                <B>"El envido está primero":</B> si te cantan truco en la primera baza, podés contestar con envido. El truco queda en pausa hasta
                resolverlo.
              </>,
            ]}
          />
        </Seccion>

        <Seccion id="truco">
          <Titulo>Truco</Titulo>
          <P>
            Se canta en tu turno, en <B>cualquier baza</B>, y sube de a un escalón.
          </P>
          <Tabla
            filas={[
              ["Canto", "Querido", "No querido"],
              ["Truco", "La mano vale 2", "1 para el que cantó"],
              ["Retruco", "La mano vale 3", "2 para el que cantó"],
              ["Vale cuatro", "La mano vale 4", "3 para el que cantó"],
            ]}
          />
          <Lista
            items={[
              <>
                Al que le cantan puede <B>querer</B>, <B>subir</B> (retruco o vale cuatro) o <B>irse al mazo</B> (vale lo mismo que no querer).
              </>,
              <>Después de querer, solo puede volver a subir el que dijo "quiero", y en su turno.</>,
              <>
                <B>Regla del 4:</B> en la tercera baza, si el rival tiró un 4, no podés cantar nada: solo tirar tu última carta.
              </>,
            ]}
          />
        </Seccion>

        <Seccion id="flor">
          <Titulo>Flor</Titulo>
          <Nota color="sky">Solo en las mesas <B>con flor</B>.</Nota>
          <P>
            Tenés flor cuando tus <B>tres cartas son del mismo palo</B>. Se cuenta como el envido: 20 + las dos más altas.
          </P>
          <Lista
            items={[
              <>
                Se canta en la primera baza, <B>antes de tirar tu primera carta</B>. Si tirás sin cantarla, se canta sola.
              </>,
              <>
                <B>¿Flor o envido?</B> Si cantás flor, el envido se anula. Si preferís jugártela al envido (cantarlo o aceptarlo),{" "}
                <B>perdés la flor</B> en esa mano.
              </>,
              <>
                Si el rival <B>no tiene flor</B>: son <B>3 puntos</B> para vos, sin discusión.
              </>,
            ]}
          />
          <P>Si el rival también tiene flor, contesta:</P>
          <Tabla
            filas={[
              ["Respuesta", "Qué pasa"],
              ["Con flor me achico", "No se comparan. El que cantó flor primero se lleva 4."],
              ["Contraflor", "Vale 6. Quiero: la mejor flor se lleva 6. No quiero: 4 para el que la cantó. O se sube al resto."],
              ["Contraflor al resto", "Quiero: la mejor flor gana el partido. No quiero: 4 (o 6 si fue sobre una contraflor)."],
            ]}
          />
          <P>Si empatan, gana el mano. Los puntos de la flor se anotan al terminar la mano.</P>
        </Seccion>

        <Seccion id="puntos">
          <Titulo>Puntos y tiempo</Titulo>
          <Tabla
            filas={[
              ["Qué pasó", "Puntos"],
              ["Ganar la mano sin truco", "1"],
              ["Ganar la mano con truco querido", "2, 3 o 4"],
              ["Envido / flor", "Lo que valga (ver arriba)"],
            ]}
          />
          <P>
            <B>Irse al mazo:</B> el rival se anota lo que valía el truco (o un "no quiero" si te lo estaban cantando). Si te vas en la primera
            baza antes de tirar y con el envido sin jugar, se anota <B>2</B>; en cualquier otro momento sin truco, <B>1</B>.
          </P>
          <Nota>
            <B>Tenés 15 segundos</B> para tirar o contestar. Si se te acaba el tiempo: si tenías que tirar, te vas al mazo; si tenías que
            contestar, cuenta como "no quiero" (con flor, "con flor me achico").
          </Nota>
          <Lista
            items={[
              <>Si se te corta internet, volvés a tu partida al reconectarte (el reloj sigue corriendo).</>,
              <>
                Si abandonás la partida, <B>perdés el partido</B>.
              </>,
              <>
                En las mesas con plata, el ganador cobra <B>el doble del monto menos un 5%</B>. Ejemplo: mesa de $1.000, premio de $1.900.
              </>,
            ]}
          />
        </Seccion>
      </main>
    </div>
  );
}
