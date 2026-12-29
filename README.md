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

- **Resumen**: votos por variante en cada pregunta, y a cuántas personas no les gustó ninguna y por qué.
- **Respuestas**: una fila por persona, con su nombre, votos, motivos y comentario.

Quien marca "Ninguna me gustó del todo" igual conserva sus votos: indican cuál le pareció mejor entre las cinco.

Cada persona ve las variantes en un orden aleatorio, con las letras de la A a la E. Por eso la "Opción A" de una persona no es la misma que la de otra, ni coincide con las carpetas de imágenes. La hoja guarda siempre el nombre real (Original, Intermedio, Avanzado...). "Orden mostrado" permite traducir un comentario como "me gustó la B".

La página recuerda en el navegador que alguien ya respondió, pero eso no impide votar desde otro dispositivo.

## Regenerar las imágenes

Requiere Python con Pillow. Las miniaturas se recortan automáticamente según lo que cambia entre variantes:

    python tools/build_images.py "ruta/a/estudio_armas"

## Probar en local

    python -m http.server 8000
