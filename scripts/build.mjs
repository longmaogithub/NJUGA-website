import { readFile, writeFile, readdir, mkdir, rm, cp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {loadContent, renderMarkdown, imagePath} from './content.mjs';
import {build as bundle} from 'esbuild';
import {buildImages, responsiveImages} from './images.mjs';
import {validateActivityModules} from './activity.mjs';
import {renderSections,hasArticleContent,resolvePageLinks} from './sections.mjs';
import {pageFile} from '../shared/sections.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const {articles, activities, pages: managedPages, settings, articleCategories} = await loadContent(root);
for(const a of activities)validateActivityModules(a);
const out=path.join(root,'dist');
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
await cp(path.join(root,'assets'),path.join(out,'assets'),{recursive:true,filter:src=>!src.includes(path.join('assets','images')+path.sep)||/\.(png|jpe?g|webp|gif|avif)$/i.test(src)});
await cp(path.join(root,'admin'),path.join(out,'admin'),{recursive:true,filter:src=>!src.endsWith('cms-entry.js')});
await bundle({entryPoints:[path.join(root,'admin/cms-entry.js')],outdir:path.join(out,'admin/vendor'),bundle:true,splitting:true,format:'esm',minify:true,loader:{'.woff2':'file','.png':'file','.svg':'file'},logLevel:'warning'});
// esbuild leaves new URL('assets/...', import.meta.url) intact; include the
// package's fonts and workers alongside the generated chunks.
await cp(path.join(root,'node_modules/@sveltia/cms/npm/assets'),path.join(out,'admin/vendor/assets'),{recursive:true,filter:src=>!src.endsWith('.map')});
await cp(path.join(root,'node_modules/@sveltia/cms/LICENSE.txt'),path.join(out,'admin/vendor/LICENSE.txt'));
for(const file of ['CNAME','.nojekyll','robots.txt']) await cp(path.join(root,file),path.join(out,file));
const imageManifest = await buildImages(root, out);
const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateKey = s => s.replace(/年|月/g,'-').replace('日','').split('-').map(x=>x.padStart(2,'0')).join('-');
articles.sort((a,b)=>dateKey(b.date).localeCompare(dateKey(a.date)));
activities.sort((a,b)=>b.eventDate.localeCompare(a.eventDate));
const img = (src,alt,cls='',eager=false,sizes='(max-width: 575px) calc(100vw - 40px), (max-width: 991px) calc((100vw - 86px) / 2), (min-width: 1240px) 375px, calc((100vw - 116px) / 3)') => `<img src="${esc(imagePath(src).split('/').map(encodeURIComponent).join('/'))}" alt="${esc(alt)}" class="${cls}" sizes="${sizes}" ${eager?'fetchpriority="high"':'loading="lazy"'} decoding="async">`;
const external = (url,label,cls='text-link') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}<span class="visually-hidden">（在新标签页打开）</span></a>`;
const pageBySlug=new Map(managedPages.map(p=>[p.slug,p]));
const route=slug=>pageBySlug.has(slug)?pageFile(pageBySlug.get(slug)):'index.html';
const navItems=managedPages.filter(p=>p.showInNav).sort((a,b)=>(a.navOrder??50)-(b.navOrder??50)).map(p=>({url:pageFile(p),label:p.navLabel||p.title,style:p.navStyle}));
function layout(file,title,description,content,active=file){
 const nav=()=>navItems.map(item=>`<li class="nav-item"><a class="${item.style==='button'?'btn btn-purple join-nav':'nav-link'} ${active===item.url?'active':''}" ${active===item.url?'aria-current="page"':''} href="${item.url}">${esc(item.label)}</a></li>`).join('');
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#650052">
<title>${esc(title)} · 南京大学地理协会</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="https://www.njuga.cn/${file==='index.html'?'':file}">
<meta property="og:title" content="${esc(title)} · 南京大学地理协会"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website"><meta property="og:image" content="https://www.njuga.cn/assets/images/zhongshan.webp">
<link rel="icon" type="image/svg+xml" sizes="any" href="assets/favicon.svg"><link rel="stylesheet" href="assets/vendor/bootstrap.min.css"><link rel="stylesheet" href="assets/site.css"><script defer src="assets/site.js"></script></head>
<body><a class="skip-link" href="#main">跳至正文</a><header class="site-header"><nav class="navbar navbar-expand-lg container" aria-label="主导航"><a class="navbar-brand" href="index.html" aria-label="南京大学地理协会首页"><img src="assets/images/logo.png" alt="南京大学地理协会" width="228" height="95"></a><div class="desktop-nav d-none d-lg-flex ms-auto"><ul class="navbar-nav ms-auto align-items-lg-center">${nav()}</ul></div><details class="mobile-nav d-lg-none"><summary class="navbar-toggler" aria-label="主导航菜单"><span class="navbar-toggler-icon" aria-hidden="true"></span></summary><div class="mobile-menu"><ul class="navbar-nav ms-auto align-items-lg-center">${nav()}</ul></div></details></nav></header><main id="main">${content}</main><footer class="site-footer compact-footer"><div class="container"><span>© 2026 南京大学地理协会</span></div></footer></body></html>`;
}
const heading = (eyebrow,title,text) => `<section class="page-heading container"><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p class="lede">${text}</p></section>`;
function story(a,compact=false){
 const local=hasArticleContent(a), href=local?`article-${a.slug}.html`:a.url;
 const attrs=local?'':' target="_blank" rel="noopener noreferrer"';
 return `<article class="story" data-item data-category="${esc(a.category)}" data-search="${esc(a.title+' '+a.author+' '+a.summary)}"><a class="story-image" href="${esc(href)}"${attrs}>${img(a.cover,a.title)}<span class="visually-hidden">阅读文章${local?'':'（在新标签页打开）'}</span></a><div class="story-meta"><span>${esc(a.category)}</span><time datetime="${a.date}">${esc(a.date)}</time></div><h3><a class="story-title" href="${esc(href)}"${attrs}>${esc(a.title)}</a></h3>${compact?'':`<p>${esc(a.summary)}</p><p class="byline">文 / ${esc(a.author)}</p>`}</article>`;
}
function activity(a,level=2){return `<article class="activity-row" data-item data-category="${esc(a.status)}" data-search="${esc(a.title+' '+(a.body ?? ''))}"><a class="activity-image" href="activity-${a.slug}.html">${img(a.cover,a.title,'',false,'(max-width: 575px) calc(100vw - 40px), (max-width: 991px) 240px, 280px')}</a><div class="activity-copy"><div class="story-meta"><span class="status">${esc(a.status)}</span><time datetime="${a.eventDate}">${a.eventDate.replaceAll('-',' / ')}</time></div><h${level}><a href="activity-${a.slug}.html">${esc(a.title)}</a></h${level}><p>${esc(a.summary || (a.body ?? '').split('\n').filter(Boolean)[0])}</p><a class="text-link" href="activity-${a.slug}.html">活动详情</a></div></article>`;}
let filterId=0;
function filters(categories,label){const searchId=`content-search-${filterId++}`;return `<div class="filter-tools" data-filters hidden><div class="filter-buttons" role="group" aria-label="${label}分类">${['全部',...categories].map((c,i)=>`<button class="filter-button ${!i?'is-active':''}" type="button" data-filter="${esc(c)}" aria-pressed="${!i}">${esc(c)}</button>`).join('')}</div><div class="search-wrap"><label for="${searchId}" class="visually-hidden">搜索${label}</label><input id="${searchId}" class="form-control" type="search" placeholder="搜索${label}" autocomplete="off"></div></div><p class="filter-count" data-count role="status" aria-live="polite" hidden></p>`;}
const contacts=()=>`<div class="contact-panel"><div class="contact-line"><span>活动 QQ 群</span><strong>${esc(settings.qq)}</strong><button class="copy-button" data-copy="${esc(settings.qq)}" type="button" hidden>复制群号</button><p class="copy-status" role="status" aria-live="polite"></p></div><div class="contact-line"><span>微信公众号</span><strong>${esc(settings.wechat)}</strong></div><div class="contact-line"><span>小红书</span>${external(settings.xiaohongshuUrl,settings.xiaohongshuName)}</div><p class="contact-help">微信公众号：搜索“${esc(settings.wechat)}”。</p></div>`;
const hooks={contacts,articles:b=>{
 const list=articles.slice(0,b.limit?Number(b.limit):articles.length);
 return `<div ${b.filterable?'data-collection':''}>${b.filterable?filters(articleCategories,'文章'):''}<div class="story-grid">${list.map(a=>story(a)).join('')}</div>${b.filterable?'<p class="empty-state" data-empty hidden>没有找到文章，试试其他关键词或栏目。</p>':''}</div>`;
},activities:b=>activities.slice(0,b.limit?Number(b.limit):activities.length).map(a=>activity(a,3)).join('')};
const pages=new Map();
for(const p of managedPages){
 const file=pageFile(p);
 const blocks=p.sections??[{type:'body'}];
 const heroH1=p.showHeading===false&&blocks.some(b=>b.type==='hero'&&b.enabled!==false);
 const header=p.showHeading===false?(heroH1?'':`<h1 class="visually-hidden">${esc(p.title)}</h1>`):heading(esc(p.eyebrow||''),esc(p.title),esc(p.summary));
 pages.set(file,layout(file,p.title,p.summary,header+renderSections(blocks,{...hooks,entry:p,heroH1})));
}
if(!pages.has('index.html'))pages.set('index.html',layout('index.html','南京大学地理协会','地协页面目录',heading('NJUGA','南京大学地理协会','从下方进入已发布页面。')+`<div class="container block-links">${managedPages.map(p=>`<a href="${pageFile(p)}">${esc(p.title)}</a>`).join('')}</div>`));
for(const [kind,entries] of [['activities',activities],['articles',articles.filter(hasArticleContent)]]){
 for(const a of entries){
  const isActivity=kind==='activities',file=`${isActivity?'activity':'article'}-${a.slug}.html`;
  const date=isActivity?a.eventDate:a.date;
  const defaults=isActivity?['body','itinerary','precautions','organizers']:['body'];
  const metadata=isActivity?a.status:`${a.category} · ${a.author}`;
  const header=a.showHeading===false?`<h1 class="visually-hidden">${esc(a.title)}</h1>`:`<header class="detail-header"><p class="eyebrow">${esc(metadata)}</p><h1>${esc(a.title)}</h1><p><time datetime="${date}">${date.replaceAll('-',' / ')}</time></p></header>`;
  const cover=a.showCover===false?'':img(a.cover,a.title,'detail-cover',true,'(min-width: 900px) 844px, calc(100vw - 40px)');
  const body=`<article class="container detail-shell ${a.pageWidth==='wide'?'layout-wide':''}"><a href="${route(isActivity?'activities':'journal')}" class="text-link">${pageBySlug.has(isActivity?'activities':'journal')?(isActivity?'返回活动列表':'返回文章列表'):'返回首页'}</a>${header}${cover}<div class="entry-blocks">${renderSections(a.sections??defaults.map(type=>({type})),{...hooks,entry:a})}</div>${a.url?`<div class="detail-actions">${external(a.url,'查看原文')}</div>`:''}</article>`;
  pages.set(file,layout(file,a.title,a.summary,body,route(isActivity?'activities':'journal')));
 }
}
pages.set('404.html',layout('404.html','页面未找到','此页面不存在，请返回南京大学地理协会首页。',heading('','页面未找到','链接可能已变更，或页面已删除。')+'<div class="container section-tight section"><a class="btn btn-purple" href="https://www.njuga.cn/">返回首页</a></div>'));
// Absolute asset paths on the error page work for unknown nested URLs.
pages.set('404.html',pages.get('404.html').replaceAll('href="assets/','href="https://www.njuga.cn/assets/').replaceAll('src="assets/','src="https://www.njuga.cn/assets/').replace(/href="([a-z0-9-]+\.html[^\"]*)"/g,'href="https://www.njuga.cn/$1"'));
for(const [file,html] of pages) await writeFile(path.join(out,file),responsiveImages(resolvePageLinks(html,new Set(pages.keys())),imageManifest)+'\n');
await writeFile(path.join(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...pages.keys()].filter(p=>p!=='404.html').map(p=>`<url><loc>https://www.njuga.cn/${p==='index.html'?'':p}</loc></url>`).join('')+'</urlset>\n');
console.log(`Built ${pages.size} pages, ${articles.length} articles, ${activities.length} activities.`);
