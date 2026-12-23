// Shared storefront adapter. Stock quantities never enter this browser module.
const API='https://glam-bot-production-ce69.up.railway.app/api/availability';
const CODES={'coca-cola':1,'dior-shoes':2,'shitt-happens':3,nevalyshka:4,petyshok:5,'dior-pink':6,blondie:7,brunnet:8,baddie:9,'bitch-blonde':10,'bitch-brunnet':11,croissant:12,'espresso-martini':13,porsche:14,'porsche-brown':15,mac:16,barbie:17,'ma-cherie':18,lisa:19,bear:20,'no-bra':21,dollar:22,slay:23};
const UNKNOWN={status:'checking',label:'Проверяем наличие',text:'Не удалось подтвердить наличие. Попробуйте чуть позже.',action:'Проверяем наличие'};

export function promotionBanner(campaign={},now=Date.now()){
 const pct=Number(campaign.sale),start=Number(campaign.sf||0),end=Number(campaign.su||0);
 if(!Number.isInteger(pct)||pct<1||pct>50||!Number.isFinite(start)||!Number.isFinite(end)
  ||(start&&now<start*1000)||(end&&now>end*1000))return '';
 const date=end?new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long'}).format(new Date(end*1000)):'';
 return `<section class="glam-sale-banner" aria-label="Скидка ${pct}% на все сюжеты">
 <div class="glam-sale-heading"><span>на все сюжеты</span><strong>−${pct}%</strong></div>
 <div class="glam-sale-copy">${date?`<p class="glam-sale-date">До ${date} включительно</p>`:''}
 <p>Скидка применится при оформлении заказа</p><small>Подарочные сертификаты без скидки</small></div></section>`;
}

export function cartItems(storage){
 try{
  const rows=JSON.parse(storage.getItem('glam.cart.v1')||'[]');
  if(!Array.isArray(rows))return [];
  return rows.filter(r=>Array.isArray(r)&&CODES[r[0]]&&Number.isInteger(r[1])&&r[1]>0&&r[1]<=5)
   .map(([product_id,quantity])=>({product_id,quantity}));
 }catch{return [];}
}
export function stockBanner(data){
 const banner=data?.banner;
 return typeof banner?.title==='string'&&typeof banner.text==='string'?banner:null;
}
export function statusTone(item){
 return item.status==='ready'?'ready':item.status==='sold_out'?'sold_out':'';
}
export function canContinue(quote,cart){
 return !!(quote?.can_pay&&quote.lines?.length===cart.length&&cart.every(({product_id})=>
  quote.lines.some(line=>line.product_id===product_id&&line.status==='ready'&&line.pickup_location==='warehouse')));
}
export function acceptSnapshot(current,incoming){return !current||incoming.request>=current.request?incoming:current;}
export function shortText(item){return `${item.label}\n${item.text}`;}
function fresh(value,now=Date.now()){
 const age=now/1000-Number(value?.checked_at);
 return Number.isFinite(age)&&age>=0&&age<=120;
}
export function currentQuote(cache,key,now=Date.now(),latestObservation=0,latestVersion=''){
 const value=cache?.value;
 return cache?.key===key&&Array.isArray(value?.lines)&&fresh(value,now)
  &&Number(value.checked_at)>=Number(latestObservation||0)
  &&(!latestVersion||cache.catalogueVersion===latestVersion)?value:null;
}
export function addLinkedItem(storage,url){
 const id=url.searchParams.get('item');
 if(url.searchParams.get('add')!=='1'||!CODES[id])return;
 const rows=cartItems(storage);
 if(rows.reduce((n,r)=>n+r.quantity,0)<10){
  const row=rows.find(r=>r.product_id===id);
  if(row)row.quantity=Math.min(5,row.quantity+1);else rows.push({product_id:id,quantity:1});
  storage.setItem('glam.cart.v1',JSON.stringify(rows.map(r=>[r.product_id,r.quantity])));
 }
 url.searchParams.delete('add');
}
const bindWords=text=>text.replace(/(^|\s)(в|во|на|с|со|к|ко|от|до|за|по|у|о|об|при|без|для|и|а|но)\s+/giu,'$1$2\u00a0');
const telegram=items=>'https://t.me/glamstraz_bot?start=c_'+items.map(r=>CODES[r.product_id]+(r.quantity>1?'x'+r.quantity:'')).join('-');

