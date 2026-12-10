---
title: Privacidad, tareas y copias de seguridad
summary: Qué guarda el plugin, durante cuánto tiempo y qué deja a Moodle.
order: 44
---

## Privacidad

Archivos locales (selección múltiple) no guarda datos personales propios. Implementa la API de privacidad como un plugin sin nada que exportar ni borrar.

- **Las selecciones y las aprobaciones** se guardan en la caché de sesión de la persona que abrió el selector, y caducan pasada una hora o al terminar la sesión. Contienen los orígenes y las opciones seleccionados, nunca el contenido de los archivos.
- **Los archivos importados** van al área de borradores de la persona, como cualquier archivo que se añade en un formulario, y después al área de archivos del formulario cuando se guarda. Desde entonces pertenecen a esa área de archivos, y los cubre la propia API de privacidad de Moodle.
- **El autor y la licencia** de cada archivo importado son los del archivo original.

## Tareas programadas

Ninguna. Las selecciones caducadas salen de la caché por sí solas.

## Copias de seguridad

El plugin no tiene datos que copiar. Los archivos que importó son archivos normales de la actividad o del curso, y se copian y se restauran con ellos, enlaces incluidos, como Moodle hace con cualquier enlace.
