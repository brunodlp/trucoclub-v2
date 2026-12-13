package com.trucoclub.service;

import com.trucoclub.model.*;
import com.trucoclub.repository.HistorialPartidaRepository;
import com.trucoclub.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** La mesa como la usan los jugadores: turnos, bloqueo durante los cantos, dobles clicks y partidas enteras. */
class TrucoServiceTest {

    private final ApuestaService apuestas = mock(ApuestaService.class);
    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private TrucoService servicio;
    private String mesa;
    private Partida p;

    @BeforeEach
    void sentarse() {
        when(apuestas.crear(anyString(), any(), anyInt())).thenReturn(1L);
        when(apuestas.crear(anyString(), any(), anyInt(), anyBoolean())).thenReturn(1L);
        when(usuarios.findByUsername(anyString())).thenReturn(Optional.empty());
        servicio = new TrucoService(mock(SimpMessagingTemplate.class), usuarios, mock(HistorialPartidaRepository.class), apuestas);
        nuevaMesa(30);
    }

    private void nuevaMesa(int puntos) {
        mesa = servicio.crearMesa("Ana", BigDecimal.ZERO, puntos).mesaId();
        servicio.unirse(mesa, "Beto");
        p = servicio.obtenerPartida(mesa);
    }

    private Jugador otro(Jugador j) {
        return j == p.getJugador1() ? p.getJugador2() : p.getJugador1();
    }

    private void cantar(Jugador j, String accion, Integer version) {
        MensajeAccion m = new MensajeAccion(mesa, j.getNombre(), accion);
        m.setVersion(version);
        servicio.procesarCanto(m);
    }

    private void responder(Jugador j, String accion, Integer version) {
        MensajeAccion m = new MensajeAccion(mesa, j.getNombre(), accion);
        m.setVersion(version);
        servicio.procesarRespuesta(m);
    }

    // ------------------------------------------------------------------ Bug 1

    @Test
    void mientrasSeCantanLosTantosNadiePuedeHacerNada() {
        Jugador mano = p.getMano();
        cantar(mano, "envido", null);
        p.desbloquear();
        responder(otro(mano), "quiero", null);
        assertTrue(p.msBloqueo() > Partida.BLOQUEO_ENVIDO_MS - 1000, "bloquea toda la secuencia");

        int version = p.getVersionAccion();
        for (Jugador j : new Jugador[]{mano, otro(mano)}) {
            servicio.jugarCarta(mesa, j.getNombre(), 0, null);
            for (String a : new String[]{"truco", "envido", "real envido", "falta envido", "irse_al_mazo"}) cantar(j, a, null);
            for (String a : new String[]{"quiero", "no quiero", "retruco", "envido"}) responder(j, a, null);
        }
        assertEquals(version, p.getVersionAccion(), "no cambió nada");
        assertEquals(3, mano.getMano().size());

        p.desbloquear(); // terminó la secuencia
        servicio.jugarCarta(mesa, mano.getNombre(), 0, null);
        assertEquals(2, mano.getMano().size());
    }

    @Test
    void elBloqueoSeVenceSolo() throws InterruptedException {
        Jugador mano = p.getMano();
        cantar(mano, "truco", null);
        assertTrue(p.msBloqueo() > 0);
        responder(otro(mano), "quiero", null);
        assertEquals(EstadoJuego.ESPERANDO_RESPUESTA_TRUCO, p.getEstadoActual(), "todavía se está cantando");
        Thread.sleep(Partida.BLOQUEO_CANTO_MS + 50);
        responder(otro(mano), "quiero", null);
        assertEquals(2, p.getPuntosEnJuegoTruco());
    }

    @Test
    void elBloqueoNoLeComeElRelojAlQueTieneQueJugar() {
        Jugador mano = p.getMano();
        cantar(mano, "envido", null);
        p.desbloquear();
        responder(otro(mano), "quiero", null);
        long restante = p.getVenceTurnoEn() - System.currentTimeMillis() - p.msBloqueo();
        assertTrue(restante >= TrucoService.TIEMPO_TURNO_MS - 200, "quedan " + restante);
    }

    @Test
    void dobleQuieroAlEnvidoNoAceptaElTrucoPendiente() {
        Jugador mano = p.getMano(), pie = otro(mano);
        cantar(mano, "truco", null);
        p.desbloquear();
        responder(pie, "envido", null);
        p.desbloquear();
        responder(mano, "real envido", null);
        p.desbloquear();
        int vista = p.getVersionAccion();
        responder(pie, "quiero", vista); // quiere el envido
        p.desbloquear();                 // aun sin el bloqueo, el segundo click trae una versión vieja
        responder(pie, "quiero", vista);
        assertEquals(EstadoJuego.ESPERANDO_RESPUESTA_TRUCO, p.getEstadoActual());
        assertEquals(1, p.getPuntosEnJuegoTruco());
    }