export function start(){
 if(window.__glamAvailability)return;window.__glamAvailability=true;
 try{
  const url=new URL(location.href);addLinkedItem(localStorage,url);
  if(url.href!==location.href)history.replaceState(history.state,'',url);
 }catch{}
 const style=document.createElement('link');style.rel='stylesheet';
 style.href=new URL('./availability-886d7cda668a.css',import.meta.url).href;document.head.append(style);
 let snapshot=null,items=new Map(),cartQuote=null,cartKey='',cartRequest=0,request=0,renderQueued=false;
 const pendingButtons=new WeakSet(),approvedButtons=new WeakSet();
 function valid(){return fresh(snapshot?.value);}
 function get(id){return valid()?items.get(id)||UNKNOWN:UNKNOWN;}
 function setText(node,text){text=bindWords(text);if(node.textContent!==text)node.textContent=text;}
 function status(host,item,after){
  let node=host.querySelector(':scope > .glam-availability');
  if(!node){node=document.createElement('p');node.className='glam-availability';if(after)after.after(node);else host.append(node);}
  node.dataset.status=item.status;node.dataset.tone=statusTone(item);setText(node,shortText(item));return node;
 }
 function rows(){try{return cartItems(localStorage);}catch{return [];}}
 function renderStockBanner(banner){
  document.documentElement.classList.toggle('glam-warehouse-only',!!banner);
  for(const host of [document.querySelector('#catalog > .container'),document.querySelector('.screen--home'),
   document.querySelector('.product__body')].filter(Boolean)){
   let note=host.querySelector(':scope > .glam-stock-banner');
   if(!banner){note?.remove();continue;}
   if(!note){
    note=document.createElement('aside');
    note.className='glam-stock-banner';
    const title=document.createElement('strong'),text=document.createElement('p');
    note.append(title,text);
    const insertion=host.querySelector('.catalog__head, :scope > .chips, :scope > .glam-availability, :scope > .product__buy');
    if(insertion)insertion.before(note);else host.prepend(note);
   }
   setText(note.firstElementChild,banner.title);setText(note.lastElementChild,banner.text);
  }
 }
 function render(){
  const visibleQuote=currentQuote(cartQuote,JSON.stringify(rows()),Date.now(),snapshot?.value.checked_at,snapshot?.value.version);
  const saleMarkup=promotionBanner(snapshot?.value.sale||{});
  const banner=stockBanner(snapshot?.value);
  renderStockBanner(banner);
  for(const host of [document.querySelector('#catalog'),document.querySelector('.screen--home'),document.querySelector('.product__body')].filter(Boolean)){
   let notice=host.querySelector(':scope > .glam-sale-note');
   if(!saleMarkup){notice?.remove();continue;}
   if(!notice){notice=document.createElement('div');notice.className='glam-sale-note';host.prepend(notice);}
   if(notice.dataset.markup!==saleMarkup){notice.innerHTML=bindWords(saleMarkup);notice.dataset.markup=saleMarkup;}
  }
  if(saleMarkup)document.querySelector('.screen--home .hero__sale')?.remove();
  for(const card of document.querySelectorAll('.painting[data-id],.card[data-id]')){
   const item=get(card.dataset.id),caption=card.querySelector('.painting__caption,.card__cap');
   if(!caption)continue;
   status(caption,item,caption.querySelector('.painting__price,.card__meta'));
   if(card.classList.contains('painting')){
    let buy=caption.querySelector('.glam-buy');
    if(item.status==='sold_out'||item.status==='checking'&&(banner||!valid())){buy?.remove();continue;}
    if(!buy){buy=document.createElement('a');buy.className='glam-buy';buy.dataset.stockProduct=card.dataset.id;caption.append(buy);}
    buy.href=item.status==='ready'||item.status==='made_to_order'?`/app/?item=${encodeURIComponent(card.dataset.id)}&add=1`:telegram([{product_id:card.dataset.id,quantity:1}]);
    setText(buy,item.action);
   }
  }
  const product=document.querySelector('.product');
  if(product){
   const id=product.querySelector('[data-act="share"][data-id]')?.dataset.id;
   const line=visibleQuote?.lines.find(l=>l.product_id===id);
   if(id){
    const item=line||get(id),body=product.querySelector('.product__body');
    status(body,item,body.querySelector('.product__buy'));
    const button=document.querySelector('[data-cta] [data-act="add"]');
    if(button){
     setText(button.querySelector('span'),item.action);
     button.disabled=item.status==='sold_out'||item.status==='checking'&&(banner||!valid());
     if(button.disabled)button.closest('[data-cta]')?.querySelector(':scope > .glam-stock-error')?.remove();
    }
    let urgent=body.querySelector('.glam-deadline');
    if(item.status==='made_to_order'){
     if(!urgent){urgent=document.createElement('a');urgent.className='glam-deadline glam-buy';body.querySelector('.glam-availability').after(urgent);}
     const cart=rows();if(!cart.some(r=>r.product_id===id))cart.push({product_id:id,quantity:1});
     urgent.href=telegram(cart);setText(urgent,'Нужен набор к определённой дате? Напишите нам до оплаты — проверим, сможем ли отправить раньше.');
    }else urgent?.remove();
   }
  }
  for(const p of document.querySelectorAll('.fold__body p')){
   if(p.textContent.startsWith('Подготовка заказа к отправке занимает'))setText(p,'Срок подготовки указан в карточке выбранного сюжета и перед оплатой. Время доставки рассчитывается отдельно.');
   if(p.dataset.stockOriginal || /Если набор под заказ|сборка 2–7 рабочих дней после оплаты/.test(p.textContent)){
    p.dataset.stockOriginal??=p.textContent;
    setText(p,banner?'Готовый набор можно забрать со склада после оплаты. Адрес и часы работы указаны при выборе самовывоза.':p.dataset.stockOriginal);
   }
  }
  for(const line of document.querySelectorAll('.line')){
   const id=line.querySelector('[data-id]')?.dataset.id,body=line.querySelector('.line__info');
   const quoteLine=visibleQuote?.lines.find(l=>l.product_id===id);
   if(id&&body)status(body,quoteLine||get(id),body.querySelector('.line__price'));
  }
  const cart=rows(),key=JSON.stringify(cart);
  const container=document.querySelector('[data-cart-body]')||document.querySelector('.page:has([data-act="submit"])');
  if(container&&cart.length){
   let total=container.querySelector(':scope > .glam-dispatch');
   if(!total){total=document.createElement('p');total.className='glam-dispatch';container.append(total);}
   const quote=visibleQuote;
   setText(total,quote?`Общий срок: ${quote.text}`:'Срок проверим перед оплатой. Корзина сохранена.');
   for(const button of container.querySelectorAll('[data-act="checkout"], [data-act="submit"]')){
    button.disabled=!!banner&&!!quote&&!quote.can_pay;
   }
  }
  if(key!==cartKey){cartKey=key;cartQuote=null;if(cart.length)refreshCart(cart,key);}
 }
 function schedule(){if(renderQueued)return;renderQueued=true;requestAnimationFrame(()=>{renderQueued=false;render();});}
 async function requestQuote(cart){
  const r=await fetch(API+'/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:cart}),signal:AbortSignal.timeout(6000)});
  if(!r.ok)throw Error('quote unavailable');
  return r.json();
 }
 async function refreshCart(cart,key){
  const current=++cartRequest,catalogueVersion=snapshot?.value.version;
  try{
   const value=await requestQuote(cart);if(current!==cartRequest||JSON.stringify(rows())!==key)return;
   cartQuote={key,value,catalogueVersion};schedule();
  }catch{if(current===cartRequest)cartQuote=null;schedule();}
 }
 async function refresh(){
  const current=++request;
  try{
   const r=await fetch(API,{cache:'no-store',signal:AbortSignal.timeout(6000)});
   if(!r.ok)throw Error('catalogue unavailable');
   const value=await r.json();if(!Array.isArray(value.items))throw Error('invalid catalogue');
   snapshot=acceptSnapshot(snapshot,{request:current,value});
   if(snapshot.request===current)items=new Map(value.items.map(l=>[l.product_id,l]));
  }catch{}
  const cart=rows();if(cart.length)refreshCart(cart,JSON.stringify(cart));schedule();
 }
 function continueInTelegram(message,cart=rows()){
  let box=document.querySelector('.glam-stock-request');
  if(!box){box=document.createElement('div');box.className='glam-stock-request';
   box.setAttribute('role','status');(document.querySelector('[data-cta]')||document.body).prepend(box);}
  box.replaceChildren();const p=document.createElement('p');setText(p,message);box.append(p);
  const link=document.createElement('a');link.href=telegram(cart);link.className='glam-buy';
  setText(link,'Уточнить срок в Telegram');box.append(link);
 }
 function showStockError(button,message){
  const host=button.closest('.painting__caption, [data-cta], [data-cart-body], .page')||button.parentElement;
  let note=host.querySelector(':scope > .glam-stock-error');
  if(!note){
   note=document.createElement('p');note.className='glam-stock-error';
   note.setAttribute('role','status');host.append(note);
  }
  setText(note,message);
 }
 async function checkAction(button,cart){
  if(pendingButtons.has(button))return;
  pendingButtons.add(button);
  const previousCart=JSON.stringify(rows());
  try{
   const quote=await requestQuote(cart);
   if(!button.isConnected||JSON.stringify(rows())!==previousCart)return;
   if(!canContinue(quote,cart)){
    showStockError(button,quote.lines?.some(line=>line.status==='sold_out')?
     'Набор закончился. Выберите другой сюжет.':'Не удалось подтвердить наличие. Попробуйте ещё раз.');
    await refresh();
    return;
   }
   button.closest('.painting__caption, [data-cta], [data-cart-body], .page')?.querySelector(':scope > .glam-stock-error')?.remove();
   if(button instanceof HTMLAnchorElement){
    location.assign(button.href);
   }else{
    approvedButtons.add(button);
    try{button.click();}finally{approvedButtons.delete(button);}
   }
  }catch{
   if(button.isConnected)showStockError(button,'Не удалось подтвердить наличие. Попробуйте ещё раз.');
  }finally{pendingButtons.delete(button);}
 }
 document.addEventListener('click',event=>{
  const button=event.target.closest('[data-act], [data-stock-product]');if(!button)return;
  if(approvedButtons.has(button)){schedule();return;}
  const action=button.dataset.act;
  const product=button.dataset.stockProduct||
   (['add','inc'].includes(action)?button.dataset.id:null);
  const banner=stockBanner(snapshot?.value);
  if(banner&&(product||['checkout','submit'].includes(action))){
   event.preventDefault();
   event.stopImmediatePropagation();
   const current=rows();
   const cart=product?[{product_id:product,quantity:1+(current.find(row=>row.product_id===product)?.quantity||0)}]:current;
   if(cart.length)checkAction(button,cart);
   return;
  }
  if(button.dataset.act==='add'&&['checking','preorder'].includes(get(button.dataset.id).status)){
   event.preventDefault();event.stopImmediatePropagation();
   const cart=rows();if(!cart.some(r=>r.product_id===button.dataset.id))cart.push({product_id:button.dataset.id,quantity:1});
   continueInTelegram(get(button.dataset.id).text,cart);return;
  }
  if(['add','inc','dec'].includes(button.dataset.act))setTimeout(schedule,0);
  if(button.dataset.act!=='submit')return;
  const q=currentQuote(cartQuote,JSON.stringify(rows()),Date.now(),snapshot?.value.checked_at,snapshot?.value.version);
  if(!q||!q.can_pay){
   event.preventDefault();event.stopImmediatePropagation();
   continueInTelegram(q?.text||'Не удалось проверить срок отправки. Продолжите в Telegram: корзина сохранена.');
  }
 },true);
 new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true});
 window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
 window.addEventListener('storage',()=>{cartKey='';refresh();});
 setInterval(()=>{if(!document.hidden)refresh();},15000);refresh();schedule();
}
if(typeof window!=='undefined')start();
