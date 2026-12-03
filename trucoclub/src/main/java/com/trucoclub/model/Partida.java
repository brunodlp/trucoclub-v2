package com.trucoclub.model;

import com.fasterxml.jackson.annotation.JsonIgnore;

import java.util.ArrayList;
import java.util.List;

public class Partida {
    private Jugador jugador1;
    private Jugador jugador2;
    private Jugador repartidor;
    private Jugador mano;
    private Jugador turnoActual;
    private Jugador elQueAbrioLaMano;
    private List<Carta> cartasEnMesa = new ArrayList<>();

    private Jugador ganadorPrimera = null;
    private Jugador ganadorSegunda = null;
    private int manoActual = 1;


    // --- ESTADO DEL JUEGO ---
    private EstadoJuego estadoActual;
    private Jugador quienDebeResponder;

    // --- VARIABLES DE ENVIDO ---
    private int puntosEnJuegoEnvido = 0;
    private int puntosAnterioresEnvido = 0;
    private boolean envidoCerrado = false;
    private Jugador jugadorQueTeniaElTurnoAntesDelEnvido;
    private String ultimoGrito = "";

    // --- VARIABLES DE TRUCO ---
    private int puntosEnJuegoTruco = 1;
    private int puntosPropuestosTruco = 1;
    private Jugador quienTieneElQuieroTruco = null;
    private boolean trucoGritadoPendiente = false; // Para recordar que hay un Truco en pausa
    @JsonIgnore
    private Jugador ultimoQueCantoTruco = null;    // NUEVO: para saber quién responde el truco después del envido

    // --- NUEVO: INFO PARA MOSTRAR EN PANTALLA ---
    private int numeroRonda = 0;                    // Cuenta las rondas (lo usa el servicio para el reparto automático)
    private int cantoSeq = 0;                       // Sube cada vez que alguien dice algo (el front muestra el globo)
    private String cantoTexto = "";                 // "TRUCO", "QUIERO", "NO QUIERO", "ME VOY AL MAZO"...
    private String cantoDe = "";                    // Nombre de quien lo dijo
    private String ultimoEvento = "";               // Texto para el cartel del centro
    private List<String> resultadosBazas = new ArrayList<>(); // Ganador de cada baza (nombre o "PARDA")
    private List<String> abreBazas = new ArrayList<>();       // NUEVO: quién tiró primero en cada baza
    private String ganadorUltimaRonda = null;
    private int puntosUltimaRonda = 0;
    private String ganadorPartido = null;
    private String abandonoDe = null;               // NUEVO: nombre del que abandonó (si alguien abandonó)

    // --- FLOR (solo en mesas "con flor") ---
    // Flor = 3 cartas del mismo palo. Se canta en la primera baza, antes de tirar la primera carta.
    // El que tiene flor puede elegir cantar envido en vez de flor: en ese caso renuncia a su flor en esa mano.
    // Cuando alguien canta flor, el envido se anula. Si el rival no tiene flor son 3 puntos.
    // Si el rival también tiene flor (reglamento oficial), contesta:
    //   "con flor me achico"  -> no se comparan: 4 al que cantó flor primero.
    //   "contraflor"          -> se juega por 6. Quiero: se comparan, 6 al ganador. No quiero: 4 al que cantó
    //                            contraflor. También se puede subir a contraflor al resto.
    //   "contraflor al resto" -> quiero: el que tiene la mejor flor gana el partido. No quiero: 4 al que la cantó
    //                            (6 si venía de una contraflor).
    // Los puntos de la flor se anotan al terminar la mano (después de jugarse el truco), mostrando las cartas.
    private boolean conFlor = false;
    @JsonIgnore
    private Jugador florCantor = null;
    @JsonIgnore
    private final java.util.Set<String> renunciaronFlor = new java.util.HashSet<>(); // cantaron envido teniendo flor      // el que cantó flor primero en esta ronda
    private boolean florResuelta = false;   // ya se cobró la flor de esta ronda
    private String florNivel = "";          // FLOR | CONTRAFLOR | CONTRAFLOR AL RESTO
    @JsonIgnore
    private int florPuntosNoQuiero = 0;     // lo que se cobra si el último canto de flor no se quiere
    private String tantosTipo = "ENVIDO";   // de qué son los tantos que se muestran: ENVIDO o FLOR
    @JsonIgnore
    private Jugador florGanador = null;     // quién se anota la flor al terminar la mano
    private int florPuntos = 0;             // cuánto se anota (se suma al terminar la mano)

    // --- NUEVO: CANTO DE LOS TANTOS DEL ENVIDO (el mano primero; el pie dice "SON BUENAS" si pierde) ---
    public record CantoEnvido(String jugador, String texto) {
    }
    private int envidoSeq = 0;
    private List<CantoEnvido> envidoCantos = new ArrayList<>();

    // --- NUEVO: el que gana el envido muestra sus cartas al terminar la ronda ---
    public record MuestraEnvido(String jugador, int tantos, List<Carta> cartas) {
    }
    private MuestraEnvido envidoMostrar = null;

    // --- NUEVO: RELOJ DE TURNO (lo maneja TrucoService) ---
    private int versionAccion = 0;   // sube cada vez que cambia algo en la mesa
    private long venceTurnoEn = 0;   // momento (System.currentTimeMillis) en que se acaba el tiempo; 0 = sin reloj
    @JsonIgnore
    private long tiempoExtraMs = 0;  // tiempo de más para la próxima jugada (mientras se muestran los tantos)
    private static final long TIEMPO_NUBES_ENVIDO_MS = 4800;

    // --- BLOQUEO: un ratito después de un canto nadie puede tirar, cantar ni responder ---
    // Es corto a propósito para que el juego sea fluido: solo evita tocar un botón que apareció recién.
    // (El globo del canto se sigue viendo 1,1 s en Mesa.jsx; los clicks viejos los frena la versión de la mesa.)
    public static final long BLOQUEO_CANTO_MS = 600;     // después de cantar truco, envido, flor, etc.
    public static final long BLOQUEO_RESPUESTA_MS = 300; // después de un "quiero" / "no quiero" / "me achico"
    public static final long BLOQUEO_ENVIDO_MS = 2500;   // 700 + 1400 (aparece el segundo tanto) + 400
    @JsonIgnore
    private long bloqueadoHasta = 0;

