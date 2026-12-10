package com.trucoclub.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Lo que muestra la pantalla de inicio y "Mi cuenta": nombre, foto, saldo, rol, DNI (el propio; null si falta
 * cargarlo), fecha de nacimiento (null si falta) y desde cuándo juega.
 */
public record PerfilUsuario(String username, String fotoUrl, BigDecimal saldo, Integer partidasGanadas, String rol,
                            String dni, boolean faltaNacimiento, LocalDate fechaNacimiento, LocalDate miembroDesde) {
}
