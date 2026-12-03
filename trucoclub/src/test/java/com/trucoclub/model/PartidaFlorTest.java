package com.trucoclub.model;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Reglas de la flor (reglamento oficial): se canta antes de tirar la primera carta y anula el envido; 3 puntos sin querer.
 * El que tiene flor puede jugársela al envido en vez de cantarla (renuncia a la flor en esa mano).
 * Si los dos tienen: con flor me achico (4), contraflor (6 / 4) o contraflor al resto (gana el partido / 4).
 * Los puntos de la flor se anotan al terminar la mano. Los puntos se cuentan como el envido (20 + las dos más altas).
 */
class PartidaFlorTest {

    private Partida p;
    private Jugador mano;
    private Jugador pie;

    @BeforeEach
    void preparar() {
        p = nuevaPartida(true, 30);
    }

    private Partida nuevaPartida(boolean conFlor, int puntos) {
        Partida partida = new Partida(new Jugador("ana"), new Jugador(""), puntos, conFlor);
        partida.esperarRival();
        partida.sentarRival("beto");
        mano = partida.getMano();
        pie = mano == partida.getJugador1() ? partida.getJugador2() : partida.getJugador1();
        return partida;
    }

    private static Carta carta(int numero, String palo) {
        return new Carta(palo, numero, ValidadorTruco.obtenerPoder(numero, palo), ValidadorTruco.obtenerValorEnvido(numero));
    }

    private static void darCartas(Jugador j, Carta... cartas) {
        j.getMano().clear();
        j.getCartasJugadas().clear();
        j.getMano().addAll(List.of(cartas));
    }

    /** Termina la mano yéndose al mazo (con el envido cerrado por la flor, el otro se lleva 1 de truco). */
    private void terminarMano(Jugador seVa) {
        p.irseAlMazo(seVa);
    }

    // Manos de ejemplo
    private static Carta[] florDeOro33() { return new Carta[]{carta(7, "ORO"), carta(6, "ORO"), carta(12, "ORO")}; }   // 20+7+6 = 33
    private static Carta[] florDeCopa25() { return new Carta[]{carta(1, "COPA"), carta(4, "COPA"), carta(10, "COPA")}; } // 20+4+1 = 25
    private static Carta[] sinFlor() { return new Carta[]{carta(1, "ESPADA"), carta(3, "BASTO"), carta(5, "COPA")}; }
    private static Carta[] sinFlor2() { return new Carta[]{carta(2, "ESPADA"), carta(11, "BASTO"), carta(4, "ORO")}; }

    @Test
    @DisplayName("Tener flor: 3 del mismo palo; los puntos son 20 + las dos cartas más altas (como el envido)")
    void detectarFlor() {
        darCartas(mano, carta(7, "ORO"), carta(6, "ORO"), carta(5, "ORO"));
        darCartas(pie, sinFlor());
        assertTrue(mano.tieneFlor());
        assertEquals(33, mano.calcularFlor(), "7 + 6 + 20 (el 5 no cuenta)");
        assertFalse(pie.tieneFlor());
        assertEquals(0, pie.calcularFlor());
    }

    @Test
    @DisplayName("Flor sin rival con flor: no hay que quererla, 3 puntos que se anotan al terminar la mano")
    void florSola() {
        darCartas(mano, florDeOro33());
        darCartas(pie, sinFlor());

        assertTrue(p.cantarFlor(mano));
        assertEquals(EstadoJuego.ESPERANDO_CARTA, p.getEstadoActual(), "no hay que quererla");
        assertSame(mano, p.getTurnoActual());
        assertEquals(0, mano.getPuntos(), "todavía no se anotó");
        assertEquals(3, p.getFlorPuntos());
        assertTrue(p.isEnvidoCerrado());
        assertFalse(p.cantarEnvido(mano, "envido"), "después de la flor no hay envido");

        terminarMano(mano);
        assertEquals(3, mano.getPuntos(), "al terminar la mano se anota la flor");
        assertEquals(1, pie.getPuntos(), "y el truco de la mano");
        assertEquals(mano.getNombre(), p.getEnvidoMostrar().jugador(), "y muestra las cartas");
        assertEquals(3, p.getEnvidoMostrar().cartas().size());
    }

    @Test
    @DisplayName("Con flor se puede cantar envido en vez de flor: se juega el envido y la flor ya no se puede cantar")
    void conFlorSePuedeCantarEnvido() {
        darCartas(mano, florDeOro33());
        darCartas(pie, sinFlor());
        assertTrue(p.puedeCantarFlor(mano));
        assertTrue(p.cantarEnvido(mano, "envido"));
        p.responder(pie, "quiero");

        assertEquals(2, mano.getPuntos(), "33 de envido contra 5: gana el envido");
        assertFalse(p.puedeCantarFlor(mano), "se la jugó al envido: renunció a la flor");
        p.realizarJugada(mano, 0);
        assertEquals(2, mano.getMano().size(), "tira normal, sin cantar flor");
        assertEquals(0, p.getFlorPuntos());
    }

