package com.trucoclub.service;

import com.trucoclub.entity.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;

import static com.trucoclub.service.MundoDePrueba.pesos;
import static org.junit.jupiter.api.Assertions.*;

/** La plata de las mesas: apostar, cancelar, entrar, premio, comisión, abandono y anulación. */
class ApuestaServiceTest {

    private MundoDePrueba mundo;
    private ApuestaService apuestas;

    @BeforeEach
    void preparar() {
        mundo = new MundoDePrueba();
        apuestas = new ApuestaService(mundo.mesaRepo, mundo.usuarioRepo, mundo.movimientoRepo, mundo.notificacionService);
        mundo.jugador("ana", "10000");
        mundo.jugador("beto", "10000");
    }

    private static void igual(String esperado, BigDecimal real) {
        assertEquals(0, pesos(esperado).compareTo(real), "esperaba " + esperado + " y hay " + real);
    }

    @Test
    @DisplayName("Crear una mesa descuenta la apuesta y deja el movimiento")
    void crearDescuentaLaApuesta() {
        Long id = apuestas.crear("ana", pesos("1000"), 30);

        igual("9000", mundo.saldo("ana"));
        assertEquals(EstadoMesa.ESPERANDO, mundo.mesas.get(0).getEstado());
        assertEquals(id, mundo.mesas.get(0).getId());
        Movimiento m = mundo.movimientos.get(0);
        assertEquals(TipoMovimiento.APUESTA, m.getTipo());
        igual("1000", m.getMonto());
        igual("9000", m.getSaldoDespues());
    }

    @Test
    @DisplayName("No se puede crear una mesa con un monto fuera de la lista")
    void montoInvalido() {
        assertThrows(ResponseStatusException.class, () -> apuestas.crear("ana", pesos("1234"), 30));
        igual("10000", mundo.saldo("ana"));
        assertTrue(mundo.movimientos.isEmpty());
    }

    @Test
    @DisplayName("Sin saldo suficiente no se crea la mesa y no se toca nada")
    void sinSaldo() {
        assertThrows(ResponseStatusException.class, () -> apuestas.crear("ana", pesos("20000"), 30));
        igual("10000", mundo.saldo("ana"));
        assertTrue(mundo.mesas.isEmpty());
        assertTrue(mundo.movimientos.isEmpty());
    }

    @Test
    @DisplayName("No se pueden tener dos mesas abiertas a la vez")
    void dosMesasALaVez() {
        apuestas.crear("ana", pesos("1000"), 30);
        assertThrows(ResponseStatusException.class, () -> apuestas.crear("ana", pesos("500"), 15));
        igual("9000", mundo.saldo("ana"));
    }

    @Test
    @DisplayName("Cancelar la mesa antes de que entre alguien devuelve la apuesta")
    void cancelarDevuelve() {
        Long id = apuestas.crear("ana", pesos("1000"), 30);
        apuestas.cancelar(id);

        igual("10000", mundo.saldo("ana"));
        assertEquals(EstadoMesa.CANCELADA, mundo.mesas.get(0).getEstado());
        assertEquals(TipoMovimiento.DEVOLUCION, mundo.movimientos.get(1).getTipo());
    }

    @Test
    @DisplayName("Una mesa que ya empezó no se puede cancelar")
    void noCancelarEmpezada() {
        Long id = apuestas.crear("ana", pesos("1000"), 30);
        apuestas.entrar(id, "beto");
        assertThrows(ResponseStatusException.class, () -> apuestas.cancelar(id));
        igual("9000", mundo.saldo("ana"));
    }

    @Test
    @DisplayName("Entrar a una mesa descuenta la apuesta del rival y la mesa pasa a JUGANDO")
    void entrarDescuenta() {
        Long id = apuestas.crear("ana", pesos("2000"), 30);
        apuestas.entrar(id, "beto");

        igual("8000", mundo.saldo("beto"));
        assertEquals(EstadoMesa.JUGANDO, mundo.mesas.get(0).getEstado());
        assertEquals("beto", mundo.mesas.get(0).getRival().getUsername());
    }

    @Test
    @DisplayName("No se puede entrar a la propia mesa ni a una que ya tiene rival")
    void entradasInvalidas() {
        mundo.jugador("caro", "10000");
        Long id = apuestas.crear("ana", pesos("1000"), 30);
        assertThrows(ResponseStatusException.class, () -> apuestas.entrar(id, "ana"));
        apuestas.entrar(id, "beto");
        assertThrows(ResponseStatusException.class, () -> apuestas.entrar(id, "caro"));
        igual("10000", mundo.saldo("caro"));
    }

