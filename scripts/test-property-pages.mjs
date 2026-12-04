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
 await writeFile(input,JSON.stringify([{_id:id,published:true,title:'fallback',publicReference:'PD-000123',localizedTitle:{pl:'Dom <przy morzu>',en:'House by the sea',it:'Casa al mare'},localizedDescription:{pl:'Opis domu nad morzem',en:'Sea-side house details',it:'Descrizione casa al mare'},price:200000,currency:'EUR',photos:[{url:'https://res.cloudinary.com/demo/image/upload/sample.jpg'}]}]));
 await writeFile(approval,JSON.stringify({[id]:['pl','en','it']}));
 await writeFile(join(root,'registry.json'),'{}');
 execFileSync(process.execPath,['scripts/build-property-pages.mjs','--input',input,'--approvals',approval,'--registry',join(root,'registry.json'),'--out',out]);
 const langs={pl:['oferty'],en:['en','properties'],it:['it','immobili']};
 const slugs={pl:'dom-przy-morzu',en:'house-by-the-sea',it:'casa-al-mare'};
 for(const [lang,prefix] of Object.entries(langs)){
  const html=await readFile(join(out,...prefix,'PD-000123-'+slugs[lang],'index.html'),'utf8');
  assert.match(html,new RegExp('<html lang="'+lang+'">'));
  assert.ok(html.includes('rel="canonical"'));
  for(const l of Object.keys(langs))assert.ok(html.includes('hreflang="'+l+'"'));
  assert.ok(!html.includes('<przy morzu>'));
  assert.ok(html.includes('PD-000123'));
  assert.ok(html.includes('PD-000123-'+slugs[lang]));
 }
 const m=JSON.parse(await readFile(join(out,'seo-listings.json'),'utf8'));
 assert.equal(m[id].reference,'PD-000123');
 assert.equal(Object.keys(m[id].urls).length,3);
});
test('unapproved languages do not appear in hreflang or manifest',async()=>{
 const root=await mkdtemp(join(tmpdir(),'pontedom-seo-'));
 await writeFile(join(root,'data.json'),JSON.stringify([{_id:id,published:true,publicReference:'PD-000123',localizedTitle:{pl:'Dom',en:'House'},localizedDescription:{pl:'Opis',en:'Description'}}]));
 await writeFile(join(root,'approved.json'),JSON.stringify({[id]:['pl']}));
 await writeFile(join(root,'registry.json'),'{}');
 execFileSync(process.execPath,['scripts/build-property-pages.mjs','--input',join(root,'data.json'),'--approvals',join(root,'approved.json'),'--registry',join(root,'registry.json'),'--out',join(root,'out')]);
 const html=await readFile(join(root,'out','oferty','PD-000123-dom','index.html'),'utf8');
 assert.ok(!html.includes('hreflang="en"'));
 assert.equal(JSON.parse(await readFile(join(root,'out','seo-listings.json'),'utf8'))[id].urls.pl,'/oferty/PD-000123-dom/');
});

test('slug registry preserves URLs when title changes',async()=>{
 const root=await mkdtemp(join(tmpdir(),'pontedom-seo-'));
 const src=join(root,'data.json'),approvals=join(root,'approvals.json'),registry=join(root,'registry.json');
 await writeFile(approvals,JSON.stringify({[id]:['pl']}));
 await writeFile(registry,'{}');
 const listing={_id:id,publicReference:'PD-000123',published:true,localizedTitle:{pl:'Dom nad morzem'},localizedDescription:{pl:'Opis'}};
 await writeFile(src,JSON.stringify([listing]));
 execFileSync(process.execPath,['scripts/build-property-pages.mjs','--input',src,'--approvals',approvals,'--registry',registry,'--out',join(root,'first')]);
 const first=JSON.parse(await readFile(join(root,'first','seo-property-paths.json'),'utf8'));
 await writeFile(registry,JSON.stringify(first));
 listing.localizedTitle.pl='Zmieniony tytuł nieruchomości';
 await writeFile(src,JSON.stringify([listing]));
 execFileSync(process.execPath,['scripts/build-property-pages.mjs','--input',src,'--approvals',approvals,'--registry',registry,'--out',join(root,'second')]);
 const second=JSON.parse(await readFile(join(root,'second','seo-listings.json'),'utf8'));
 assert.equal(second[id].urls.pl,'/oferty/PD-000123-dom-nad-morzem/');
});
