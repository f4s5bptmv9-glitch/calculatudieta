# DeporteEnRed: cómo publicarla, ganar con AdSense y que se actualice sola

Esta carpeta es la web completa. Todo lo de aquí dentro se sube tal cual.

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La portada con las noticias y los marcadores al momento |
| `sobre-nosotros.html`, `contacto.html` | Páginas que AdSense espera encontrar |
| `aviso-legal.html`, `privacidad.html`, `cookies.html` | Textos legales (obligatorios en España y para AdSense) |
| `paginas.css` | Estilo de esas páginas |
| `ads.txt` | Autoriza a Google a vender anuncios en tu web |
| `robots.txt`, `sitemap.xml` | Ayudan a Google a encontrar todas las páginas |
| `data/marcadores.json` | Los marcadores. Lo reescribe el robot cada 30 minutos |
| `scripts/actualizar.mjs` | El programa que descarga los marcadores |
| `.github/workflows/actualizar.yml` | La orden para que GitHub ejecute ese programa solo |

---

## Paso 1. Rellena tus datos (10 minutos)

Abre cada archivo con el Bloc de notas y cambia lo que está entre corchetes:

- `[TU NOMBRE]`, `[TU NOMBRE Y APELLIDOS]`, `[TU NIF]`, `[TU DIRECCIÓN]`, `[TU CIUDAD, PAÍS]`
- `[TU-EMAIL@DOMINIO.COM]`: usa un correo que leas
- `TU-DOMINIO.com`: en `index.html`, `robots.txt` y `sitemap.xml` (lo tendrás en el paso 2)

Están en `aviso-legal.html`, `privacidad.html`, `sobre-nosotros.html` y `contacto.html`.

## Paso 2. Compra un dominio (unos 10 € al año)

AdSense **no acepta** webs en direcciones gratuitas tipo `usuario.github.io`. Necesitas un dominio propio, por ejemplo `deporteenred.com` o `deporteenred.es`.

Se compra en cualquier registrador: Namecheap, Porkbun, Cloudflare, IONOS, DonDominio…

## Paso 3. Sube la web a GitHub (gratis)

GitHub guardará la web, la publicará y ejecutará el robot de los marcadores.

1. Crea una cuenta en github.com.
2. Pulsa **New repository**. Nombre: `deporteenred`. Marca **Public**. Pulsa **Create repository**.
3. En la página del repositorio pulsa **uploading an existing file**.
4. Abre esta carpeta `deporteenred` en el Explorador de Windows, selecciona **todo su contenido** (no la carpeta en sí) y arrástralo a la página. Pulsa **Commit changes**.
5. Comprueba que se ha subido la carpeta `.github`. Si no aparece:
   - pulsa **Add file → Create new file**;
   - escribe como nombre `.github/workflows/actualizar.yml`;
   - pega dentro el contenido de ese archivo y guarda.

## Paso 4. Activa la publicación y el robot

1. En el repositorio, ve a **Settings → Pages**. En **Source** elige **GitHub Actions**.
2. Ve a **Settings → Actions → General**. En **Workflow permissions** marca **Read and write permissions** y guarda.
3. Ve a la pestaña **Actions**. Si te pide activarlas, acéptalo. Abre **Actualizar marcadores y publicar la web** y pulsa **Run workflow**.
4. A los dos minutos debería salir un círculo verde. Tu web ya está en `https://TU-USUARIO.github.io/deporteenred/`.

Desde ese momento **los marcadores se actualizan solos cada 30 minutos**. GitHub a veces retrasa unos minutos las tareas programadas; es normal.

## Paso 5. Conecta tu dominio

1. En **Settings → Pages → Custom domain** escribe `www.tudominio.com` y guarda.
2. En el panel de tu registrador, crea estos registros DNS:

   | Tipo | Nombre | Valor |
   |---|---|---|
   | CNAME | www | `TU-USUARIO.github.io` |
   | A | @ | 185.199.108.153 |
   | A | @ | 185.199.109.153 |
   | A | @ | 185.199.110.153 |
   | A | @ | 185.199.111.153 |

