# Contrapelo, web de barbería

Una sola página, sin compilación: abre `index.html` o sube la carpeta a cualquier hosting
(Netlify, Vercel, GitHub Pages…).

## Antes de publicarla, cambia los datos de ejemplo

| Qué | Dónde |
| --- | --- |
| **WhatsApp** | `index.html`, `data-whatsapp=""` en el formulario. Con prefijo y sin espacios: `34612345678`. Mientras esté vacío, la web ofrece copiar el mensaje. |
| Nombre, dirección, teléfono y correo | `index.html`: cabecera, pie, textos y bloque `application/ld+json` (lo que lee Google) |
| Precios y servicios | `index.html`: sección `#precios`, las opciones del formulario y los textos del recorrido |
| Horario | `index.html` (pie y `ld+json`) **y** `HORARIO` en `js/web.js` (cartel de «Abierto ahora» y días de cita) |
| Imagen al compartir | `og:image` necesita la dirección completa: `https://tudominio.es/img/compartir.jpg` |
| Aviso de muestra | Borra `<p class="muestra">` del pie |

## Archivos

- `js/cabeza.js`: pelo, barba y bigote en WebGL2 (con respaldo en 2D).
- `js/web.js`: une el scroll con la animación, la carta de color y la cita.
- `css/web.css`: estilos. Los colores están al principio.
- `js/vendor/`: GSAP con ScrollTrigger y Lenis. `fonts/`: Caprasimo y Hanken Grotesk.
