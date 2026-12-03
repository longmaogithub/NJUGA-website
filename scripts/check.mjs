import {readFile,readdir,stat} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadContent} from './content.mjs';
import {hasArticleContent} from './sections.mjs';
import {pageFile} from '../shared/sections.mjs';
const source=fileURLToPath(new URL('../',import.meta.url));
const root=path.join(source,'dist');
const files=(await readdir(root)).filter(f=>f.endsWith('.html'));
for(const file of files){
 const html=await readFile(path.join(root,file),'utf8');
 assert.equal((html.match(/<h1[ >]/g)||[]).length,1,`${file}: exactly one h1`);
 assert(!/<iframe|streamlit\.app|zhipu|MY_ZHIPU_KEY/i.test(html),`${file}: legacy dependency`);
 assert(html.includes('lang="zh-CN"')&&html.includes('name="viewport"'),`${file}: document metadata`);
 for(const m of html.matchAll(/<(?:img|script|link|a)\b[^>]*?(?:src|href)="([^"]+)"[^>]*>/g)){
  const target=m[1];
  if(/^(https?:|#|mailto:)/.test(target))continue;
  const [rawName,hash]=target.split('#');
  const name=decodeURI(rawName.replace(/^\//,''));
  assert((await stat(path.join(root,name))).isFile(),`${file}: missing ${name}`);
  if(hash&&name.endsWith('.html'))assert((await readFile(path.join(root,name),'utf8')).includes(`id="${hash}"`),`${file}: missing anchor ${target}`);
 }
 for(const m of html.matchAll(/<img\b[^>]*>/g))assert(/alt="[^"]+"/.test(m[0]),`${file}: image alt`);
 for(const m of html.matchAll(/<img\b[^>]*srcset="([^"]+)"[^>]*>/g)) {
  assert(/sizes="[^"]+"/.test(m[0]),`${file}: responsive image sizes`);
  assert(/width="\d+"/.test(m[0])&&/height="\d+"/.test(m[0]),`${file}: image dimensions`);
  let previous=0;
  for(const candidate of m[1].split(', ')) {
   const [url,descriptor]=candidate.split(' ');
   assert(/^\d+w$/.test(descriptor)&&parseInt(descriptor)>previous,`${file}: ascending image widths`);
   previous=parseInt(descriptor);
   assert((await stat(path.join(root,decodeURIComponent(url)))).isFile(),`${file}: missing responsive image ${url}`);
  }
 }
 for(const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g))assert(/rel="noopener noreferrer"/.test(m[0]),`${file}: external link rel`);
}
const {activities,articles,pages:managedPages}=await loadContent(source);
for(const a of articles.filter(hasArticleContent))assert(files.includes(`article-${a.slug}.html`),`Missing article ${a.title}`);
for(const a of activities)assert(files.includes(`activity-${a.slug}.html`),`Missing activity ${a.title}`);
for(const p of managedPages)assert(files.includes(pageFile(p)),`Missing page ${p.title}`);
assert.equal(new Set(activities.map(a=>a.slug)).size,activities.length,'Duplicate activity slugs');
assert.equal((await readFile(path.join(root,'CNAME'),'utf8')).trim(),'www.njuga.cn');
console.log(`PASS: ${files.length} HTML pages; local links, anchors, metadata, alt text, external links, ${articles.length} original articles, ${activities.length} activities; no Streamlit or AI runtime.`);
