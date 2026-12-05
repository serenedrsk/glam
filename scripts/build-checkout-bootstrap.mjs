import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {buildAvailability} from './build-availability.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
let source=fs.readFileSync(path.join(root,'app/_source/bootstrap.mjs'),'utf8').replace('{{AVAILABILITY_MODULE}}',buildAvailability(root));
const template=fs.readFileSync(path.join(root,'app/_source/index.template.html'),'utf8');
if(template.split('{{CHECKOUT_BOOTSTRAP}}').length!==2)throw new Error('Expected exactly one bootstrap placeholder');
const vendor=source.match(/import\('\.\/([^']+)'\)/)?.[1];
if(!vendor || !fs.existsSync(path.join(root,'app/assets',vendor)))throw new Error('Published app bundle missing');
// Keep the original published bundle intact; build a checkout-only price variant.
let bundle=fs.readFileSync(path.join(root,'app/assets',vendor),'utf8');
const replacements=[
 ['Ye=(t,e=1)=>ae()?`<span class="now">${V(Je(t)*e)}</span> <s class="was">${V(t*e)}</s>`:V(t*e)', 'Ye=(t,e=1)=>V(t*e)'],
 ['V(Je(t.price))','V(t.price)'],['V(Je(a.price))','V(a.price)'],['V(Je(e.price))','V(e.price)'],
 ['Если вы находитесь в Москве, заказ можно забрать самостоятельно — м. Тимирязевская. Точный адрес и удобное время согласуем после оформления заказа. Также вы можете самостоятельно вызвать курьера к месту самовывоза.',
  'Готовый набор в наличии на складе можно забрать после оплаты: Москва, Рязанский проспект, 16, стр. 4, СДЭК MSK133, м. Стахановская. Часы работы: 09:00–21:00 ежедневно. Если набора на складе нет — сборка 2–7 рабочих дней после оплаты, место и время самовывоза согласуем отдельно. Условия выбранного сюжета подтвердим до перевода.'],
 ['м. Тимирязевская. Точный адрес и удобное время согласуем после оформления заказа',
  'Готовые наборы со склада: Москва, Рязанский проспект, 16, стр. 4, СДЭК MSK133, м. Стахановская, 09:00–21:00 ежедневно. Можно забрать после оплаты. Если набор под заказ — место и время самовывоза согласуем отдельно. Условия выбранного сюжета бот подтвердит до перевода.'],
 ['</li>`).join("")}\n</ul>\n<dl class="totals">',
  '</li>`).join("")}\n</ul>\n<button type="button" class="link" data-act="clear-cart">очистить корзину</button>\n<dl class="totals">'],
 ['  <p class="note" data-note>${Gr()}</p>',
  '  <p class="note" data-note>${Gr()}</p>\n  <button type="button" class="btn btn--dark btn--block btn--next" data-act="edit-cart">вернуться в корзину</button>'],
 ['case"dec":O("light"),W.set(i,W.qty(i)-1);break;',
  'case"dec":O("light"),W.set(i,W.qty(i)-1);break;\ncase"clear-cart":W.clear();break;\ncase"edit-cart":{const form=l.el.querySelector("[data-form]");if(form)ft(form);Ft();break;}']
];
for(const [before,after] of replacements){
 if(bundle.split(before).length!==2)throw new Error('Published checkout bundle changed: '+before);
 bundle=bundle.replace(before,after);
}
const bundleName='checkout-prices-'+crypto.createHash('sha256').update(bundle).digest('hex').slice(0,12)+'.js';
fs.writeFileSync(path.join(root,'app/assets',bundleName),bundle);
source=source.replace("import('./"+vendor+"')","import('./"+bundleName+"')");
const hash=crypto.createHash('sha256').update(source).digest('hex').slice(0,12);
const name='checkout-bootstrap-'+hash+'.js';
fs.writeFileSync(path.join(root,'app/assets',name),source);
fs.writeFileSync(path.join(root,'app/index.html'),template.replace('{{CHECKOUT_BOOTSTRAP}}','./assets/'+name));
console.log('STOREFRONT BUILD OK',name);