3. Espera (de minutos a 24 horas). Cuando GitHub lo detecte, marca **Enforce HTTPS**.

## Paso 6. Da de alta la web en Google

1. Entra en search.google.com/search-console y añade tu dominio.
2. Verifícalo con el registro DNS que te indique.
3. En **Sitemaps**, envía `sitemap.xml`.

## Paso 7. Solicita Google AdSense

1. Entra en adsense.google.com, regístrate y añade tu dominio.
2. AdSense te dará un código `<script ...>`. Abre `index.html`, busca el comentario **GOOGLE ADSENSE** dentro de `<head>` y pega el código debajo. Pégalo también en el `<head>` de las otras páginas `.html`.
3. Abre `ads.txt` y cambia `pub-0000000000000000` por tu número de editor (aparece en AdSense como `pub-...`).
4. **Aviso de cookies (obligatorio en Europa):** en AdSense ve a **Privacidad y mensajes → Normativas europeas** y crea el mensaje de consentimiento. Google lo mostrará solo en tu web; no tienes que programar nada.
5. Sube los archivos cambiados a GitHub: **Add file → Upload files**, arrástralos y **Commit changes**. La web se vuelve a publicar sola.
6. Pulsa **Solicitar revisión**. Google tarda de unos días a varias semanas.

Cuando te aprueben, crea bloques de anuncios en **Anuncios → Por bloque de anuncios** y pega cada `<ins class="adsbygoogle">…</ins>` dentro de los huecos `ad-slot` de `index.html` (hay tres, marcados como Anuncio 1, 2 y 3). Mientras estén vacíos no se ven.

### Lo que más ayuda a que te aprueben

- **Contenido propio y frecuente.** Una sola página suele ser rechazada por «contenido escaso». Publica noticias nuevas cada semana, escritas con tus palabras.
- **No copies noticias de otros medios.** AdSense rechaza el contenido copiado y puede suponer un problema de derechos de autor. Resume con tus palabras y enlaza la fuente.
- Ten las páginas legales completas, con tus datos reales.
- Espera a tener algo de tráfico y la web indexada en Search Console antes de solicitarlo.

---

## Qué se actualiza solo y qué no

| Sección | ¿Se actualiza sola? |
|---|---|
| Marcadores al momento (NFL, NBA, Champions, LaLiga) | **Sí**, cada 30 minutos |
| Cuentas atrás y estados «Próximo / En curso / Terminado» | **Sí**, con el reloj de quien visita |
| Noticias, resúmenes, tabla NFL, F1, tenis, Mundial | **No**: hay que escribirlas |

Las noticias no se actualizan solas a propósito: si un robot copiara titulares de otros medios, AdSense lo rechazaría. Para mantenerlas al día tienes dos opciones:

1. **Pídemelo a mí.** Abre una conversación y di «actualiza las noticias de DeporteEnRed». Busco lo nuevo, edito `index.html` y tú solo lo subes a GitHub.
2. **Escríbelas tú.** Cambia los textos directamente en `index.html` y súbelo.

## Si algo falla

- **Los marcadores dicen «No se pudieron cargar»:** ve a **Actions** y mira si la última ejecución tiene una cruz roja. Ábrela para ver el error.
- **El robot ha dejado de ejecutarse:** GitHub pausa las tareas programadas si el repositorio pasa 60 días sin cambios. Entra en **Actions** y vuelve a activarlo.
- **Los marcadores vienen de ESPN**, de su marcador público. No es una API oficial y podría cambiar sin aviso. Si la web crece y quieres más seguridad, pásate a un proveedor de pago con licencia (API-Football, SportsDataIO). Solo habría que cambiar `scripts/actualizar.mjs`.

## Probarlo en tu ordenador (opcional)

Con Node.js instalado, abre PowerShell en esta carpeta:

```powershell
node scripts/actualizar.mjs
```

```powershell
npx serve .
```

Abre la dirección que te indique. Si abres `index.html` con doble clic, los marcadores no cargan: el navegador bloquea esa lectura fuera de un servidor.