    @Test
    @DisplayName("La flor es obligatoria: al tirar la primera carta se canta sola y la carta no sale")
    void florObligatoria() {
        darCartas(mano, florDeOro33());
        darCartas(pie, sinFlor());

        p.realizarJugada(mano, 0);

        assertEquals(3, mano.getMano().size(), "la carta no se tiró");
        assertEquals(3, p.getFlorPuntos());
        assertSame(mano, p.getTurnoActual());
        p.realizarJugada(mano, 0); // ahora sí tira
        assertEquals(2, mano.getMano().size());
    }

    @Test
    @DisplayName("Si te cantan envido y cantás flor, la flor lo anula (el envido no se cobra)")
    void florContraEnvido() {
        darCartas(mano, sinFlor());
        darCartas(pie, florDeCopa25());

        assertTrue(p.cantarEnvido(mano, "envido"));
        assertTrue(p.puedeCantarFlor(pie));
        p.responder(pie, "flor");

        assertEquals(EstadoJuego.ESPERANDO_CARTA, p.getEstadoActual());
        assertSame(mano, p.getTurnoActual());
        terminarMano(pie);
        assertEquals(3, pie.getPuntos(), "solo la flor");
        assertEquals(1, mano.getPuntos(), "el envido no se cobró: solo el truco");
    }

    @Test
    @DisplayName("Si te cantan envido y tenés flor podés quererlo igual: se juega el envido y perdés la flor")
    void quererEnvidoTeniendoFlor() {
        darCartas(mano, sinFlor());
        darCartas(pie, florDeCopa25());

        assertTrue(p.cantarEnvido(mano, "envido"));
        p.responder(pie, "quiero");

        assertEquals(2, pie.getPuntos(), "25 contra 5: el envido es del pie");
        assertFalse(p.puedeCantarFlor(pie));
        assertEquals(0, p.getFlorPuntos());
    }

    @Test
    @DisplayName("Flor como respuesta al truco: el truco sigue esperando respuesta y la flor se anota al final")
    void florContraTruco() {
        darCartas(mano, sinFlor());
        darCartas(pie, florDeCopa25());

        p.cantarTruco(mano, "truco");
        p.responder(pie, "flor");

        assertEquals(EstadoJuego.ESPERANDO_RESPUESTA_TRUCO, p.getEstadoActual());
        assertSame(pie, p.getQuienDebeResponder());
        assertEquals("TRUCO", p.getUltimoGrito());
        p.responder(pie, "quiero");
        assertEquals(2, p.getPuntosEnJuegoTruco());

        terminarMano(pie); // se va con el truco querido: el mano se lleva 2
        assertEquals(3, pie.getPuntos());
        assertEquals(2, mano.getPuntos());
    }

    @Test
    @DisplayName("Los dos con flor, con flor me achico: no se comparan y van 4 al que cantó flor primero")
    void conFlorMeAchico() {
        darCartas(mano, florDeCopa25());
        darCartas(pie, florDeOro33());

        p.cantarFlor(mano);
        assertEquals(EstadoJuego.ESPERANDO_RESPUESTA_FLOR, p.getEstadoActual());
        assertSame(pie, p.getQuienDebeResponder());
        p.responder(pie, "con flor me achico");

        assertEquals(EstadoJuego.ESPERANDO_CARTA, p.getEstadoActual());
        assertTrue(p.getEnvidoCantos().isEmpty(), "no se cantan los puntos");
        terminarMano(pie);
        assertEquals(4 + 1, mano.getPuntos());
        assertEquals(0, pie.getPuntos());
    }

    @Test
    @DisplayName("Contraflor querida: se comparan, 6 a la mejor flor (empate: gana el mano)")
    void contraflorQuerida() {
        darCartas(mano, carta(7, "COPA"), carta(6, "COPA"), carta(11, "COPA")); // 33
        darCartas(pie, florDeOro33());                                         // 33

        p.cantarFlor(mano);
        p.responder(pie, "contraflor");
        assertSame(mano, p.getQuienDebeResponder());
        assertEquals("CONTRAFLOR", p.getFlorNivel());
        p.responder(mano, "quiero");

        assertEquals("33", p.getEnvidoCantos().get(0).texto(), "canta primero el mano");
        assertEquals("SON BUENAS", p.getEnvidoCantos().get(1).texto());
        assertEquals("FLOR", p.getTantosTipo());
        terminarMano(pie);
        assertEquals(6 + 1, mano.getPuntos());
    }

    @Test
    @DisplayName("Contraflor no querida: 4 al que cantó la contraflor")
    void contraflorNoQuerida() {
        darCartas(mano, florDeOro33());
        darCartas(pie, florDeCopa25());

        p.cantarFlor(mano);
        p.responder(pie, "contraflor");
        p.responder(mano, "no quiero");

        terminarMano(mano);
        assertEquals(4 + 1, pie.getPuntos());
        assertEquals(0, mano.getPuntos());
    }

