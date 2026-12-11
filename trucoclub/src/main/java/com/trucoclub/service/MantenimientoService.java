package com.trucoclub.service;

import com.trucoclub.entity.Configuracion;
import com.trucoclub.repository.ConfiguracionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Modo mantenimiento: mientras está prendido no se pueden crear mesas ni entrar a una, así las partidas
 * en juego terminan y se puede deployar sin cortar ninguna.
 *
 * Se guarda en la base (tabla configuracion) y no en memoria: cuando Render levanta el servidor nuevo,
 * arranca con el modo todavía prendido, y el servidor viejo también se entera (relee cada pocos segundos).
 */
@Service
public class MantenimientoService {

    private static final String CLAVE = "mantenimiento";
    /** Cada cuánto se relee de la base (la sala lo consulta muy seguido; así no es una consulta por pedido). */
    private static final long RELEER_MS = 3000;

    private final ConfiguracionRepository repository;
    private volatile boolean activo = false;
    private volatile long leidoEn = 0;

    public MantenimientoService(ConfiguracionRepository repository) {
        this.repository = repository;
    }

    /** ¿Está prendido? (con hasta 3 segundos de demora si lo cambió otro servidor). */
    public boolean activo() {
        long ahora = System.currentTimeMillis();
        if (ahora - leidoEn > RELEER_MS) {
            try {
                activo = repository.findById(CLAVE).map(c -> "true".equals(c.getValor())).orElse(false);
            } catch (RuntimeException e) {
                // si la base no responde, se queda con lo último que sabía
            }
            leidoEn = ahora;
        }
        return activo;
    }

    /** Lo prende o lo apaga (solo desde el panel de admin). */
    @Transactional
    public void cambiar(boolean prender) {
        Configuracion c = repository.findById(CLAVE).orElseGet(() -> new Configuracion(CLAVE, "false"));
        c.setValor(String.valueOf(prender));
        repository.save(c);
        activo = prender;
        leidoEn = System.currentTimeMillis();
        System.out.println(prender ? "🛠️ Modo mantenimiento PRENDIDO" : "✅ Modo mantenimiento apagado");
    }
}
