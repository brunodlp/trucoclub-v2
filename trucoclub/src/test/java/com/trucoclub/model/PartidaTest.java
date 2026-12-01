package com.trucoclub.model;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/** Reglas del truco sin Spring ni pantalla: tantos, cantos, pardas, mazo y fin de partida. */
class PartidaTest {

    // ------------------------------------------------------------------ ayudas

    /** Partida con Ana de mano y Beto de pie. */
    static Partida nueva(int puntos) {
        Partida p = new Partida(new Jugador("Ana"), new Jugador("Beto"), puntos);
        while (p.getMano() != p.getJugador1()) p.rotarRepartidor();
        p.empezarRonda();
        cartas(p.getJugador1(), "4C", "5O", "6E");
        cartas(p.getJugador2(), "4O", "5C", "6B");
        return p;
    }

    static Carta carta(String s) {
        int n = Integer.parseInt(s.substring(0, s.length() - 1));
        String palo = switch (s.charAt(s.length() - 1)) {
            case 'E' -> "ESPADA";
            case 'B' -> "BASTO";
            case 'O' -> "ORO";
            default -> "COPA";
        };
        return new Carta(palo, n, ValidadorTruco.obtenerPoder(n, palo), ValidadorTruco.obtenerValorEnvido(n));
    }

    static void cartas(Jugador j, String... cs) {
        j.getMano().clear();
        for (String c : cs) j.getMano().add(carta(c));
    }

    static Jugador otro(Partida p, Jugador j) {
        return j == p.getJugador1() ? p.getJugador2() : p.getJugador1();
    }

    // ------------------------------------------------------------------ tantos

    static int tanto(String... cs) {
        Jugador j = new Jugador("x");
        cartas(j, cs);
        return j.calcularEnvido();
    }

    @Test
    void calculoDelTanto() {
        assertEquals(33, tanto("7E", "6E", "1B"));
        assertEquals(20, tanto("10E", "11E", "7B"));
        assertEquals(27, tanto("7O", "12O", "6C"));
        assertEquals(7, tanto("7O", "6C", "5E"), "sin palo repetido vale la mejor carta");
        assertEquals(0, tanto("10O", "11C", "12E"));
        assertEquals(33, tanto("5E", "6E", "7E"), "con tres del mismo palo, las dos mejores");
        assertEquals(25, tanto("1E", "4E", "7B"));
    }

    @Test
    void elTantoCuentaLasCartasYaTiradas() {
        Partida p = nueva(30);
        cartas(p.getJugador1(), "7E", "6E", "1B");
        p.realizarJugada(p.getJugador1(), 0);
        assertEquals(33, p.getJugador1().calcularEnvido());
    }

    @Test
    void empateDeTantosGanaLaMano() {
        for (boolean anaEsMano : new boolean[]{true, false}) {
            Partida p = nueva(30);
            if (!anaEsMano) p.rotarRepartidor();
            p.empezarRonda();
            cartas(p.getJugador1(), "7E", "6E", "1B");
            cartas(p.getJugador2(), "7O", "6O", "1C");
            Jugador mano = p.getMano();
            p.cantarEnvido(mano, "envido");
            p.responder(otro(p, mano), "quiero");
            assertEquals(2, mano.getPuntos());
            assertEquals("SON BUENAS", p.getEnvidoCantos().get(1).texto());
        }
    }

    // ------------------------------------------------------------------ cadenas de envido

    static List<List<String>> cadenas() {
        List<List<String>> r = new ArrayList<>();
        for (int e = 0; e <= 2; e++)
            for (int re = 0; re <= 1; re++)
                for (int f = 0; f <= 1; f++) {
                    List<String> c = new ArrayList<>();
                    for (int i = 0; i < e; i++) c.add("envido");
                    if (re == 1) c.add("real envido");
                    if (f == 1) c.add("falta envido");
                    if (!c.isEmpty()) r.add(c);
                }
        return r;
    }

