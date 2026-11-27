import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

test('published app pickup FAQ uses the warehouse and keeps made-to-order conditional',()=>{
 execFileSync(process.execPath,['scripts/build-checkout-bootstrap.mjs']);
 const html=fs.readFileSync('app/index.html','utf8');
 const bootstrap=fs.readFileSync('app/'+html.match(/src="\.\/(assets\/checkout-bootstrap-[^"]+)"/)[1],'utf8');
 const bundle=fs.readFileSync('app/assets/'+bootstrap.match(/import\('\.\/(checkout-prices-[^']+)'\)/)[1],'utf8');
 assert.ok(bundle.includes('Рязанский проспект, 16, стр. 4'));
 assert.ok(bundle.includes('MSK133'));
 assert.ok(bundle.includes('09:00–21:00'));
 assert.ok(bundle.includes('2–7 рабочих дней после оплаты'));
 assert.ok(!bundle.includes('Тимирязевская'));
 assert.ok(!bundle.includes('Яблочкова'));
});

test('website delivery terms distinguish ready stock, preparation and pickup',()=>{
 const html=fs.readFileSync('index.html','utf8').replaceAll('&nbsp;',' ');
 const faq=html.slice(html.indexOf('id="faq"'),html.indexOf('id="contact"'));
 assert.ok(faq.includes('Рязанский проспект, 16, стр. 4'));
 assert.ok(faq.includes('09:00–21:00'));
 assert.ok(faq.includes('одного рабочего дня после оплаты'));
 assert.ok(faq.includes('2–7 рабочих дней после оплаты'));
 assert.ok(!faq.includes('обычно отправка занимает несколько дней'));
 assert.ok(!faq.includes('удобное время и точку выдачи согласуем лично'));
 assert.ok(!html.includes('собирается в Москве · сборка ~ 7 дней'));
});
