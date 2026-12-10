---
title: Solución de problemas
summary: Qué comprobar cuando algo no funciona como se espera, y qué significa cada mensaje.
order: 35
---

| Problema | Causa posible |
|---|---|
| **Archivos locales (selección múltiple)** no está en el selector de archivos | El repositorio no está **Activado y visible**, o la persona no tiene `repository/multipicker:view` donde está el gestor de archivos |
| El repositorio muestra un archivo cada vez, como **Archivos locales** | El selector de archivos pertenece a un control que admite un solo archivo, como el editor de texto. El selector múltiple solo se abre desde un gestor de archivos |
| No se muestra un archivo o una carpeta | Se aplican los mismos permisos de archivos y tipos de archivo que en **Archivos locales**: la persona no puede leerlo, o el gestor de archivos no acepta su tipo. Una carpeta sin ningún archivo que pueda usar no se muestra |
| «Esta selección ya no está disponible» | El selector estuvo abierto más de una hora, la persona cerró sesión, el repositorio se desactivó o se perdió el acceso. Cierre el selector de archivos y abra de nuevo el repositorio |
| «_nombre_ no es un tipo de archivo aceptado por este campo» | Una carpeta seleccionada contiene un archivo de un tipo que el gestor de archivos no acepta. Seleccione los archivos que necesita en lugar de la carpeta |
| «Este campo admite como máximo _n_ archivos» | El gestor de archivos acepta menos archivos de los que produce la selección, contando los que ya contiene. Deje fuera algunos, o cambie el límite en los ajustes del formulario |
| Un mensaje sobre el tamaño o el espacio de almacenamiento | Un archivo es más grande de lo que acepta el gestor de archivos, o todos juntos no caben. Deje fuera los archivos grandes |
| «Puede seleccionar como máximo 500 archivos o carpetas a la vez», o un mensaje sobre 10 000 o 5000 | La selección supera los límites de una importación. [Importe en varios pasos](page:guides/large-selections) |
| «Otro archivo ya usa esta ruta de destino» | Ya hay en el destino un archivo con el mismo nombre y otro contenido, o dos archivos seleccionados irían a la misma ruta. Deje fuera uno, active **Mantener carpetas** o abra otra carpeta del gestor de archivos |
| «No hay espacio suficiente en esta ruta de destino» | La carpeta de destino es demasiado profunda para las carpetas seleccionadas. Abra una carpeta de nivel superior o desactive **Mantener carpetas** |
| Un archivo aparece con **Falta el contenido** | Su contenido no está en el almacenamiento de archivos del sitio. Se omite y el resto se importa; restaure el almacenamiento de archivos para importarlo |
| «Todos los archivos seleccionados ya están en este borrador» | Todos los archivos ya están en el gestor de archivos con el mismo contenido. No hay nada que importar |
| La importación se rechaza después de la revisión | Algo cambió entre la revisión y la importación. Abra de nuevo el repositorio y revise la selección |
| Los archivos desaparecen al salir del formulario | No se guardó el formulario. Los archivos importados se quedan en el borrador hasta que selecciona **Guardar cambios** |