    static int valor(List<String> cadena, int falta) {
        int v = 0;
        for (String c : cadena) v = c.equals("envido") ? v + 2 : c.equals("real envido") ? v + 3 : falta;
        return v;
    }

    @TestFactory
    @DisplayName("todas las cadenas de envido, quiero y no quiero")
    List<DynamicTest> todasLasCadenas() {
        List<DynamicTest> tests = new ArrayList<>();
        for (List<String> cadena : cadenas())
            for (boolean quiero : new boolean[]{true, false})
                tests.add(DynamicTest.dynamicTest(cadena + (quiero ? " quiero" : " no quiero"), () -> {
                    Partida p = nueva(30);
                    p.getJugador1().sumarPuntos(5);
                    p.getJugador2().sumarPuntos(9);
                    cartas(p.getJugador1(), "7E", "6E", "1B"); // Ana 33: gana el envido
                    Jugador canta = p.getJugador1();
                    assertTrue(p.cantarEnvido(canta, cadena.get(0)));
                    for (String c : cadena.subList(1, cadena.size())) {
                        canta = otro(p, canta);
                        p.responder(canta, c);
                        assertEquals(c.toUpperCase(), p.getUltimoGrito());
                    }
                    p.responder(otro(p, canta), quiero ? "quiero" : "no quiero");
                    int falta = 30 - 9;
                    if (quiero) {
                        assertEquals(5 + valor(cadena, falta), p.getJugador1().getPuntos());
                        assertEquals(9, p.getJugador2().getPuntos());
                    } else {
                        int previo = cadena.size() == 1 ? 1 : valor(cadena.subList(0, cadena.size() - 1), falta);
                        int base = canta == p.getJugador1() ? 5 : 9;
                        assertEquals(base + previo, canta.getPuntos());
                    }
                    assertEquals(EstadoJuego.ESPERANDO_CARTA, p.getEstadoActual());
                    assertSame(p.getJugador1(), p.getTurnoActual(), "el turno vuelve a quien lo tenía");
                }));
        return tests;
    }

    /** El servidor tiene que rechazar lo que la pantalla no ofrece. */
    @TestFactory
    List<DynamicTest> recantosDeEnvidoInvalidos() {
        record Caso(List<String> cadena, String invalido) {
        }
        List<Caso> casos = List.of(
                new Caso(List.of("envido", "envido"), "envido"),
                new Caso(List.of("real envido"), "envido"),
                new Caso(List.of("real envido"), "real envido"),
                new Caso(List.of("envido", "real envido"), "real envido"),
                new Caso(List.of("falta envido"), "envido"),
                new Caso(List.of("falta envido"), "real envido"),
                new Caso(List.of("falta envido"), "falta envido"));
        return casos.stream().map(c -> DynamicTest.dynamicTest(c.cadena + " + " + c.invalido, () -> {
            Partida p = nueva(30);
            Jugador canta = p.getJugador1();
            p.cantarEnvido(canta, c.cadena.get(0));
            for (String x : c.cadena.subList(1, c.cadena.size())) {
                canta = otro(p, canta);
                p.responder(canta, x);
            }
            int antes = p.getPuntosEnJuegoEnvido();
            p.responder(otro(p, canta), c.invalido);
            assertEquals(antes, p.getPuntosEnJuegoEnvido());
            assertSame(otro(p, canta), p.getQuienDebeResponder());
        })).toList();
    }

    @Test
    void noSePuedeCantarEnvidoDosVecesNiDespuesDeLaPrimera() {
        Partida p = nueva(30);
        p.cantarEnvido(p.getJugador1(), "envido");
        p.responder(p.getJugador2(), "no quiero");
        assertFalse(p.cantarEnvido(p.getJugador1(), "envido"));

        Partida q = nueva(30);
        q.realizarJugada(q.getJugador1(), 0);
        q.realizarJugada(q.getJugador2(), 0);
        assertEquals(2, q.getManoActual());
        assertFalse(q.cantarEnvido(q.getTurnoActual(), "envido"));
    }

