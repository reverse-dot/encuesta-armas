# Encuesta de armas

Página estática para GitHub Pages. Las respuestas se guardan en una hoja de Google Sheets.

## Conectar las respuestas (una sola vez)

1. Crea una hoja en <https://sheets.new>.
2. Abre **Extensiones > Apps Script**, borra lo que haya y pega el contenido de `backend/Code.gs`. Guarda.
3. **Implementar > Nueva implementación > Aplicación web**.
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario** (no "Cualquier usuario con cuenta de Google")
4. Autoriza el acceso y copia la URL que termina en `/exec`.
5. Pégala en `config.js`.

Si cambias `Code.gs` después, usa **Administrar implementaciones > Editar > Nueva versión** para conservar la URL.

## Leer los resultados

- **Resumen**: votos por variante en cada pregunta, a cuántas personas no les gustó ninguna y por qué, y qué opinan del efecto de eclipse.
- **Respuestas**: una fila por persona, con su nombre, votos, motivos, comentario y opinión del efecto.

Quien marca "Ninguna me gustó del todo" igual conserva sus votos: indican cuál le pareció mejor entre las cinco.

Cada persona ve las variantes en un orden aleatorio, con las letras de la A a la E. Por eso la "Opción A" de una persona no es la misma que la de otra, ni coincide con las carpetas de imágenes. La hoja guarda siempre el nombre real (Original, Intermedio, Avanzado...). "Orden mostrado" permite traducir un comentario como "me gustó la B".

La página recuerda en el navegador que alguien ya respondió, pero eso no impide votar desde otro dispositivo.

## Regenerar las imágenes y las animaciones

Cada opción tiene tres vistas, y cada vista tiene su imagen y su animación (`clip1` a `clip3`). Las animaciones son MP4 en bucle: se ven como un GIF, con más colores y mucho menos peso. Solo se descargan cuando alguien elige "Animación".

Requiere Python con Pillow y numpy, y ffmpeg. Parte de los cuadros filmados con `tools/web_weapons/totality/film.gd`, del repositorio del juego:

    python tools/build_media.py "cuadros/menu" "cuadros/pelea"

Las miniaturas se recortan automáticamente según lo que cambia entre variantes.

## Probar en local

    python -m http.server 8000
