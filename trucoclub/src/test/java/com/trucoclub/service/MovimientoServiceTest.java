package com.trucoclub.service;

import com.trucoclub.dto.DepositoActivo;
import com.trucoclub.entity.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;

import static com.trucoclub.service.MundoDePrueba.pesos;
import static org.junit.jupiter.api.Assertions.*;

/** Depósitos (10 minutos para transferir) y retiros (máximo 2 por día). */
class MovimientoServiceTest {

    private MundoDePrueba mundo;
    private MovimientoService movimientos;

    @BeforeEach
    void preparar() {
        mundo = new MundoDePrueba();
        movimientos = new MovimientoService(mundo.movimientoRepo, mundo.usuarioRepo, mundo.notificacionService,
                "trucoclub.pagos", "", "TrucoClub", pesos("500"), pesos("1000"), pesos("1000000"), 2, 10);
        mundo.jugador("ana", "0");
    }

    private static void igual(String esperado, BigDecimal real) {
        assertEquals(0, pesos(esperado).compareTo(real), "esperaba " + esperado + " y hay " + real);
    }

    // ------------------------------------------------------------------ depósitos

    @Test
    @DisplayName("Pedir un depósito no suma saldo hasta que el admin lo aprueba")
    void depositoPendiente() {
        DepositoActivo d = movimientos.pedirDeposito("ana", pesos("5000"));

        assertEquals(600, d.segundosRestantes());
        assertEquals("PENDIENTE", d.movimiento().estado());
        igual("0", mundo.saldo("ana"));
    }

    @Test
    @DisplayName("Al aprobar el depósito se suma al saldo, avisa y se puede depositar de nuevo")
    void aprobarDeposito() {
        DepositoActivo d = movimientos.pedirDeposito("ana", pesos("5000"));
        movimientos.aprobar("admin", d.movimiento().id());

        igual("5000", mundo.saldo("ana"));
        assertNull(movimientos.depositoActivo("ana").movimiento());
        assertTrue(mundo.notificaciones.stream().anyMatch(n -> n.getTexto().contains("acreditamos")));
        assertNotNull(movimientos.pedirDeposito("ana", pesos("1000")).movimiento());
    }

    @Test
    @DisplayName("Solo un depósito en curso a la vez")
    void unDepositoALaVez() {
        movimientos.pedirDeposito("ana", pesos("5000"));
        assertThrows(ResponseStatusException.class, () -> movimientos.pedirDeposito("ana", pesos("1000")));
    }

    @Test
    @DisplayName("Pasados los 10 minutos el depósito se cancela solo y ya no se puede aprobar")
    void depositoVence() {
        DepositoActivo d = movimientos.pedirDeposito("ana", pesos("5000"));
        MundoDePrueba.envejecer(mundo.movimientos.get(0), 11);

        movimientos.vencerDepositos();

        assertEquals(EstadoMovimiento.CANCELADO, mundo.movimientos.get(0).getEstado());
        assertThrows(ResponseStatusException.class, () -> movimientos.aprobar("admin", d.movimiento().id()));
        igual("0", mundo.saldo("ana"));
    }

    @Test
    @DisplayName("Un depósito rechazado no suma nada")
    void rechazarDeposito() {
        DepositoActivo d = movimientos.pedirDeposito("ana", pesos("5000"));
        movimientos.rechazar("admin", d.movimiento().id(), "No llegó");
        igual("0", mundo.saldo("ana"));
        assertEquals(EstadoMovimiento.RECHAZADO, mundo.movimientos.get(0).getEstado());
    }

    @Test
    @DisplayName("Depósitos con monto inválido se rechazan")
    void depositoMontoInvalido() {
        assertThrows(ResponseStatusException.class, () -> movimientos.pedirDeposito("ana", pesos("100")));       // menos del mínimo
        assertThrows(ResponseStatusException.class, () -> movimientos.pedirDeposito("ana", pesos("2000000")));   // más del máximo
        assertThrows(ResponseStatusException.class, () -> movimientos.pedirDeposito("ana", pesos("1000.555")));  // 3 decimales
    }

