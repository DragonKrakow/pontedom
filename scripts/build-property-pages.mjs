#!/usr/bin/env node
// Build reviewable, server-rendered property pages from published Ponte Dom API listings.
// Usage: node scripts/build-property-pages.mjs --input fixtures/listings.json --out /tmp/seo-preview
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const BASE='https://pontedom.pl';
const URL_PREFIX={pl:'oferty',en:'en/properties',it:'it/immobili'};
const LANGS=['pl','en','it'];
const labels={
 pl:{back:'Wszystkie oferty',price:'Cena',area:'Powierzchnia',beds:'Sypialnie',baths:'Łazienki',location:'Lokalizacja',contact:'Zapytaj o nieruchomość',desc:'Opis nieruchomości',ref:'Numer oferty'},
 en:{back:'All properties',price:'Price',area:'Area',beds:'Bedrooms',baths:'Bathrooms',location:'Location',contact:'Enquire about this property',desc:'Property description',ref:'Property reference'},
 it:{back:'Tutti gli immobili',price:'Prezzo',area:'Superficie',beds:'Camere',baths:'Bagni',location:'Località',contact:'Richiedi informazioni',desc:'Descrizione immobile',ref:'Riferimento immobile'}
};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=s=>String(s??'').trim();
const urlFor=(ref,slug,lang)=>BASE+'/'+URL_PREFIX[lang]+'/'+ref+'-'+slug+'/';
const validRef=ref=>/^PD-[0-9]{6,}$/.test(ref);
const slugify=value=>clean(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ł/g,'l').replace(/ß/g,'ss').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,72).replace(/-+$/,'');
const validId=id=>/^[0-9a-f]{24}$/i.test(id);
const photoUrl=p=>typeof p==='string'?p:p?.url;
const safePhoto=p=>{try{const u=new URL(photoUrl(p));return u.protocol==='https:'?u.href:''}catch{return ''}};
const safeMoney=(value,currency,lang)=>{
 const n=Number(value);
 return Number.isFinite(n)&&n>=0 ? new Intl.NumberFormat({pl:'pl-PL',en:'en-GB',it:'it-IT'}[lang],{style:'currency',currency:/^[A-Z]{3}$/.test(currency||'')?currency:'EUR',maximumFractionDigits:0}).format(n):'—';
};
const asNumber=v=>Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
const textFor=(item,field,lang)=>clean(item['localized'+field]?.[lang]);
const isApproved=(approval,id,lang)=>Array.isArray(approval[id])&&approval[id].includes(lang);
const template=(item,id,lang,versions,paths)=>{
 const t=labels[lang],title=textFor(item,'Title',lang),desc=textFor(item,'Description',lang);
 const location=clean(item.localizedAddress?.[lang]||item.address);
 const siteUrl=urlFor(paths.reference,paths.slugs[lang],lang);
 const image=(item.photos||[]).map(safePhoto).find(Boolean)||'';
 const headDesc=desc.replace(/\s+/g,' ').slice(0,160);
 const alternates=versions.map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+esc(urlFor(paths.reference,paths.slugs[l],l))+'">').join('\n');
 const price=safeMoney(item.price,item.currency,lang);
 const imageHtml=image?'<img class="hero" src="'+esc(image)+'" alt="'+esc(title)+'" loading="eager">':'';
 const facts=[[t.price,price],[t.area,asNumber(item.areaM2)?item.areaM2+' m²':null],[t.beds,asNumber(item.bedrooms)],[t.baths,asNumber(item.bathrooms)],[t.location,location]].filter(x=>x[1]!==null&&x[1]!=='').map(([k,v])=>'<div class="fact"><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('');
 const gallery=(item.photos||[]).map(safePhoto).filter(Boolean).slice(1,9).map(src=>'<img src="'+esc(src)+'" alt="'+esc(title)+'" loading="lazy">').join('');
 const data={'@context':'https://schema.org','@type':'RealEstateListing',name:title,description:desc,url:siteUrl,inLanguage:lang};
 if(image)data.image=image;
 if(Number.isFinite(Number(item.price))&&Number(item.price)>0)data.offers={'@type':'Offer',price:Number(item.price),priceCurrency:/^[A-Z]{3}$/.test(item.currency||'')?item.currency:'EUR'};
 const json=JSON.stringify(data).replace(/</g,'\\u003c');
 return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | Ponte Dom</title><meta name="description" content="${esc(headDesc)}">
<link rel="canonical" href="${esc(siteUrl)}">
${alternates}
<meta property="og:type" content="website"><meta property="og:site_name" content="Ponte Dom">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(headDesc)}">
<meta property="og:url" content="${esc(siteUrl)}">
${image?'<meta property="og:image" content="'+esc(image)+'">':''}
<script type="application/ld+json">${json}</script>
<style>
*{box-sizing:border-box}body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;margin:0;color:#14263e;background:#fafcff;line-height:1.6}header{background:#fff;border-bottom:1px solid #e6edf4;padding:18px max(20px,calc((100vw - 1100px)/2))}a{color:#0369a1}header a{text-decoration:none;font-weight:700;font-size:23px}main{max-width:1100px;margin:32px auto;padding:0 20px}.back{display:inline-block;margin-bottom:20px}h1{font-size:clamp(28px,4vw,43px);line-height:1.2}.hero{display:block;width:100%;max-height:570px;object-fit:cover;border-radius:20px;background:#e6edf4}.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:15px;margin:25px 0}.fact{background:white;border:1px solid #e6edf4;border-radius:14px;padding:15px}.fact small{display:block;color:#64748b}.fact strong{font-size:19px}.desc{white-space:pre-line;background:#fff;padding:22px;border-radius:15px}.gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}.gallery img{width:100%;height:180px;object-fit:cover;border-radius:12px}.lang a{margin-right:15px}.cta{display:inline-block;margin:20px 0;background:#0284c7;color:white;text-decoration:none;padding:14px 20px;border-radius:10px;font-weight:700}
</style></head><body>
<header><a href="/">Ponte Dom</a></header><main><a class="back" href="/?lang=${lang}">← ${esc(t.back)}</a>
<nav class="lang" aria-label="Languages">${versions.map(l=>'<a href="'+esc(urlFor(paths.reference,paths.slugs[l],l))+'"'+(l===lang?' aria-current="page"':'')+'>'+l.toUpperCase()+'</a>').join('')}</nav>
<h1>${esc(title)}</h1>${imageHtml}
<div class="facts">${facts}<div class="fact"><small>${esc(t.ref)}</small><strong>${esc(paths.reference)}</strong></div></div>
<h2>${esc(t.desc)}</h2><p class="desc">${esc(desc)}</p>
${gallery?'<div class="gallery">'+gallery+'</div>':''}
<a class="cta" href="/#contact">${esc(t.contact)}</a>
</main></body></html>`;
};
const args=process.argv.slice(2);
const arg=(flag,def)=>{const p=args.indexOf(flag);return p<0?def:args[p+1]};
const out=resolve(arg('--out','seo-preview'));
const input=arg('--input',null);
const approvals=JSON.parse(await readFile(resolve(arg('--approvals','config/seo-approved-listings.json')),'utf8'));
const registryPath=resolve(arg('--registry','config/seo-property-paths.json'));
const registry=JSON.parse(await readFile(registryPath,'utf8'));
if(!registry||typeof registry!=='object'||Array.isArray(registry))throw Error('Slug registry must be an object');
if(!approvals||typeof approvals!=='object'||Array.isArray(approvals))throw Error('Approvals must be an object');
let listings;
if(input){listings=JSON.parse(await readFile(resolve(input),'utf8'));}
else{
 const endpoint=arg('--api','https://adriatica-backend.onrender.com/api/listings?lang=pl');
 const u=new URL(endpoint);
 if(u.protocol!=='https:'||u.hostname!=='adriatica-backend.onrender.com')throw Error('Unexpected public API hostname');
 const response=await fetch(endpoint,{signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Listings API HTTP '+response.status);
 listings=await response.json();
}
if(!Array.isArray(listings))throw Error('Expected array of public listings');
if(listings.length===0)throw Error('No listings returned; aborting to protect existing published pages');
const byId=new Map();
for(const item of listings){
 const id=String(item?._id||item?.id||'');
 if(!validId(id))throw Error('Invalid public listing ID: '+id);
 if(byId.has(id))throw Error('Duplicate listing ID: '+id);
 byId.set(id,item);
}
const manifest={};
const nextRegistry=structuredClone(registry);
const usedReferences=new Map();
const usedPaths=new Set();
let pages=0;
for(const [id,item] of byId){
 if(item.published===false)continue;
 const versions=LANGS.filter(lang=>isApproved(approvals,id,lang)&&textFor(item,'Title',lang)&&textFor(item,'Description',lang));
 if(!versions.length)continue;
 const reference=clean(item.publicReference);
 if(!validRef(reference))throw Error('Approved listing '+id+' requires persisted publicReference from backend');
 if(usedReferences.has(reference))throw Error('Duplicate publicReference '+reference);
 usedReferences.set(reference,id);
 const previous=nextRegistry[id]||{};
 if(previous.reference && previous.reference!==reference)throw Error('Existing public reference changed for '+id);
 const paths={reference,slugs:{...(previous.slugs||{})}};
 for(const lang of versions){
   if(!paths.slugs[lang])paths.slugs[lang]=slugify(textFor(item,'Title',lang));
   if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(paths.slugs[lang]))throw Error('Invalid slug for '+id+' '+lang);
   const fullPath=URL_PREFIX[lang]+'/'+reference+'-'+paths.slugs[lang];
   if(usedPaths.has(fullPath))throw Error('Duplicate public path '+fullPath);
   usedPaths.add(fullPath);
 }
 nextRegistry[id]=paths;
 manifest[id]={reference,urls:Object.fromEntries(versions.map(lang=>[lang,'/'+URL_PREFIX[lang]+'/'+reference+'-'+paths.slugs[lang]+'/']))};
 for(const lang of versions){
  const dir=join(out,...URL_PREFIX[lang].split('/'),reference+'-'+paths.slugs[lang]);
  await mkdir(dir,{recursive:true});
  await writeFile(join(dir,'index.html'),template(item,id,lang,versions,paths));
  pages++;
 }
}
await mkdir(out,{recursive:true});
await writeFile(join(out,'seo-listings.json'),JSON.stringify(manifest,null,2)+'\n');
await writeFile(join(out,'seo-property-paths.json'),JSON.stringify(nextRegistry,null,2)+'\n');
const urls=Object.values(manifest).flatMap(({urls})=>Object.values(urls));
await writeFile(join(out,'property-sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'  <url><loc>'+esc(u)+'</loc></url>').join('\n')+'\n</urlset>\n');
console.log('SEO export:',pages,'pages from',Object.keys(manifest).length,'approved properties;',listings.length,'published API records inspected.');
if(pages===0)console.log('No listings approved yet; add IDs and approved languages to config/seo-approved-listings.json.');
