import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const id='507f1f77bcf86cd799439011';
test('approved pages have canonical, reciprocal hreflang, escaped HTML and matching IDs',async()=>{
 const root=await mkdtemp(join(tmpdir(),'pontedom-seo-'));
 const input=join(root,'listings.json'),approval=join(root,'approval.json'),out=join(root,'site');
 await writeFile(input,JSON.stringify([{_id:id,published:true,title:'fallback',localizedTitle:{pl:'Dom <przy morzu>',en:'House by the sea',it:'Casa al mare'},localizedDescription:{pl:'Opis domu nad morzem',en:'Sea-side house details',it:'Descrizione casa al mare'},price:200000,currency:'EUR',photos:[{url:'https://res.cloudinary.com/demo/image/upload/sample.jpg'}]}]));
 await writeFile(approval,JSON.stringify({[id]:['pl','en','it']}));
 execFileSync(process.execPath,['scripts/build-property-pages.mjs','--input',input,'--approvals',approval,'--out',out]);
 const langs={pl:['oferty'],en:['en','properties'],it:['it','immobili']};
 for(const [lang,prefix] of Object.entries(langs)){
  const html=await readFile(join(out,...prefix,id,'index.html'),'utf8');
  assert.match(html,new RegExp('<html lang="'+lang+'">'));
  assert.ok(html.includes('rel="canonical"'));
  for(const l of Object.keys(langs))assert.ok(html.includes('hreflang="'+l+'"'));
  assert.ok(!html.includes('<przy morzu>'));
  assert.ok(html.includes(id));
 }
 const m=JSON.parse(await readFile(join(out,'seo-listings.json'),'utf8'));
 assert.deepEqual(m[id],['pl','en','it']);
});
test('unapproved languages do not appear in hreflang or manifest',async()=>{
 const root=await mkdtemp(join(tmpdir(),'pontedom-seo-'));
 await writeFile(join(root,'data.json'),JSON.stringify([{_id:id,published:true,localizedTitle:{pl:'Dom',en:'House'},localizedDescription:{pl:'Opis',en:'Description'}}]));
 await writeFile(join(root,'approved.json'),JSON.stringify({[id]:['pl']}));
 execFileSync(process.execPath,['scripts/build-property-pages.mjs','--input',join(root,'data.json'),'--approvals',join(root,'approved.json'),'--out',join(root,'out')]);
 const html=await readFile(join(root,'out','oferty',id,'index.html'),'utf8');
 assert.ok(!html.includes('hreflang="en"'));
 assert.deepEqual(JSON.parse(await readFile(join(root,'out','seo-listings.json'),'utf8'))[id],['pl']);
});