    @JsonIgnore // Evita que el mazo viaje al frontend y cause bucles
    private Mazo mazo;

    private int puntosPartido;

    // --- NUEVO: plata de la mesa (lo que pone cada uno y lo que cobra el ganador) ---
    private java.math.BigDecimal monto = java.math.BigDecimal.ZERO;
    private java.math.BigDecimal premio = java.math.BigDecimal.ZERO;

    public java.math.BigDecimal getMonto() { return monto; }
    public java.math.BigDecimal getPremio() { return premio; }

    public void setApuesta(java.math.BigDecimal monto, java.math.BigDecimal premio) {
        this.monto = monto;
        this.premio = premio;
    }

    public Partida(Jugador j1, Jugador j2, int puntos, boolean conFlor) {
        this(j1, j2, puntos);
        this.conFlor = conFlor;
    }

    public boolean isConFlor() { return conFlor; }
    public boolean isFlorResuelta() { return florResuelta; }
    public String getFlorNivel() { return florNivel; }
    public String getTantosTipo() { return tantosTipo; }
    public int getFlorPuntos() { return florPuntos; }

    public Partida(Jugador j1, Jugador j2, int puntos) {
        this.jugador1 = j1;
        this.jugador2 = j2;
        this.puntosPartido = puntos;
        this.mazo = new Mazo();
        this.repartidor = (Math.random() > 0.5) ? j1 : j2;
        actualizarRoles();
        this.estadoActual = EstadoJuego.ESPERANDO_CARTA;
    }

    // --- NUEVO: SALA DE ESPERA ---

    /** La mesa queda abierta esperando que se siente el rival. */
    public void esperarRival() {
        this.estadoActual = EstadoJuego.ESPERANDO_JUGADORES;
        this.ultimoEvento = "Esperando rival...";
    }

    public boolean hayLugar() {
        return estadoActual == EstadoJuego.ESPERANDO_JUGADORES;
    }

    /** Se sienta el segundo jugador y arranca la primera ronda. */
    public void sentarRival(String nombre) {
        if (!hayLugar()) return;
        jugador2.setNombre(nombre);
        this.estadoActual = EstadoJuego.ESPERANDO_CARTA;
        empezarRonda();
        this.ultimoEvento = "";
    }

    // --- GETTERS ---

    public Jugador getJugador1() {
        return jugador1;
    }

    public Jugador getJugador2() {
        return jugador2;
    }

    public Jugador getRepartidor() {
        return repartidor;
    }

    public Jugador getMano() {
        return mano;
    }

    public String getUltimoGrito() {
        return ultimoGrito;
    }

    public Jugador getTurnoActual() {
        return turnoActual;
    }

    public Jugador getElQueAbrioLaMano() {
        return elQueAbrioLaMano;
    }

    public List<Carta> getCartasEnMesa() {
        return cartasEnMesa;
    }

    public Jugador getGanadorPrimera() {
        return ganadorPrimera;
    }

    public Jugador getGanadorSegunda() {
        return ganadorSegunda;
    }

    public int getManoActual() {
        return manoActual;
    }

    public EstadoJuego getEstadoActual() {
        return estadoActual;
    }

    public Jugador getQuienDebeResponder() {
        return quienDebeResponder;
    }

    public int getPuntosEnJuegoEnvido() {
        return puntosEnJuegoEnvido;
    }

    public int getPuntosAnterioresEnvido() {
        return puntosAnterioresEnvido;
    }

    public boolean isEnvidoCerrado() {
        return envidoCerrado;
    }

    public int getPuntosEnJuegoTruco() {
        return puntosEnJuegoTruco;
    }

    public int getPuntosPropuestosTruco() {
        return puntosPropuestosTruco;
    }

    public Jugador getQuienTieneElQuieroTruco() {
        return quienTieneElQuieroTruco;
    }

    public boolean isTrucoGritadoPendiente() {
        return trucoGritadoPendiente;
    }

    public Mazo getMazo() {
        return mazo;
    }

    public int getPuntosPartido() {
        return puntosPartido;
    }

    public int getNumeroRonda() {
        return numeroRonda;
    }

    public int getCantoSeq() {
        return cantoSeq;
    }

    public String getCantoTexto() {
        return cantoTexto;
    }

    public String getCantoDe() {
        return cantoDe;
    }

    public String getUltimoEvento() {
        return ultimoEvento;
    }

    public List<String> getResultadosBazas() {
        return resultadosBazas;
    }

    public List<String> getAbreBazas() {
        return abreBazas;
    }

    public String getGanadorUltimaRonda() {
        return ganadorUltimaRonda;
    }

    public int getPuntosUltimaRonda() {
        return puntosUltimaRonda;
    }

    public String getGanadorPartido() {
        return ganadorPartido;
    }

    public String getAbandonoDe() {
        return abandonoDe;
    }

    /** NUEVO: un jugador abandona. El partido termina para los dos y gana el otro. */
    public void abandonar(Jugador j) {
        if (estadoActual == EstadoJuego.TERMINADO) return;
        Jugador otro = (j == jugador1) ? jugador2 : jugador1;
        this.abandonoDe = j.getNombre();
        this.ganadorPartido = otro.getNombre();
        this.estadoActual = EstadoJuego.TERMINADO;
        this.turnoActual = null;
        this.quienDebeResponder = null;
        System.out.println("🚪 " + j.getNombre() + " abandonó la partida. Gana " + otro.getNombre());
    }

    public int getEnvidoSeq() {
        return envidoSeq;
    }

    public List<CantoEnvido> getEnvidoCantos() {
        return envidoCantos;
    }

