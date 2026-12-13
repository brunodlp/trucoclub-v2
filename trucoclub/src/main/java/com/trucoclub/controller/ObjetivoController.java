package com.trucoclub.controller;

import com.trucoclub.seguridad.AuthInterceptor;
import com.trucoclub.service.ObjetivoService;
import org.springframework.web.bind.annotation.*;

/**
 * Objetivo diario del jugador (pasa por AuthInterceptor, como todo /api/usuarios).
 *
 *  GET /api/usuarios/objetivo -> {jugadasHoy, meta, montosHoy, topeEnCurso, cumplidoHoy, beneficios, reinicio}
 */
@RestController
@RequestMapping("/api/usuarios/objetivo")
public class ObjetivoController {

    private final ObjetivoService objetivos;

    public ObjetivoController(ObjetivoService objetivos) {
        this.objetivos = objetivos;
    }

    @GetMapping
    public ObjetivoService.Estado estado(@RequestAttribute(AuthInterceptor.ATRIBUTO_USUARIO) String usuario) {
        return objetivos.estado(usuario);
    }
}
