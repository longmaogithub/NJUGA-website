import CMS, {React} from '@sveltia/cms';
import {richTags,cleanStyle,safeRichImage,safeRichLink} from '../shared/rich-policy.mjs';
const h=React.createElement;
export function cleanPastedHTML(html) {
  const clean=window.DOMPurify.sanitize(html,{ALLOWED_TAGS:[...richTags,'h1'],ALLOWED_ATTR:['style','src','data-src','alt','href','colspan','rowspan'],ALLOW_DATA_ATTR:false,ADD_URI_SAFE_ATTR:['src','data-src']});
  const doc=new DOMParser().parseFromString(clean,'text/html');
  doc.body.querySelectorAll('*').forEach(el=>{
    const style=cleanStyle(el.getAttribute('style')||'');
    if(style)el.setAttribute('style',style);else el.removeAttribute('style');
    if(el.tagName==='IMG'){
      const src=el.getAttribute('src')||el.getAttribute('data-src')||'';
      el.removeAttribute('data-src');
      if(safeRichImage(src,true)){el.setAttribute('src',src);el.setAttribute('referrerpolicy','no-referrer');}
      else el.remove();
    }
    if(el.tagName==='A'){
      if(!safeRichLink(el.getAttribute('href')))el.removeAttribute('href');
      el.setAttribute('target','_blank');el.setAttribute('rel','noopener noreferrer');
    }
    if(el.tagName==='H1'){const replacement=doc.createElement('h2');replacement.innerHTML=el.innerHTML;replacement.setAttribute('style',style);el.replaceWith(replacement);}
  });
  return doc.body.innerHTML;
}
function XiumiControl({value='',onChange,forID,addFile,pickFile,getAsset}) {
  const editor=React.useRef(null);
  const [message,setMessage]=React.useState('');
  const [busy,setBusy]=React.useState(false);
  React.useEffect(()=>{
    if(editor.current && document.activeElement!==editor.current && editor.current.innerHTML!==value)editor.current.innerHTML=cleanPastedHTML(value||'');
  },[value]);
  const commit=html=>{const clean=cleanPastedHTML(html);if(editor.current)editor.current.innerHTML=clean;onChange(clean);};
  const paste=event=>{
    event.preventDefault();
    const data=event.clipboardData,html=data.getData('text/html');
    const plain=data.getData('text/plain');
    const fallback=plain.split('\n').map(line=>{const p=document.createElement('p');p.textContent=line;return p.outerHTML;}).join('');
    const clean=cleanPastedHTML(html||fallback);
    const selection=window.getSelection();
    if(selection.rangeCount && editor.current.contains(selection.anchorNode)){
      const range=selection.getRangeAt(0);range.deleteContents();const fragment=range.createContextualFragment(clean);const last=fragment.lastChild;range.insertNode(fragment);
      if(last){range.setStartAfter(last);range.collapse(true);selection.removeAllRanges();selection.addRange(range);}
      onChange(cleanPastedHTML(editor.current.innerHTML));
    }else commit((value||'')+clean);
    setMessage(html?'排版已粘贴。请检查图片；外链图片可转存或逐张替换。':'剪贴板只有纯文字，已按段落粘贴。请使用秀米的复制排版功能后重试。');
  };
  const doc=new DOMParser().parseFromString(value||'','text/html');
  const sources=[...new Set([...doc.images].map(img=>img.getAttribute('src')).filter(Boolean))];
  const replaceImage=(oldSrc,newSrc)=>{
    const parsed=new DOMParser().parseFromString(editor.current?.innerHTML||value||'','text/html');
    [...parsed.images].filter(img=>img.getAttribute('src')===oldSrc).forEach(img=>img.setAttribute('src',newSrc));commit(parsed.body.innerHTML);
  };
  const upload=async(src,file)=>{
    if(!file)return;if(!/^image\/(png|jpeg|webp|gif|avif)$/.test(file.type)||file.size>5242880){setMessage('请使用 5 MB 以内的 JPG、PNG、WebP、GIF 或 AVIF 图片。');return;}setBusy(true);
    try{replaceImage(src,await addFile(file));setMessage('图片已加入草稿，保存文章时一起上传。');}catch(error){setMessage('图片未上传，请重新选择文件。');}finally{setBusy(false);}
  };
  const localize=async()=>{
    setBusy(true);setMessage('正在转存图片…');let success=0,failed=0;
    for(const src of sources.filter(s=>s.startsWith('https://'))){
      try{
        const response=await fetch(src,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
        if(!response.ok)throw Error('download');const blob=await response.blob();
        const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif','image/avif':'avif'}[blob.type];
        if(!ext||blob.size>5242880)throw Error('format');
        replaceImage(src,await addFile(blob,{name:`xiumi-${crypto.randomUUID().slice(0,8)}.${ext}`}));success++;
      }catch{failed++;}
    }
    setMessage(`已转存 ${success} 张${failed?`；${failed} 张被图片源限制或超出大小，可上传替换`:''}。保存文章后生效。`);setBusy(false);
  };
  return h('div',{className:'xiumi-control'},
    h('p',{role:'status',hidden:!message},message),
    h('div',{id:forID,ref:editor,className:'xiumi-editor',contentEditable:!busy,suppressContentEditableWarning:true,role:'textbox','aria-label':'秀米排版正文','aria-multiline':true,onPaste:paste,onInput:e=>onChange(cleanPastedHTML(e.currentTarget.innerHTML)),onBlur:e=>commit(e.currentTarget.innerHTML),onClick:e=>{if(e.target.closest('a'))e.preventDefault();}}),
    h('div',{className:'xiumi-tools'},h('button',{type:'button',disabled:busy||!sources.some(s=>s.startsWith('https://')),onClick:localize},'转存外链图片'),h('span',null,'特殊微信组件和 SVG 动画不支持导入。')),
    sources.map((src,index)=>h('div',{className:'xiumi-image-row',key:src},
      h('img',{src:getAsset?.(src)?.url||src,alt:`正文图片 ${index+1}`,referrerPolicy:'no-referrer'}),
      h('span',null,`图片 ${index+1}${src.startsWith('https://')?' · 外链，可能过期或防盗链':''}`),
      h('label',null,'上传替换',h('input',{type:'file',accept:'.png,.jpg,.jpeg,.webp,.gif,.avif',disabled:busy,onChange:e=>upload(src,e.target.files[0])})),
      h('button',{type:'button',disabled:busy,onClick:async()=>{try{const picked=await pickFile({kind:'image',accept:'.png,.jpg,.jpeg,.webp,.gif,.avif',allowURL:false});if(picked?.value)replaceImage(src,picked.value);}catch(error){setMessage('图片未替换，请重新选择图片。');}}},'从图片库替换')
    ))
  );
}
export function registerXiumi(){CMS.registerFieldType('xiumi_html',XiumiControl);}