    public MuestraEnvido getEnvidoMostrar() {
        return envidoMostrar;
    }

    public int getVersionAccion() {
        return versionAccion;
    }

    public void incrementarVersion() {
        this.versionAccion++;
    }

    public long getVenceTurnoEn() {
        return venceTurnoEn;
    }

    public void setVenceTurnoEn(long venceTurnoEn) {
        this.venceTurnoEn = venceTurnoEn;
    }

    /** Milisegundos que faltan para que se pueda volver a actuar (0 = se puede). */
    public long msBloqueo() {
        return Math.max(0, bloqueadoHasta - System.currentTimeMillis());
    }

    public void desbloquear() {
        this.bloqueadoHasta = 0;
    }

    /** Frena las acciones un rato. El que tiene que jugar no pierde ese tiempo de su reloj. */
    private void bloquear(long ms, long tiempoExtra) {
        // Nunca acorta un bloqueo que ya estaba (ej: el "quiero" del envido y después los tantos)
        this.bloqueadoHasta = Math.max(this.bloqueadoHasta, System.currentTimeMillis() + ms);
        this.tiempoExtraMs = Math.max(this.tiempoExtraMs, tiempoExtra);
    }

    /** Devuelve el tiempo extra pendiente y lo deja en cero (se usa una sola vez). */
    public long consumirTiempoExtra() {
        long extra = tiempoExtraMs;
        tiempoExtraMs = 0;
        return extra;
    }

    /**
     * NUEVO: en la TERCERA baza, si el rival tiró un 4, el que contesta no puede cantar nada:
     * solo tirar su última carta.
     */
    public boolean cartaEnMesaEsCuatro() {
        return manoActual == 3 && cartasEnMesa.size() == 1 && cartasEnMesa.get(0).getNumero() == 4;
    }

    /** NUEVO: alguien tiene que hacer algo (tirar o responder), así que corre el reloj. */
    public boolean esperaAccion() {
        return estadoActual == EstadoJuego.ESPERANDO_CARTA
                || estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_ENVIDO
                || estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_TRUCO
                || estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_FLOR;
    }

    /**
     * NUEVO: se le terminaron los 15 segundos al que tenía que actuar.
     * Si tenía que tirar carta se va al mazo; si tenía que responder, "no quiero".
     */
    public void tiempoAgotado() {
        if (estadoActual == EstadoJuego.ESPERANDO_CARTA && turnoActual != null) {
            Jugador j = turnoActual;
            irseAlMazo(j);
            this.ultimoEvento = "";
        } else if ((estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_ENVIDO
                || estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_TRUCO) && quienDebeResponder != null) {
            Jugador j = quienDebeResponder;
            responder(j, "no quiero");
            this.ultimoEvento = "";
        } else if (estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_FLOR && quienDebeResponder != null) {
            // Sin respuesta: a una flor se contesta contraflor, a una contraflor quiero, al resto no quiero
            String auto = "FLOR".equals(florNivel) ? "con flor me achico" : "no quiero";
            responder(quienDebeResponder, auto);
            this.ultimoEvento = "";
        }
    }


    //------------------------------------------------------------------------------

    public void empezarRonda() {

        if (this.estadoActual == EstadoJuego.TERMINADO) return;

        this.numeroRonda++;
        this.manoActual = 1;
        this.ganadorPrimera = null;
        this.ganadorSegunda = null;
        this.cartasEnMesa.clear();
        this.resultadosBazas.clear();
        this.abreBazas.clear();
        this.envidoMostrar = null;
        desbloquear();

        // Reset Envido
        this.envidoCerrado = false;
        this.puntosEnJuegoEnvido = 0;
        this.puntosAnterioresEnvido = 0;

        // Reset Flor
        this.florCantor = null;
        this.renunciaronFlor.clear();
        this.florResuelta = false;
        this.florNivel = "";
        this.florPuntosNoQuiero = 0;
        this.florGanador = null;
        this.florPuntos = 0;

        // Reset Truco
        this.puntosEnJuegoTruco = 1;
        this.puntosPropuestosTruco = 1;
        this.quienTieneElQuieroTruco = null;
        this.trucoGritadoPendiente = false;
        this.ultimoQueCantoTruco = null;
        this.ultimoGrito = "";

        // Reset Estados
        this.estadoActual = EstadoJuego.ESPERANDO_CARTA;
        this.quienDebeResponder = null;

        repartirCartas();
        this.turnoActual = mano;
        this.elQueAbrioLaMano = mano;
        this.ultimoEvento = "";

        System.out.println("--- Nueva ronda iniciada. Turno de: " + turnoActual.getNombre() + " ---");
    }

    // --- LÓGICA DE JUGADA (Tirar carta) ---
    public void realizarJugada(Jugador j, int indiceCarta) {
        // CANDADO: Si terminó o no es el turno, afuera
        if (estadoActual == EstadoJuego.TERMINADO || j != turnoActual)
            return;
        if (estadoActual != EstadoJuego.ESPERANDO_CARTA) {
            System.out.println("⚠️ No podés tirar carta, hay un grito pendiente.");
            return;
        }

        // La flor es obligatoria: si la tiene y no la cantó, se canta antes de tirar (y la carta no sale)
        if (puedeCantarFlor(j)) {
            cantarFlor(j);
            return;
        }

        if (j == turnoActual && indiceCarta >= 0 && indiceCarta < j.getMano().size()) {
            Carta cartaTirada = j.jugarCarta(indiceCarta);
            cartasEnMesa.add(cartaTirada);
            if (cartasEnMesa.size() == 1) {
                abreBazas.add(j.getNombre()); // el que abre la baza (su carta va abajo en la pila)
            }
            this.ultimoEvento = "";
            System.out.println(j.getNombre() + " tiró " + cartaTirada);

            if (cartasEnMesa.size() == 2) {
                this.envidoCerrado = true; // El envido se cierra al tirar la 2da carta
            }

            if (cartasEnMesa.size() == 1) {
                cambiarTurno();
            } else {
                Jugador ganadorDeEsteDuelo = definirGanadorMano(
                        cartasEnMesa.get(0), elQueAbrioLaMano,
                        cartasEnMesa.get(1), (elQueAbrioLaMano == jugador1 ? jugador2 : jugador1));

                cartasEnMesa.clear();
                procesarResultadoMano(ganadorDeEsteDuelo);
            }
        }
    }

