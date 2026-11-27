import test from 'node:test';
import assert from 'node:assert/strict';
import * as bootstrap from '../app/_source/bootstrap.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
import * as availability from '../app/_source/availability.mjs';

const campaign={sale:'15',sf:String(Date.parse('2026-11-27T00:00:00+03:00')/1000),su:String(Date.parse('2026-11-29T23:59:59+03:00')/1000)};
test('direct website and Telegram app entry use the current server discount without losing the selected cart',()=>{
 assert.equal(typeof bootstrap.applyShopSale,'function');
 const url=new URL('https://glamstraz.ru/app/?item=brunnet&add=1&m=kb&sale=7');
 bootstrap.applyShopSale(url,campaign,Date.parse('2026-11-27T10:00:00+03:00'));
 assert.equal(url.searchParams.get('sale'),'15');
 assert.equal(url.searchParams.get('su'),campaign.su);
 for(const [key,value] of [['item','brunnet'],['add','1'],['m','kb']])assert.equal(url.searchParams.get(key),value);
});
test('promotion stops at Moscow midnight after Sunday and obsolete URL discounts are removed',()=>{
 const url=new URL('https://glamstraz.ru/app/?sale=15&su='+campaign.su);
 bootstrap.applyShopSale(url,campaign,Date.parse('2026-11-30T00:00:00+03:00'));
 assert.equal(url.searchParams.has('sale'),false);
});
test('an invalid public percentage cannot become a displayed checkout discount',()=>{
 const url=new URL('https://glamstraz.ru/app/?item=lisa&sale=99');
 bootstrap.applyShopSale(url,{sale:'99'});
 assert.equal(url.searchParams.has('sale'),false);
 assert.equal(url.searchParams.get('item'),'lisa');
});
test('the prominent promotion explains scope, deadline and checkout application',()=>{
 assert.equal(typeof availability.promotionBanner,'function');
 const html=availability.promotionBanner(campaign,Date.parse('2026-11-27T12:00:00+03:00'));
 for(const text of ['−15%','на все сюжеты','29 ноября','Скидка применится при оформлении заказа','сертификаты'])assert.ok(html.includes(text),text);
 assert.equal(availability.promotionBanner(campaign,Date.parse('2026-11-30T00:00:00+03:00')),'');
});
test('the actual built shop keeps catalogue prices and discounts only the checkout total',()=>{
 const html=fs.readFileSync(new URL('../app/index.html',import.meta.url),'utf8');
 const entry=html.match(/\.\/assets\/(checkout-bootstrap-[^"']+\.js)/)[1];
 const startup=fs.readFileSync(new URL('../app/assets/'+entry,import.meta.url),'utf8');
 const bundleName=startup.match(/import\('\.\/(checkout-prices-[^']+)'\)/)[1];
 const bundle=fs.readFileSync(new URL('../app/assets/'+bundleName,import.meta.url),'utf8');
 const a=bundle.indexOf('Ye='),b=bundle.indexOf(',zr=',a);
 const cataloguePrice=vm.runInNewContext('('+bundle.slice(a+3,b)+')',{V:String,ae:()=>15,Je:()=>5091});
 assert.equal(cataloguePrice(5990),'5990');
 const c=bundle.indexOf('total:()=>'),d=bundle.indexOf(',entries:',c);
 const total=vm.runInNewContext('('+bundle.slice(c+6,d)+')',{
  re:new Map([['brunnet',2]]),Fe:new Map([['brunnet',{price:5990}]]),Je:price=>Math.floor(price*85/100)
 });
 assert.equal(total(),10182);
});
