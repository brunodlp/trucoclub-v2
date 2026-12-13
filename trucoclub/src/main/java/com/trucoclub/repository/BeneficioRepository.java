package com.trucoclub.repository;

import com.trucoclub.entity.Beneficio;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface BeneficioRepository extends JpaRepository<Beneficio, Long> {

    /**
     * Beneficios sin usar y sin vencer que alcanzan para una mesa de ese monto, bloqueados hasta el fin de la
     * transacción. Primero el de tope más chico (así se guardan los más grandes) y, a igual tope, el que vence antes.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Beneficio b where b.usuario.id = :usuarioId and b.usado is null and b.vence > :ahora "
            + "and b.tope >= :monto order by b.tope asc, b.vence asc")
    List<Beneficio> paraUsar(@Param("usuarioId") Long usuarioId, @Param("monto") BigDecimal monto,
                             @Param("ahora") LocalDateTime ahora);

    /** Beneficios disponibles (sin usar y sin vencer), el que vence antes primero. */
    @Query("select b from Beneficio b where b.usuario.id = :usuarioId and b.usado is null and b.vence > :ahora "
            + "order by b.vence asc")
    List<Beneficio> disponibles(@Param("usuarioId") Long usuarioId, @Param("ahora") LocalDateTime ahora);

    /**
     * Da el premio del día. Si ya lo tenía (dos partidas que terminan a la vez), no hace nada en vez de fallar:
     * así un choque nunca frena el pago de la partida. Devuelve 1 si lo dio, 0 si ya estaba.
     */
    @Modifying
    @Query(value = "insert into trucoclub.beneficios (usuario_id, tope, fecha_objetivo, creado, vence) "
            + "values (:usuarioId, :tope, :dia, :creado, :vence) on conflict (usuario_id, fecha_objetivo) do nothing",
            nativeQuery = true)
    int otorgar(@Param("usuarioId") Long usuarioId, @Param("tope") BigDecimal tope, @Param("dia") LocalDate dia,
                @Param("creado") LocalDateTime creado, @Param("vence") LocalDateTime vence);

    boolean existsByUsuarioIdAndFechaObjetivo(Long usuarioId, LocalDate fechaObjetivo);
}