    // --- LÓGICA DE GRITOS (Cantar) ---

    /** Devuelve true si el canto se aceptó. */
    public boolean cantarEnvido(Jugador elQueCanta, String tipoGrito) {
        if (estadoActual == EstadoJuego.TERMINADO) {
            System.out.println("La partida ya terminó. No se pueden realizar más acciones.");
            return false;
        }

        // El envido solo se puede cantar en la primera mano y si no se cerró antes
        if (manoActual != 1 || envidoCerrado) {
            System.out.println("No se puede cantar envido ahora.");
            return false;
        }


        // NUEVO: con el truco ya querido no se puede cantar envido
        if (puntosEnJuegoTruco > 1) {
            System.out.println("No se puede cantar envido: el truco ya está querido.");
            return false;
        }

        // Con un retruco o vale cuatro en el aire, el truco ya se aceptó: no hay más envido
        if (estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_TRUCO && puntosPropuestosTruco > 2) {
            return false;
        }

        // Los recantos posibles son los mismos que ofrece la pantalla
        if (estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_ENVIDO && !recantoDeEnvidoPermitido(tipoGrito)) {
            return false;
        }

        // 1. IMPORTANTE: Guardamos quién tenía el turno original
        this.jugadorQueTeniaElTurnoAntesDelEnvido = this.turnoActual;

        // 2. Lógica de puntos acumulados para el "No quiero"
        // Si puntosEnJuegoEnvido es 0, es el primer grito -> el 'no quiero' vale 1.
        // Si ya había puntos, el 'no quiero' vale lo que se había gritado antes.
        if (puntosEnJuegoEnvido == 0) {
            puntosAnterioresEnvido = 1;
        } else {
            puntosAnterioresEnvido = puntosEnJuegoEnvido;
        }

        // 3. Incremento según el grito
        switch (tipoGrito.toLowerCase()) {
            case "envido":
                puntosEnJuegoEnvido += 2;
                break;
            case "real envido":
                puntosEnJuegoEnvido += 3;
                break;
            case "falta envido":
                puntosEnJuegoEnvido = calcularPuntosFaltaEnvido();
                break;
            default:
                return false;
        }

        // El que canta envido teniendo flor se la juega al envido: renuncia a su flor en esta mano
        if (conFlor && elQueCanta.tieneFlor()) renunciaronFlor.add(elQueCanta.getNombre());

        // 4. Cambio de estado y asignación de respuesta
        this.estadoActual = EstadoJuego.ESPERANDO_RESPUESTA_ENVIDO;
        this.quienDebeResponder = (elQueCanta == jugador1) ? jugador2 : jugador1;
        this.ultimoGrito = tipoGrito.toUpperCase();
        decir(elQueCanta, tipoGrito.toUpperCase());
        System.out.println("📣 " + elQueCanta.getNombre() + " cantó " + tipoGrito.toUpperCase());
        return true;
    }

    public void cantarTruco(Jugador elQueCanta, String tipoGrito) {
        if (estadoActual == EstadoJuego.TERMINADO) return;

        // CANDADO 1: Solo restringimos por "quienTieneElQuiero" si estamos en el flujo normal (jugando cartas).
        // Si el estado es ESPERANDO_RESPUESTA_TRUCO, significa que alguien está haciendo una contra-oferta legítima.
        if (estadoActual == EstadoJuego.ESPERANDO_CARTA) {
            if (quienTieneElQuieroTruco != null && elQueCanta != quienTieneElQuieroTruco) {
                System.out.println("⚠️ No podés cantar truco ahora, el rival tiene el 'Quiero'.");
                return;
            }
        }

        // CANDADO 2: Escalerita obligatoria. Así evitamos que se salteen niveles.
        String grito = tipoGrito.toLowerCase();
        if (grito.equals("truco") && this.puntosPropuestosTruco == 1) {
            this.puntosPropuestosTruco = 2;
        } else if (grito.equals("retruco") && this.puntosPropuestosTruco == 2) {
            this.puntosPropuestosTruco = 3;
        } else if (grito.equals("vale cuatro") && this.puntosPropuestosTruco == 3) {
            this.puntosPropuestosTruco = 4;
        } else {
            System.out.println("⚠️ Salto de nivel prohibido o grito repetido.");
            return;
        }

        System.out.println("⚖️ MATEMÁTICA - " + elQueCanta.getNombre() + " gritó: " + grito.toUpperCase());

        // Actualizamos los estados para que el otro jugador tenga que responder
        this.estadoActual = EstadoJuego.ESPERANDO_RESPUESTA_TRUCO;
        this.quienDebeResponder = (elQueCanta == jugador1) ? jugador2 : jugador1;
        this.ultimoQueCantoTruco = elQueCanta;
        this.ultimoGrito = tipoGrito.toUpperCase();
        decir(elQueCanta, tipoGrito.toUpperCase());
    }

