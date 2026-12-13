package com.trucoclub.service;

import com.trucoclub.entity.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static com.trucoclub.service.MundoDePrueba.pesos;
import static org.junit.jupiter.api.Assertions.*;

/**
 * Objetivo diario: "Jugá 5 partidas con plata" → una victoria sin comisión, con tope = promedio de lo apostado.
 */
class ObjetivoServiceTest {

    private MundoDePrueba mundo;
    private ApuestaService apuestas;
    private ObjetivoService objetivos;

    @BeforeEach
    void preparar() {
        mundo = new MundoDePrueba();
        apuestas = new ApuestaService(mundo.mesaRepo, mundo.usuarioRepo, mundo.movimientoRepo, mundo.notificacionService);
        objetivos = new ObjetivoService(mundo.mesaRepo, mundo.beneficioRepo, mundo.usuarioRepo, mundo.notificacionService);
        apuestas.setObjetivos(objetivos);
        mundo.jugador("ana", "1000000");
        mundo.jugador("beto", "1000000");
        mundo.jugador("caro", "1000000");
    }

    /** Juega una partida completa entre dos y devuelve lo que cobró el ganador. */
    private BigDecimal partida(String creador, String rival, String monto, String ganador) {
        return partida(creador, rival, monto, ganador, true);
    }

    /** conPremio: si los dos eligieron jugar con su partido sin comisión (si lo tienen). */
    private BigDecimal partida(String creador, String rival, String monto, String ganador, boolean conPremio) {
        Long id = apuestas.crear(creador, pesos(monto), 15, conPremio);
        apuestas.entrar(id, rival, conPremio);
        return apuestas.pagarPremio(id, ganador);
    }

    private static void igual(String esperado, BigDecimal real) {
        assertNotNull(real);
        assertEquals(0, pesos(esperado).compareTo(real), "esperaba " + esperado + " y hay " + real);
    }

    private long disponibles(String quien) {
        Long id = mundo.usuarios.get(quien).getId();
        return mundo.beneficios.stream().filter(b -> b.getUsuario().getId().equals(id) && b.getUsado() == null).count();
    }

    @Test
    @DisplayName("Con 4 partidas no hay premio; con la 5ª se gana, con tope = promedio de lo apostado")
    void quintaPartidaDaElPremio() {
        partida("ana", "beto", "1000", "ana");
        partida("ana", "beto", "1000", "beto");
        partida("ana", "beto", "2000", "ana");
        partida("ana", "beto", "2000", "beto");
        assertEquals(0, mundo.beneficios.size());
        partida("ana", "beto", "4000", "ana");
        // los dos jugaron 5: los dos ganan el premio. Promedio (1000+1000+2000+2000+4000)/5 = 2000
        assertEquals(2, mundo.beneficios.size());
        mundo.beneficios.forEach(b -> igual("2000", b.getTope()));
        assertTrue(mundo.notificaciones.stream().anyMatch(n -> n.getTexto().contains("Objetivo cumplido")));
    }

    @Test
    @DisplayName("La partida que completa el objetivo se cobra con comisión (el premio vale desde la próxima)")
    void laQuintaPagaComision() {
        for (int i = 0; i < 4; i++) partida("ana", "beto", "1000", "beto");
        BigDecimal premio = partida("ana", "beto", "1000", "ana");
        igual("1900", premio);
        assertEquals(1, disponibles("ana"));
    }

    @Test
    @DisplayName("Ganar en una mesa de hasta el tope: cobra todo, comisión 0 y el premio se gasta")
    void ganarSinComision() {
        for (int i = 0; i < 5; i++) partida("ana", "beto", "10000", "beto");
        BigDecimal total = mundo.totalSaldos();
        BigDecimal premio = partida("ana", "caro", "10000", "ana");
        igual("20000", premio);
        MesaApuesta mesa = mundo.mesas.get(mundo.mesas.size() - 1);
        igual("0", mesa.getComision());
        assertEquals(0, disponibles("ana"));
        // la plata no aparece ni desaparece: sin comisión, lo que se fue es lo que se cobró
        igual(total.toPlainString(), mundo.totalSaldos());
        assertTrue(mundo.movimientos.get(mundo.movimientos.size() - 1).getDetalle().contains("sin comisión"));
    }

    @Test
    @DisplayName("Una mesa más cara que el tope paga comisión normal y el premio queda guardado")
    void mesaMasCaraQueElTope() {
        for (int i = 0; i < 5; i++) partida("ana", "beto", "10000", "beto");
        // mesa de 20.000 > tope de 10.000: premio normal (38.000) y el beneficio sigue guardado
        igual("38000", partida("ana", "caro", "20000", "ana"));
        assertEquals(1, disponibles("ana"));
        // mesa de 10.000 (= tope): ahora sí, sin comisión
        igual("20000", partida("ana", "caro", "10000", "ana"));
        assertEquals(0, disponibles("ana"));
    }

