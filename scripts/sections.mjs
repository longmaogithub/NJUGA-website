import {renderMarkdown,imagePath} from './content.mjs';
import {renderRichHTML} from './rich-html.mjs';
import {renderActivityModules} from './activity.mjs';
export const escapeHTML=(s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function safePageLink(value='') {
  if(/^https:\/\/[^\s]+$/.test(value)){try{const u=new URL(value);if(!u.username&&!u.password)return value;}catch{}}
  return /^(?:[a-z0-9-]+\.html(?:#[\w-]+)?|#[\w-]+)$/.test(value)?value:'';
}
export function hasArticleContent(a){return Boolean(a.body?.trim()||a.bodyHtml?.trim()||a.sections?.some(b=>b.enabled!==false&&b.type!=='body'));}
export function resolvePageLinks(html,files){return html.replace(/<a\b[^>]*href="([a-z0-9-]+\.html)(?:#[^"]*)?"[^>]*>([\s\S]*?)<\/a>/g,(match,file,body)=>files.has(file)?match:body);}
export function renderEntryBody(a){return a.bodyHtml?.trim()?`<div class="rich-import">${renderRichHTML(a.bodyHtml)}</div>`:renderMarkdown(a.body||'');}
export function renderSections(sections,context={}) {
  const esc=escapeHTML;
  const image=(src,alt,cls='',eager=false)=>{
    if(!src)return '';let safe;try{safe=imagePath(src);}catch{return '';}
    return `<img src="${esc(safe.split('/').map(encodeURIComponent).join('/'))}" alt="${esc(alt||'地协图片')}" class="${cls}" ${eager?'fetchpriority="high"':'loading="lazy"'} decoding="async">`;
  };
  const link=(href,label,cls='text-link')=>{const safe=safePageLink(href);return safe?`<a class="${cls}" href="${esc(safe)}"${safe.startsWith('https:')?' target="_blank" rel="noopener noreferrer"':''}>${esc(label||'查看详情')}</a>`:'';};
  let heroUsed=false;
  return (sections||[]).filter(b=>b.enabled!==false).map(b=>{
    const title=b.title?`<h2>${esc(b.title)}</h2>`:'';
    const heading=title?`<div class="section-heading"><div>${b.eyebrow?`<p class="eyebrow">${esc(b.eyebrow)}</p>`:''}${title}</div>${link(b.link,b.label)}</div>`:'';
    const items=b.items||[];
    const cols=[1,2,3,4].includes(Number(b.columns))?Number(b.columns):3;
    let body='';
    switch(b.type){
      case 'hero': {
        const level=context.heroH1&&!heroUsed?1:2;heroUsed=true;
        return `<section class="hero"><div class="hero-picture">${image(b.image,b.caption||b.title,'',true).replace(' decoding=', ' sizes="(max-width: 767px) 1100px, 100vw" decoding=')}</div><div class="hero-shade"></div><div class="container hero-content">${b.eyebrow?`<p class="eyebrow">${esc(b.eyebrow)}</p>`:''}<h${level}>${(b.title||'').split('\n').map((line,i)=>`<span class="hero-line"><span style="--line-order:${i}">${esc(line)}</span></span>`).join('')}</h${level}><p>${esc(b.body||'')}</p>${link(b.link,b.label,'btn btn-light')}</div>${b.caption?`<div class="hero-caption">${esc(b.caption)}</div>`:''}</section>`;
      }
      case 'text':body=renderMarkdown(b.body||'');break;
      case 'rich':body=`<div class="rich-import">${renderRichHTML(b.html||'')}</div>`;break;
      case 'image':body=`<figure>${image(b.image,b.caption||b.title)}${b.caption?`<figcaption>${esc(b.caption)}</figcaption>`:''}</figure>`;break;
      case 'text_image':body=`<div class="block-split ${b.position==='right'?'image-right':''}"><figure>${image(b.image,b.caption||b.title)}${b.caption?`<figcaption>${esc(b.caption)}</figcaption>`:''}</figure><div>${renderMarkdown(b.body||'')}${link(b.link,b.label)}</div></div>`;break;
      case 'cards':body=`<div class="block-grid" style="--columns:${cols}">${items.map(item=>`<article>${image(item.image,item.title)}${item.title?`<h3>${esc(item.title)}</h3>`:''}${renderMarkdown(item.body||'')}${link(item.link,item.label)}</article>`).join('')}</div>`;break;
      case 'gallery':body=items.length?`<div class="block-gallery" style="--columns:${cols}">${items.map(item=>{
        const picture=image(item.image,item.caption||item.title);let href=safePageLink(item.link);
        if(!href&&item.image){try{href=imagePath(item.image).split('/').map(encodeURIComponent).join('/');}catch{}}
        return `<figure>${href?`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${picture}<span class="visually-hidden">${esc(item.title||'查看图片')}</span></a>`:picture}${item.caption?`<figcaption>${esc(item.caption)}</figcaption>`:''}</figure>`;
      }).join('')}</div>`:'<p class="notice">还没有活动图集。</p>';break;
      case 'links':body=`<div class="block-links">${items.map(item=>link(item.link,item.label||item.title)).join('')}</div>`;break;
      case 'articles':body=context.articles?.(b)||'';break;
      case 'activities':body=context.activities?.(b)||'';break;
      case 'contacts':body=context.contacts?.()||'';break;
      case 'body':body=renderEntryBody(context.entry||{});break;
      case 'itinerary':body=renderActivityModules({itinerary:context.entry?.itinerary});break;
      case 'precautions':body=renderActivityModules({precautions:context.entry?.precautions});break;
      case 'organizers':body=renderActivityModules({organizers:context.entry?.organizers});break;
      case 'spacer':return '<div class="block-spacer" aria-hidden="true"></div>';
    }
    if(!body.trim()&&!heading)return '';
    const width=['narrow','wide'].includes(b.width)?b.width:'standard';
    const tone=b.tone==='purple'?'block-tint':'';
    return `<section class="page-block block-${width} ${tone}"><div class="container">${heading}<div class="block-content">${body}</div></div></section>`;
  }).join('');
}
