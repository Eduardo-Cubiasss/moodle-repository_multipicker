---
title: Aspecto y temas
summary: Cómo toma el selector sus colores del tema y sigue los modos de color de Moodle 5.3, y el diseño que sigue.
order: 42
---

El selector sigue el [sistema de diseño de Didactika](https://moodle-design.didactika.org/) en Moodle 5.3, con su Bootstrap 5.

## Colores

El selector nunca fija un color propio. Cada color sale de las variables de Bootstrap del tema activo, así que un tema le cambia el estilo sin tocar el plugin. Su fondo coincide con el del selector de archivos que lo rodea, y sigue los colores de la página del formulario, también cuando cambian con el selector de archivos abierto.

## Modos de color

Los modos de color de Boost en Moodle 5.3 son experimentales y se activan en los ajustes del tema. Cuando lo están, el selector sigue el modo de la página: **Claro**, **Oscuro** o **Sistema**, también cuando cambia con el selector de archivos abierto, revisión incluida. El plugin no activa los modos de color ni guarda un modo propio.

## Cómo se ve

- **Dos pasos**, cada uno con un título que nombra su decisión: **Elegir archivos y carpetas** y **Revisar la importación**. El único botón relleno de cada paso dice lo que hace y a cuántos archivos afecta.
- **La revisión** se desplaza como una sola sección bajo su título, con la barra de **Seleccionar todos los archivos** fija arriba y el pie con **Importar** siempre a la vista. Cada fila tiene el mismo margen a ambos lados: su casilla, lo que pasa a ser, el botón de su método y, al final de una carpeta, el chevrón que la abre. En un teléfono, el número de archivos y el botón del método pasan a una línea bajo el nombre, con el botón a la altura de un control táctil, e **Importar** sigue a **Volver a la selección** al principio del pie.
- **Estados con la forma del contenido:** marcadores mientras carga una carpeta, una vista atenuada mientras se recarga y un pequeño indicador de carga en el recuento de una selección que tarda en contarse, mientras el selector sigue en uso, y en **Importar** mientras se importa.
- **Estados vacíos** para una carpeta vacía, una búsqueda sin resultados y una selección que ya no está disponible, y errores que ocupan el lugar del contenido y ofrecen **Intentar de nuevo**.
- **Tipos y estados** se indican con texto o con un nombre accesible además del color, y cada control puede usarse con el teclado.
