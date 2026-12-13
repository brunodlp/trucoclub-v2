package com.trucoclub.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Premio del objetivo diario: una victoria sin comisión.
 *
 * Se gana al terminar 5 partidas con plata en el día. Vale para una mesa de hasta {@code tope}
 * (el promedio de lo que puso el jugador en esas 5), se usa sola al ganar y vale solo ese día (vence a las 00:00).
 * Si perdés, no se gasta.
 */
@Entity
@Table(name = "beneficios")
public class Beneficio {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    /** Monto máximo de la mesa (lo que pone cada jugador) para que no se cobre comisión. */
    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal tope;

    /** Día en que se cumplió el objetivo (uno por día y por jugador). */
    @Column(name = "fecha_objetivo", nullable = false)
    private LocalDate fechaObjetivo;

    @Column(nullable = false)
    private LocalDateTime creado;

    @Column(nullable = false)
    private LocalDateTime vence;

    /** Cuándo se usó (null = todavía disponible). */
    private LocalDateTime usado;

    /** Mesa en la que se usó. */
    @Column(name = "mesa_id")
    private Long mesaId;

    protected Beneficio() {}

    public Beneficio(Usuario usuario, BigDecimal tope, LocalDate fechaObjetivo, LocalDateTime creado, LocalDateTime vence) {
        this.usuario = usuario;
        this.tope = tope;
        this.fechaObjetivo = fechaObjetivo;
        this.creado = creado;
        this.vence = vence;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Usuario getUsuario() { return usuario; }
    public BigDecimal getTope() { return tope; }
    public LocalDate getFechaObjetivo() { return fechaObjetivo; }
    public LocalDateTime getCreado() { return creado; }
    public LocalDateTime getVence() { return vence; }
    public LocalDateTime getUsado() { return usado; }
    public Long getMesaId() { return mesaId; }

    /** Lo marca como usado en una mesa. */
    public void usar(Long mesaId, LocalDateTime cuando) {
        this.mesaId = mesaId;
        this.usado = cuando;
    }
}
