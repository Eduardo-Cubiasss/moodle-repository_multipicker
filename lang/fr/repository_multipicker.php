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
 * French strings.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$string['back'] = 'Retour à la sélection';
$string['cachedef_selections'] = 'Sélections du sélecteur, instantanés de la vérification et validations de la session en cours';
$string['cards'] = 'Cartes';
$string['choosetitle'] = 'Choisir des fichiers et des dossiers';
$string['clear'] = 'Effacer la sélection';
$string['clearsearch'] = 'Effacer la recherche';
$string['configplugin'] = 'Configuration de Fichiers disponibles (sélection multiple)';
$string['conflict'] = 'Un autre fichier utilise déjà ce chemin de destination. Retirez-le de la sélection ou choisissez une autre destination.';
$string['copy'] = 'Faire une copie de chaque fichier';
$string['copymode'] = 'Méthode d’importation';
$string['copymode_help'] = 'Les copies sont des fichiers indépendants. Les liens conservent une référence au fichier original et peuvent suivre ses modifications. Les liens ne sont disponibles que si le champ les accepte.';
$string['copyshort'] = 'Copie';
$string['countingfiles'] = 'Comptage des fichiers sélectionnés…';
$string['destination'] = 'Destination';
$string['emptyfolder'] = 'Ce dossier ne contient aucun fichier utilisable';
$string['emptyfolderhelp'] = 'Ouvrez un autre dossier ou revenez au dossier parent.';
$string['file'] = 'Fichier';
$string['filecount'] = '{$a} fichiers';
$string['filecountnone'] = 'Aucun fichier';
$string['filecountone'] = '1 fichier';
$string['filestoimport'] = 'Fichiers à importer : {$a}';
$string['folder'] = 'Dossier';
$string['folderfiles'] = 'Fichiers dans ce dossier : {$a}';
$string['folderselection'] = 'Fichiers sélectionnés dans ce dossier : {$a}';
$string['import'] = 'Importer les fichiers';
$string['importcount'] = 'Importer {$a} fichiers';
$string['imported'] = 'Déjà dans le gestionnaire de fichiers';
$string['importone'] = 'Importer 1 fichier';
$string['itemsshown'] = 'Fichiers et dossiers affichés : {$a}';
$string['limitarea'] = 'La sélection dépasserait l’espace de stockage de ce champ ({$a}), en comptant les fichiers déjà ajoutés.';
$string['limitfiles'] = 'La sélection produit plus de {$a} fichiers. Importez-la en plusieurs fois.';
$string['limitfilesize'] = '{$a->name} ({$a->size}) dépasse la taille de fichier maximale de ce champ ({$a->max}).';
$string['limitmaxfiles'] = 'Ce champ accepte au maximum {$a} fichiers, en comptant les fichiers déjà ajoutés.';
$string['limitnodes'] = 'Les dossiers sélectionnés contiennent plus de {$a} fichiers, dossiers et zones de fichiers à vérifier. Sélectionnez moins de dossiers et importez en plusieurs fois.';
$string['limitroots'] = 'Vous pouvez sélectionner au maximum {$a} fichiers ou dossiers à la fois. Sélectionnez moins d’éléments et importez en plusieurs fois.';
$string['limittype'] = '{$a} n’est pas un type de fichier accepté par ce champ.';
$string['list'] = 'Liste';
$string['location'] = 'Emplacement';
$string['missing'] = 'Contenu manquant';
$string['missingcontent'] = 'Le contenu de ce fichier est absent du stockage de fichiers du serveur. Il ne sera pas importé.';
$string['missingcount'] = '{$a} sans contenu';
$string['missingfolder'] = 'Le contenu de {$a} fichiers de ce dossier est manquant ; ils ne seront pas importés.';
$string['missingsummary'] = '{$a->missing} des {$a->total} fichiers sélectionnés ne peuvent pas être importés, car leur contenu est absent du stockage de fichiers du serveur. Ils sont signalés ci-dessous et seront ignorés ; les autres fichiers seront importés.';
$string['multipicker:view'] = 'Sélectionner plusieurs éléments de Fichiers disponibles à la fois';
$string['nextpage'] = 'Page suivante';
$string['nosearchresults'] = 'Aucun fichier ni dossier ne correspond à votre recherche';
$string['nosearchresultshelp'] = 'Vérifiez l’orthographe ou recherchez une partie du nom. Votre sélection est conservée.';
$string['nothing'] = 'Tous les fichiers sélectionnés sont déjà dans ce brouillon.';
$string['nothingimportable'] = 'Aucun des fichiers sélectionnés ne peut être importé, car leur contenu est absent du stockage de fichiers du serveur.';
$string['open'] = 'Ouvrir le dossier';
$string['pages'] = 'Pages';
$string['pathlimit'] = 'Ce chemin de destination n’a pas assez de place. Choisissez un dossier de niveau supérieur ou désactivez Conserver les dossiers.';
$string['pluginname'] = 'Fichiers disponibles (sélection multiple)';
$string['preservefolders'] = 'Conserver les dossiers';
$string['preservefolders_help'] = 'Les noms de dossier longs reçoivent un suffixe court et stable afin que les chemins de destination respectent les limites de stockage de Moodle. Les noms de fichier sont conservés. Conserve les dossiers sélectionnés et leurs sous-dossiers dans la destination actuelle. Désactivez cette option pour placer tous les fichiers obtenus directement dans la destination ; les conflits de noms doivent être résolus avant l’importation.';
$string['previouspage'] = 'Page précédente';
$string['privacy:metadata'] = 'Fichiers disponibles (sélection multiple) ne conserve aucune donnée personnelle de façon permanente. Les sélections et les validations expirent avec la session de l’utilisateur ; les fichiers copiés utilisent la zone de brouillon de Moodle.';
$string['range'] = '{$a->from}–{$a->to} sur {$a->total}';
$string['reference'] = 'Créer un lien vers chaque fichier';
$string['referenceshort'] = 'Lien';
$string['reopen'] = 'Si le problème persiste, fermez le sélecteur de fichiers et ouvrez à nouveau Fichiers disponibles (sélection multiple).';
$string['review'] = 'Vérifier les fichiers';
$string['reviewcount'] = 'Vérifier {$a} fichiers';
$string['reviewhelp'] = 'Tous les fichiers cochés seront importés. Décochez les fichiers ou dossiers à exclure.';
$string['reviewone'] = 'Vérifier 1 fichier';
$string['reviewtitle'] = 'Vérifier l’importation';
$string['search'] = 'Rechercher dans Fichiers disponibles';
$string['search_help'] = 'Recherchez parmi les fichiers accessibles depuis le navigateur Fichiers disponibles de Moodle. Modifier ou effacer la recherche conserve votre sélection actuelle.';
$string['selectall'] = 'Sélectionner tous les fichiers';
$string['selectedcount'] = 'Sélectionnés : {$a}';
$string['selectingall'] = 'Sélection…';
$string['showingrange'] = 'Affichage de {$a->from}–{$a->to} sur {$a->total}';
$string['showmore'] = 'Afficher plus';
$string['tree'] = 'Arborescence';
$string['tryagain'] = 'Réessayer';
$string['unavailable'] = 'Cette sélection n’est pas disponible ou a expiré. Ouvrez à nouveau le dépôt.';
$string['unavailabletitle'] = 'Cette sélection n’est plus disponible';
