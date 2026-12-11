package com.trucoclub.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/**
 * Ajustes del sitio que se cambian desde el panel de admin sin reiniciar el servidor
 * (por ahora solo "mantenimiento"). Se guardan en la base para que los vea cualquier servidor que arranque.
 */
@Entity
@Table(name = "configuracion")
public class Configuracion {

    @Id
    @Column(length = 50)
    private String clave;

    @Column(nullable = false, length = 200)
    private String valor;

    @Column(nullable = false)
    private LocalDateTime actualizado = LocalDateTime.now();

    protected Configuracion() {
    }

    public Configuracion(String clave, String valor) {
        this.clave = clave;
        this.valor = valor;
    }

    public String getClave() { return clave; }
    public String getValor() { return valor; }
    public void setValor(String valor) {
        this.valor = valor;
        this.actualizado = LocalDateTime.now();
    }
    public LocalDateTime getActualizado() { return actualizado; }
}
