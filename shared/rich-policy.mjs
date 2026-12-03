export const richTags = ['section','div','span','p','br','strong','b','em','i','u','s','h2','h3','h4','h5','h6','blockquote','ul','ol','li','a','img','figure','figcaption','hr','table','thead','tbody','tr','th','td','sup','sub','pre','code'];
const length = /^(?:0|\d+(?:\.\d+)?(?:px|em|rem|%))(?:\s+(?:0|\d+(?:\.\d+)?(?:px|em|rem|%))){0,3}$/;
const color = /^(?:#[\da-f]{3,8}|[a-z]+|rgba?\([\d\s.,%]+\))$/i;
export const richStyles = {
  color:[color], 'background-color':[color], 'font-size':[length], 'line-height':[/^(?:normal|\d+(?:\.\d+)?(?:px|em|rem|%)?)$/],
  'font-family':[/^[\w\s,'"\u3400-\u9fff-]+$/], 'font-weight':[/^(?:normal|bold|[1-9]00)$/], 'font-style':[/^(?:normal|italic)$/],
  'text-align':[/^(?:left|center|right|justify)$/], 'text-decoration':[/^(?:none|underline|line-through)$/], 'letter-spacing':[length], 'text-indent':[length],
  padding:[length], margin:[length], 'padding-top':[length], 'padding-bottom':[length], 'padding-left':[length], 'padding-right':[length],
  'margin-top':[length], 'margin-bottom':[length], 'margin-left':[length,/^auto$/], 'margin-right':[length,/^auto$/],
  width:[length,/^auto$/], 'max-width':[length], 'min-width':[length], height:[length,/^auto$/],
  'border-radius':[length], border:[/^(?:\d+(?:\.\d+)?px)\s+(?:solid|dashed|dotted|double)\s+(?:#[\da-f]{3,8}|[a-z]+|rgba?\([\d\s.,%]+\))$/i],
  'border-color':[color], 'border-width':[length], 'border-style':[/^(?:solid|dashed|dotted|double|none)$/],
  display:[/^(?:block|inline|inline-block|flex|inline-flex|table|table-cell)$/],
  'vertical-align':[/^(?:top|middle|bottom|baseline)$/], 'flex-direction':[/^(?:row|column)$/], 'flex-wrap':[/^(?:wrap|nowrap)$/],
  'justify-content':[/^(?:center|flex-start|flex-end|space-between|space-around)$/], 'align-items':[/^(?:center|flex-start|flex-end|stretch)$/], gap:[length]
};
export function cleanStyle(style='') {
  return style.split(';').map(part=>{
    const colon=part.indexOf(':');if(colon<0)return '';
    const key=part.slice(0,colon).trim().toLowerCase(),value=part.slice(colon+1).trim();
    return richStyles[key]?.some(re=>re.test(value))?`${key}:${value}`:'';
  }).filter(Boolean).join(';');
}
export function safeRichImage(src='', draft=false) {
  if(draft && /^blob:/.test(src))return true;
  if(/^\/?assets\/images\/[^\\<>"|?*\x00-\x1f]+\.(png|jpe?g|webp|gif|avif)$/i.test(src)&&!src.includes('..'))return true;
  try{const url=new URL(src);return url.protocol==='https:'&&!url.username&&!url.password;}catch{return false;}
}
export function safeRichLink(href='') {
  return /^https:\/\/[^\s]+$/.test(href)||/^mailto:[^\s]+$/.test(href)||/^(?:#[\w-]+|(?:[a-z0-9-]+\.html)(?:#[\w-]+)?)$/.test(href);
}