    @Test
    void elPiePuedeCantarEnvidoAntesDeTirar() {
        Partida p = nueva(30);
        p.realizarJugada(p.getJugador1(), 0);
        assertTrue(p.cantarEnvido(p.getJugador2(), "envido"));
        p.responder(p.getJugador1(), "quiero");
        assertSame(p.getJugador2(), p.getTurnoActual());
    }

    @Test
    void faltaEnvidoPagaLoQueLeFaltaAlQueVaGanando() {
        int[][] casos = {{15, 0, 0}, {15, 14, 3}, {30, 0, 0}, {30, 10, 12}, {30, 16, 10}, {30, 29, 28}};
        for (int[] c : casos) {
            Partida p = nueva(c[0]);
            p.getJugador1().sumarPuntos(c[1]);
            p.getJugador2().sumarPuntos(c[2]);
            p.cantarEnvido(p.getJugador1(), "falta envido");
            assertEquals(c[0] - Math.max(c[1], c[2]), p.getPuntosEnJuegoEnvido());
        }
    }

    // ------------------------------------------------------------------ el envido está primero

    @TestFactory
    List<DynamicTest> elEnvidoEstaPrimero() {
        List<DynamicTest> tests = new ArrayList<>();
        for (List<String> cadena : cadenas())
            for (String cierre : new String[]{"quiero", "no quiero"})
                tests.add(DynamicTest.dynamicTest("truco, " + cadena + ", " + cierre, () -> {
                    Partida p = nueva(30);
                    p.cantarTruco(p.getJugador1(), "truco");
                    Jugador canta = p.getJugador2();
                    for (int i = 0; i < cadena.size(); i++) {
                        if (i > 0) canta = otro(p, canta);
                        p.responder(canta, cadena.get(i));
                    }
                    p.responder(otro(p, canta), cierre);
                    if (p.getEstadoActual() == EstadoJuego.TERMINADO) return; // falta envido querida
                    assertEquals(EstadoJuego.ESPERANDO_RESPUESTA_TRUCO, p.getEstadoActual());
                    assertSame(p.getJugador2(), p.getQuienDebeResponder(), "el truco lo contesta el rival de quien lo cantó");
                    assertEquals("TRUCO", p.getUltimoGrito());
                    p.responder(p.getJugador2(), "envido");
                    assertEquals(EstadoJuego.ESPERANDO_RESPUESTA_TRUCO, p.getEstadoActual(), "no hay segundo envido");
                    p.responder(p.getJugador2(), "quiero");
                    assertEquals(2, p.getPuntosEnJuegoTruco());
                    assertSame(p.getJugador1(), p.getTurnoActual());
                }));
        return tests;
    }

    @Test
    void conElRetrucoYaNoHayEnvido() {
        Partida p = nueva(30);
        p.cantarTruco(p.getJugador1(), "truco");
        p.responder(p.getJugador2(), "retruco");
        p.responder(p.getJugador1(), "envido");
        assertEquals(EstadoJuego.ESPERANDO_RESPUESTA_TRUCO, p.getEstadoActual());
        assertEquals("RETRUCO", p.getUltimoGrito());
    }

    @Test
    void conElTrucoQueridoYaNoHayEnvido() {
        Partida p = nueva(30);
        p.cantarTruco(p.getJugador1(), "truco");
        p.responder(p.getJugador2(), "quiero");
        assertFalse(p.cantarEnvido(p.getJugador1(), "envido"));
    }

    // ------------------------------------------------------------------ truco

    static final String[] NIVELES = {"truco", "retruco", "vale cuatro"};