    @Test
    void dobleClickNoTiraDosCartas() {
        Jugador mano = p.getMano(), pie = otro(mano);
        mano.getMano().replaceAll(c -> new Carta("COPA", 4, 1, 4));
        pie.getMano().replaceAll(c -> new Carta("ESPADA", 3, 10, 3));
        servicio.jugarCarta(mesa, mano.getNombre(), 0, p.getVersionAccion());
        int vista = p.getVersionAccion();
        servicio.jugarCarta(mesa, pie.getNombre(), 0, vista); // gana la baza: le vuelve a tocar
        assertSame(pie, p.getTurnoActual());
        servicio.jugarCarta(mesa, pie.getNombre(), 0, vista);
        assertEquals(2, pie.getMano().size());
    }

    @Test
    void fueraDeTurnoNoSeHaceNada() {
        Jugador pie = otro(p.getMano());
        int version = p.getVersionAccion();
        servicio.jugarCarta(mesa, pie.getNombre(), 0, null);
        for (String a : new String[]{"truco", "envido", "irse_al_mazo"}) cantar(pie, a, null);
        responder(pie, "quiero", null);
        servicio.jugarCarta(mesa, "Intruso", 0, null);
        assertEquals(version, p.getVersionAccion());
    }

    // ------------------------------------------------------------------ partidas enteras

    /** Juega 200 partidas con acciones al azar, válidas e inválidas, y revisa en cada paso que nada se rompa. */
    @Test
    void partidasAlAzarNuncaSeTrabanNiSumanDeMas() {
        String[] cantos = {"truco", "retruco", "vale cuatro", "envido", "real envido", "falta envido", "irse_al_mazo", "cualquiera"};
        String[] respuestas = {"quiero", "no quiero", "truco", "retruco", "vale cuatro", "envido", "real envido", "falta envido", "x"};
        java.io.PrintStream salida = System.out;
        System.setOut(new java.io.PrintStream(java.io.OutputStream.nullOutputStream()));
        try {
            for (int n = 0; n < 200; n++) {
                clearInvocations(apuestas);
                Random azar = new Random(n);
                int limite = n % 2 == 0 ? 15 : 30;
                nuevaMesa(limite);
                int pasos = 0, pa = 0, pb = 0;
                while (p.getEstadoActual() != EstadoJuego.TERMINADO) {
                    assertTrue(++pasos < 20000, "partida " + n + " trabada en " + p.getEstadoActual());
                    p.desbloquear();
                    if (p.getEstadoActual() == EstadoJuego.ENTRE_MANOS) servicio.avanzarSiguienteMano(mesa);
                    Jugador j = azar.nextBoolean() ? p.getJugador1() : p.getJugador2();
                    p.desbloquear();
                    switch (azar.nextInt(4)) {
                        case 0, 1 -> servicio.jugarCarta(mesa, j.getNombre(), azar.nextInt(5) - 1, null);
                        case 2 -> cantar(j, cantos[azar.nextInt(cantos.length)], null);
                        default -> responder(j, respuestas[azar.nextInt(respuestas.length)], null);
                    }
                    int a = p.getJugador1().getPuntos(), b = p.getJugador2().getPuntos();
                    assertTrue(a >= pa && b >= pb && a <= limite && b <= limite, "puntos " + a + "-" + b);
                    assertFalse(a == limite && b == limite, "no pueden ganar los dos");
                    pa = a;
                    pb = b;
                    if (p.getEstadoActual() == EstadoJuego.ESPERANDO_CARTA) {
                        assertNotNull(p.getTurnoActual());
                        assertFalse(p.getTurnoActual().getMano().isEmpty(), "le toca a alguien sin cartas");
                    }
                    if (p.getEstadoActual().name().startsWith("ESPERANDO_RESPUESTA")) assertNotNull(p.getQuienDebeResponder());
                }
                assertEquals(limite, Math.max(pa, pb));
                verify(apuestas, times(1)).pagarPremio(any(), eq(p.getGanadorPartido()));
            }
        } finally {
            System.setOut(salida);
        }
    }

    @Test
    void elRelojResuelveSiNadieActua() {
        Jugador mano = p.getMano();
        cantar(mano, "envido", null);
        p.tiempoAgotado();
        assertEquals(1, mano.getPuntos(), "no contestó: cuenta como no quiero");
        assertEquals(EstadoJuego.ESPERANDO_CARTA, p.getEstadoActual());
        p.tiempoAgotado();
        assertEquals(EstadoJuego.ENTRE_MANOS, p.getEstadoActual());
        assertEquals(1, otro(mano).getPuntos());
    }

    @Test
    void abandonarTerminaYNoDejaSeguir() {
        Jugador mano = p.getMano();
        cantar(mano, "truco", null);
        servicio.abandonar(mesa, mano.getNombre());
        assertEquals(EstadoJuego.TERMINADO, p.getEstadoActual());
        assertEquals(otro(mano).getNombre(), p.getGanadorPartido());
        p.desbloquear();
        responder(otro(mano), "quiero", null);
        servicio.avanzarSiguienteMano(mesa);
        assertEquals(EstadoJuego.TERMINADO, p.getEstadoActual());
        assertEquals(0, p.getJugador1().getPuntos() + p.getJugador2().getPuntos());
    }
}
