import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(resolve(root,p),'utf8');
const landing = read('it/agenzie/index.html');
const checkout = read('it/agenzie/iscrizione/index.html');
const script = read('it/agenzie/iscrizione/checkout.js');

test('standalone Italian page, SEO canonical, video before marketing hero', () => {
  assert.match(landing, /<html lang="it">/);
  assert.match(landing, /rel="canonical" href="https:\/\/pontedom\.pl\/it\/agenzie\//);
  assert.ok(landing.indexOf('<video ') > 0 && landing.indexOf('<video ') < landing.indexOf('<section class="hero">'));
  assert.doesNotMatch(landing, /INSERISCI_ID_VIDEO|registrationModal|formSuccess/);
  assert.match(landing, /<track kind="subtitles".*srclang="it"/);
});
test('all registration CTAs use the dedicated checkout path; section nav still exists', () => {
  const anchors = [...landing.matchAll(/<a\b[^>]*data-register[^>]*>/g)];
  assert.equal(anchors.length,6);
  for (const [anchor] of anchors) assert.match(anchor,/href="\.\/iscrizione\/"/);
  assert.match(landing, /href="#offerta">Offerta/);
  assert.match(landing, /200 €<\/div><div class="per">\/ mese/);
});
test('local MP4, subtitles and poster are present with a bounded video size', () => {
  for(const name of ['pontedom-fimaa.mp4','pontedom-fimaa.vtt','pontedom-fimaa-poster.jpg']) {
    assert.ok(statSync(resolve(root,'it/agenzie/media',name)).size > 0);
  }
  assert.ok(statSync(resolve(root,'it/agenzie/media/pontedom-fimaa.mp4')).size < 15*1024*1024);
  assert.match(read('it/agenzie/media/pontedom-fimaa.vtt'),/^WEBVTT/);
});
test('checkout is test-only, with explicit consent and server-side verification', () => {
  assert.match(checkout,/noindex, nofollow/);
  assert.match(checkout,/id="start" disabled/);
  assert.match(checkout,/400 €/);
  assert.match(checkout,/2\.600 €/);
  assert.match(checkout,/Ambiente di prova/);
  assert.match(script,/state\.testMode === true/);
  assert.match(script,/result\.status === 'paid'/);
  assert.match(script,/https:\/\/checkout\.stripe\.com/);
  assert.doesNotMatch(script,/sk_(test|live)_/);
});

import vm from 'node:vm';
function checkoutHarness({ search = '', result = {enabled:true,testMode:true}, sessionResponse = {status:'paid'}, redirect = 'https://checkout.stripe.com/c/pay/cs_test_example' } = {}) {
  const elements = {};
  for (const id of ['checkout-form','start','accepted','status']) {
    elements[id] = {dataset:{},disabled:true,checked:false,hidden:false,textContent:'',handlers:{},addEventListener(type, cb){this.handlers[type]=cb;}};
  }
  const calls = [];
  let assigned = '', replaced = '';
  const context = {
    document:{getElementById:id=>elements[id]},
    location:{search,pathname:'/it/agenzie/iscrizione/'},
    window:{location:{assign:url=>{assigned=url;}}},
    history:{replaceState:(_a,_b,url)=>{replaced=url;}},
    URL, URLSearchParams, crypto:{randomUUID:()=> 'e19146bd-b57d-4c4a-9cce-1f6c46582f00'},
    fetch:async (url, opts) => {
      calls.push({url,opts});
      if (url.endsWith('/status')) return {ok:true,json:async()=>result};
      if (opts.method==='POST') return {ok:true,json:async()=>({url:redirect})};
      return {ok:true,json:async()=>sessionResponse};
    }
  };
  return { elements, calls, context, getAssigned:()=>assigned, getReplaced:()=>replaced };
}
test('disabled test configuration cannot create a session', async () => {
  const h=checkoutHarness({result:{enabled:false,testMode:true}});
  await vm.runInNewContext(script,h.context);
  assert.equal(h.elements.start.disabled,true);
  h.elements.accepted.checked=true;
  h.elements.accepted.handlers.change();
  await h.elements['checkout-form'].handlers.submit({preventDefault(){}});
  assert.equal(h.elements.start.disabled,true);
  assert.equal(h.calls.length,1);
});
test('checkout cancelled, explicit test consent, verified Stripe-hosted redirect', async () => {
  const h=checkoutHarness({search:'?checkout=cancelled'});
  await vm.runInNewContext(script,h.context);
  assert.match(h.elements.status.textContent,/annullato/);
  assert.equal(h.elements.start.disabled,true);
  h.elements.accepted.checked=true;
  h.elements.accepted.handlers.change();
  assert.equal(h.elements.start.disabled,false);
  await h.elements['checkout-form'].handlers.submit({preventDefault(){}});
  assert.equal(h.getAssigned(),'https://checkout.stripe.com/c/pay/cs_test_example');
  assert.equal(JSON.parse(h.calls[1].opts.body).acceptedTestTerms,true);
  assert.equal(h.calls[1].opts.credentials,'omit');
});
test('rejects spoofed redirects and displays retry feedback', async () => {
  const h=checkoutHarness({redirect:'https://checkout.stripe.com.attacker.example/'});
  await vm.runInNewContext(script,h.context);
  h.elements.accepted.checked=true;
  h.elements.accepted.handlers.change();
  await h.elements['checkout-form'].handlers.submit({preventDefault(){}});
  assert.equal(h.getAssigned(),'');
  assert.equal(h.elements.status.dataset.kind,'error');
  assert.equal(h.elements.start.disabled,false);
});
test('only server-verified paid status displays a confirmed test payment', async () => {
  for (const outcome of ['paid','pending']) {
    const h=checkoutHarness({search:'?session_id=cs_test_abc',sessionResponse:{status:outcome}});
    await vm.runInNewContext(script,h.context);
    assert.equal(h.elements['checkout-form'].hidden,true);
    assert.equal(h.elements.status.dataset.kind,outcome==='paid'?'ok':'error');
    assert.match(h.calls[0].url,/session\/cs_test_abc$/);
    assert.equal(h.getReplaced(),'/it/agenzie/iscrizione/');
  }
});
