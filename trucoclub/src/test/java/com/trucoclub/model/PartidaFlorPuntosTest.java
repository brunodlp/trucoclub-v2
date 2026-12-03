package com.trucoclub.model;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Manos completas con flor: que los puntos de la flor, el envido y el truco se sumen bien juntos,
 * jugando las cartas hasta el final (no solo yéndose al mazo).
 */
class PartidaFlorPuntosTest {

    private Partida p;
    private Jugador mano;
    private Jugador pie;

    @BeforeEach
    void preparar() {
        p = nueva(30);
    }

    private Partida nueva(int puntos) {
        Partida partida = new Partida(new Jugador("ana"), new Jugador(""), puntos, true);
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

    /** Cada uno tira su primera carta en su turno hasta que termina la mano. */
    private void jugarHastaElFinal() {
        for (int i = 0; i < 20 && p.getEstadoActual() == EstadoJuego.ESPERANDO_CARTA; i++) {
            p.realizarJugada(p.getTurnoActual(), 0);
        }
        assertTrue(p.getEstadoActual() == EstadoJuego.ENTRE_MANOS || p.getEstadoActual() == EstadoJuego.TERMINADO,
                "la mano tiene que haber terminado, quedó en " + p.getEstadoActual());
    }

    // Flores ordenadas de mayor a menor para el truco (la primera carta es la más alta)
    private static Carta[] florAltaEspada() { return new Carta[]{carta(1, "ESPADA"), carta(7, "ESPADA"), carta(3, "ESPADA")}; } // 20+7+3 = 30, gana todas las bazas
    private static Carta[] florBajaCopa() { return new Carta[]{carta(6, "COPA"), carta(5, "COPA"), carta(4, "COPA")}; }         // 20+6+5 = 31, pierde todas
    private static Carta[] florOro33() { return new Carta[]{carta(12, "ORO"), carta(7, "ORO"), carta(6, "ORO")}; }              // 33
    private static Carta[] sinFlorBaja() { return new Carta[]{carta(4, "BASTO"), carta(5, "ORO"), carta(6, "ESPADA")}; }       // envido 6, pierde todas
    private static Carta[] sinFlorAlta() { return new Carta[]{carta(1, "BASTO"), carta(3, "ORO"), carta(2, "COPA")}; }         // envido 3, gana todas

    @Test
    @DisplayName("Flor (3) + truco querido (2) jugado hasta el final: cada uno se lleva lo suyo")
    void florMasTrucoJugado() {
        darCartas(mano, florBajaCopa());   // tiene flor pero pierde las bazas
        darCartas(pie, sinFlorAlta());

        p.realizarJugada(mano, 0);          // canta la flor sola
        assertEquals(3, p.getFlorPuntos());
        p.cantarTruco(mano, "truco");
        p.responder(pie, "quiero");
        jugarHastaElFinal();

        assertEquals(3, mano.getPuntos(), "solo la flor");
        assertEquals(2, pie.getPuntos(), "el truco");
    }

    @Test
    @DisplayName("Flor como respuesta al truco, después quiero y se juega: flor 3 + truco 2")
    void florContestandoTruco() {
        darCartas(mano, sinFlorAlta());
        darCartas(pie, florBajaCopa());

        p.cantarTruco(mano, "truco");
        p.responder(pie, "flor");
        assertEquals(EstadoJuego.ESPERANDO_RESPUESTA_TRUCO, p.getEstadoActual(), "el truco sigue esperando");
        assertSame(pie, p.getQuienDebeResponder());
        p.responder(pie, "quiero");
        jugarHastaElFinal();

        assertEquals(2, mano.getPuntos());
        assertEquals(3, pie.getPuntos());
    }

    @Test
    @DisplayName("Envido teniendo flor, no querido: 1 al que cantó, sin flor, y la mano se juega normal")
    void envidoConFlorNoQuerido() {
        darCartas(mano, florAltaEspada());
        darCartas(pie, sinFlorBaja());

        assertTrue(p.cantarEnvido(mano, "envido"));
        p.responder(pie, "no quiero");
        assertFalse(p.puedeCantarFlor(mano));
        jugarHastaElFinal();

        assertEquals(1 + 1, mano.getPuntos(), "1 del envido + 1 de la mano");
        assertEquals(0, pie.getPuntos());
        assertEquals(0, p.getFlorPuntos());
    }

    @Test
    @DisplayName("Envido + real envido teniendo flor, querido: se cobran los 5 del envido, no la flor")
    void envidoRealEnvidoConFlor() {
        darCartas(mano, florOro33());
        darCartas(pie, sinFlorBaja());

        p.cantarEnvido(mano, "envido");
        p.responder(pie, "real envido");
        p.responder(mano, "quiero");
        jugarHastaElFinal();

        assertEquals(5 + 1, mano.getPuntos(), "5 del envido (33 contra 6) + 1 de la mano");
        assertEquals(0, pie.getPuntos());
        assertEquals(0, p.getFlorPuntos(), "se la jugó al envido: no hay flor");
    }

    @Test
    @DisplayName("Real envido contestado con flor: el envido se anula y solo cuenta la flor (3) + la mano (1)")
    void realEnvidoContestadoConFlor() {
        darCartas(mano, sinFlorAlta());
        darCartas(pie, florBajaCopa());

        p.cantarEnvido(mano, "real envido");
        p.responder(pie, "flor");
        jugarHastaElFinal();

        assertEquals(1, mano.getPuntos(), "solo la mano");
        assertEquals(3, pie.getPuntos(), "solo la flor");
    }

    @Test
    @DisplayName("Con flor me achico + retruco jugado: 4 de flor para el que cantó y 3 de truco")
    void achicoMasRetruco() {
        darCartas(mano, florBajaCopa());
        darCartas(pie, florAltaEspada());

        p.cantarFlor(mano);
        p.responder(pie, "con flor me achico");
        p.cantarTruco(mano, "truco");
        p.responder(pie, "retruco");
        p.responder(mano, "quiero");
        jugarHastaElFinal();

        assertEquals(4, mano.getPuntos(), "4 de flor");
        assertEquals(3, pie.getPuntos(), "3 del retruco");
    }

    @Test
    @DisplayName("Contraflor querida + truco: 6 a la mejor flor y el truco al que gana las bazas")
    void contraflorMasTruco() {
        darCartas(mano, florAltaEspada()); // 30, gana las bazas
        darCartas(pie, florBajaCopa());    // 31, mejor flor

        p.cantarFlor(mano);
        p.responder(pie, "contraflor");
        p.responder(mano, "quiero");
        assertEquals("30", p.getEnvidoCantos().get(0).texto());
        assertEquals("31", p.getEnvidoCantos().get(1).texto());
        p.cantarTruco(mano, "truco");
        p.responder(pie, "quiero");
        jugarHastaElFinal();

        assertEquals(2, mano.getPuntos(), "el truco");
        assertEquals(6, pie.getPuntos(), "la contraflor");
        assertEquals(pie.getNombre(), p.getEnvidoMostrar().jugador(), "muestra la flor el que la ganó");
    }

    @Test
    @DisplayName("Contraflor no querida: 4 al que cantó contraflor, y se juega la mano")
    void contraflorNoQueridaJugada() {
        darCartas(mano, florAltaEspada());
        darCartas(pie, florBajaCopa());

        p.cantarFlor(mano);
        p.responder(pie, "contraflor");
        p.responder(mano, "no quiero");
        jugarHastaElFinal();

        assertEquals(1, mano.getPuntos());
        assertEquals(4, pie.getPuntos());
    }

    @Test
    @DisplayName("Contraflor al resto querida por el que va perdiendo: si gana la flor, gana el partido")
    void alRestoGanaElQueIbaPerdiendo() {
        darCartas(mano, florAltaEspada()); // 30
        darCartas(pie, florOro33());       // 33
        mano.sumarPuntos(25);
        pie.sumarPuntos(4);

        p.cantarFlor(mano);
        p.responder(pie, "contraflor al resto");
        p.responder(mano, "quiero");
        assertEquals(26, p.getFlorPuntos(), "lo que le falta al pie para llegar a 30");
        jugarHastaElFinal();

        assertEquals(30, pie.getPuntos());
        assertEquals(25, mano.getPuntos(), "la flor se anota antes que el truco: el partido ya terminó");
        assertEquals(EstadoJuego.TERMINADO, p.getEstadoActual());
        assertEquals(pie.getNombre(), p.getGanadorPartido());
    }

    @Test
    @DisplayName("Contraflor al resto en partido a 15")
    void alRestoA15() {
        p = nueva(15);
        darCartas(mano, florOro33());
        darCartas(pie, florBajaCopa());
        mano.sumarPuntos(3);
        pie.sumarPuntos(10);

        p.cantarFlor(mano);
        p.responder(pie, "contraflor al resto");
        p.responder(mano, "quiero");
        jugarHastaElFinal();

        assertEquals(15, mano.getPuntos());
        assertEquals(EstadoJuego.TERMINADO, p.getEstadoActual());
    }

    @Test
    @DisplayName("Contraflor y después al resto, querido: gana el partido la mejor flor")
    void contraflorYAlRestoQuerido() {
        darCartas(mano, florOro33());
        darCartas(pie, florBajaCopa());

        p.cantarFlor(mano);
        p.responder(pie, "contraflor");
        p.responder(mano, "contraflor al resto");
        p.responder(pie, "quiero");
        jugarHastaElFinal();

        assertEquals(30, mano.getPuntos());
        assertEquals(mano.getNombre(), p.getGanadorPartido());
    }

    @Test
    @DisplayName("Cerca del final la flor no pasa del máximo y gana el partido antes que el truco")
    void florCercaDelFinal() {
        darCartas(mano, florBajaCopa());
        darCartas(pie, sinFlorAlta());
        mano.sumarPuntos(28);
        pie.sumarPuntos(28);

        p.cantarFlor(mano);
        p.cantarTruco(mano, "truco");
        p.responder(pie, "quiero");
        jugarHastaElFinal();

        assertEquals(30, mano.getPuntos(), "28 + 3, tope 30");
        assertEquals(28, pie.getPuntos(), "la flor está primero: el truco ya no se cobra");
        assertEquals(mano.getNombre(), p.getGanadorPartido());
    }

    @Test
    @DisplayName("Varias manos seguidas: los puntos de flor de una mano no se arrastran a la siguiente")
    void variasManos() {
        darCartas(mano, florBajaCopa());
        darCartas(pie, sinFlorAlta());
        p.cantarFlor(mano);
        jugarHastaElFinal();
        int puntosMano = mano.getPuntos(), puntosPie = pie.getPuntos();
        assertEquals(3, puntosMano);
        assertEquals(1, puntosPie);

        p.avanzarSiguienteMano();
        Jugador nuevoMano = p.getMano();
        Jugador nuevoPie = nuevoMano == mano ? pie : mano;
        darCartas(nuevoMano, sinFlorAlta());
        darCartas(nuevoPie, sinFlorBaja());
        assertEquals(0, p.getFlorPuntos());
        assertFalse(p.isFlorResuelta());
        jugarHastaElFinal();

        assertEquals(puntosMano + puntosPie + 1, mano.getPuntos() + pie.getPuntos(), "solo se sumó 1 de la mano");
    }

    @Test
    @DisplayName("Si se acaba el tiempo con una contraflor: no quiero, 4 al que la cantó")
    void tiempoEnContraflor() {
        darCartas(mano, florAltaEspada());
        darCartas(pie, florBajaCopa());

        p.cantarFlor(mano);
        p.responder(pie, "contraflor");
        p.tiempoAgotado();
        jugarHastaElFinal();

        assertEquals(4, pie.getPuntos());
        assertEquals(1, mano.getPuntos());
    }

    @Test
    @DisplayName("Te cantan envido teniendo flor y se acaba el tiempo: no quiero (1 al otro) y perdés la flor")
    void tiempoEnEnvidoConFlor() {
        darCartas(mano, sinFlorAlta());
        darCartas(pie, florBajaCopa());

        p.cantarEnvido(mano, "envido");
        p.tiempoAgotado();
        assertFalse(p.puedeCantarFlor(pie));
        jugarHastaElFinal();

        assertEquals(1 + 1, mano.getPuntos(), "1 del envido + 1 de la mano");
        assertEquals(0, pie.getPuntos());
    }
}
