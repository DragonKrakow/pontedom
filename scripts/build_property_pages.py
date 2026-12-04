#!/usr/bin/env python3
"""Build canonical PL/EN/IT property pages from published Render listings.

MongoDB remains the source of truth. Public PD-###### references and slugs
are allocated once in a committed registry and NEVER recycled. This module
does not call authenticated endpoints, update the backend, or write SEO data
to MongoDB.
"""
import argparse
import html
import json
import re
import shutil
import unicodedata
import urllib.request
from pathlib import Path
from urllib.parse import urlparse
from xml.etree import ElementTree as ET

BASE = "https://pontedom.pl"
API = "https://adriatica-backend.onrender.com/api/listings"
LANGS = ("pl", "en", "it")
PREFIXES = {"pl": "oferty", "en": "en/properties", "it": "it/immobili"}
COPY = {
    "pl": ("Wróć do ofert", "Numer oferty", "Powierzchnia", "Sypialnie", "Łazienki", "Lokalizacja", "Zapytaj o nieruchomość"),
    "en": ("Back to listings", "Property reference", "Area", "Bedrooms", "Bathrooms", "Location", "Ask about this property"),
    "it": ("Torna agli immobili", "Riferimento immobile", "Superficie", "Camere", "Bagni", "Località", "Richiedi informazioni"),
}
ID_RE = re.compile(r"[a-fA-F0-9]{24}\Z")
REF_RE = re.compile(r"PD-[0-9]{6,}\Z")
XML_NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
XHTML_NS = "http://www.w3.org/1999/xhtml"
ET.register_namespace("", XML_NS)
ET.register_namespace("xhtml", XHTML_NS)


def escape(value):
    return html.escape(str(value if value is not None else ""), quote=True)


def slugify(value):
    normalized = unicodedata.normalize("NFKD", str(value))
    normalized = "".join(c for c in normalized if not unicodedata.combining(c))
    normalized = normalized.lower().replace("ł", "l")
    slug = re.sub(r"[^a-z0-9]+", "-", normalized).strip("-")
    return slug[:75].strip("-") or "property"


def safe_image(value):
    if not isinstance(value, str):
        return ""
    parsed = urlparse(value)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        return ""
    return value


def get_listings(api_base=API):
    if api_base != API:
        raise ValueError("Only the configured public HTTPS Render API is permitted")
    result = {}
    for lang in LANGS:
        req = urllib.request.Request(
            f"{api_base}?lang={lang}",
            headers={"Accept": "application/json", "User-Agent": "PonteDomStaticSEO/1.0"})
        with urllib.request.urlopen(req, timeout=100) as response:
            if response.status != 200:
                raise RuntimeError(f"Render returned {response.status} for {lang}")
            raw = response.read(16_000_001)
        if len(raw) > 16_000_000:
            raise RuntimeError("API payload exceeded 16 MB")
        payload = json.loads(raw)
        if not isinstance(payload, list) or not payload:
            raise ValueError(f"Empty or invalid published listing API result for {lang}")
        result[lang] = payload
    return result


def validated(by_lang):
    if set(by_lang) != set(LANGS):
        raise ValueError("Exactly PL/EN/IT API results are required")
    indexed = {}
    for lang in LANGS:
        rows = by_lang[lang]
        if not isinstance(rows, list) or not rows:
            raise ValueError(f"Missing listing data in {lang}; refusing destructive export")
        mapped = {}
        for record in rows:
            if not isinstance(record, dict):
                raise ValueError("Invalid listing record")
            if record.get("published") is False:
                continue
            mid = str(record.get("_id") or "")
            if not ID_RE.fullmatch(mid):
                raise ValueError("A published listing has no valid immutable MongoDB _id")
            if mid in mapped:
                raise ValueError(f"Duplicate listing ID {mid} in {lang}")
            mapped[mid] = record
        indexed[lang] = mapped
    ids = set(indexed["pl"])
    if not ids:
        raise ValueError("No published listings; refusing destructive export")
    if any(set(indexed[lang]) != ids for lang in LANGS):
        raise ValueError("Inconsistent published listing IDs across languages")
    return indexed


def is_ready(item, lang):
    # The backend's public endpoint advertises whether a localized value exists.
    # Do NOT create separately indexable language variants from fallback text.
    status = item.get("translationStatus") or {}
    title = str(item.get("title") or "").strip()
    description = str(item.get("description") or "").strip()
    return bool(title and description and
                status.get("title") == "available" and
                status.get("description") == "available")


def path_for(lang, entry):
    slug = entry["slugs"].get(lang)
    if not slug:
        raise ValueError(f"Missing assigned slug for {lang}")
    return f"/{PREFIXES[lang]}/{entry['reference']}-{slug}/"