    @Test
    @DisplayName("Sin DNI o sin fecha de nacimiento no se puede depositar")
    void depositoSinDatos() {
        mundo.usuarios.get("ana").setDni(null);
        assertThrows(ResponseStatusException.class, () -> movimientos.pedirDeposito("ana", pesos("5000")));
        mundo.usuarios.get("ana").setDni("30111222");
        mundo.usuarios.get("ana").setFechaNacimiento(null);
        assertThrows(ResponseStatusException.class, () -> movimientos.pedirDeposito("ana", pesos("5000")));
        assertTrue(mundo.movimientos.isEmpty(), "no se creó ningún depósito");
    }

    @Test
    @DisplayName("Sin fecha de nacimiento no se puede retirar (y no se descuenta nada)")
    void retiroSinNacimiento() {
        mundo.usuarios.get("ana").setSaldo(pesos("8000"));
        mundo.usuarios.get("ana").setFechaNacimiento(null);
        assertThrows(ResponseStatusException.class, () -> movimientos.pedirRetiro("ana", pesos("3000"), "ana.mp"));
        igual("8000", mundo.saldo("ana"));
    }

    // ------------------------------------------------------------------ retiros

    @Test
    @DisplayName("Pedir un retiro descuenta el saldo en el momento")
    void retiroDescuenta() {
        mundo.usuarios.get("ana").setSaldo(pesos("8000"));
        movimientos.pedirRetiro("ana", pesos("3000"), "ana.mp");
        igual("5000", mundo.saldo("ana"));
        assertEquals(EstadoMovimiento.PENDIENTE, mundo.movimientos.get(0).getEstado());
    }

    @Test
    @DisplayName("Un retiro rechazado o cancelado devuelve la plata")
    void retiroRechazadoDevuelve() {
        mundo.usuarios.get("ana").setSaldo(pesos("8000"));
        var r1 = movimientos.pedirRetiro("ana", pesos("3000"), "ana.mp");
        movimientos.rechazar("admin", r1.id(), "Alias incorrecto");
        igual("8000", mundo.saldo("ana"));

        var r2 = movimientos.pedirRetiro("ana", pesos("2000"), "ana.mp");
        movimientos.cancelar("ana", r2.id());
        igual("8000", mundo.saldo("ana"));
    }

    @Test
    @DisplayName("Aprobar un retiro no vuelve a descontar")
    void aprobarRetiro() {
        mundo.usuarios.get("ana").setSaldo(pesos("8000"));
        var r = movimientos.pedirRetiro("ana", pesos("3000"), "ana.mp");
        movimientos.aprobar("admin", r.id());
        igual("5000", mundo.saldo("ana"));
        assertEquals(EstadoMovimiento.APROBADO, mundo.movimientos.get(0).getEstado());
    }

    @Test
    @DisplayName("No se puede retirar más de lo que hay")
    void retiroSinSaldo() {
        mundo.usuarios.get("ana").setSaldo(pesos("1500"));
        assertThrows(ResponseStatusException.class, () -> movimientos.pedirRetiro("ana", pesos("2000"), "ana.mp"));
        igual("1500", mundo.saldo("ana"));
    }

    @Test
    @DisplayName("Máximo 2 retiros por día")
    void dosRetirosPorDia() {
        mundo.usuarios.get("ana").setSaldo(pesos("10000"));
        movimientos.pedirRetiro("ana", pesos("1000"), "ana.mp");
        movimientos.pedirRetiro("ana", pesos("1000"), "ana.mp");
        assertThrows(ResponseStatusException.class, () -> movimientos.pedirRetiro("ana", pesos("1000"), "ana.mp"));
        igual("8000", mundo.saldo("ana"));
    }

    @Test
    @DisplayName("Un jugador no puede cancelar un movimiento de otro")
    void cancelarAjeno() {
        mundo.jugador("beto", "5000");
        var r = movimientos.pedirRetiro("beto", pesos("1000"), "beto.mp");
        assertThrows(ResponseStatusException.class, () -> movimientos.cancelar("ana", r.id()));
        igual("4000", mundo.saldo("beto"));
    }
}
