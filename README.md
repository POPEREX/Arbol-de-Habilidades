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
- **Metas**: crear, editar y borrar metas y áreas, y exportar o importar una copia (JSON).

## Reglas
- **Aprendizaje**: 1 casilla = 1 bloque de 50 min, acumulada. Los temas se desbloquean en orden al marcar el anterior como «dominado» con la barra llena.
- **Lectura**: 1 casilla = 1 capítulo, acumulada.
- **Ejercicio**: 1 casilla = 1 sesión, semanal. Se reinicia el lunes y guarda el historial.
- Una meta acumulada se completa cuando la marcas como dominada (si tiene temas, cuando todos están dominados).
  Entonces se desbloquean las metas que la requieren.

Para publicar una actualización, sube la versión en `sw.js` (`metas-v4` → `metas-v5`).