    public void irseAlMazo(Jugador j) {
        if (estadoActual == EstadoJuego.TERMINADO) return;

        Jugador ganador = (j == jugador1) ? jugador2 : jugador1;
        int puntosACobrar;

        // 0. Irse al mazo en vez de contestar un truco vale lo mismo que decir "no quiero"
        if (estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_TRUCO) {
            puntosACobrar = this.puntosPropuestosTruco - 1;
        }
        // 1. Si el truco ya se aceptó y vale más de 1, SIEMPRE se cobra el valor del Truco
        else if (this.puntosEnJuegoTruco > 1) {
            puntosACobrar = this.puntosEnJuegoTruco;
            System.out.println("🏳️ " + j.getNombre() + " se fue al mazo con apuestas hechas. El rival gana " + puntosACobrar);
        }
        // 2. Regla especial: Si nadie cantó truco y se van al mazo en la primera mano sin tirar cartas
        else if (manoActual == 1 && cartasEnMesa.isEmpty() && !this.envidoCerrado) {
            puntosACobrar = 2;
            System.out.println("🏳️ " + j.getNombre() + " se fue al mazo antes de jugar. Penalidad: 2 puntos.");
        }
        // 3. Flujo normal (ya jugaron cartas y nadie cantó truco)
        else {
            puntosACobrar = this.puntosEnJuegoTruco; // Que será 1
            System.out.println("🏳️ " + j.getNombre() + " se fue al mazo. El rival gana " + puntosACobrar);
        }

        decir(j, "ME VOY AL MAZO");
        this.ultimoEvento = "";
        finalizarRonda(ganador, puntosACobrar);
    }

    // --- MÉTODO UNIFICADO DE RESPUESTA ---
    public void responder(Jugador j, String respuesta) {
        if (estadoActual == EstadoJuego.TERMINADO) {
            System.out.println("La partida ya terminó. No se pueden realizar más acciones.");
            return;
        }
        if (j != quienDebeResponder) {
            System.out.println("No es tu turno de responder.");
            return;
        }

        // --- FLOR ---
        if (estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_FLOR) {
            procesarRespuestaFlor(j, respuesta);
            return;
        }
        // Si te cantan envido y tenés flor, podés cantar flor (anula el envido)...
        if (estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_ENVIDO && "flor".equalsIgnoreCase(respuesta)) {
            cantarFlor(j);
            return;
        }
        // ...o jugártela al envido: contestar el envido teniendo flor es renunciar a la flor en esta mano
        if (estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_ENVIDO && conFlor && j.tieneFlor()) {
            renunciaronFlor.add(j.getNombre());
        }
        // "La flor está primero": se puede contestar el truco con flor
        if (estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_TRUCO && "flor".equalsIgnoreCase(respuesta)) {
            cantarFlor(j);
            return;
        }

        // --- CASO ESPECIAL: Envido como respuesta al Truco ("el envido está primero") ---
        if (estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_TRUCO && esUnRecantoDeEnvido(respuesta)) {
            // ARREGLO: solo dejamos el truco en pausa si el envido realmente se pudo cantar
            if (cantarEnvido(j, respuesta)) {
                System.out.println("⚠️ El Truco queda en pausa. Primero resolvemos el Envido.");
                this.trucoGritadoPendiente = true;
            }
            return;
        }

        if (estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_ENVIDO) {
            procesarRespuestaEnvido(j, respuesta);
        } else if (estadoActual == EstadoJuego.ESPERANDO_RESPUESTA_TRUCO) {
            procesarRespuestaTruco(j, respuesta);
        }
    }

    // =====================================================================
    // FLOR
    // =====================================================================

    private Jugador rivalDe(Jugador j) {
        return (j == jugador1) ? jugador2 : jugador1;
    }

    /**
     * Puede cantar flor ahora: mesa con flor, la tiene, es la primera baza, todavía no tiró ninguna carta,
     * nadie cantó flor en esta ronda, y es su momento (su turno, o contestando un envido o el primer truco).
     */
    public boolean puedeCantarFlor(Jugador j) {
        if (!conFlor || j == null || florResuelta || florCantor != null) return false;
        if (renunciaronFlor.contains(j.getNombre())) return false;
        if (manoActual != 1 || !j.getCartasJugadas().isEmpty() || !j.tieneFlor()) return false;
        return switch (estadoActual) {
            case ESPERANDO_CARTA -> turnoActual == j;
            case ESPERANDO_RESPUESTA_ENVIDO -> quienDebeResponder == j;
            case ESPERANDO_RESPUESTA_TRUCO -> quienDebeResponder == j && puntosPropuestosTruco == 2 && puntosEnJuegoTruco == 1;
            default -> false;
        };
    }

    /** Devuelve true si la flor se cantó. */
    public boolean cantarFlor(Jugador j) {
        if (!puedeCantarFlor(j)) return false;

        switch (estadoActual) {
            case ESPERANDO_CARTA -> this.jugadorQueTeniaElTurnoAntesDelEnvido = this.turnoActual;
            case ESPERANDO_RESPUESTA_TRUCO -> {
                // El truco queda en pausa hasta que se resuelva la flor
                this.trucoGritadoPendiente = true;
                this.jugadorQueTeniaElTurnoAntesDelEnvido = this.turnoActual;
            }
            case ESPERANDO_RESPUESTA_ENVIDO -> {
                // La flor anula el envido: no se cobra nada del envido
                this.puntosEnJuegoEnvido = 0;
                this.puntosAnterioresEnvido = 0;
            }
            default -> { }
        }
        this.envidoCerrado = true; // con flor no hay más envido en esta ronda
        this.florCantor = j;
        decir(j, "FLOR");
        System.out.println("🌸 " + j.getNombre() + " cantó FLOR");

        Jugador rival = rivalDe(j);
        if (rival.tieneFlor()) {
            // Los dos tienen flor: contesta el otro
            this.estadoActual = EstadoJuego.ESPERANDO_RESPUESTA_FLOR;
            this.quienDebeResponder = rival;
            this.florNivel = "FLOR";
            this.florPuntosNoQuiero = 4;
            this.ultimoGrito = "FLOR";
        } else {
            // Nadie más tiene flor: 3 puntos y se sigue
            terminarFlor(j, 3, j);
        }
        return true;
    }