    @Test
    @DisplayName("Si elige jugar la mesa SIN el premio, paga comisión y el premio le queda para otra")
    void eligeNoUsarlo() {
        for (int i = 0; i < 5; i++) partida("ana", "beto", "10000", "beto");
        igual("19000", partida("ana", "caro", "10000", "ana", false));
        assertEquals(1, disponibles("ana"));
        igual("20000", partida("ana", "caro", "10000", "ana", true));
        assertEquals(0, disponibles("ana"));
    }

    @Test
    @DisplayName("El que entra a la mesa también puede jugarla con su premio")
    void rivalUsaElPremio() {
        for (int i = 0; i < 5; i++) partida("beto", "ana", "5000", "beto");
        Long id = apuestas.crear("caro", pesos("5000"), 15, false);
        apuestas.entrar(id, "ana", true);
        igual("10000", apuestas.pagarPremio(id, "ana"));
    }

    @Test
    @DisplayName("Si pierde, el premio no se gasta")
    void perderNoGasta() {
        for (int i = 0; i < 5; i++) partida("ana", "beto", "5000", "beto");
        assertEquals(1, disponibles("ana"));
        partida("ana", "caro", "5000", "caro");
        assertEquals(1, disponibles("ana"));
    }

    @Test
    @DisplayName("Las partidas gratis no cuentan para el objetivo")
    void gratisNoCuentan() {
        for (int i = 0; i < 6; i++) partida("ana", "beto", "0", "ana");
        assertEquals(0, mundo.beneficios.size());
        assertEquals(0, objetivos.estado("ana").jugadasHoy());
    }

    @Test
    @DisplayName("Uno por día: aunque juegue 10 partidas, gana un solo premio")
    void unoPorDia() {
        for (int i = 0; i < 10; i++) partida("ana", "beto", "1000", i % 2 == 0 ? "ana" : "beto");
        assertEquals(1, disponibles("ana") + mundo.beneficios.stream()
                .filter(b -> b.getUsuario().getUsername().equals("ana") && b.getUsado() != null).count());
        assertEquals(5, objetivos.estado("ana").jugadasHoy()); // el contador muestra 5 de 5, no 10
    }

    @Test
    @DisplayName("A las 00:00 se reinicia: lo de ayer no cuenta para hoy")
    void reinicioALaMedianoche() {
        for (int i = 0; i < 4; i++) partida("ana", "beto", "1000", "beto");
        // las 4 de recién pasan a ser de ayer
        mundo.mesas.forEach(m -> m.setTerminada(m.getTerminada().minusDays(1)));
        assertEquals(0, objetivos.estado("ana").jugadasHoy());
        partida("ana", "beto", "1000", "beto");
        assertEquals(1, objetivos.estado("ana").jugadasHoy());
        assertEquals(0, mundo.beneficios.size());
    }

    @Test
    @DisplayName("El premio vale solo ese día: vence a las 00:00")
    void venceALaMedianoche() {
        for (int i = 0; i < 5; i++) partida("ana", "beto", "1000", "beto");
        Beneficio b = mundo.beneficios.stream().filter(x -> x.getUsuario().getUsername().equals("ana")).findFirst().orElseThrow();
        assertEquals(Movimiento.ahora().toLocalDate().plusDays(1).atStartOfDay(), b.getVence());
    }

    @Test
    @DisplayName("Si no lo usa ese día, al otro día ya no sirve y el objetivo arranca de cero")
    void alOtroDiaSePierde() {
        // Ayer: jugó 5 y ganó el premio (vence hoy a las 00:00)
        objetivos.reloj = () -> Movimiento.ahora().minusDays(1);
        for (int i = 0; i < 5; i++) {
            partida("ana", "beto", "1000", "beto");
            mundo.mesas.get(mundo.mesas.size() - 1).setTerminada(Movimiento.ahora().minusDays(1));
        }
        objetivos.despuesDePartida(mundo.mesas.get(mundo.mesas.size() - 1));
        assertEquals(1, mundo.beneficios.stream().filter(x -> x.getUsuario().getUsername().equals("ana")).count());
        // Hoy: ya no sirve
        objetivos.reloj = Movimiento::ahora;
        igual("1900", partida("ana", "caro", "1000", "ana")); // con comisión
        ObjetivoService.Estado e = objetivos.estado("ana");
        assertEquals(0, e.beneficios().size());
        assertEquals(1, e.jugadasHoy()); // la de recién, del día nuevo
    }

    @Test
    @DisplayName("El estado muestra el progreso del día y el tope que se va armando")
    void estadoDelDia() {
        partida("ana", "beto", "1000", "ana");
        partida("ana", "beto", "3000", "beto");
        ObjetivoService.Estado e = objetivos.estado("ana");
        assertEquals(2, e.jugadasHoy());
        assertEquals(5, e.meta());
        igual("2000", e.topeEnCurso());
        assertFalse(e.cumplidoHoy());
        assertEquals(e.reinicio(), Movimiento.ahora().toLocalDate().plusDays(1).atStartOfDay());
    }
}
