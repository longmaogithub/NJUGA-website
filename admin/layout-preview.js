import CMS,{React} from '@sveltia/cms';
import {cleanPastedHTML} from './xiumi-field.js';
const h=React.createElement;
function Markdown({value=''}){return h('div',{dangerouslySetInnerHTML:{__html:window.DOMPurify.sanitize(window.marked.parse(value||'',{breaks:true}))}});}
function Preview({entry,getAsset}){
 const a=entry.get('data').toJS();
 const image=(src,alt)=>src?h('img',{src:getAsset?.(src)?.url||src,alt:alt||'',style:{maxWidth:'100%',height:'auto'}}):null;
 const rich=value=>h('div',{className:'rich-import',dangerouslySetInnerHTML:{__html:cleanPastedHTML(value||'')}});
 const blocks=a.sections??[{type:'body'}];
 return h('article',{className:'layout-preview'},a.showHeading===false?null:h('header',null,h('h1',null,a.title),h('p',null,a.summary)),
  a.showCover===false?null:image(a.cover,a.title),
  blocks.filter(b=>b.enabled!==false).map((b,i)=>{
   let content;
   const items=b.items||[];
   switch(b.type){
    case 'hero':content=h('div',{className:'preview-hero'},image(b.image,b.caption),h('h2',null,b.title),h('p',null,b.body),h('span',null,b.label));break;
    case 'text':content=h(Markdown,{value:b.body});break;
    case 'rich':content=rich(b.html);break;
    case 'body':content=a.bodyHtml?rich(a.bodyHtml):h(Markdown,{value:a.body});break;
    case 'image':content=h('figure',null,image(b.image,b.caption),h('figcaption',null,b.caption));break;
    case 'text_image':content=h('div',{className:'preview-grid',style:{gridTemplateColumns:'1fr 1fr'}},b.position==='right'?h(Markdown,{value:b.body}):image(b.image,b.caption),b.position==='right'?image(b.image,b.caption):h(Markdown,{value:b.body}));break;
    case 'cards':case 'gallery':content=h('div',{className:'preview-grid',style:{gridTemplateColumns:`repeat(${b.columns||3},minmax(0,1fr))`}},items.map((item,n)=>h('div',{key:n},image(item.image,item.title),h('h3',null,item.title),h(Markdown,{value:item.body}),h('p',null,item.caption),h('span',null,item.label))));break;
    case 'links':content=h('div',{className:'preview-links'},items.map((item,n)=>h('span',{key:n},item.label||item.title)));break;
    case 'articles':content=h('p',{className:'preview-feed'},`文章列表 · ${b.limit?`最近 ${b.limit} 篇`:'全部文章'}${b.filterable?' · 带栏目筛选':''}`);break;
    case 'activities':content=h('p',{className:'preview-feed'},`活动列表 · ${b.limit?`最近 ${b.limit} 场`:'全部活动'}`);break;
    case 'itinerary':content=h('div',null,h('h2',null,'行程安排'),...Object.entries(a.itinerary||{}).filter(([,v])=>v).map(([k,v])=>h('p',{key:k},`${{startAt:'开始时间',endAt:'结束时间',meetingPoint:'集合地点',dismissalPoint:'解散地点',route:'路线',endNote:'说明'}[k]||k}：${v}`)));break;
    case 'precautions':content=h('div',null,h('h2',null,'注意事项'),h(Markdown,{value:a.precautions}));break;
    case 'organizers':content=h('div',null,h('h2',null,'组织人员'),...(a.organizers||[]).map((p,n)=>h('p',{key:n},`${p.role||''} ${p.names||''}`)));break;
    case 'contacts':content=h('p',{className:'preview-feed'},'联系方式 · QQ / 微信公众号 / 小红书');break;
    case 'spacer':content=h('div',{style:{height:48}});break;
   }
   return h('section',{key:i,style:{padding:'24px 16px',background:b.tone==='purple'?'#faf8fb':'white',maxWidth:b.width==='narrow'?620:'100%',margin:'auto'}},b.type!=='hero'&&b.title?h('h2',null,b.title):null,content);
  })
 );
}
export function registerLayoutPreview(){
 for(const name of ['pages','articles','activities'])CMS.registerPreviewTemplate(name,Preview);
 CMS.registerPreviewStyle('.layout-preview{font:16px/1.8 -apple-system,"Microsoft YaHei",sans-serif;color:#27222a;background:white;padding:24px}.layout-preview h1,.layout-preview h2,.layout-preview h3{font-family:SimSun,serif;color:#650052}.preview-grid{display:grid;gap:20px}.preview-feed{padding:20px;background:#f6f2f7;color:#650052}.preview-links{display:flex;gap:24px;color:#650052}.preview-hero{position:relative}.preview-hero img{width:100%;max-height:360px;object-fit:cover}.preview-hero h2{white-space:pre-line}.rich-import{overflow:auto}.rich-import img{max-width:100%;height:auto}',{raw:true});
}
