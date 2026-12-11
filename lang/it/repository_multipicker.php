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
 * Italian strings.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$string['back'] = 'Torna alla selezione';
$string['cachedef_selections'] = 'Selezioni, istantanee della revisione e approvazioni della sessione corrente';
$string['cards'] = 'Schede';
$string['choosetitle'] = 'Scegli file e cartelle';
$string['clear'] = 'Annulla selezione';
$string['clearsearch'] = 'Cancella ricerca';
$string['configplugin'] = 'Configurazione di File del server (selezione multipla)';
$string['conflict'] = 'Un altro file usa già questo percorso di destinazione. Rimuovilo dalla selezione o scegli un’altra destinazione.';
$string['copy'] = 'Crea una copia di ogni file';
$string['copymode'] = 'Metodo di importazione';
$string['copymode_help'] = 'Le copie sono file indipendenti. Gli alias mantengono un riferimento al file originale e ne possono seguire le modifiche. Gli alias sono disponibili solo se il campo li supporta.';
$string['copyshort'] = 'Copia';
$string['countingfiles'] = 'Conteggio dei file selezionati…';
$string['destination'] = 'Destinazione';
$string['emptyfolder'] = 'Questa cartella non contiene file utilizzabili';
$string['emptyfolderhelp'] = 'Apri un’altra cartella o torna a quella superiore.';
$string['file'] = 'File';
$string['filecount'] = '{$a} file';
$string['filecountnone'] = 'Nessun file';
$string['filecountone'] = '1 file';
$string['filestoimport'] = 'File da importare: {$a}';
$string['folder'] = 'Cartella';
$string['folderfiles'] = 'File in questa cartella: {$a}';
$string['folderselection'] = 'File selezionati in questa cartella: {$a}';
$string['import'] = 'Importa file';
$string['importcount'] = 'Importa {$a} file';
$string['imported'] = 'Già presente nel gestore dei file';
$string['importone'] = 'Importa 1 file';
$string['itemsshown'] = 'File e cartelle visualizzati: {$a}';
$string['limitarea'] = 'La selezione supererebbe lo spazio di archiviazione di questo campo ({$a}), contando i file già aggiunti.';
$string['limitfiles'] = 'La selezione produce più di {$a} file. Importala in più passaggi.';
$string['limitfilesize'] = '{$a->name} ({$a->size}) supera la dimensione massima dei file di questo campo ({$a->max}).';
$string['limitmaxfiles'] = 'Questo campo accetta al massimo {$a} file, contando i file già aggiunti.';
$string['limitnodes'] = 'Le cartelle selezionate contengono più di {$a} file, cartelle e aree file da verificare. Seleziona meno cartelle e importa in più passaggi.';
$string['limitroots'] = 'Puoi selezionare al massimo {$a} file o cartelle alla volta. Seleziona meno elementi e importa in più passaggi.';
$string['limittype'] = '{$a} non è un tipo di file accettato da questo campo.';
$string['list'] = 'Elenco';
$string['location'] = 'Posizione';
$string['missing'] = 'Contenuto mancante';
$string['missingcontent'] = 'Il contenuto di questo file non è presente nell’archivio file del server. Non verrà importato.';
$string['missingcount'] = '{$a} senza contenuto';
$string['missingfolder'] = '{$a} file di questa cartella hanno il contenuto mancante e non verranno importati.';
$string['missingsummary'] = '{$a->missing} dei {$a->total} file selezionati non possono essere importati perché il loro contenuto non è presente nell’archivio file del server. Sono contrassegnati qui sotto e verranno saltati; gli altri file verranno importati.';
$string['multipicker:view'] = 'Selezionare più elementi di File del server contemporaneamente';
$string['nextpage'] = 'Pagina successiva';
$string['nosearchresults'] = 'Nessun file o cartella corrisponde alla ricerca';
$string['nosearchresultshelp'] = 'Controlla l’ortografia o cerca una parte del nome. La tua selezione viene mantenuta.';
$string['nothing'] = 'Tutti i file selezionati sono già in questa bozza.';
$string['nothingimportable'] = 'Nessuno dei file selezionati può essere importato perché il loro contenuto non è presente nell’archivio file del server.';
$string['open'] = 'Apri cartella';
$string['pages'] = 'Pagine';
$string['pathlimit'] = 'Spazio insufficiente in questo percorso di destinazione. Scegli una cartella di livello superiore o disattiva Mantieni cartelle.';
$string['pluginname'] = 'File del server (selezione multipla)';
$string['preservefolders'] = 'Mantieni cartelle';
$string['preservefolders_help'] = 'I nomi di cartella lunghi ricevono un breve suffisso stabile per mantenere i percorsi di destinazione entro i limiti di archiviazione di Moodle. I nomi dei file vengono conservati. Mantiene le cartelle selezionate e le loro sottocartelle nella destinazione corrente. Disattiva questa opzione per inserire tutti i file risultanti direttamente nella destinazione; i nomi in conflitto devono essere risolti prima dell’importazione.';
$string['previouspage'] = 'Pagina precedente';
$string['privacy:metadata'] = 'File del server (selezione multipla) non memorizza dati personali in modo permanente. Le selezioni e le approvazioni scadono con la sessione dell’utente; i file copiati usano l’area bozze di Moodle.';
$string['range'] = '{$a->from}–{$a->to} di {$a->total}';
$string['reference'] = 'Crea un alias di ogni file';
$string['referenceshort'] = 'Alias';
$string['reopen'] = 'Se il problema persiste, chiudi il file picker e apri di nuovo File del server (selezione multipla).';
$string['review'] = 'Rivedi i file';
$string['reviewcount'] = 'Rivedi {$a} file';
$string['reviewhelp'] = 'Tutti i file selezionati verranno importati. Deseleziona i file o le cartelle da escludere.';
$string['reviewone'] = 'Rivedi 1 file';
$string['reviewtitle'] = 'Rivedi l’importazione';
$string['search'] = 'Cerca in File del server';
$string['search_help'] = 'Cerca tra i file disponibili tramite il browser File del server di Moodle. Modificare o cancellare la ricerca mantiene la selezione corrente.';
$string['selectall'] = 'Seleziona tutti i file';
$string['selectedcount'] = 'Selezionati: {$a}';
$string['selectingall'] = 'Selezione…';
$string['showingrange'] = 'Visualizzati {$a->from}–{$a->to} di {$a->total}';
$string['showmore'] = 'Visualizza di più';
$string['tree'] = 'Albero';
$string['tryagain'] = 'Riprova';
$string['unavailable'] = 'Questa selezione non è disponibile o è scaduta. Apri di nuovo il repository.';
$string['unavailabletitle'] = 'Questa selezione non è più disponibile';
