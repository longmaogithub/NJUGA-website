export const sectionTypes=['hero','text','rich','image','text_image','cards','gallery','links','articles','activities','body','itinerary','precautions','organizers','contacts','spacer'];
export const builtinFiles={home:'index.html',about:'about.html',join:'join.html',gallery:'gallery.html',activities:'activities.html',journal:'journal.html'};
export const pageFile=page=>(Object.hasOwn(builtinFiles,page.slug)?builtinFiles[page.slug]:null)||`page-${page.slug}.html`;
export function validateSections(sections){
  if(sections==null)return;
  if(!Array.isArray(sections)||sections.length>80)throw Error('页面模块须为列表，最多 80 项');
  for(const block of sections){
    if(!block||!sectionTypes.includes(block.type))throw Error('未知页面模块');
    for(const key of ['title','eyebrow','body','html','image','caption','link','label'])if(block[key]!=null&&(typeof block[key]!=='string'||block[key].length>200000))throw Error(`模块 ${key} 格式无效`);
    if(block.columns!=null&&block.columns!==''&&![1,2,3,4].includes(Number(block.columns)))throw Error('列数须为 1–4');
    if(block.position!=null&&block.position!==''&&!['left','right'].includes(block.position))throw Error('图文位置无效');
    if(block.width!=null&&block.width!==''&&!['standard','narrow','wide'].includes(block.width))throw Error('模块宽度无效');
    if(block.items!=null&&(!Array.isArray(block.items)||block.items.length>200))throw Error('模块条目最多 200 项');
    for(const item of block.items||[]){
      if(!item||typeof item!=='object'||Array.isArray(item))throw Error('模块条目格式无效');
      for(const key of ['title','body','image','caption','link','label'])if(item[key]!=null&&(typeof item[key]!=='string'||item[key].length>200000))throw Error(`条目 ${key} 格式无效`);
    }
    if(block.limit!=null&&block.limit!==''&&(!Number.isInteger(Number(block.limit))||Number(block.limit)<1||Number(block.limit)>200))throw Error('展示数量须为 1–200');
  }
}
