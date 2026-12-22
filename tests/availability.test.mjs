import test from 'node:test';
import assert from 'node:assert/strict';
import {cartItems,acceptSnapshot,shortText,addLinkedItem} from '../app/_source/availability.mjs';
import * as availability from '../app/_source/availability.mjs';

test('an expired cart promise cannot keep advertising a ready kit after refresh fails',()=>{
 const key=JSON.stringify([{product_id:'brunnet',quantity:1}]);
 const value={checked_at:1000,can_pay:true,text:'Отправка в течение одного рабочего дня после оплаты.',
  lines:[{product_id:'brunnet',status:'ready'}]};
 const cache={key,value};
 assert.equal(availability.currentQuote(cache,key,1120_000),value);
 assert.equal(availability.currentQuote(cache,key,1121_000),null);
 assert.equal(availability.currentQuote(cache,key,1800_000),null);
});

test('a cart promise must match the current basket and have a valid observation time',()=>{
 const value={checked_at:1000,lines:[{product_id:'brunnet',status:'ready'}]};
 assert.equal(availability.currentQuote({key:'old',value},'new',1001_000),null);
 assert.equal(availability.currentQuote({key:'same',value:{...value,checked_at:'invalid'}},'same',1001_000),null);
 assert.equal(availability.currentQuote({key:'same',value},'same',999_000),null);
 assert.equal(availability.currentQuote(null,'same',1001_000),null);
});

test('a newer stock observation invalidates the old ready promise even within its time limit',()=>{
 const value={checked_at:1000,lines:[{product_id:'brunnet',status:'ready'}]};
 assert.equal(availability.currentQuote({key:'same',value},'same',1010_000,1005),null);
 assert.equal(availability.currentQuote({key:'same',value},'same',1010_000,1000),value);
});

test('selling the last kit invalidates an open cart even before the sheet observation changes',()=>{
 const key=JSON.stringify([{product_id:'brunnet',quantity:1}]);
 const ready={checked_at:1000,lines:[{product_id:'brunnet',status:'ready'}]};
 const cached={key,value:ready,catalogueVersion:'last-kit-ready'};
 assert.equal(availability.currentQuote(cached,key,1010_000,1000,'last-kit-ready'),ready);
 assert.equal(availability.currentQuote(cached,key,1010_000,1000,'last-kit-paid'),null);
 const assembled={...ready,lines:[{product_id:'brunnet',status:'made_to_order'}]};
 assert.equal(availability.currentQuote({key,value:assembled,catalogueVersion:'last-kit-paid'},key,1010_000,1000,'last-kit-paid'),assembled);
});

test('cart quantities belong to the purchase, never to public warehouse stock',()=>{
 const storage={getItem:()=>JSON.stringify([['blondie',2],['brunnet',1]])};
 assert.deepEqual(cartItems(storage),[{product_id:'blondie',quantity:2},{product_id:'brunnet',quantity:1}]);
 assert.deepEqual(cartItems({getItem:()=>'{broken'}),[]);
});
test('late network response cannot replace a newer request',()=>{
 assert.equal(acceptSnapshot({request:3,value:'new'},{request:2,value:'old'}).value,'new');
 assert.equal(acceptSnapshot({request:2,value:'old'},{request:3,value:'new'}).value,'new');
});
test('status output uses labels and time only; no invented stock counters',()=>{
 assert.equal(shortText({label:'Под заказ',text:'Сборка 2–7 рабочих дней после оплаты.',qty:99}),'Под заказ\nСборка 2–7 рабочих дней после оплаты.');
});
test('a website add link preserves the existing basket without duplicate addition on reload',()=>{
 let value=JSON.stringify([['brunnet',1]]);
 const storage={getItem:()=>value,setItem:(_,s)=>value=s};
 const url=new URL('https://glamstraz.ru/app/?item=blondie&add=1');
 addLinkedItem(storage,url);
 assert.deepEqual(JSON.parse(value),[['brunnet',1],['blondie',1]]);
 assert.equal(url.searchParams.has('add'),false);
 addLinkedItem(storage,url);
 assert.deepEqual(JSON.parse(value),[['brunnet',1],['blondie',1]]);
});

test('warehouse-only mode shows the approved banner and maps red and green statuses without counts',()=>{
 const banner={title:'К заказу доступны наборы из наличия',text:'Сборку других сюжетов планируем возобновить в середине февраля.'};
 assert.equal(availability.stockBanner({banner}),banner);
 assert.equal(availability.stockBanner({}),null);
 assert.equal(availability.statusTone({status:'ready'}),'ready');
 assert.equal(availability.statusTone({status:'sold_out'}),'sold_out');
 assert.equal(availability.statusTone({status:'checking'}),'');
});

test('warehouse-only purchase rejects a last-unit quote that changed to sold out',()=>{
 const cart=[{product_id:'lisa',quantity:1}];
 assert.equal(availability.canContinue({can_pay:false,lines:[{product_id:'lisa',status:'sold_out'}]},cart),false);
 assert.equal(availability.canContinue({can_pay:true,lines:[{product_id:'lisa',status:'ready',pickup_location:'warehouse'}]},cart),true);
 assert.equal(availability.canContinue({can_pay:true,lines:[{product_id:'lisa',status:'ready',pickup_location:'arrange'}]},cart),false);
});