    private void procesarRespuestaFlor(Jugador j, String respuesta) {
        String r = respuesta.toLowerCase();
        Jugador otro = rivalDe(j);
        switch (florNivel) {
            case "FLOR" -> {
                switch (r) {
                    // No se comparan las flores: 4 al que cantó flor primero
                    case "con flor me achico", "me achico", "no quiero" -> {
                        decir(j, "CON FLOR ME ACHICO");
                        terminarFlor(otro, 4, j);
                    }
                    case "contraflor", "flor" -> subirFlor(j, "CONTRAFLOR", 4);
                    case "contraflor al resto" -> subirFlor(j, "CONTRAFLOR AL RESTO", 4);
                    default -> { }
                }
            }
            case "CONTRAFLOR" -> {
                switch (r) {
                    case "quiero" -> {
                        decir(j, "QUIERO");
                        Jugador ganador = cantarFlores();
                        terminarFlor(ganador, 6, j);
                    }
                    case "no quiero" -> {
                        decir(j, "NO QUIERO");
                        terminarFlor(otro, florPuntosNoQuiero, j);
                    }
                    case "contraflor al resto" -> subirFlor(j, "CONTRAFLOR AL RESTO", 6);
                    default -> { }
                }
            }
            case "CONTRAFLOR AL RESTO" -> {
                switch (r) {
                    case "quiero" -> {
                        decir(j, "QUIERO");
                        Jugador ganador = cantarFlores();
                        // La mejor flor gana el partido
                        terminarFlor(ganador, puntosPartido - ganador.getPuntos(), j);
                    }
                    case "no quiero" -> {
                        decir(j, "NO QUIERO");
                        terminarFlor(otro, florPuntosNoQuiero, j);
                    }
                    default -> { }
                }
            }
            default -> { }
        }
    }

    /** Contraflor / contraflor al resto: ahora contesta el otro. */
    private void subirFlor(Jugador j, String nivel, int puntosSiNoQuiere) {
        decir(j, nivel);
        this.florNivel = nivel;
        this.florPuntosNoQuiero = puntosSiNoQuiere;
        this.quienDebeResponder = rivalDe(j);
        this.ultimoGrito = nivel;
    }

    /**
     * Queda decidido quién se lleva la flor y cuánto. Los puntos se anotan al terminar la mano
     * (después de jugarse el truco), cuando el que la ganó muestra sus cartas.
     * Mientras tanto la ronda sigue donde estaba (turno, o el truco en pausa).
     */
    private void terminarFlor(Jugador ganador, int puntos, Jugador ultimoQueHablo) {
        this.florResuelta = true;
        this.florNivel = "";
        this.quienDebeResponder = null;
        this.ultimoEvento = "";
        this.florGanador = ganador;
        this.florPuntos = puntos;
        this.envidoMostrar = new MuestraEnvido(ganador.getNombre(), ganador.calcularFlor(), ganador.cartasDeLaFlor());
        this.tantosTipo = "FLOR";
        volverAlEstadoAnterior(ultimoQueHablo);
    }

    /** Los dos muestran la flor (el mano primero; el pie dice "SON BUENAS" si pierde). Gana el mano si empatan. */
    private Jugador cantarFlores() {
        Jugador pie = rivalDe(mano);
        int florMano = mano.calcularFlor();
        int florPie = pie.calcularFlor();
        Jugador ganador = florPie > florMano ? pie : mano;
        envidoMostrar = new MuestraEnvido(ganador.getNombre(), ganador.calcularFlor(), ganador.cartasDeLaFlor());
        envidoCantos = new ArrayList<>();
        envidoCantos.add(new CantoEnvido(mano.getNombre(), String.valueOf(florMano)));
        envidoCantos.add(new CantoEnvido(pie.getNombre(), florPie > florMano ? String.valueOf(florPie) : "SON BUENAS"));
        tantosTipo = "FLOR";
        envidoSeq++;
        bloquear(BLOQUEO_ENVIDO_MS, TIEMPO_NUBES_ENVIDO_MS);
        return ganador;
    }

    private void procesarRespuestaEnvido(Jugador j, String respuesta) {
        if (respuesta.equalsIgnoreCase("quiero")) {
            decir(j, "QUIERO");
            Jugador ganador = definirGanadorEnvido();
            cantarTantos();
            this.ultimoEvento = "";
            sumarPuntosJugador(ganador, puntosEnJuegoEnvido);
            this.envidoCerrado = true;
            this.quienDebeResponder = null;

            // --- EL FRENO DE MANO AQUÍ ---
            if (this.estadoActual == EstadoJuego.TERMINADO) {
                return; // Si ya hay campeón, NO llamamos a volverAlEstadoAnterior
            }

            volverAlEstadoAnterior(j);

        } else if (respuesta.equalsIgnoreCase("no quiero")) {
            decir(j, "NO QUIERO");
            Jugador elQueCanto = (j == jugador1) ? jugador2 : jugador1;
            int puntosParaElQueCanto = (puntosAnterioresEnvido == 0) ? 1 : puntosAnterioresEnvido;
            this.ultimoEvento = "";
            sumarPuntosJugador(elQueCanto, puntosParaElQueCanto);
            this.envidoCerrado = true;
            this.quienDebeResponder = null;

            // --- EL FRENO DE MANO AQUÍ TAMBIÉN ---
            if (this.estadoActual == EstadoJuego.TERMINADO) {
                return;
            }

            volverAlEstadoAnterior(j);

        } else if (esUnRecantoDeEnvido(respuesta)) {
            // ARREGLO: antes cualquier texto raro (ej "truco") se tomaba como recanto de envido
            cantarEnvido(j, respuesta);
        }
    }