    @Test
    void puntosDelTrucoSubiendoEnLaRespuesta() {
        for (int nivel = 1; nivel <= 3; nivel++) {
            for (boolean quiero : new boolean[]{true, false}) {
                Partida p = nueva(30);
                Jugador canta = p.getJugador1();
                p.cantarTruco(canta, "truco");
                for (int i = 1; i < nivel; i++) {
                    canta = otro(p, canta);
                    p.responder(canta, NIVELES[i]);
                }
                Jugador responde = otro(p, canta);
                p.responder(responde, quiero ? "quiero" : "no quiero");
                if (quiero) {
                    assertEquals(nivel + 1, p.getPuntosEnJuegoTruco());
                    assertSame(responde, p.getQuienTieneElQuieroTruco());
                    assertEquals(EstadoJuego.ESPERANDO_CARTA, p.getEstadoActual());
                } else {
                    assertEquals(nivel, canta.getPuntos());
                    assertEquals(EstadoJuego.ENTRE_MANOS, p.getEstadoActual());
                }
            }
        }
    }

    @Test
    void soloSubeElQueQuiso() {
        Partida p = nueva(30);
        p.cantarTruco(p.getJugador1(), "truco");
        p.responder(p.getJugador2(), "quiero");
        p.cantarTruco(p.getJugador1(), "retruco");
        assertEquals(EstadoJuego.ESPERANDO_CARTA, p.getEstadoActual(), "Ana no tiene el quiero");
        p.realizarJugada(p.getJugador1(), 0);
        p.cantarTruco(p.getJugador2(), "retruco");
        assertEquals(EstadoJuego.ESPERANDO_RESPUESTA_TRUCO, p.getEstadoActual());
        p.responder(p.getJugador1(), "quiero");
        assertEquals(3, p.getPuntosEnJuegoTruco());
        p.cantarTruco(p.getJugador2(), "vale cuatro");
        assertEquals(EstadoJuego.ESPERANDO_CARTA, p.getEstadoActual());
    }

    @Test
    void noSeRepiteNiSeSalteaNivel() {
        Partida p = nueva(30);
        p.cantarTruco(p.getJugador1(), "retruco");
        p.cantarTruco(p.getJugador1(), "vale cuatro");
        assertEquals(EstadoJuego.ESPERANDO_CARTA, p.getEstadoActual());
        p.cantarTruco(p.getJugador1(), "truco");
        p.responder(p.getJugador1(), "quiero");
        assertEquals(1, p.getPuntosEnJuegoTruco(), "no se puede contestar el propio canto");
        p.responder(p.getJugador2(), "truco");
        p.responder(p.getJugador2(), "vale cuatro");
        assertEquals("TRUCO", p.getUltimoGrito());
        p.realizarJugada(p.getJugador1(), 0);
        assertEquals(3, p.getJugador1().getMano().size(), "con un canto pendiente no se tira");
    }

    // ------------------------------------------------------------------ bazas

    /** Orden completo de las cartas, de la que más mata a la que menos. */
    @Test
    void jerarquiaCompleta() {
        String[][] orden = {{"1E"}, {"1B"}, {"7E"}, {"7O"}, {"3E", "3B", "3O", "3C"}, {"2E", "2B", "2O", "2C"},
                {"1O", "1C"}, {"12E", "12B", "12O", "12C"}, {"11E", "11B", "11O", "11C"}, {"10E", "10B", "10O", "10C"},
                {"7B", "7C"}, {"6E", "6B", "6O", "6C"}, {"5E", "5B", "5O", "5C"}, {"4E", "4B", "4O", "4C"}};
        int total = 0;
        for (int i = 0; i < orden.length; i++) {
            for (String a : orden[i]) {
                total++;
                assertEquals(14 - i, carta(a).getJerarquiaTruco(), a);
            }
        }
        assertEquals(40, total);
        Mazo m = new Mazo();
        assertEquals(40, m.getCartas().size());
        assertEquals(40, m.getCartas().stream().map(Carta::getId).distinct().count());
    }