def load_registry(root):
    path = root / "data/property-registry.json"
    if not path.exists():
        return {"version": 1, "next": 1, "entries": {}}
    obj = json.loads(path.read_text(encoding="utf-8"))
    if obj.get("version") != 1 or not isinstance(obj.get("entries"), dict):
        raise ValueError("Unrecognized property registry version")
    references = [row["reference"] for row in obj["entries"].values()]
    if len(references) != len(set(references)):
        raise ValueError("Duplicate public references in registry")
    if not all(REF_RE.fullmatch(ref) for ref in references):
        raise ValueError("Invalid public reference in registry")
    maximum = max((int(v.split("-")[1]) for v in references), default=0)
    if not isinstance(obj.get("next"), int) or obj["next"] <= maximum:
        raise ValueError("Registry counter would reuse a public reference")
    return obj


def allocate(indexed, registry):
    ids = set(indexed["pl"])
    # Stable first-import ordering: createdAt, MongoDB _id. Existing refs never move.
    new_ids = sorted(ids - set(registry["entries"]),
                     key=lambda mid: (str(indexed["pl"][mid].get("createdAt") or ""), mid))
    for mid in new_ids:
        number = registry["next"]
        registry["entries"][mid] = {"reference": f"PD-{number:06d}", "slugs": {}}
        registry["next"] += 1
    for mid in ids:
        for lang in LANGS:
            entry = registry["entries"][mid]
            if is_ready(indexed[lang][mid], lang) and not entry["slugs"].get(lang):
                entry["slugs"][lang] = slugify(indexed[lang][mid]["title"])


def render(item, lang, entry, alternates):
    ref = entry["reference"]
    url = BASE + path_for(lang, entry)
    title = str(item["title"]).strip()
    desc = str(item["description"]).strip()
    location = str(item.get("address") or "").strip()
    images = [safe_image(p.get("url")) for p in (item.get("photos") or [])
              if isinstance(p, dict)]
    images = list(dict.fromkeys(x for x in images if x))[:20]
    description = " ".join(desc.split())[:158]
    price = item.get("price")
    currency = str(item.get("currency") or "EUR").upper()
    if not re.fullmatch(r"[A-Z]{3}", currency):
        currency = "EUR"
    formatted_price = f"{price:,.0f} {currency}" if isinstance(price, (int, float)) else ""
    top = COPY[lang]
    home = "/" if lang == "pl" else f"/{lang}/"
    schema = {"@context": "https://schema.org", "@type": "RealEstateListing",
              "@id": url + "#listing", "url": url, "name": title,
              "description": desc, "identifier": ref, "inLanguage": lang}
    if images:
        schema["image"] = images
    if isinstance(price, (int, float)) and price >= 0:
        schema["offers"] = {"@type": "Offer", "price": price, "priceCurrency": currency, "url": url}
    if item.get("updatedAt"):
        schema["dateModified"] = str(item["updatedAt"])
    structured = json.dumps(schema, ensure_ascii=False).replace("<", "\\u003c")
    alt_tags = "\n".join(
        f'  <link rel="alternate" hreflang="{other}" href="{escape(other_url)}">'
        for other, other_url in alternates.items())
    if "pl" in alternates:
        alt_tags += f'\n  <link rel="alternate" hreflang="x-default" href="{escape(alternates["pl"])}">'
    lang_nav = " ".join(
        f'<a href="{escape(other_url)}" hreflang="{other}">{other.upper()}</a>'
        for other, other_url in alternates.items())
    images_html = "\n".join(
        f'<img src="{escape(img)}" alt="{escape(title)} — {i+1}" loading="lazy" decoding="async">'
        for i, img in enumerate(images))
    meta_img = f'<meta property="og:image" content="{escape(images[0])}">' if images else ""
    return f"""<!doctype html>
<html lang="{lang}">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <title>{escape(title)} | Ponte Dom · {ref}</title>
  <meta name="description" content="{escape(description)}">
  <link rel="canonical" href="{escape(url)}">
{alt_tags}
  <meta property="og:type" content="article">
  <meta property="og:title" content="{escape(title)} | Ponte Dom">
  <meta property="og:description" content="{escape(description)}">
  <meta property="og:url" content="{escape(url)}">{meta_img}
  <script type="application/ld+json">{structured}</script>
  <style>
    :root{{font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#f8fafc;color:#14243b}}
    *{{box-sizing:border-box}}body{{margin:0}}a{{color:#0369a1}}header{{background:#0e2438;color:#fff;padding:1rem max(1rem,calc((100vw - 1060px)/2));display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}}
    header a{{color:#fff;text-decoration:none}}header nav{{display:flex;gap:1rem}}main{{max-width:1060px;margin:2rem auto;padding:0 1rem}}
    article{{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:24px}}
    h1{{font-size:clamp(1.7rem,4vw,2.7rem);line-height:1.2}}.price{{color:#075985;font-weight:800;font-size:1.55rem}}
    .gallery{{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin:24px 0}}
    .gallery img{{display:block;width:100%;height:280px;object-fit:cover;border-radius:12px}}
    .facts{{display:flex;flex-wrap:wrap;gap:12px;margin:18px 0}}.facts span{{background:#e0f2fe;padding:8px 12px;border-radius:9px}}
    .description{{white-space:pre-line;line-height:1.8;overflow-wrap:anywhere}}footer{{margin:36px 0;text-align:center;color:#64748b;font-size:.9rem}}
  </style>
</head>
<body>
  <header><a href="{home}"><strong>PONTE DOM</strong></a><nav aria-label="Languages">{lang_nav}</nav></header>
  <main>
    <p><a href="{home}">← {escape(top[0])}</a></p>
    <article>
      <small>{escape(top[1])}: <strong>{ref}</strong></small>
      <h1>{escape(title)}</h1>
      <p class="price">{escape(formatted_price)}</p>
      <div class="facts">
        <span>{escape(top[5])}: {escape(location)}</span>
        <span>{escape(top[2])}: {escape(item.get("areaM2") or "—")} m²</span>
        <span>{escape(top[3])}: {escape(item.get("bedrooms") if item.get("bedrooms") is not None else "—")}</span>
        <span>{escape(top[4])}: {escape(item.get("bathrooms") if item.get("bathrooms") is not None else "—")}</span>
      </div>
      <div class="gallery">{images_html}</div>
      <h2>{escape(title)}</h2>
      <div class="description">{escape(desc)}</div>
      <p><a href="{home}">{escape(top[6])}</a></p>
    </article>
    <footer>© Ponte Dom · {ref}</footer>
  </main>
</body></html>
"""