    @Test
    @DisplayName("El ganador cobra monto x 2 menos el 5% y la comisión queda registrada")
    void premioYComision() {
        BigDecimal inicial = mundo.totalSaldos();
        Long id = apuestas.crear("ana", pesos("1000"), 30);
        apuestas.entrar(id, "beto");

        BigDecimal premio = apuestas.pagarPremio(id, "ana");

        igual("1900", premio);
        igual("10900", mundo.saldo("ana")); // 10.000 - 1.000 + 1.900
        igual("9000", mundo.saldo("beto"));
        MesaApuesta mesa = mundo.mesas.get(0);
        assertEquals(EstadoMesa.TERMINADA, mesa.getEstado());
        igual("100", mesa.getComision());
        // La plata no aparece ni desaparece: lo que tienen los jugadores + la comisión = lo que había
        igual(inicial.toPlainString(), mundo.totalSaldos().add(mesa.getComision()));
        assertTrue(mundo.notificaciones.stream().anyMatch(n -> n.getTexto().contains("Ganaste")));
    }

    @Test
    @DisplayName("El premio se paga una sola vez aunque llegue dos veces el aviso de fin")
    void premioUnaSolaVez() {
        Long id = apuestas.crear("ana", pesos("1000"), 30);
        apuestas.entrar(id, "beto");
        apuestas.pagarPremio(id, "ana");

        assertNull(apuestas.pagarPremio(id, "ana"));
        igual("10900", mundo.saldo("ana"));
    }

    @Test
    @DisplayName("Si un jugador abandona, el premio es para el otro")
    void abandono() {
        Long id = apuestas.crear("ana", pesos("5000"), 15);
        apuestas.entrar(id, "beto");

        apuestas.pagarPremio(id, "beto"); // ana abandonó: gana beto

        igual("5000", mundo.saldo("ana"));
        igual("14500", mundo.saldo("beto")); // 10.000 - 5.000 + 9.500
    }

    @Test
    @DisplayName("Alguien que no está en la mesa no puede cobrar el premio")
    void ganadorAjeno() {
        mundo.jugador("caro", "0");
        Long id = apuestas.crear("ana", pesos("1000"), 30);
        apuestas.entrar(id, "beto");
        assertThrows(ResponseStatusException.class, () -> apuestas.pagarPremio(id, "caro"));
        igual("0", mundo.saldo("caro"));
    }

    @Test
    @DisplayName("Al reiniciar el servidor se anulan las mesas y se devuelve la plata a los dos")
    void anularAlReiniciar() {
        mundo.jugador("caro", "10000");
        Long enJuego = apuestas.crear("ana", pesos("1000"), 30);
        apuestas.entrar(enJuego, "beto");
        apuestas.crear("caro", pesos("500"), 15); // esperando rival

        assertEquals(2, apuestas.anularActivas());

        igual("10000", mundo.saldo("ana"));
        igual("10000", mundo.saldo("beto"));
        igual("10000", mundo.saldo("caro"));
        assertTrue(mundo.mesas.stream().allMatch(m -> m.getEstado() == EstadoMesa.ANULADA));
    }

    @Test
    @DisplayName("Mesa gratis: no descuenta, no paga premio, no deja movimientos ni comisión")
    void mesaGratis() {
        Long id = apuestas.crear("ana", pesos("0"), 15);
        apuestas.entrar(id, "beto");
        apuestas.pagarPremio(id, "ana");

        igual("10000", mundo.saldo("ana"));
        igual("10000", mundo.saldo("beto"));
        assertTrue(mundo.movimientos.isEmpty());
        assertTrue(mundo.notificaciones.isEmpty());
        assertEquals(EstadoMesa.TERMINADA, mundo.mesas.get(0).getEstado());
        igual("0", mundo.mesas.get(0).getComision());
    }

    @Test
    @DisplayName("Mesa gratis: se puede jugar sin saldo, y cancelarla o anularla no mueve plata")
    void mesaGratisSinSaldo() {
        mundo.jugador("caro", "0");
        mundo.jugador("dani", "0");
        Long id = apuestas.crear("caro", pesos("0"), 30);
        apuestas.cancelar(id);
        Long otra = apuestas.crear("caro", pesos("0"), 30);
        apuestas.entrar(otra, "dani");
        apuestas.anularActivas();

        igual("0", mundo.saldo("caro"));
        igual("0", mundo.saldo("dani"));
        assertTrue(mundo.movimientos.isEmpty());
    }
}
