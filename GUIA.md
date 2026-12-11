# CalculaTuDieta: qué hay en esta carpeta y qué falta

Calculadora de nutrientes y dieta. Antes esta carpeta era DeporteEnRed; aquella versión sigue en el historial de GitHub.

**Archivos:**
- `index.html`: la calculadora entera (alimentos, cálculos y consejos).
- `sobre-nosotros.html` y `contacto.html`: páginas que AdSense espera encontrar.
- `aviso-legal.html`, `privacidad.html` y `cookies.html`: textos legales.
- `paginas.css`: estilo de esas páginas.
- `ads.txt`, `robots.txt` y `sitemap.xml`: para Google y AdSense.
- `.github/workflows/publicar.yml`: cada vez que se sube un cambio, GitHub publica la web sola en unos 2 minutos.

**Dirección actual:** https://f4s5bptmv9-glitch.github.io/calculatudieta/

## Lo que falta (lo haces tú)

1. **Datos personales:** rellenar lo que está entre corchetes (`[TU NOMBRE]`, `[TU NIF]`, `[TU DIRECCIÓN]`, `[TU-EMAIL@DOMINIO.COM]`, `[TU CIUDAD, PAÍS]`) en las páginas legales.
2. **Dominio:** comprarlo (por ejemplo calculatudieta.com o .es), conectarlo en Settings → Pages → Custom domain y cambiar `TU-DOMINIO.com` en `robots.txt` y `sitemap.xml`.
3. **AdSense:** solicitarlo con el dominio propio. Cuando lo aprueben:
   - pegar su código en `index.html`, donde está el comentario «AdSense»;
   - poner tu `pub-…` en `ads.txt`.
4. **IA en la web pública:**
   - Hace falta una clave de API de pago y un pequeño servidor intermedio (por ejemplo Cloudflare Workers).
   - Sin eso, la calculadora funciona completa y el botón de consejos con IA se oculta solo.
