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
 * Portuguese strings.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$string['back'] = 'Voltar à seleção';
$string['cachedef_selections'] = 'Seleções do seletor, instantâneos da revisão e aprovações da sessão atual';
$string['cards'] = 'Cartões';
$string['choosetitle'] = 'Escolher ficheiros e pastas';
$string['clear'] = 'Limpar seleção';
$string['clearsearch'] = 'Limpar pesquisa';
$string['configplugin'] = 'Configuração de Ficheiros no servidor (seleção múltipla)';
$string['conflict'] = 'Outro ficheiro já usa este caminho de destino. Remova-o da seleção ou escolha outro destino.';
$string['copy'] = 'Criar uma cópia de cada ficheiro';
$string['copymode'] = 'Método de importação';
$string['copymode_help'] = 'As cópias são ficheiros independentes. As hiperligações mantêm uma referência ao ficheiro original e podem acompanhar as suas alterações. As hiperligações só estão disponíveis quando o campo as suporta.';
$string['copyshort'] = 'Cópia';
$string['countingfiles'] = 'A contar os ficheiros selecionados…';
$string['destination'] = 'Destino';
$string['emptyfolder'] = 'Esta pasta não tem ficheiros que possa usar';
$string['emptyfolderhelp'] = 'Abra outra pasta ou volte à pasta acima.';
$string['file'] = 'Ficheiro';
$string['filecount'] = '{$a} ficheiros';
$string['filecountnone'] = 'Sem ficheiros';
$string['filecountone'] = '1 ficheiro';
$string['filestoimport'] = 'Ficheiros a importar: {$a}';
$string['folder'] = 'Pasta';
$string['folderfiles'] = 'Ficheiros nesta pasta: {$a}';
$string['folderselection'] = 'Ficheiros selecionados nesta pasta: {$a}';
$string['import'] = 'Importar ficheiros';
$string['importcount'] = 'Importar {$a} ficheiros';
$string['imported'] = 'Já está no gestor de ficheiros';
$string['importone'] = 'Importar 1 ficheiro';
$string['itemsshown'] = 'Ficheiros e pastas apresentados: {$a}';
$string['limitarea'] = 'A seleção excederia o espaço de armazenamento deste campo ({$a}), contando os ficheiros já adicionados.';
$string['limitfiles'] = 'A seleção produz mais de {$a} ficheiros. Importe-a em vários passos.';
$string['limitfilesize'] = '{$a->name} ({$a->size}) excede o tamanho máximo de ficheiro deste campo ({$a->max}).';
$string['limitmaxfiles'] = 'Este campo aceita no máximo {$a} ficheiros, contando os ficheiros já adicionados.';
$string['limitnodes'] = 'As pastas selecionadas contêm mais de {$a} ficheiros, pastas e áreas de ficheiros a verificar. Selecione menos pastas e importe em vários passos.';
$string['limitroots'] = 'Pode selecionar no máximo {$a} ficheiros ou pastas de uma vez. Selecione menos itens e importe em vários passos.';
$string['limittype'] = '{$a} não é um tipo de ficheiro aceite por este campo.';
$string['list'] = 'Lista';
$string['location'] = 'Localização';
$string['missing'] = 'Conteúdo em falta';
$string['missingcontent'] = 'O conteúdo deste ficheiro não está no armazenamento de ficheiros do servidor. Não será importado.';
$string['missingcount'] = '{$a} sem conteúdo';
$string['missingfolder'] = '{$a} ficheiros desta pasta têm o conteúdo em falta e não serão importados.';
$string['missingsummary'] = '{$a->missing} dos {$a->total} ficheiros selecionados não podem ser importados porque o seu conteúdo não está no armazenamento de ficheiros do servidor. Estão assinalados abaixo e serão ignorados; os restantes ficheiros serão importados.';
$string['multipicker:view'] = 'Selecionar vários itens de Ficheiros no servidor de uma vez';
$string['nextpage'] = 'Página seguinte';
$string['nosearchresults'] = 'Nenhum ficheiro ou pasta corresponde à sua pesquisa';
$string['nosearchresultshelp'] = 'Verifique a ortografia ou pesquise parte do nome. A sua seleção é mantida.';
$string['nothing'] = 'Todos os ficheiros selecionados já estão neste rascunho.';
$string['nothingimportable'] = 'Nenhum dos ficheiros selecionados pode ser importado porque o seu conteúdo não está no armazenamento de ficheiros do servidor.';
$string['open'] = 'Abrir pasta';
$string['pages'] = 'Páginas';
$string['pathlimit'] = 'Não há espaço suficiente neste caminho de destino. Escolha uma pasta de nível superior ou desative Manter pastas.';
$string['pluginname'] = 'Ficheiros no servidor (seleção múltipla)';
$string['preservefolders'] = 'Manter pastas';
$string['preservefolders_help'] = 'Os nomes de pasta longos recebem um sufixo curto e estável para manter os caminhos de destino dentro dos limites de armazenamento do Moodle. Os nomes dos ficheiros são preservados. Mantém as pastas selecionadas e as suas subpastas no destino atual. Desative esta opção para colocar todos os ficheiros resultantes diretamente no destino; os nomes em conflito têm de ser resolvidos antes da importação.';
$string['previouspage'] = 'Página anterior';
$string['privacy:metadata'] = 'Ficheiros no servidor (seleção múltipla) não guarda dados pessoais de forma permanente. As seleções e aprovações expiram com a sessão do utilizador; os ficheiros copiados usam a área de rascunho do Moodle.';
$string['range'] = '{$a->from}–{$a->to} de {$a->total}';
$string['reference'] = 'Criar uma hiperligação para cada ficheiro';
$string['referenceshort'] = 'Hiperligação';
$string['reopen'] = 'Se isto continuar a acontecer, feche o seletor de ficheiros e abra novamente Ficheiros no servidor (seleção múltipla).';
$string['review'] = 'Rever ficheiros';
$string['reviewcount'] = 'Rever {$a} ficheiros';
$string['reviewhelp'] = 'Todos os ficheiros marcados serão importados. Desmarque os ficheiros ou pastas que pretende excluir.';
$string['reviewone'] = 'Rever 1 ficheiro';
$string['reviewtitle'] = 'Rever a importação';
$string['search'] = 'Pesquisar em Ficheiros no servidor';
$string['search_help'] = 'Pesquise os ficheiros disponíveis através do explorador Ficheiros no servidor do Moodle. Alterar ou limpar a pesquisa mantém a sua seleção atual.';
$string['selectall'] = 'Selecionar todos os ficheiros';
$string['selectedcount'] = 'Selecionados: {$a}';
$string['selectingall'] = 'A selecionar…';
$string['showingrange'] = 'A mostrar {$a->from}–{$a->to} de {$a->total}';
$string['showmore'] = 'Mostrar mais';
$string['tree'] = 'Árvore';
$string['tryagain'] = 'Tentar novamente';
$string['unavailable'] = 'Esta seleção não está disponível ou expirou. Abra novamente o repositório.';
$string['unavailabletitle'] = 'Esta seleção já não está disponível';
