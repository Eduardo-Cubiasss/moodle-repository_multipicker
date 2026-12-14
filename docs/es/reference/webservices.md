---
title: Funciones del servicio web
summary: Las cinco funciones a las que llama el selector, qué hace cada una y por qué no son una API de integración.
order: 43
---

El selector habla con Moodle mediante cinco funciones del servicio web. Son funciones AJAX del navegador, no un servicio externo: el plugin no define ningún servicio ni emite tokens.

Cada llamada lleva un **ámbito**, una clave aleatoria que el repositorio crea cuando una persona lo abre desde un gestor de archivos. El ámbito se guarda en la sesión de esa persona y vincula la llamada a ella, al contexto del formulario, al repositorio y al borrador del gestor de archivos. Cada función lo comprueba de nuevo, junto con `repository/multipicker:view`, antes de hacer nada. Una llamada desde otra sesión, o cuando el ámbito ha caducado pasada una hora, falla con «Esta selección no está disponible o ha caducado».

## Funciones

| Función | Tipo | Qué hace |
|---|---|---|
| `repository_multipicker_get_listing` | lectura | Una página de una carpeta, o de una búsqueda, de Archivos locales: los archivos y carpetas, la ruta y el paginador |
| `repository_multipicker_count_files` | lectura | Los archivos que contienen las carpetas de una página que muestran su número: las actividades y las carpetas dentro de ellas, como máximo 30. Se detiene a las 2000 consultas al explorador de archivos, 500 para una carpeta, y deja fuera las carpetas que las superan |
| `repository_multipicker_select_all` | lectura | Todos los archivos y carpetas de una carpeta, o de todas las páginas de una búsqueda, para **Seleccionar todos los archivos**; como máximo 500 |
| `repository_multipicker_prepare_selection` | escritura | Calcula una selección en uno de tres modos: `inspect` cuenta sus archivos, `review` devuelve el primer nivel de la revisión y `approve` la comprueba una vez más y devuelve la entrada única que importa el selector de archivos de Moodle |
| `repository_multipicker_get_review_level` | lectura | Una página, de 30 filas, de una carpeta de la revisión, con el método de importación de cada archivo |

Las cinco requieren `repository/multipicker:view` en el contexto del formulario.

El selector guarda cada página de `get_listing` que recibe mientras está abierto, de modo que volver a una carpeta, cambiar de vista o abrir el árbol sobre una carpeta no pide nada de nuevo. En la revisión, desmarcar filas y elegir el método de importación tampoco piden nada: cada fila lleva los archivos y enlaces que contiene, así que el selector cuenta lo que se importará. Llegan al servidor al salir de la revisión, al importar o cuando se rehace por **Mantener carpetas**.

## Qué se envía

- **Los orígenes** son las rutas de archivo codificadas de Archivos locales, las mismas que usa el selector de archivos de Moodle. El plugin solo acepta ese formato y resuelve cada origen mediante el explorador de archivos de Moodle, así que se rechaza un origen que la persona no puede leer.
- **La selección** que recibe `prepare_selection` contiene los orígenes seleccionados, los orígenes que se dejaron fuera de las carpetas seleccionadas, la carpeta de destino, **Mantener carpetas**, el método de importación de la selección (`copy` o `reference`), los orígenes que toman el otro método y el número máximo de archivos del gestor de archivos. Con ella, `prepare_selection` puede recibir las reglas de la revisión: las filas desmarcadas y las filas a las que se dio un método. Las convierte en orígenes dejados fuera y orígenes con el otro método, y devuelve ambos. Cuando la revisión se rehace por **Mantener carpetas**, lee las reglas en la revisión de la que vienen y, en lugar de dejar fuera las filas desmarcadas, las devuelve como filas de la nueva revisión.
- **La aprobación** se guarda en la sesión como una huella de cada archivo que creará la importación. Cuando el selector de archivos la importa, la selección se calcula de nuevo y debe dar la misma huella; si no, no se escribe nada.

Las funciones devuelven lo que dibuja el selector y pueden cambiar con él. Se documentan aquí para revisar el plugin y entender sus comprobaciones, no para que las llame otro software.
