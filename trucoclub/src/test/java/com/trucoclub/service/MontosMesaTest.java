package com.trucoclub.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

/** Montos permitidos y cálculo del premio. */
class MontosMesaTest {

    @Test
    @DisplayName("Premio = monto x 2 menos el 5%")
    void premio() {
        assertEquals(0, new BigDecimal("9500").compareTo(MontosMesa.premio(new BigDecimal("5000"))));
        assertEquals(0, new BigDecimal("950").compareTo(MontosMesa.premio(new BigDecimal("500"))));
        assertEquals(0, new BigDecimal("665000").compareTo(MontosMesa.premio(new BigDecimal("350000"))));
    }

    @Test
    @DisplayName("Montos válidos según los escalones")
    void montosValidos() {
        assertTrue(MontosMesa.valido(new BigDecimal("500")));
        assertTrue(MontosMesa.valido(new BigDecimal("2750")));
        assertTrue(MontosMesa.valido(new BigDecimal("3500")));
        assertTrue(MontosMesa.valido(new BigDecimal("102000")));
        assertTrue(MontosMesa.valido(new BigDecimal("350000")));
        assertTrue(MontosMesa.valido(new BigDecimal("0")));        // gratis
        assertTrue(MontosMesa.esGratis(new BigDecimal("0.00")));
        assertFalse(MontosMesa.esGratis(new BigDecimal("500")));
    }

    @Test
    @DisplayName("Montos fuera de los escalones, con decimales o fuera de rango no valen")
    void montosInvalidos() {
        assertFalse(MontosMesa.valido(new BigDecimal("250")));
        assertFalse(MontosMesa.valido(new BigDecimal("3250")));    // pasado 3.000 va de 500 en 500
        assertFalse(MontosMesa.valido(new BigDecimal("101000")));  // pasado 100.000 va de 2.000 en 2.000
        assertFalse(MontosMesa.valido(new BigDecimal("355000")));
        assertFalse(MontosMesa.valido(new BigDecimal("1000.50")));
        assertFalse(MontosMesa.valido(new BigDecimal("-500")));
        assertFalse(MontosMesa.valido(null));
    }
}
