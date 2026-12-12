// Reads the agent's Rawson profile, then each listing page, and writes listings.json.
// Safe by design: if anything looks wrong it exits WITHOUT touching listings.json.
import * as cheerio from 'cheerio';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const AGENT_URL = 'https://rawson.co.za/agents/oberon-meyer';
const MAX_PHOTOS = 48;
const MIN_PHOTO_WIDTH = 800; // skips agent avatars, thumbnails and related-property pictures
const UA = 'Mozilla/5.0 (compatible; PortfolioListingSync/1.0)';

const get = async (u) => { const r = await fetch(u, { headers: { 'user-agent': UA } }); if (!r.ok) throw new Error(u + ' returned ' + r.status); return r.text(); };
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
const num = (s) => (s ? Number(String(s).replace(/[^\d.]/g, '')) : undefined);

export function findLinks(html) {
  const $ = cheerio.load(html), found = new Map();
  $('a[href]').each((_, a) => {
    const m = $(a).attr('href').match(/\/property\/(for-sale|to-rent)\/([a-z0-9-]+)\/(\d+)\/?(?:[#?].*)?$/);
    if (m) found.set(m[3], `https://rawson.co.za/property/${m[1]}/${m[2]}/${m[3]}`);
  });
  return [...found.values()];
}

// Finds every full-size listing photo anywhere in the page source (including inside scripts),
// keeps the largest version of each photo, and keeps them in page order.
export function collectImages(html) {
  const urls = html.replace(/\\\//g, '/').replace(/&amp;/g, '&').match(/https:\/\/img\.rawson\.co\.za\/[^"'\s)\\<>]+/g) || [];
  const best = new Map();
  for (const u of urls) {
    const key = (u.match(/\/([0-9a-f-]{36})\.[a-z]+$/i) || [])[1];
    const w = Number((u.match(/width:(\d+)/) || [])[1] || 0);
    if (!key || w < MIN_PHOTO_WIDTH) continue;
    if (!best.has(key) || w > best.get(key).w) best.set(key, { u, w });
  }
  return [...best.values()].map((x) => x.u).slice(0, MAX_PHOTOS);
}

// How many photos Rawson says the listing has (from "Photo 3 of 48" style labels).
export function expectedPhotos(html) {
  return Math.max(0, ...[...html.matchAll(/Photo\s+\d+\s+of\s+(\d+)/gi)].map((m) => Number(m[1])));
}

// Opens the listing in a real browser, lets the gallery load and flips through it,
// then collects every photo it saw (network traffic + rendered page).
async function photosWithBrowser(url, want) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    const seen = new Set(), bag = [];
    page.on('response', (r) => { if (r.url().includes('img.rawson.co.za')) seen.add(r.url()); });
    const snap = async () => {
      bag.push(await page.content());
      bag.push(...(await page.$$eval('[src],[href],[srcset],[data-src],[data-srcset],[data-image]', (els) =>
        els.flatMap((e) => ['src', 'href', 'srcset', 'data-src', 'data-srcset', 'data-image'].map((a) => e.getAttribute(a)).filter(Boolean)))));
    };
    await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
    for (let y = 0; y < 6; y++) { await page.mouse.wheel(0, 900); await page.waitForTimeout(300); }
    await page.evaluate(() => window.scrollTo(0, 0));
    await snap();
    try { await page.locator('text=/^\\+\\s*\\d+$/').first().click({ timeout: 4000 }); }
    catch { try { await page.locator('a[href*="img.rawson.co.za"]').first().click({ timeout: 4000 }); } catch {} }
    if (page.url() !== url) await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
    else for (let i = 0; i < Math.min(want, MAX_PHOTOS) + 2; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250); }
    await snap();
    return collectImages([...bag, ...seen].join('\n'));
  } finally { await browser.close(); }
}

export function parseListing(html, url) {
  const $ = cheerio.load(html);
  const title = clean($('h1').first().text());
  if (!title) throw new Error('No title found');
  const text = clean($('body').text());
  const after = text.slice(Math.max(0, text.indexOf(title)) + title.length);
  const t = title.match(/^(\d+)\s+Bedroom\s+(.+?)\s+(?:for sale|to rent)\s+in\s+(.+?),\s*([^,]+)$/i);
  const id = url.match(/(\d+)\/?$/)[1];
  const feats = [];
  $('h2,h3').each((_, h) => {
    if (!/features/i.test($(h).text())) return;
    $(h).nextUntil('h2').find('*').addBack().each((_, e) => {
      if ($(e).children().length || $(e).closest('p').length) return;
      const x = clean($(e).text());
      if (x && x.length < 50 && !/^(ERF|Building|Rates)/i.test(x) && !/[.:]$/.test(x) && !(x.length > 12 && x === x.toUpperCase()) && !feats.includes(x)) feats.push(x);
    });
  });
  const imgs = collectImages(html);
  const og = (p) => $(`meta[property="${p}"]`).attr('content');
  if (!imgs.length && og('og:image')) imgs.push(og('og:image'));
  const pick = (re) => (text.match(re) || [])[1];
  return {
    id,
    title,
    status: /to-rent/.test(url) ? 'To rent' : 'For sale',
    price: (after.match(/R\s?\d{1,3}(?:[,\s]\d{3})*/) || [])[0],
    suburb: t && t[3], city: t && t[4], type: t && t[2].replace(/^./, (c) => c.toUpperCase()),
    beds: t ? Number(t[1]) : undefined,
    baths: num(pick(/(\d+(?:\.\d+)?)\s+Bathrooms?/i)),
    garages: num(pick(/(\d+)\s+Garages?/i)),
    floor: num(pick(/Building Size\s*([\d,\s]+)\s*m²/i)),
    erf: num(pick(/ERF Size\s*([\d,\s]+)\s*m²/i)),
    ref: pick(/Web Ref:?\s*(\d+)/i) || id,
    description: clean(og('og:description') || $('meta[name="description"]').attr('content')),
    features: feats.slice(0, 20),
    images: imgs,
    rawson: url,
  };
}

async function main() {
  const links = findLinks(await get(AGENT_URL));
  if (!links.length) throw new Error('No listings found on the profile page. Keeping the existing listings.json.');
  const out = [];
  for (const u of links) {
    try {
      const html = await get(u), item = parseListing(html, u), want = Math.min(expectedPhotos(html), MAX_PHOTOS);
      console.log('Read', u, '-', item.images.length, 'photo(s) in page source, Rawson says', want || 'unknown');
      if (want > item.images.length) {
        try {
          const more = await photosWithBrowser(u, want);
          console.log('  Browser step found', more.length, 'photo(s)');
          if (more.length > item.images.length) item.images = more;
        } catch (e) { console.warn('  Browser step failed, keeping page-source photos -', e.message); }
      }
      out.push(item);
    } catch (e) { console.warn('Skipped', u, '-', e.message); }
  }
  if (!out.length) throw new Error('Could not read any listing. Keeping the existing listings.json.');
  const prev = fs.existsSync('listings.json') ? JSON.parse(fs.readFileSync('listings.json', 'utf8')) : { listings: [] };
  const next = out.concat((prev.listings || []).filter((l) => l.manual)); // manual:true entries are never removed
  if (JSON.stringify(prev.listings) === JSON.stringify(next)) return console.log('No changes.');
  fs.writeFileSync('listings.json', JSON.stringify({ updated: new Date().toISOString(), listings: next }, null, 2) + '\n');
  console.log('listings.json updated with', next.length, 'listing(s).');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
