# Árbol de Habilidades (PWA)

App personal de casillas diarias para iPhone. Funciona sin servidor ni cuentas y sin conexión.
Los datos se guardan en `localStorage` del dispositivo.

- **Hoy**: toca una casilla vacía para marcarla y una llena para desmarcarla. Solo aparecen las metas desbloqueadas.
- **Progreso**: árbol de habilidades con tres pilares:
  - 🧠 **Conocimiento**: Aprendizaje (con la rama Universidad) y Lectura.
  - 💪 **Cuerpo**: Ejercicio (Correr y Gimnasio) y Alimentación.
  - 🫂 **Social**: Familia, Amigos y Novia.

  Cada pilar se divide en áreas, las áreas en ramas (por ejemplo Universidad, Cursos, Filosofía o Autoayuda)
  y las ramas en metas. Para crear una rama, toca el área en el árbol y pulsa «+ Nueva rama».
  Una meta puede requerir otra: Cálculo 3 se desbloquea al dominar Cálculo 2.
  Toca un nodo para ver su detalle.
- **Estadísticas**: vista semanal o mensual (con flechas para ver periodos anteriores):
  - Resumen: casillas del periodo, días activos, racha de días seguidos y % de metas semanales cumplidas.
  - Seguidor de hábitos: una fila por meta y una columna por día; toca una casilla para marcar o desmarcar ese día.
  - Gráficos: casillas por día y pilar (con vista de tabla), total por pilar y tendencia de las últimas 8 semanas.
- **Metas**: crear, editar y borrar metas y áreas, elegir el tema (Automático, Claro u Oscuro)
  y exportar o importar una copia (JSON). Temas: Automático, Claro, Oscuro y Hueso (neutro cálido).

## Paleta
Fuera del árbol se usa la paleta **Jade Pebble Morning**: `#7B9669`, `#E6E6E6`, `#6C8480`, `#BAC8B1` y `#404E3B`.
Para los gráficos, cada pilar usa un tono más vivo de la misma familia (azul pizarra, verde salvia y malva piedra),
validado para daltonismo y contraste. El árbol de Progreso conserva su paleta de bosque (Arashiyama).

Para publicar una actualización, sube la versión en `sw.js` (`metas-v8` → `metas-v9`).
