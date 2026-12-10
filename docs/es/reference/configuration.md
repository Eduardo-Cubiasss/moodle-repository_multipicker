---
title: Configuración
summary: Qué hay que configurar, cómo cambiar el nombre del repositorio, los idiomas que incluye y su caché de sesión.
order: 41
---

## Sin página de ajustes

El repositorio no tiene ajustes propios. En cuanto está **Activado y visible** en **Administración del sitio > Extensiones > Repositorios > Gestionar repositorios**, está listo. Quién puede usarlo lo decide [su capacidad](page:reference/capabilities), y cuánto puede contener cada importación, el gestor de archivos al que va.

## El nombre

El nombre del repositorio, **Archivos locales (selección múltiple)**, viene de los textos de idioma. Para mostrar otro nombre, personalice el texto `pluginname` de `repository_multipicker` en **Administración del sitio > Idioma > Personalización del idioma**.

## Idiomas

El plugin incluye sus textos en inglés, español (`es`), francés (`fr`), portugués (`pt`) e italiano (`it`). Cada traducción usa los términos del paquete de idioma de Moodle de ese idioma, así que el nombre sigue al que ese paquete da a **Archivos locales**: en inglés, por ejemplo, el repositorio es **Server files multipicker**.

Moodle muestra una traducción cuando está instalado el paquete de idioma de ese idioma. Si un paquete de idioma instalado también traduce el plugin, sus textos tienen prioridad.

## Caché de sesión

El selector guarda su estado en una caché de sesión, **Selecciones del selector, instantáneas de la revisión y aprobaciones de la sesión actual** (`repository_multipicker/selections`). Las entradas duran una hora. Usa el almacén de sesión por defecto; para darle uno propio, asígnelo en **Administración del sitio > Extensiones > Caché > Configuración**.