    /** Las 27 combinaciones de gana/pierde/parda en tres bazas, contra las reglas escritas aparte. */
    @TestFactory
    List<DynamicTest> todasLasPardas() {
        List<DynamicTest> tests = new ArrayList<>();
        String rs = "GPE"; // gana la mano, pierde la mano, empate
        for (char a : rs.toCharArray())
            for (char b : rs.toCharArray())
                for (char c : rs.toCharArray())
                    tests.add(DynamicTest.dynamicTest("" + a + b + c, () -> {
                        Partida p = nueva(30);
                        char[] r = {a, b, c};
                        String[] mano = new String[3], pie = new String[3];
                        for (int i = 0; i < 3; i++) {
                            mano[i] = r[i] == 'G' ? "3E" : r[i] == 'P' ? "4E" : "6E";
                            pie[i] = r[i] == 'G' ? "4B" : r[i] == 'P' ? "3B" : "6B";
                        }
                        cartas(p.getJugador1(), mano);
                        cartas(p.getJugador2(), pie);
                        int bazas = 0;
                        Jugador abre = p.getJugador1();
                        while (p.getEstadoActual() == EstadoJuego.ESPERANDO_CARTA) {
                            assertSame(abre, p.getTurnoActual());
                            p.realizarJugada(p.getTurnoActual(), 0);
                            p.realizarJugada(p.getTurnoActual(), 0);
                            char res = r[bazas++];
                            abre = res == 'P' ? p.getJugador2() : p.getJugador1(); // en parda sale la mano
                        }
                        char ganador;
                        int esperadas;
                        if (a == 'E') {
                            ganador = b != 'E' ? b : c != 'E' ? c : 'G';
                            esperadas = b != 'E' ? 2 : 3;
                        } else if (b == a || b == 'E') {
                            ganador = a;
                            esperadas = 2;
                        } else {
                            ganador = c != 'E' ? c : a;
                            esperadas = 3;
                        }
                        assertEquals(esperadas, bazas);
                        assertEquals(ganador == 'G' ? 1 : 0, p.getJugador1().getPuntos());
                        assertEquals(ganador == 'P' ? 1 : 0, p.getJugador2().getPuntos());
                    }));
        return tests;
    }

    @Test
    void laManoRotaEnCadaRonda() {
        Partida p = nueva(30);
        Jugador mano = p.getMano();
        for (int i = 0; i < 6; i++) {
            p.irseAlMazo(p.getTurnoActual());
            p.avanzarSiguienteMano();
            assertSame(otro(p, mano), p.getMano());
            assertSame(p.getMano(), p.getTurnoActual());
            mano = p.getMano();
        }
    }

    // ------------------------------------------------------------------ al mazo

    @Test
    void mazoSinNadaCantado() {
        Partida p = nueva(30);
        p.irseAlMazo(p.getJugador1());
        assertEquals(2, p.getJugador2().getPuntos(), "regla actual: 2 si no se jugó nada ni hubo envido");

        Partida q = nueva(30);
        q.realizarJugada(q.getJugador1(), 0);
        q.irseAlMazo(q.getJugador2());
        assertEquals(1, q.getJugador1().getPuntos(), "regla actual: 1 si ya hay una carta en la mesa");
    }

    @Test
    void mazoDespuesDelEnvido() {
        Partida p = nueva(30);
        p.cantarEnvido(p.getJugador1(), "envido");
        p.responder(p.getJugador2(), "no quiero");
        p.irseAlMazo(p.getJugador1());
        assertEquals(1, p.getJugador2().getPuntos());
        assertEquals(1, p.getJugador1().getPuntos());
    }

    @Test
    void mazoConTrucoQuerido() {
        Partida p = nueva(30);
        p.cantarTruco(p.getJugador1(), "truco");
        p.responder(p.getJugador2(), "quiero");
        p.irseAlMazo(p.getJugador1());
        assertEquals(2, p.getJugador2().getPuntos());
    }

