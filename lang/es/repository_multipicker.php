<?php
// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * Spanish strings.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$string['back'] = 'Volver a la selección';
$string['cachedef_selections'] = 'Selecciones del selector, instantáneas de la revisión y aprobaciones de la sesión actual';
$string['cards'] = 'Tarjetas';
$string['choosetitle'] = 'Elegir archivos y carpetas';
$string['clear'] = 'Limpiar selección';
$string['clearsearch'] = 'Limpiar búsqueda';
$string['configplugin'] = 'Configuración de Archivos locales (selección múltiple)';
$string['conflict'] = 'Otro archivo ya usa esta ruta de destino. Quítelo de la selección o elija otro destino.';
$string['copy'] = 'Hacer una copia de cada archivo';
$string['copymode'] = 'Método de importación';
$string['copymode_help'] = 'Las copias son archivos independientes. Los enlaces mantienen una referencia al archivo original y pueden seguir sus cambios. Los enlaces solo están disponibles cuando el campo los admite.';
$string['copyshort'] = 'Copia';
$string['countingfiles'] = 'Contando los archivos seleccionados…';
$string['destination'] = 'Destino';
$string['emptyfolder'] = 'Esta carpeta no tiene archivos que pueda usar';
$string['emptyfolderhelp'] = 'Abra otra carpeta o vuelva a la carpeta superior.';
$string['file'] = 'Archivo';
$string['filecount'] = '{$a} archivos';
$string['filecountnone'] = 'Sin archivos';
$string['filecountone'] = '1 archivo';
$string['filestoimport'] = 'Archivos para importar: {$a}';
$string['folder'] = 'Carpeta';
$string['folderfiles'] = 'Archivos en esta carpeta: {$a}';
$string['folderselection'] = 'Archivos seleccionados en esta carpeta: {$a}';
$string['import'] = 'Importar archivos';
$string['importcount'] = 'Importar {$a} archivos';
$string['imported'] = 'Ya está en el gestor de archivos';
$string['importone'] = 'Importar 1 archivo';
$string['itemsshown'] = 'Archivos y carpetas mostrados: {$a}';
$string['limitarea'] = 'La selección superaría el espacio de almacenamiento de este campo ({$a}), contando los archivos ya añadidos.';
$string['limitfiles'] = 'La selección produce más de {$a} archivos. Impórtela en varios pasos.';
$string['limitfilesize'] = '{$a->name} ({$a->size}) supera el tamaño máximo de archivo de este campo ({$a->max}).';
$string['limitmaxfiles'] = 'Este campo admite como máximo {$a} archivos, contando los archivos ya añadidos.';
$string['limitnodes'] = 'Las carpetas seleccionadas contienen más de {$a} archivos, carpetas y áreas de archivos por revisar. Seleccione menos carpetas e importe en varios pasos.';
$string['limitroots'] = 'Puede seleccionar como máximo {$a} archivos o carpetas a la vez. Seleccione menos elementos e importe en varios pasos.';
$string['limittype'] = '{$a} no es un tipo de archivo aceptado por este campo.';
$string['list'] = 'Lista';
$string['location'] = 'Ubicación';
$string['missing'] = 'Falta el contenido';
$string['missingcontent'] = 'El contenido de este archivo no está en el almacenamiento de archivos del servidor. No se importará.';
$string['missingcount'] = '{$a} sin contenido';
$string['missingfolder'] = '{$a} archivos de esta carpeta no tienen su contenido en el servidor y no se importarán.';
$string['missingsummary'] = '{$a->missing} de los {$a->total} archivos seleccionados no se pueden importar porque su contenido no está en el almacenamiento de archivos del servidor. Están marcados abajo y se omitirán; el resto de archivos se importará.';
$string['multipicker:view'] = 'Seleccionar varios elementos de Archivos locales a la vez';
$string['nextpage'] = 'Siguiente página';
$string['nosearchresults'] = 'Ningún archivo ni carpeta coincide con su búsqueda';
$string['nosearchresultshelp'] = 'Revise la ortografía o busque una parte del nombre. Su selección se mantiene.';
$string['nothing'] = 'Todos los archivos seleccionados ya están en este borrador.';
$string['nothingimportable'] = 'No se puede importar ninguno de los archivos seleccionados porque su contenido no está en el almacenamiento de archivos del servidor.';
$string['open'] = 'Abrir carpeta';
$string['pages'] = 'Páginas';
$string['pathlimit'] = 'No hay espacio suficiente en esta ruta de destino. Elija una carpeta de nivel superior o desactive Mantener carpetas.';
$string['pluginname'] = 'Archivos locales (selección múltiple)';
$string['preservefolders'] = 'Mantener carpetas';
$string['preservefolders_help'] = 'Los nombres de carpeta largos usan un sufijo corto y estable para que las rutas de destino no superen los límites de almacenamiento de Moodle. Los nombres de archivo se conservan. Mantiene las carpetas seleccionadas y sus subcarpetas dentro del destino actual. Desactívelo para colocar todos los archivos resultantes directamente en el destino; los nombres en conflicto deben resolverse antes de importar.';
$string['previouspage'] = 'Página anterior';
$string['privacy:metadata'] = 'Archivos locales (selección múltiple) no almacena datos personales de forma permanente. Las selecciones y aprobaciones caducan con la sesión del usuario; los archivos copiados usan el área de borradores de Moodle.';
$string['range'] = '{$a->from}–{$a->to} de {$a->total}';
$string['reference'] = 'Crear un enlace a cada archivo';
$string['referenceshort'] = 'Enlace';
$string['reopen'] = 'Si vuelve a ocurrir, cierre el selector de archivos y abra de nuevo Archivos locales (selección múltiple).';
$string['review'] = 'Revisar archivos';
$string['reviewcount'] = 'Revisar {$a} archivos';
$string['reviewhelp'] = 'Se importarán todos los archivos marcados. Desmarque los archivos o carpetas que quiera dejar fuera.';
$string['reviewone'] = 'Revisar 1 archivo';
$string['reviewtitle'] = 'Revisar la importación';
$string['search'] = 'Buscar en Archivos locales';
$string['search_help'] = 'Busca entre los archivos disponibles en el explorador de Archivos locales de Moodle. Cambiar o borrar la búsqueda mantiene su selección actual.';
$string['selectall'] = 'Seleccionar todos los archivos';
$string['selectedcount'] = 'Seleccionados: {$a}';
$string['selectingall'] = 'Seleccionando…';
$string['showingrange'] = 'Mostrando {$a->from}–{$a->to} de {$a->total}';
$string['showmore'] = 'Mostrar más';
$string['tree'] = 'Árbol';
$string['tryagain'] = 'Intentar de nuevo';
$string['unavailable'] = 'Esta selección no está disponible o ha caducado. Abra de nuevo el repositorio.';
$string['unavailabletitle'] = 'Esta selección ya no está disponible';
