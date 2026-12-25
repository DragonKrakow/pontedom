import { readFileSync, existsSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const site = read('index.html');
const checks = [];
function check(name, run) {
  try { run(); checks.push({name, status:'PASS'}); console.log('PASS:',name); }
  catch(e) { checks.push({name,status:'FAIL',reason:e.message});console.error('FAIL:',name,e.message); }
}

check('Homepage contains valid parsable inline JS', () => {
  let count=0;
  for (const match of site.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
    if(match[1].trim()){new Script(match[1]); count++;}
  }
  assert.ok(count>=2,'Expected multiple site inline scripts');
});
check('Main site uses HTTPS Render JSON endpoint and language parameter',()=>{
  assert.match(site,/const API_BASE = "https:\/\/adriatica-backend\.onrender\.com"/);
  assert.match(site,/api\/listings\?lang=\$\{encodeURIComponent\(requestedLanguage\)\}/);
});
check('Frontend guards against stale language-listings responses',()=>{
  assert.match(site,/requestSequence !== remoteListingsState\.requestSequence/);
  assert.match(site,/requestedLanguage !== currentLang/);
});
check('Site has PL, EN and IT translation labels',()=>{
  for(const key of ['Znajdź dom we Włoszech','Find a home in Italy','Trova casa in Italia'])
    assert.ok(site.includes(key),'Missing '+key);
});
check('Production detail navigation still points to Render (migration NOT released)',()=>{
  assert.match(site,/withListingLanguage\(\x60\$\{API_BASE\}\/listings\//);
});
check('Published language entrypoints exist',()=>{
  for(const lang of ['en','it'])
    assert.ok(existsSync(new URL('../'+lang+'/index.html', import.meta.url)),lang);
});
check('Language entrypoint SEO limitation is explicitly recognized',()=>{
  for(const lang of ['en','it']){
    const content=read(lang+'/index.html');
    assert.match(content,/<meta name="robots" content="noindex,follow">/);
    assert.match(content,/url=\/\?lang=/);
  }
});
check('SEO listing URL plan exists but is not deployed',()=>{
  assert.ok(existsSync(new URL('../docs/SEO-MULTILINGUAL-PROPERTY-PAGES-PLAN.md', import.meta.url)));
  assert.ok(!existsSync(new URL('../sitemap-properties.xml', import.meta.url)));
});
check('No production property page generator is installed',()=>{
  assert.ok(!existsSync(new URL('../scripts/publish-properties.py', import.meta.url)));
});

const failed=checks.filter(x=>x.status==='FAIL');
console.log('\n'+checks.length+' checks: '+(checks.length-failed.length)+' passed, '+failed.length+' failed');
if(failed.length) process.exitCode=1;