    /**
     * Método auxiliar para no repetir código y manejar el retorno de estado y
     * turnos
     */
    private void volverAlEstadoAnterior(Jugador j) {
        // Si el juego terminó, NO HACEMOS NADA.
        if (this.estadoActual == EstadoJuego.TERMINADO) {
            this.turnoActual = null;
            this.quienDebeResponder = null;
            return;
        }

        if (jugador1.getMano().isEmpty() && jugador2.getMano().isEmpty()) {
            Jugador ganadorRonda = (ganadorPrimera != null) ? ganadorPrimera : this.mano;
            finalizarRonda(ganadorRonda);
            return;
        }

        if (trucoGritadoPendiente) {
            // ARREGLO: responde el truco el rival de quien lo cantó (antes dependía de quién cerró el envido)
            this.estadoActual = EstadoJuego.ESPERANDO_RESPUESTA_TRUCO;
            Jugador cantor = (ultimoQueCantoTruco != null) ? ultimoQueCantoTruco : ((j == jugador1) ? jugador1 : jugador2);
            this.quienDebeResponder = (cantor == jugador1) ? jugador2 : jugador1;
            // ARREGLO: volvemos a dejar el grito del truco para que el front muestre los botones correctos
            this.ultimoGrito = nombreNivelTruco(puntosPropuestosTruco);
        } else {
            this.estadoActual = EstadoJuego.ESPERANDO_CARTA;
            this.turnoActual = this.jugadorQueTeniaElTurnoAntesDelEnvido;
            this.ultimoGrito = "";
        }
    }

    private boolean rondaDeberiaFinalizar() {
        // Si los jugadores ya no tienen cartas, la ronda terminó
        return jugador1.getMano().isEmpty() && jugador2.getMano().isEmpty();
    }

    private void procesarRespuestaTruco(Jugador j, String respuesta) {
        System.out.println("⚖️ MATEMÁTICA - Respuesta recibida: " + respuesta);

        if (respuesta.equalsIgnoreCase("quiero")) {
            decir(j, "QUIERO");
            // Si acepta, oficializamos la apuesta
            this.puntosEnJuegoTruco = this.puntosPropuestosTruco;

            this.quienTieneElQuieroTruco = j;
            this.quienDebeResponder = null;
            this.trucoGritadoPendiente = false;
            this.ultimoGrito = "";
            this.ultimoEvento = "";

            if (rondaDeberiaFinalizar()) {
                Jugador ganadorRonda = (ganadorPrimera != null) ? ganadorPrimera : this.mano;
                finalizarRonda(ganadorRonda);
            } else {
                this.estadoActual = EstadoJuego.ESPERANDO_CARTA;
            }

        } else if (respuesta.equalsIgnoreCase("no quiero")) {
            decir(j, "NO QUIERO");
            Jugador ganador = (j == jugador1) ? jugador2 : jugador1;

            // LA LÍNEA CRÍTICA: Cobramos 1 punto menos de lo que se propuso
            int puntosACobrar = this.puntosPropuestosTruco - 1;

            System.out.println("⚖️ MATEMÁTICA - No quiso. Se habían propuesto: " + this.puntosPropuestosTruco + " -> El ganador cobra: " + puntosACobrar);

            this.ultimoEvento = "";
            finalizarRonda(ganador, puntosACobrar);

        } else if (esUnRecantoDeTruco(respuesta)) {
            cantarTruco(j, respuesta);
        }
    }

    // --- MÉTODOS DE APOYO (Definiciones de ganadores, puntos, etc.) ---
    public void procesarResultadoMano(Jugador ganadorMano) {
        System.out.println(
                "Resultado Mano " + manoActual + ": " + (ganadorMano == null ? "Parda" : ganadorMano.getNombre()));

        // NUEVO: guardamos quién ganó cada baza para dibujarlo
        resultadosBazas.add(ganadorMano == null ? "PARDA" : ganadorMano.getNombre());
        this.ultimoEvento = "";

        if (manoActual == 1) {
            ganadorPrimera = ganadorMano;
            manoActual = 2;
            this.turnoActual = (ganadorMano != null) ? ganadorMano : this.mano;
            this.elQueAbrioLaMano = this.turnoActual;

        } else if (manoActual == 2) {
            ganadorSegunda = ganadorMano;
            if (ganadorMano == null) {
                if (ganadorPrimera != null)
                    finalizarRonda(ganadorPrimera);
                else {
                    manoActual = 3;
                    this.turnoActual = mano;
                    this.elQueAbrioLaMano = mano;
                }
            } else {
                if (ganadorPrimera == null || ganadorPrimera == ganadorMano)
                    finalizarRonda(ganadorMano);
                else {
                    manoActual = 3;
                    this.turnoActual = ganadorMano;
                    this.elQueAbrioLaMano = turnoActual;
                }
            }

        } else if (manoActual == 3) {
            if (ganadorMano != null)
                finalizarRonda(ganadorMano);
            else
                finalizarRonda(ganadorPrimera != null ? ganadorPrimera : this.mano);
        }
    }

    private void finalizarRonda(Jugador ganadorRonda, int puntosAñadir) {
        // NUEVO: guardamos el resumen para el cartel de fin de ronda
        this.ganadorUltimaRonda = ganadorRonda.getNombre();
        this.puntosUltimaRonda = puntosAñadir;

        // 0. La flor se anota al terminar la mano, antes que el truco (el que la ganó muestra las cartas)
        if (florGanador != null && florPuntos > 0) {
            sumarPuntosJugador(florGanador, florPuntos);
            florGanador = null;
            if (this.estadoActual == EstadoJuego.TERMINADO) {
                this.turnoActual = null;
                this.quienDebeResponder = null;
                return;
            }
        }

        // 1. Sumamos los puntos
        sumarPuntosJugador(ganadorRonda, puntosAñadir);

        // 2. Si terminó el partido, morimos acá
        if (this.estadoActual == EstadoJuego.TERMINADO) {
            System.out.println("!!! PARTIDA FINALIZADA - NO SE REPARTE MÁS !!!");
            this.turnoActual = null;
            this.quienDebeResponder = null;
            return;
        }

        // 3. Pausa entre manos: el servicio reparte solo después de unos segundos
        this.estadoActual = EstadoJuego.ENTRE_MANOS;
        this.turnoActual = null; // Nadie puede tirar cartas en el entretiempo
        this.quienDebeResponder = null;

        System.out.println("⏳ Ronda terminada. Repartiendo en unos segundos...");
    }