    @Test
    @DisplayName("Contraflor al resto querida: la mejor flor gana el partido")
    void contraflorAlRestoDirecto() {
        darCartas(mano, florDeCopa25());
        darCartas(pie, florDeOro33());
        mano.sumarPuntos(20); // el que va ganando pierde la flor: igual el otro gana el partido

        p.cantarFlor(mano);
        p.responder(pie, "contraflor al resto");
        assertEquals("CONTRAFLOR AL RESTO", p.getFlorNivel());
        p.responder(mano, "quiero");
        assertEquals(30, p.getFlorPuntos());

        terminarMano(mano);
        assertEquals(30, pie.getPuntos());
        assertEquals(EstadoJuego.TERMINADO, p.getEstadoActual());
        assertEquals(pie.getNombre(), p.getGanadorPartido());
    }

    @Test
    @DisplayName("Contraflor al resto no querida: 4 al que la cantó")
    void alRestoNoQuerido() {
        darCartas(mano, florDeOro33());
        darCartas(pie, florDeCopa25());

        p.cantarFlor(mano);
        p.responder(pie, "contraflor al resto");
        p.responder(mano, "no quiero");

        terminarMano(mano);
        assertEquals(4 + 1, pie.getPuntos());
    }

    @Test
    @DisplayName("Contraflor al resto sobre una contraflor, no querida: 6 al que la cantó")
    void alRestoSobreContraflorNoQuerido() {
        darCartas(mano, florDeOro33());
        darCartas(pie, florDeCopa25());

        p.cantarFlor(mano);
        p.responder(pie, "contraflor");
        p.responder(mano, "contraflor al resto");
        p.responder(pie, "no quiero");

        terminarMano(pie);
        assertEquals(6 + 1, mano.getPuntos());
        assertEquals(0, pie.getPuntos());
    }

    @Test
    @DisplayName("Si se acaba el tiempo para contestar una flor: con flor me achico (4 al que la cantó)")
    void tiempoAgotadoEnFlor() {
        darCartas(mano, florDeOro33());
        darCartas(pie, florDeCopa25());

        p.cantarFlor(mano);
        p.tiempoAgotado();

        assertEquals(EstadoJuego.ESPERANDO_CARTA, p.getEstadoActual());
        assertEquals(4, p.getFlorPuntos());
        assertEquals(mano.getNombre(), p.getEnvidoMostrar().jugador());
    }

    @Test
    @DisplayName("Los puntos de la flor se anotan aunque la mano termine jugando las cartas")
    void florAlTerminarJugando() {
        darCartas(mano, florDeOro33());                                       // 7 oro gana
        darCartas(pie, carta(4, "BASTO"), carta(5, "ESPADA"), carta(6, "COPA"));
        p.cantarFlor(mano);
        p.realizarJugada(mano, 0); p.realizarJugada(pie, 0);   // gana el mano
        p.realizarJugada(mano, 0); p.realizarJugada(pie, 0);   // 6 oro vs 5 espada: gana el mano
        assertEquals(EstadoJuego.ENTRE_MANOS, p.getEstadoActual());
        assertEquals(3 + 1, mano.getPuntos());
    }

    @Test
    @DisplayName("El pie también puede cantar su flor en su turno (antes de tirar)")
    void florDelPie() {
        darCartas(mano, sinFlor());
        darCartas(pie, florDeCopa25());

        p.realizarJugada(mano, 2); // el mano tira
        assertTrue(p.puedeCantarFlor(pie));
        assertTrue(p.cantarFlor(pie));
        assertSame(pie, p.getTurnoActual(), "sigue siendo el turno del pie");
        assertEquals(3, p.getFlorPuntos());
    }

    @Test
    @DisplayName("Sin flor en la mesa no se puede cantar y el envido funciona normal")
    void mesaSinFlor() {
        Partida sin = nuevaPartida(false, 30);
        darCartas(mano, florDeOro33());
        darCartas(pie, sinFlor2());

        assertFalse(sin.puedeCantarFlor(mano));
        assertFalse(sin.cantarFlor(mano));
        assertTrue(sin.cantarEnvido(mano, "envido"));
        sin.responder(pie, "quiero");
        assertEquals(2, mano.getPuntos(), "33 de envido le gana a 4");
    }

    @Test
    @DisplayName("La flor no se puede cantar después de la primera baza")
    void noDespuesDePrimera() {
        darCartas(mano, sinFlor());
        darCartas(pie, sinFlor2());
        p.realizarJugada(mano, 0);
        p.realizarJugada(pie, 0);
        Jugador turno = p.getTurnoActual();
        assertFalse(p.puedeCantarFlor(turno));
        assertFalse(p.cantarFlor(turno));
    }
}
