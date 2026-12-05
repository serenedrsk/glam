// A sendData attempt is not an acknowledgement from the bot or a bank payment.
// Keep the buyer's saved cart until they explicitly change or clear it.
export function prepareCheckout(storage) {
  try { storage.removeItem('glam.sent.v1'); } catch {}
}

export function applyShopSale(url,params={},now=Date.now()) {
  for(const key of ['sale','sf','su'])url.searchParams.delete(key);
  const percent=Number(params.sale),start=Number(params.sf||0),end=Number(params.su||0);
  if(!Number.isInteger(percent)||percent<1||percent>50||!Number.isFinite(start)||!Number.isFinite(end)
    ||(start&&now<start*1000)||(end&&now>end*1000))return url;
  url.searchParams.set('sale',String(percent));
  if(start)url.searchParams.set('sf',String(start));
  if(end)url.searchParams.set('su',String(end));
  return url;
}

async function syncShopSale() {
  try {
    const response=await fetch('https://glam-bot-production-ce69.up.railway.app/api/availability',
      {cache:'no-store',signal:AbortSignal.timeout(5000)});
    if(!response.ok)throw Error('storefront unavailable');
    const data=await response.json();
    if(!Object.hasOwn(data,'sale'))return;
    const url=applyShopSale(new URL(location.href),data.sale);
    if(url.href!==location.href)history.replaceState(history.state,'',url);
  }catch{} // A saved Telegram shop link still has its bounded promotion window.
}

function showGiftCertificate() {
  const root = document.getElementById('app');
  const template = document.getElementById('gift-certificate-card');

  function mount() {
    const home = root.querySelector(':scope > .screen--home');
    const shelf = home?.querySelector(':scope > [data-shelf]');
    if (!shelf || home.querySelector('.mini-gift-certificate')) return;

    const card = template.content.firstElementChild.cloneNode(true);
    const link = card.querySelector('a');
    link.addEventListener('click', event => {
      const webApp = window.Telegram?.WebApp;
      if (!webApp?.openTelegramLink || !webApp.platform || webApp.platform === 'unknown') return;
      try {
        webApp.openTelegramLink(link.href);
      } catch {
        return;
      }
      event.preventDefault();
      webApp.close?.();
    });
    shelf.before(card);

    const filters = home.querySelector(':scope > .chips');
    const certificateFilter = filters?.querySelector('button[data-f="compact"]');
    if (!certificateFilter) return;
    certificateFilter.textContent = 'сертификаты';
    certificateFilter.dataset.f = 'certificates';
    certificateFilter.removeAttribute('data-act');

    filters.addEventListener('click', event => {
      const selected = event.target.closest('button[data-f]');
      if (!selected) return;
      const certificatesOnly = selected === certificateFilter;
      card.hidden = !certificatesOnly && selected.dataset.f !== 'all';
      shelf.hidden = certificatesOnly;
      if (certificatesOnly) {
        for (const filter of filters.querySelectorAll('button[data-f]')) {
          filter.setAttribute('aria-pressed', String(filter === selected));
        }
        card.scrollIntoView({block: 'nearest'});
      }
    });
  }

  mount();
  new MutationObserver(mount).observe(root, {childList: true});
}

if (typeof window !== 'undefined') {
  try { prepareCheckout(window.localStorage); } catch {}
  showGiftCertificate();
  syncShopSale().finally(()=>import('../../assets/availability-b2559e88d25c.js')
    .catch(()=>{}).finally(()=>import('./checkout-prices-46deb8cbbafc.js')));
}
