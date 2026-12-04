# Guía de Ingreso de Detenido — PWA Móvil (BICRIM San Javier)

Aplicación Web Progresiva (PWA) diseñada para celulares que digitaliza la **Guía de Ingreso de Detenido** de la **Policía de Investigaciones de Chile — Brigada de Investigación Criminal San Javier**.

## Características principales

- **Encabezado desplegable (`DETENIDO` / `ARRESTADO`)**: en `GUÍA DE INGRESO DE [DETENIDO / ARRESTADO]` puedes elegir entre ambas opciones y se actualiza automáticamente en el formulario, historial y documento PDF.
- **Todo en MAYÚSCULAS y fuente Arial**: todos los campos se transforman en tiempo real a mayúsculas (respetando tildes y `Ñ`), con fuente **Arial** en toda la app y documento, y **sin líneas de llenado** en los campos.
- **Envío en formato PDF por WhatsApp (100% offline)**:
  - Genera un archivo `.pdf` oficial real (incluyendo la firma táctil) directamente desde el celular sin depender de internet ni servidores externos.
  - Abre el menú compartir nativo para enviarlo por WhatsApp en un toque (o descargarlo en PC).
- **Historial de guías guardadas**: guarda automáticamente cada guía enviada (o manualmente con el botón Guardar), con buscador por nombre/CI/INFOPOL/RUC, carga para editar, envío directo del PDF y eliminación.
- **Firma táctil en pantalla** para la *Firma Aprehensor*.
- **Autoguardado local** y funcionamiento **100% offline (PWA)**.

## Cómo subirla gratis para instalarla en el celular (HTTPS)

Para que Android y iPhone permitan instalar una PWA en la pantalla de inicio, debe abrirse desde una dirección **HTTPS** (por ejemplo):

### Opción 1: Netlify Drop (la más rápida, 30 segundos)
1. Ingresa a [https://app.netlify.com/drop](https://app.netlify.com/drop).
2. Arrastra la carpeta completa `guia-ingreso-detenido-pwa`.
3. Recibirás un enlace `https://...netlify.app` listo para abrir desde cualquier celular.

### Opción 2: GitHub Pages
1. Sube todos los archivos de esta carpeta a un repositorio en GitHub.
2. En **Settings → Pages**, selecciona la rama principal (`main`) y la carpeta raíz (`/`).
3. Abre el enlace `https://<usuario>.github.io/<repositorio>/` en tu celular.

## Cómo instalarla en el celular

- **Android (Chrome / Edge)**: abre el enlace y toca el botón **Instalar** en la esquina superior derecha (o el menú `⋮` → *Instalar aplicación* / *Agregar a la pantalla principal*).
- **iPhone (Safari)**: abre el enlace, toca el botón **Compartir** (cuadrado con flecha hacia arriba) y selecciona **Agregar a inicio**.