    private void finalizarRonda(Jugador ganadorRonda) {
        finalizarRonda(ganadorRonda, this.puntosEnJuegoTruco);
    }

    public Jugador definirGanadorEnvido() {
        int p1 = jugador1.calcularEnvido();
        int p2 = jugador2.calcularEnvido();
        System.out.println(
                "Envido: " + jugador1.getNombre() + " (" + p1 + ") vs " + jugador2.getNombre() + " (" + p2 + ")");
        if (p1 > p2)
            return jugador1;
        if (p2 > p1)
            return jugador2;
        return this.mano;
    }

    public Jugador definirGanadorMano(Carta c1, Jugador j1, Carta c2, Jugador j2) {
        if (c1.getJerarquiaTruco() > c2.getJerarquiaTruco())
            return j1;
        if (c2.getJerarquiaTruco() > c1.getJerarquiaTruco())
            return j2;
        return null;
    }

    private int calcularPuntosFaltaEnvido() {
        int puntajeMax = Math.max(jugador1.getPuntos(), jugador2.getPuntos());
        return puntosPartido - puntajeMax;
    }

    private void sumarPuntosJugador(Jugador j, int cantidad) {
        // NUEVO: nunca pasamos del máximo del partido
        int aSumar = Math.min(cantidad, Math.max(0, puntosPartido - j.getPuntos()));
        j.sumarPuntos(aSumar);
        System.out.println("📈 Puntos para " + j.getNombre() + ": +" + aSumar);

        if (j.getPuntos() >= puntosPartido) {
            System.out.println("🏆 ¡CAMPEÓN: " + j.getNombre().toUpperCase() + "!");
            this.estadoActual = EstadoJuego.TERMINADO;
            this.ganadorPartido = j.getNombre();
            this.quienDebeResponder = null; // Limpieza vital
            this.turnoActual = null;        // Limpieza vital
        }
    }

    /**
     * NUEVO: como en la mesa de verdad, el mano dice sus tantos primero.
     * El pie solo muestra los suyos si le gana; si no, dice "SON BUENAS" y no revela nada.
     * (En caso de empate gana el mano, así que el pie también dice "son buenas".)
     */
    private void cantarTantos() {
        Jugador pie = (mano == jugador1) ? jugador2 : jugador1;
        int tantosMano = mano.calcularEnvido();
        int tantosPie = pie.calcularEnvido();

        Jugador ganador = tantosPie > tantosMano ? pie : mano;
        envidoMostrar = new MuestraEnvido(ganador.getNombre(), ganador.calcularEnvido(), List.copyOf(ganador.cartasDelEnvido()));

        envidoCantos = new ArrayList<>();
        envidoCantos.add(new CantoEnvido(mano.getNombre(), String.valueOf(tantosMano)));
        envidoCantos.add(new CantoEnvido(pie.getNombre(), tantosPie > tantosMano ? String.valueOf(tantosPie) : "SON BUENAS"));
        tantosTipo = "ENVIDO";
        envidoSeq++;
        // Mientras se muestran las nubes no le corre el reloj al que tiene que jugar
        bloquear(BLOQUEO_ENVIDO_MS, TIEMPO_NUBES_ENVIDO_MS);
    }

    /** NUEVO: registra lo que dijo un jugador para que el front muestre el globo de diálogo. */
    private void decir(Jugador j, String texto) {
        this.cantoSeq++;
        this.cantoTexto = texto;
        this.cantoDe = j.getNombre();
        boolean esRespuesta = texto.equals("QUIERO") || texto.equals("NO QUIERO") || texto.equals("CON FLOR ME ACHICO");
        long ms = esRespuesta ? BLOQUEO_RESPUESTA_MS : BLOQUEO_CANTO_MS;
        bloquear(ms, ms);
    }

    private static String nombreNivelTruco(int nivel) {
        return switch (nivel) {
            case 3 -> "RETRUCO";
            case 4 -> "VALE CUATRO";
            default -> "TRUCO";
        };
    }

    public void cambiarTurno() {
        this.turnoActual = (turnoActual == jugador1) ? jugador2 : jugador1;
    }

    private void actualizarRoles() {
        mano = (repartidor == jugador1) ? jugador2 : jugador1;
    }

    public void rotarRepartidor() {
        this.repartidor = (repartidor == jugador1) ? jugador2 : jugador1;
        actualizarRoles();
    }

    public void repartirCartas() {
        jugador1.getMano().clear();
        jugador2.getMano().clear();
        jugador1.getCartasJugadas().clear();
        jugador2.getCartasJugadas().clear();
        this.mazo = new Mazo();
        mazo.barajar();
        for (int i = 0; i < 3; i++) {
            mano.recibirCarta(mazo.repartir());
            repartidor.recibirCarta(mazo.repartir());
        }
    }

    private boolean esUnRecantoDeEnvido(String r) {
        String resp = r.toLowerCase();
        return resp.equals("envido") ||
                resp.equals("real envido") ||
                resp.equals("falta envido");
    }

    /** Envido solo sobre un único envido; real envido solo sobre envido; falta sobre todo menos otra falta. */
    private boolean recantoDeEnvidoPermitido(String r) {
        return switch (r.toLowerCase()) {
            case "envido" -> "ENVIDO".equals(ultimoGrito) && puntosEnJuegoEnvido == 2;
            case "real envido" -> "ENVIDO".equals(ultimoGrito);
            case "falta envido" -> !"FALTA ENVIDO".equals(ultimoGrito);
            default -> false;
        };
    }

    private boolean esUnRecantoDeTruco(String r) {
        String resp = r.toLowerCase();
        return resp.equals("truco") ||
                resp.equals("retruco") ||
                resp.equals("vale cuatro");
    }


    public void avanzarSiguienteMano() {
        // Candado de seguridad: solo avanzamos si realmente estábamos esperando
        if (this.estadoActual != EstadoJuego.ENTRE_MANOS) {
            return;
        }

        rotarRepartidor();
        empezarRonda();
    }

}
