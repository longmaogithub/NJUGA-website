import sanitizeHtml from 'sanitize-html';
import {richTags,richStyles,safeRichImage,safeRichLink} from '../shared/rich-policy.mjs';
export function renderRichHTML(value='') {
  return sanitizeHtml(value,{
    allowedTags:richTags,allowedAttributes:{'*':['style'],a:['href','target','rel'],img:['src','alt','loading','decoding','referrerpolicy'],td:['colspan','rowspan'],th:['colspan','rowspan']},
    allowedStyles:{'*':richStyles},allowedSchemes:['https','mailto'],allowProtocolRelative:false,
    transformTags:{
      h1:'h2',
      img(tag,a){const src=a.src||a['data-src']||'';return safeRichImage(src)?{tagName:'img',attribs:{src:src.replace(/^\/assets\//,'assets/'),alt:a.alt||'文章配图',style:a.style||'',loading:'lazy',decoding:'async',referrerpolicy:'no-referrer'}}:{tagName:'span',attribs:{}};},
      a(tag,a){return {tagName:'a',attribs:safeRichLink(a.href)?{href:a.href,target:'_blank',rel:'noopener noreferrer',style:a.style||''}:{}};}
    }
  });
}
