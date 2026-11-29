package com.trucoclub.service;

import com.trucoclub.entity.*;
import com.trucoclub.repository.MesaApuestaRepository;
import com.trucoclub.repository.MovimientoRepository;
import com.trucoclub.repository.NotificacionRepository;
import com.trucoclub.repository.UsuarioRepository;

import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Una "base de datos" en memoria para los tests de plata: los repositorios son mocks de Mockito
 * que guardan y buscan en listas comunes, así los servicios se prueban sin levantar Spring ni Supabase.
 */
class MundoDePrueba {

    final Map<String, Usuario> usuarios = new LinkedHashMap<>();
    final List<Movimiento> movimientos = new ArrayList<>();
    final List<MesaApuesta> mesas = new ArrayList<>();
    final List<Notificacion> notificaciones = new ArrayList<>();

    final UsuarioRepository usuarioRepo = mock(UsuarioRepository.class);
    final MovimientoRepository movimientoRepo = mock(MovimientoRepository.class);
    final MesaApuestaRepository mesaRepo = mock(MesaApuestaRepository.class);
    final NotificacionRepository notificacionRepo = mock(NotificacionRepository.class);
    final NotificacionService notificacionService = new NotificacionService(notificacionRepo);

    MundoDePrueba() {
        // ---- usuarios
        when(usuarioRepo.buscarParaActualizarSaldo(anyString()))
                .thenAnswer(inv -> Optional.ofNullable(usuarios.get((String) inv.getArgument(0))));
        when(usuarioRepo.findByUsername(anyString()))
                .thenAnswer(inv -> Optional.ofNullable(usuarios.get((String) inv.getArgument(0))));
        when(usuarioRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // ---- movimientos
        when(movimientoRepo.save(any())).thenAnswer(inv -> {
            Movimiento m = inv.getArgument(0);
            if (m.getId() == null) {
                m.setId((long) movimientos.size() + 1);
                movimientos.add(m);
            }
            return m;
        });
        when(movimientoRepo.buscarParaResolver(anyLong()))
                .thenAnswer(inv -> movimientos.stream().filter(m -> m.getId().equals(inv.getArgument(0))).findFirst());
        when(movimientoRepo.findFirstByUsuarioUsernameAndTipoAndEstadoOrderByIdDesc(anyString(), any(), any()))
                .thenAnswer(inv -> {
                    String u = inv.getArgument(0);
                    TipoMovimiento t = inv.getArgument(1);
                    EstadoMovimiento e = inv.getArgument(2);
                    return movimientos.stream()
                            .filter(m -> m.getUsuario().getUsername().equals(u) && m.getTipo() == t && m.getEstado() == e)
                            .reduce((a, b) -> b);
                });
        when(movimientoRepo.findByTipoAndEstadoAndCreadoBefore(any(), any(), any()))
                .thenAnswer(inv -> {
                    TipoMovimiento t = inv.getArgument(0);
                    EstadoMovimiento e = inv.getArgument(1);
                    LocalDateTime antes = inv.getArgument(2);
                    return movimientos.stream()
                            .filter(m -> m.getTipo() == t && m.getEstado() == e && m.getCreado().isBefore(antes)).toList();
                });
        when(movimientoRepo.countByUsuarioUsernameAndTipoAndEstadoInAndCreadoGreaterThanEqual(anyString(), any(), any(), any()))
                .thenAnswer(inv -> {
                    String u = inv.getArgument(0);
                    TipoMovimiento t = inv.getArgument(1);
                    Collection<EstadoMovimiento> estados = inv.getArgument(2);
                    LocalDateTime desde = inv.getArgument(3);
                    return movimientos.stream()
                            .filter(m -> m.getUsuario().getUsername().equals(u) && m.getTipo() == t
                                    && estados.contains(m.getEstado()) && !m.getCreado().isBefore(desde))
                            .count();
                });

        // ---- mesas
        when(mesaRepo.save(any())).thenAnswer(inv -> {
            MesaApuesta m = inv.getArgument(0);
            if (m.getId() == null) {
                m.setId((long) mesas.size() + 1);
                mesas.add(m);
            }
            return m;
        });
        when(mesaRepo.buscarParaActualizar(anyLong()))
                .thenAnswer(inv -> mesas.stream().filter(m -> m.getId().equals(inv.getArgument(0))).findFirst());
        when(mesaRepo.findByEstadoIn(any())).thenAnswer(inv -> {
            Collection<EstadoMesa> estados = inv.getArgument(0);
            return mesas.stream().filter(m -> estados.contains(m.getEstado())).toList();
        });
        when(mesaRepo.contarDeUsuario(anyString(), any())).thenAnswer(inv -> {
            String u = inv.getArgument(0);
            Collection<EstadoMesa> estados = inv.getArgument(1);
            return mesas.stream()
                    .filter(m -> estados.contains(m.getEstado()))
                    .filter(m -> m.getCreador().getUsername().equals(u)
                            || (m.getRival() != null && m.getRival().getUsername().equals(u)))
                    .count();
        });

        // ---- notificaciones
        when(notificacionRepo.save(any())).thenAnswer(inv -> {
            notificaciones.add(inv.getArgument(0));
            return inv.getArgument(0);
        });
    }

    /** Crea un jugador con saldo, DNI y fecha de nacimiento (listo para depositar y retirar). */
    Usuario jugador(String nombre, String saldo) {
        Usuario u = new Usuario();
        u.setId((long) usuarios.size() + 1);
        u.setUsername(nombre);
        u.setSaldo(new BigDecimal(saldo));
        u.setDni(String.valueOf(30_000_000 + usuarios.size()));
        u.setFechaNacimiento(java.time.LocalDate.of(1995, 5, 20));
        usuarios.put(nombre, u);
        return u;
    }

    BigDecimal saldo(String nombre) {
        return usuarios.get(nombre).getSaldo();
    }

    /** Suma de los saldos de todos (para chequear que la plata no aparece ni desaparece). */
    BigDecimal totalSaldos() {
        return usuarios.values().stream().map(Usuario::getSaldo).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** Hace que un movimiento parezca creado hace X minutos (para probar vencimientos). */
    static void envejecer(Movimiento m, int minutos) {
        try {
            Field f = Movimiento.class.getDeclaredField("creado");
            f.setAccessible(true);
            f.set(m, Movimiento.ahora().minusMinutes(minutos));
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    static BigDecimal pesos(String valor) {
        return new BigDecimal(valor);
    }
}
