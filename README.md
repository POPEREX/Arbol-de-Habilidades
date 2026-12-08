# Metas (PWA)

App personal de casillas diarias para iPhone. Funciona sin servidor ni cuentas y sin conexión.
Los datos se guardan en `localStorage` del dispositivo.

- **Hoy**: toca una casilla vacía para marcarla y una llena para desmarcarla.
- **Progreso**: árbol Área → Meta → Tema, con barras y el historial semanal.
- **Metas**: crear, editar y borrar metas y áreas, y exportar o importar una copia (JSON).

Reglas: Estudio (1 casilla = 50 min, acumulada; los temas se desbloquean al marcar
el anterior como «dominado» con la barra llena). Ejercicio (1 casilla = 1 sesión,
semanal; se reinicia el lunes y guarda el historial).

Para publicar una actualización, sube la versión en `sw.js` (`metas-v1` → `metas-v2`).