    @TestFactory
    @DisplayName("irse al mazo ante un canto de truco no puede salir más barato que decir no quiero")
    List<DynamicTest> mazoRespondiendoUnTruco() {
        List<DynamicTest> tests = new ArrayList<>();
        for (boolean primeraBaza : new boolean[]{true, false})
            for (int n = 1; n <= 3; n++) {
                int nivel = n;
                tests.add(DynamicTest.dynamicTest(NIVELES[n - 1] + (primeraBaza ? " en primera" : " en segunda"), () -> {
                    Partida p = nueva(30);
                    if (!primeraBaza) {
                        p.realizarJugada(p.getJugador1(), 0);
                        p.realizarJugada(p.getJugador2(), 0);
                    }
                    Jugador canta = p.getTurnoActual();
                    p.cantarTruco(canta, "truco");
                    for (int i = 1; i < nivel; i++) {
                        canta = otro(p, canta);
                        p.responder(canta, NIVELES[i]);
                    }
                    p.irseAlMazo(otro(p, canta));
                    assertTrue(canta.getPuntos() >= nivel,
                            "al mazo pagó " + canta.getPuntos() + " y el no quiero paga " + nivel);
                }));
            }
        return tests;
    }

    // ------------------------------------------------------------------ fin de partida

    @Test
    void terminaEnElActoAlLlegarConElEnvido() {
        for (int limite : new int[]{15, 30}) {
            Partida p = nueva(limite);
            p.getJugador1().sumarPuntos(limite - 1);
            cartas(p.getJugador1(), "7E", "6E", "1B");
            p.cantarTruco(p.getJugador1(), "truco");
            p.responder(p.getJugador2(), "envido");
            p.responder(p.getJugador1(), "quiero");
            assertEquals(EstadoJuego.TERMINADO, p.getEstadoActual());
            assertEquals(limite, p.getJugador1().getPuntos(), "nunca pasa del límite");
            assertEquals("Ana", p.getGanadorPartido());

            p.responder(p.getJugador2(), "quiero");
            p.responder(p.getJugador2(), "no quiero");
            p.irseAlMazo(p.getJugador1());
            p.cantarEnvido(p.getJugador1(), "envido");
            p.cantarTruco(p.getJugador1(), "truco");
            p.realizarJugada(p.getJugador1(), 0);
            p.tiempoAgotado();
            p.avanzarSiguienteMano();
            assertEquals(EstadoJuego.TERMINADO, p.getEstadoActual());
            assertEquals(limite, p.getJugador1().getPuntos());
            assertEquals(0, p.getJugador2().getPuntos());
        }
    }

    @Test
    void terminaAlLlegarConElTrucoSinPasarse() {
        Partida p = nueva(15);
        p.getJugador1().sumarPuntos(14);
        p.cantarTruco(p.getJugador1(), "truco");
        p.responder(p.getJugador2(), "retruco");
        p.responder(p.getJugador1(), "vale cuatro");
        p.responder(p.getJugador2(), "no quiero");
        assertEquals(15, p.getJugador1().getPuntos());
        assertEquals(EstadoJuego.TERMINADO, p.getEstadoActual());
    }

    @Test
    void laRondaNuevaArrancaLimpia() {
        Partida p = nueva(30);
        p.cantarTruco(p.getJugador1(), "truco");
        p.responder(p.getJugador2(), "envido");
        p.responder(p.getJugador1(), "quiero");
        p.responder(p.getJugador2(), "no quiero");
        p.avanzarSiguienteMano();
        assertEquals(EstadoJuego.ESPERANDO_CARTA, p.getEstadoActual());
        assertEquals(1, p.getPuntosEnJuegoTruco());
        assertEquals(1, p.getPuntosPropuestosTruco());
        assertEquals(0, p.getPuntosEnJuegoEnvido());
        assertFalse(p.isEnvidoCerrado());
        assertFalse(p.isTrucoGritadoPendiente());
        assertNull(p.getQuienTieneElQuieroTruco());
        assertNull(p.getQuienDebeResponder());
        assertNull(p.getEnvidoMostrar());
        assertEquals("", p.getUltimoGrito());
        assertEquals(1, p.getManoActual());
        for (Jugador j : List.of(p.getJugador1(), p.getJugador2())) {
            assertEquals(3, j.getMano().size());
            assertTrue(j.getCartasJugadas().isEmpty());
        }
    }
}
