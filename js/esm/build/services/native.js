/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Native filemanager options and embedded chooser presentation.
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */const f=()=>window.parent.M?.core_filepicker?.active_filepicker?.options,v=n=>{const i=window.parent,o=i.M?.core_filepicker?.active_filepicker,e=o?.selectui,t=o?.selectnode?.getDOMNode?.(),r=t?.querySelector(".fp-select-confirm");if(!e||!t||!r)return null;const p=Object.prototype.hasOwnProperty.call(e,"show"),d=e.show;e.show=()=>e;try{i.M.core_filepicker.select_file(n)}finally{p?e.show=d:Reflect.deleteProperty(e,"show")}return new Promise(w=>{let c=0;const s=()=>{window.clearTimeout(c),l.disconnect(),a.disconnect(),w()},l=new MutationObserver(()=>{t.classList.contains("loading")||s()}),a=new i.PerformanceObserver(m=>{m.getEntries().some(u=>u.name.includes("/repository/repository_ajax.php?action=download"))&&(c=window.setTimeout(s,250))});l.observe(t,{attributes:!0,attributeFilter:["class"]}),a.observe({type:"resource"}),r.click(),t.classList.contains("loading")||s()})},y=n=>{n.ownerDocument.body.classList.add("multipicker-embedded");const i=window.parent,o=window.frameElement,e=o?.closest(".file-picker");o&&e&&i.require(["repository_multipicker/local/picker_host"],t=>t.mount(o))};export{v as deliver,y as mount,f as options};
