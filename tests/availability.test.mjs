import test from 'node:test';
import assert from 'node:assert/strict';
import {cartItems,acceptSnapshot,shortText,addLinkedItem} from '../app/_source/availability.mjs';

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
