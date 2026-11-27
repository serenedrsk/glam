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
