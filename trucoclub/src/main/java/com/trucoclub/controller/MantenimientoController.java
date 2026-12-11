package com.trucoclub.controller;

import com.trucoclub.service.MantenimientoService;
import com.trucoclub.service.TrucoService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Modo mantenimiento, para el panel de admin (pasa por AuthInterceptor y AdminInterceptor como todo /api/admin).
 *
 *  GET  /api/admin/mantenimiento               -> {activo, enJuego, esperando}
 *  POST /api/admin/mantenimiento  {activo}     -> lo prende o lo apaga. Al prenderlo se cancelan las mesas
 *                                                 que esperan rival (se devuelve la apuesta); las que se están
 *                                                 jugando siguen hasta terminar.
 */
@RestController
@RequestMapping("/api/admin/mantenimiento")
public class MantenimientoController {

    public record Estado(boolean activo, int enJuego, int esperando) {
    }

    private final MantenimientoService mantenimiento;
    private final TrucoService trucoService;

    public MantenimientoController(MantenimientoService mantenimiento, TrucoService trucoService) {
        this.mantenimiento = mantenimiento;
        this.trucoService = trucoService;
    }

    @GetMapping
    public Estado estado() {
        TrucoService.Conteo c = trucoService.contarMesas();
        return new Estado(mantenimiento.activo(), c.enJuego(), c.esperando());
    }

    @PostMapping
    public Estado cambiar(@RequestBody Map<String, Boolean> cuerpo) {
        boolean prender = cuerpo != null && Boolean.TRUE.equals(cuerpo.get("activo"));
        mantenimiento.cambiar(prender);
        if (prender) trucoService.cancelarMesasEsperando();
        return estado();
    }
}
