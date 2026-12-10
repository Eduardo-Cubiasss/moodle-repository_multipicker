import{fetchOne as u}from"@moodle/lms/core/ajax";import{requireAsync as m}from"@moodle/lms/core/amd";/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Chooser web services, with the templates of the shell rendered in the browser.
 * @module repository_multipicker/services/api
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */const n=async(r,i)=>{try{return await u({methodname:r,args:i})}catch(t){const e=t,o=new Error(e?.message||String(t));throw o.errorcode=e?.errorcode||"",o}},p=async(r,i)=>(await m("core/templates")).render("repository_multipicker/browser/"+r,i),d=async r=>r?p("review",r):"",y=async(r,i)=>{const{action:t,...e}=i;if(t==="list"){const s=await n("repository_multipicker_get_listing",{scope:r,path:e.path||"",page:e.page||0,query:e.query||"",draftid:e.draftid||0}),c=await p("results",{cards:s.cards,query:e.query||"",nested:!!e.nested});return{...s,html:c,sources:s.selection??null}}if(t==="selectall")return n("repository_multipicker_select_all",{scope:r,path:e.path||"",query:e.query||"",draftid:e.draftid||0});if(t==="reviewchildren"){const s=await n("repository_multipicker_get_review_level",{scope:r,path:e.path||"/",page:e.page||0,copymode:e.aliases?"reference":"copy"});return{html:await d(s)}}const o={sources:e.sources,excluded:e.excluded,maxfiles:e.maxfiles,basepath:e.basepath,preservefolders:!!e.preservefolders,copymode:e.copymode},a=await n("repository_multipicker_prepare_selection",{scope:r,mode:t,selection:o,removed:e.removed||[],kept:e.kept||[],draftid:e.draftid||0}),l={};return a.counts.forEach(({source:s,count:c})=>{l[s]=c}),{...a,counts:l,html:await d(a.review)}};export{y as request};