def build(by_lang, root):
    indexed = validated(by_lang)  # Fail safely BEFORE touching generated directories.
    registry = load_registry(root)
    allocate(indexed, registry)
    pages = {}
    route_index = {}
    sitemap_items = []
    for mid in sorted(indexed["pl"]):
        entry = registry["entries"][mid]
        ready = {lang: BASE + path_for(lang, entry) for lang in LANGS
                 if is_ready(indexed[lang][mid], lang)}
        route_index[mid] = {"reference": entry["reference"],
                            "urls": {lang: url[len(BASE):] for lang, url in ready.items()}}
        for lang, url in ready.items():
            relative = url[len(BASE):].lstrip("/") + "index.html"
            pages[relative] = render(indexed[lang][mid], lang, entry, ready)
            sitemap_items.append((url, ready, indexed[lang][mid].get("updatedAt")))
    if not pages:
        raise ValueError("No translated property pages ready; refusing destructive export")
    # Keep one reference registry for every listing ever seen. Unpublished IDs are
    # never reused, and their public HTML pages are removed.
    for prefix in PREFIXES.values():
        folder = root / prefix
        if folder.is_dir():
            for child in folder.iterdir():
                if child.is_dir() and REF_RE.match(child.name.split("-", 2)[0] + "-" + child.name.split("-", 2)[1]
                                                   if child.name.count("-") >= 2 else ""):
                    # Only remove generated PD-######-* directories.
                    if re.fullmatch(r"PD-[0-9]{6,}-[a-z0-9-]+", child.name):
                        shutil.rmtree(child)
    for relative, page in pages.items():
        dest = root / relative
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(page, encoding="utf-8")
    (root / "data").mkdir(parents=True, exist_ok=True)
    (root / "data/property-registry.json").write_text(
        json.dumps(registry, indent=2, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")
    (root / "data/property-index.json").write_text(
        json.dumps({"byMongoId": route_index}, indent=2, ensure_ascii=False, sort_keys=True) + "\n",
        encoding="utf-8")
    urls = ET.Element(f"{{{XML_NS}}}urlset")
    for url, alternates, changed in sitemap_items:
        node = ET.SubElement(urls, f"{{{XML_NS}}}url")
        ET.SubElement(node, f"{{{XML_NS}}}loc").text = url
        date = str(changed or "")[:10]
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
            ET.SubElement(node, f"{{{XML_NS}}}lastmod").text = date
        for lang, other_url in alternates.items():
            ET.SubElement(node, f"{{{XHTML_NS}}}link", {"rel": "alternate", "hreflang": lang, "href": other_url})
    (root / "sitemap-properties.xml").write_bytes(
        b'<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(urls, encoding="utf-8"))
    # Home English/Italian files are currently noindex redirect stubs: do NOT
    # include them in the sitemap until independently indexable pages exist.
    (root / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        '<sitemap><loc>https://pontedom.pl/sitemap-properties.xml</loc></sitemap>'
        '</sitemapindex>\n', encoding="utf-8")
    return {"properties": len(indexed["pl"]), "pages": len(pages),
            "missing_language_versions": len(indexed["pl"]) * 3 - len(pages)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--fixture", type=Path, help="Local PL/EN/IT JSON fixture; no network")
    args = parser.parse_args()
    by_lang = json.loads(args.fixture.read_text(encoding="utf-8")) if args.fixture else get_listings()
    print(json.dumps(build(by_lang, args.root.resolve()), indent=2))


if __name__ == "__main__":
    main()
