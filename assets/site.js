'use strict';
// Preserve previously shared links to the old contact section.
if (location.pathname.endsWith('/about.html') && location.hash === '#join') {
  location.replace('join.html');
}
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const interactionAnimations = new Map();
function replayMotion(elements,frames,options={}) {
  if(motionPreference.matches || !Element.prototype.animate)return;
  elements.forEach((element,index)=>{
    interactionAnimations.get(element)?.cancel();
    const animation=element.animate(frames,{duration:380,delay:Math.min(index,3)*35,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards',...options});
    interactionAnimations.set(element,animation);
    const clear=()=>{if(interactionAnimations.get(element)===animation)interactionAnimations.delete(element);};
    animation.onfinish=clear;animation.oncancel=clear;
  });
}
motionPreference.addEventListener('change',()=>{if(motionPreference.matches){for(const a of interactionAnimations.values())a.cancel();interactionAnimations.clear();}});
const mobileNav = document.querySelector('.mobile-nav');
if (mobileNav) {
  const menu=mobileNav.querySelector('.mobile-menu');
  let closing;
  const cancelClose=()=>{closing?.cancel();closing=null;};
  mobileNav.addEventListener('toggle',()=>{
    if(mobileNav.open){
      replayMotion([menu],[{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'translateY(0)'}],{duration:260});
      replayMotion([...menu.querySelectorAll('li')],[{opacity:0,transform:'translateX(16px)'},{opacity:1,transform:'translateX(0)'}]);
    }else{cancelClose();for(const [el,a] of interactionAnimations)if(menu.contains(el)||el===menu)a.cancel();}
  });
  mobileNav.querySelector('summary').addEventListener('click',event=>{
    if(motionPreference.matches||!Element.prototype.animate||!mobileNav.open)return;
    event.preventDefault();
    if(closing){cancelClose();replayMotion([menu],[{opacity:.3},{opacity:1}],{duration:150});return;}
    for(const [el,a] of interactionAnimations)if(menu.contains(el)||el===menu)a.cancel();
    const animation=menu.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-8px)'}],{duration:150,easing:'ease-out'});
    closing=animation;
    animation.onfinish=()=>{if(closing===animation){closing=null;mobileNav.open=false;}};
  });
  motionPreference.addEventListener('change',()=>{if(closing){cancelClose();mobileNav.open=false;}});
  mobileNav.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      cancelClose();mobileNav.open = false;
      mobileNav.querySelector('summary').focus();
    }
  });
  mobileNav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => { mobileNav.open = false; }));
  matchMedia('(min-width: 992px)').addEventListener('change', event => { if (event.matches) mobileNav.open = false; });
}
for (const collection of document.querySelectorAll('[data-collection]')) {
  const tools = collection.querySelector('[data-filters]');
  const buttons = [...tools.querySelectorAll('[data-filter]')];
  const search = tools.querySelector('input');
  const items = [...collection.querySelectorAll('[data-item]')];
  const count = collection.querySelector('[data-count]');
  const empty = collection.querySelector('[data-empty]');
  let category = '全部';
  const update = (animate = false) => {
    const query = search.value.trim().toLocaleLowerCase();
    let visible = 0;
    for (const item of items) {
      const show = (category === '全部' || item.dataset.category === category) && item.dataset.search.toLocaleLowerCase().includes(query);
      item.hidden = !show;
      if (show) visible++;
    }
    for (const button of buttons) {
      const active = button.dataset.filter === category;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    count.textContent = `找到 ${visible} 篇文章`;
    empty.hidden = visible !== 0;
    if(animate){
      const shown=items.filter(item=>!item.hidden);
      shown.forEach(item=>{item.dataset.interactionMotion='true';item.getAnimations().forEach(a=>a.cancel());});
      replayMotion(shown,[{opacity:.15,transform:'translateY(18px)'},{opacity:1,transform:'translateY(0)'}]);
    }
  };
  buttons.forEach(button => button.addEventListener('click', () => {category = button.dataset.filter; update(true);}));
  search.addEventListener('input', () => update(false));
  tools.hidden = false;
  count.hidden = false;
  update();
}
for (const button of document.querySelectorAll('[data-copy]')) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const status = button.parentElement.querySelector('.copy-status');
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      status.textContent = '群号已复制，在 QQ 中搜索即可加群。';
    } catch {
      status.textContent = `请长按或选中群号 ${button.dataset.copy} 手动复制。`;
    }
  });
}

// Optional motion: content is visible even when JS or browser APIs are absent.
// Animate below-fold blocks once; never delay the hero or article text.
(() => {
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const seen = new WeakSet();
  const running = new Map();
  let observer;
  const targets = [...document.querySelectorAll('.section-heading, .activity-row, .story, .gallery-grid figure, .purpose-grid article, .block-grid article, .block-gallery figure, .about-overview, .contact-panel')];
  const stop = () => {
    observer?.disconnect();
    for (const animation of running.values()) animation.cancel();
    running.clear();
  };
  const start = () => {
    stop();
    if (preference.matches || navigator.connection?.saveData) return;
    const sampled = new WeakSet();
    observer = new IntersectionObserver(entries => {
      let order = 0;
      for (const entry of entries) {
        const initial = !sampled.has(entry.target);
        sampled.add(entry.target);
        if (!entry.isIntersecting) continue;
        const element = entry.target;
        observer.unobserve(element);
        if (seen.has(element)) continue;
        seen.add(element);
        if (initial || element.dataset.interactionMotion) continue;
        if (element.contains(document.activeElement)) continue;
        const animation = element.animate([
          {opacity: 0.12, transform: 'translateY(32px)'},
          {opacity: 1, transform: 'translateY(0)'}
        ], {duration: 680, delay: Math.min(order++, 2) * 65, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards'});
        running.set(element, animation);
        const clear = () => { if (running.get(element) === animation) running.delete(element); };
        animation.onfinish = clear;
        animation.oncancel = clear;
      }
    }, {threshold: 0.08});
    // Let the browser report visibility; do not force a synchronous layout.
    for (const element of targets) {
      if (seen.has(element)) continue;
      observer.observe(element);
    }
  };
  document.addEventListener('focusin', event => {
    for (const [element, animation] of running) if (element.contains(event.target)) animation.cancel();
  });
  preference.addEventListener('change', start);
  addEventListener('pagehide', stop);
  addEventListener('pageshow', event => { if (event.persisted) start(); });
  addEventListener('beforeprint', stop);
  addEventListener('afterprint', start);
  start();
})();
