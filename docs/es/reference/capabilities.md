---
title: Capacidades
summary: La capacidad del repositorio, quién la tiene por defecto y dónde se comprueba.
order: 40
---

| Capacidad | Roles por defecto | Permite al usuario |
|---|---|---|
| `repository/multipicker:view` | Profesor con permiso de edición, Gestor | Abrir Archivos locales (selección múltiple) en el selector de archivos e importar con él (**Seleccionar varios elementos de Archivos locales a la vez**) |

La capacidad se comprueba donde está el gestor de archivos: en la actividad, en el curso o en el contexto de usuario del formulario. Para cambiar quién puede usar el repositorio en un curso o en una actividad, modifique allí la capacidad para un rol, en **Permisos**.

La capacidad no da acceso a ningún archivo. Qué archivos y carpetas puede seleccionar cada persona lo deciden los mismos permisos de archivos que en **Archivos locales**: los que cada curso, actividad y área de archivos de Moodle aplica a sus propios archivos.

> [!NOTE]
> Como todo repositorio, Archivos locales (selección múltiple) también debe estar **Activado y visible** en **Administración del sitio > Extensiones > Repositorios > Gestionar repositorios**. Si no lo está, nadie lo ve, tenga las capacidades que tenga.
