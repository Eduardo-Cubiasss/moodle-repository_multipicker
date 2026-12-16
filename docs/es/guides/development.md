---
title: Desarrollo
summary: Cómo está organizado el código, y cómo recompilar los scripts y los estilos y ejecutar las pruebas de la línea de Moodle 4.0 a 5.2.
order: 39
---

Archivos locales (selección múltiple) es un plugin de repositorio. `lib.php` contiene `repository_multipicker`, que extiende el repositorio Archivos locales (`repository_local`) y conserva su listado, su búsqueda y sus permisos. En un gestor de archivos, su listado devuelve una página incrustada, `browser.php`, en lugar de una lista de archivos: esa página es el selector, y llama a los servicios web del plugin.

## Mapa del código

| Ruta | Qué contiene |
|---|---|
| `lib.php` | El repositorio: abre el selector en un gestor de archivos, funciona como Archivos locales en el resto de casos y copia un lote aprobado en el borrador (`copy_to_area`) |
| `browser.php` | La página incrustada del selector |
| `classes/external/` | Las cinco funciones del servicio web, una clase cada una, sobre la base común `api` |
| `classes/local/browser.php` | El ámbito de un selector, la comprobación de cada origen, los límites de una importación y la importación misma (`apply`) |
| `classes/local/source_listing.php`, `source_tree.php` | Una página de una carpeta, y la expansión de una selección en archivos |
| `classes/local/review_builder.php`, `destination_path.php` | Las rutas de destino, los duplicados, los conflictos y los límites del gestor de archivos |
| `classes/local/selection.php`, `preview.php` | Los tres modos de una selección (inspeccionar, revisar y aprobar) y la instantánea de corta duración de una revisión |
| `classes/local/input.php`, `scope_cache.php` | Los formatos estrictos de lo que envía el navegador, y la caché de sesión |
| `classes/output/review.php` | Un nivel de la revisión |
| `templates/browser/` | La estructura del selector, sus resultados, la revisión y los esqueletos de carga |
| `db/` | La capacidad, la caché de sesión y las funciones del servicio web |

## Scripts

El selector está escrito como módulos AMD en `amd/src`:

- `browser.js` es el punto de entrada, y `local/controller.js`, `local/actions.js` y `local/listeners.js` contienen su estado y sus eventos;
- `local/repository.js` llama a los servicios web y `local/native.js` lee las opciones del gestor de archivos al que pertenece y le entrega el lote aprobado mediante la confirmación del selector de archivos, que rellena y confirma sin mostrarla;
- `local/picker_host.js` y `local/theme.js` se ejecutan en la página del formulario, alrededor del selector de archivos de Moodle, y llevan su tamaño, su tema y sus colores al selector.

Recompile `amd/build` desde la carpeta del plugin:

```bash
cd /path/to/moodle/repository/multipicker   # public/repository/multipicker en Moodle 5.1 y 5.2
npx grunt amd
```

## Estilos

Los estilos se escriben en `styles.scss` y los parciales de `scss/`, y se compilan en `styles.css` con el Sass de una copia de Moodle:

```bash
node tools/build-styles.mjs /path/to/moodle          # escribe styles.css
node tools/build-styles.mjs /path/to/moodle --check  # falla si styles.css no está al día o no pasa el stylelint de Moodle
```

No edite `styles.css` a mano: la CI comprueba que es lo que produce el SCSS.

## Pruebas

Las pruebas de PHPUnit están en `tests/` y las de Behat en `tests/behat/`, con la etiqueta `@repository_multipicker`. La CI las ejecuta con moodle-plugin-ci, junto con las comprobaciones de código de Moodle, en los dos extremos del rango admitido y en cada versión LTS entre ellos.
