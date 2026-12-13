package com.trucoclub.service;

import com.trucoclub.entity.*;
import com.trucoclub.repository.BeneficioRepository;
import com.trucoclub.repository.MesaApuestaRepository;
import com.trucoclub.repository.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.function.Supplier;

/**
 * Objetivo diario: "Jugá 5 partidas con plata" → premio: una victoria sin comisión.
 *
 *  - Cuentan las partidas con plata TERMINADAS hoy (ganadas o perdidas; también si el rival abandonó o
 *    abandonaste vos). No cuentan las gratis, las canceladas ni las anuladas.
 *  - El día va de 00:00 a 23:59 (hora de Argentina). A las 00:00 el contador vuelve a 0.
 *  - Al terminar la 5ª se gana el beneficio. Tope = promedio de lo que puso el jugador en esas 5 partidas
 *    (así nadie puede jugar 5 mesas baratas y usar el beneficio en una carísima).
 *  - El beneficio se usa solo en la próxima VICTORIA con plata en una mesa de hasta el tope. Si perdés, no
 *    se gasta. Hay que usarlo ese mismo día: a las 00:00 se pierde y el objetivo arranca de nuevo.
 *  - Uno por día como máximo (aunque juegue 20 partidas).
 */
@Service
public class ObjetivoService {

    public static final int META = 5;

    public record BeneficioVista(BigDecimal tope, LocalDateTime vence) {}

    /** Lo que ve el jugador: cuántas lleva hoy, el tope que va armando y los beneficios que tiene. */
    public record Estado(int jugadasHoy, int meta, List<BigDecimal> montosHoy, BigDecimal topeEnCurso,
                         boolean cumplidoHoy, List<BeneficioVista> beneficios, LocalDateTime reinicio) {}

    private final MesaApuestaRepository mesaRepository;
    private final BeneficioRepository beneficioRepository;
    private final UsuarioRepository usuarioRepository;
    private final NotificacionService notificaciones;
    /** Hora actual (en los tests se reemplaza para probar el cambio de día). */
    Supplier<LocalDateTime> reloj = Movimiento::ahora;

    public ObjetivoService(MesaApuestaRepository mesaRepository, BeneficioRepository beneficioRepository,
                           UsuarioRepository usuarioRepository, NotificacionService notificaciones) {
        this.mesaRepository = mesaRepository;
        this.beneficioRepository = beneficioRepository;
        this.usuarioRepository = usuarioRepository;
        this.notificaciones = notificaciones;
    }

    // ------------------------------------------------------------------ lo usa ApuestaService al pagar

    /**
     * Si el ganador tiene una victoria sin comisión que alcance para esta mesa, la marca como usada y devuelve
     * true. Se llama dentro de la transacción del pago (el beneficio queda bloqueado).
     */
    public boolean usarSiCorresponde(Usuario ganador, MesaApuesta mesa) {
        if (MontosMesa.esGratis(mesa.getMonto())) return false; // sin plata no hay comisión que perdonar
        LocalDateTime ahora = reloj.get();
        List<Beneficio> candidatos = beneficioRepository.paraUsar(ganador.getId(), mesa.getMonto(), ahora);
        if (candidatos.isEmpty()) return false;
        Beneficio b = candidatos.get(0);
        b.usar(mesa.getId(), ahora);
        beneficioRepository.save(b);
        return true;
    }

    /** Después de cada partida con plata terminada: revisa el objetivo de los dos jugadores. */
    public void despuesDePartida(MesaApuesta mesa) {
        if (MontosMesa.esGratis(mesa.getMonto()) || mesa.getEstado() != EstadoMesa.TERMINADA) return;
        revisar(mesa.getCreador());
        if (mesa.getRival() != null) revisar(mesa.getRival());
    }

    private void revisar(Usuario usuario) {
        LocalDateTime ahora = reloj.get();
        LocalDate hoy = ahora.toLocalDate();
        List<MesaApuesta> jugadas = jugadasDesde(usuario, hoy.atStartOfDay());
        if (jugadas.size() < META) return;
        if (beneficioRepository.existsByUsuarioIdAndFechaObjetivo(usuario.getId(), hoy)) return; // ya lo ganó hoy
        BigDecimal tope = promedio(jugadas.subList(0, META));
        // Vale solo por hoy: a las 00:00 se pierde
        LocalDateTime finDelDia = hoy.plusDays(1).atStartOfDay();
        if (beneficioRepository.otorgar(usuario.getId(), tope, hoy, ahora, finDelDia) == 0) return;
        notificaciones.avisar(usuario, Notificacion.Tipo.PREMIO,
                "🎁 ¡Objetivo cumplido! Si ganás hoy una mesa de hasta " + Plata.formato(tope)
                        + ", cobrás sin comisión. Tenés tiempo hasta las 00:00."); 
    }

    // ------------------------------------------------------------------ lo que ve el jugador

    @Transactional(readOnly = true)
    public Estado estado(String username) {
        Usuario usuario = usuarioRepository.findByUsername(username).orElseThrow();
        LocalDateTime ahora = reloj.get();
        LocalDate hoy = ahora.toLocalDate();
        List<MesaApuesta> jugadas = jugadasDesde(usuario, hoy.atStartOfDay());
        List<MesaApuesta> cuentan = jugadas.subList(0, Math.min(META, jugadas.size()));
        List<BigDecimal> montos = cuentan.stream().map(MesaApuesta::getMonto).toList();
        List<BeneficioVista> beneficios = beneficioRepository.disponibles(usuario.getId(), ahora).stream()
                .map(b -> new BeneficioVista(b.getTope(), b.getVence())).toList();
        return new Estado(cuentan.size(), META, montos, cuentan.isEmpty() ? null : promedio(cuentan),
                beneficioRepository.existsByUsuarioIdAndFechaObjetivo(usuario.getId(), hoy),
                beneficios, hoy.plusDays(1).atStartOfDay());
    }

    // ------------------------------------------------------------------ ayudas

    /** Partidas con plata terminadas desde ese momento, en el orden en que terminaron. */
    private List<MesaApuesta> jugadasDesde(Usuario usuario, LocalDateTime desde) {
        return mesaRepository.terminadasDeUsuarioDesde(usuario.getId(), EstadoMesa.TERMINADA, desde);
    }

    /** Promedio de lo que puso el jugador en esas mesas, redondeado para abajo a pesos enteros. */
    static BigDecimal promedio(List<MesaApuesta> mesas) {
        BigDecimal suma = mesas.stream().map(MesaApuesta::getMonto).reduce(BigDecimal.ZERO, BigDecimal::add);
        return suma.divide(BigDecimal.valueOf(mesas.size()), 0, RoundingMode.DOWN).setScale(2);
    }
}
