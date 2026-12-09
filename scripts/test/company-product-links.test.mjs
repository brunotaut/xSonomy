import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, cp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

// Two live products may share a name exactly. Before this was keyed on the product id,
// the page-URL lookup was keyed on the name, so the last product written won for every
// owner: Bionic System Solutions' Komodo pointed at DOK-ING's ground robot, and HADES'
// HAWK pointed at an unrelated HAWK. Both shapes are covered here — a collision across
// two buckets, and one inside a single bucket where slugify appends "-2".
const company = (id) => ({
  id, name: id, slug: id, publication_status: 'live', hq_country: 'Germany',
  source_urls: [], description: '', website: 'https://example.com',
});
const product = (id, name, category, company_id) => ({
  id, name, category, company_id, publication_status: 'live',
  country: 'Germany', summary: `${name} by ${company_id}`, source_urls: [], specs: {},
});

test('a company page links to its own product when two live products share a name', async () => {
  const root = await mkdtemp(join(tmpdir(), 'xsonomy-prodlinks-'));
  const companies = ['alpha', 'beta', 'gamma', 'delta'].map(company);
  const products = [
    // across buckets: Counter-UAS lands in `cuas`, Other in `other`
    product('p1', 'Komodo', 'Counter-UAS', 'alpha'),
    product('p2', 'Komodo', 'Other', 'beta'),
    // inside one bucket: the second gets the de-duplicated slug
    product('p3', 'HAWK', 'Counter-UAS', 'gamma'),
    product('p4', 'HAWK', 'Counter-UAS', 'delta'),
  ];
  Object.assign(products[0], {
    summary: "",
    website: "https://manufacturer.example/komodo",
    specs: { "Platform": "Mobile", "UAV · Variants": ["Mk 1", "Mk 2"], "Operators": ["Germany"] },
    source_urls: [
      "https://source.example/komodo?a=1&b=2",
      "https://source.example/komodo?a=1&b=2",
      "javascript:invalid",
      "Analyst note: Internal classification context",
    ],
  });
  const tables = {
    companies, products,
    countries: [{ code: 'DE', name: 'Germany', is_landscape_scope: true }],
    sectors: [{ id: 'u', slug: 'uav', name: 'UAV', parent_id: null },
              { id: 'v', slug: 'uav-vtol', name: 'VTOL', parent_id: 'u' },
              { id: 'c', slug: 'counter-uas', name: 'Counter-UAS', parent_id: null },
              { id: 'i', slug: 'cuas-integrated', name: 'Integrated systems', parent_id: 'c' }],
    company_sectors: companies.map((c) => ({ company_id: c.id, sector_id: 'v', source_urls: [] })),
    landscape_candidates: companies.map((c) => ({ company_id: c.id, status: 'included' })),
    product_taxonomy_view: [], article_products: [], articles: [], slug_redirects: [],
    v_company_funding_rounds: [], v_company_investment_research: [], v_landscape_investors: [], v_investor_country_reviews: [], v_landscape_hubs: [], v_hub_country_reviews: [], ecosystem_events: [], ecosystem_event_sources: [],
  };
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const table = url.pathname.split('/').pop();
    if (!(table in tables)) { res.writeHead(404); res.end('Unknown table'); return; }
    let rows = tables[table];
    for (const [key, value] of url.searchParams)
      if (value.startsWith('eq.') && key !== 'landscape_slug') rows = rows.filter((r) => String(r[key]) === value.slice(3));
    const offset = Number(url.searchParams.get('offset') || 0);
    rows = rows.slice(offset, offset + Number(url.searchParams.get('limit') || 1000));
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(rows));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await cp(new URL('../../src', import.meta.url), join(root, 'src'), { recursive: true });
    await mkdir(join(root, 'scripts/lib'), { recursive: true });
    await cp(new URL('../generate-supabase.mjs', import.meta.url), join(root, 'scripts/generate-supabase.mjs'));
    await cp(new URL('../lib/landscape.mjs', import.meta.url), join(root, 'scripts/lib/landscape.mjs'));
    await promisify(execFile)(process.execPath, ['scripts/generate-supabase.mjs'], {
      cwd: root, timeout: 30000,
      env: { ...process.env, SUPABASE_URL: `http://127.0.0.1:${server.address().port}`, LANDSCAPE_FX_OFFLINE:'1',SUPABASE_SERVICE_KEY: 'test-only-secret' },
    });

    const linkOn = async (slug) => {
      const html = await readFile(join(root, 'public/companies', slug, 'index.html'), 'utf8');
      const section = html.slice(html.indexOf('Products in the catalogue'));
      return (section.match(/<a href="(\/(?:uav|cuas|sensors|software|other)\/[^"]+)"/) || [])[1] || null;
    };
    const [alpha, beta, gamma, delta] = await Promise.all(['alpha', 'beta', 'gamma', 'delta'].map(linkOn));

    // each owner points at a page that exists, and no two owners share one
    for (const [owner, link] of [['alpha', alpha], ['beta', beta], ['gamma', gamma], ['delta', delta]]) {
      assert.ok(link, `${owner}'s company page should link its product`);
      await readFile(join(root, 'public', link, 'index.html'), 'utf8');
    }
    assert.notEqual(alpha, beta, 'same-named products in different buckets must not share a link');
    assert.notEqual(gamma, delta, 'same-named products in one bucket must not share a link');
    assert.equal(alpha, '/cuas/komodo/');
    assert.equal(beta, '/other/komodo/');

    // the link must lead to that owner's own product, not merely to a distinct page
    for (const [owner, link] of [['alpha', alpha], ['beta', beta], ['gamma', gamma], ['delta', delta]]) {
      const [, bucket, slug] = link.split('/');
      const rows = JSON.parse(await readFile(join(root, 'public/data', `${bucket}.json`), 'utf8'));
      assert.equal(rows.find((row) => row.slug === slug)?.CompanySlug, owner);
      const page = await readFile(join(root, 'public', link, 'index.html'), 'utf8');
      if (owner === 'alpha') {
        assert.match(page, /Manufacturer: alpha/);
        assert.match(page, /id="key-specifications"/);
        for (const section of ["specifications", "variants", "operators", "sources"]) {
          assert.ok(page.includes(`id="${section}"`));
          assert.ok(page.includes(`href="#${section}"`));
        }
        assert.match(page, /<li>Mk 2<\/li>/);
        assert.equal(page.split('source.example/komodo?a=1&amp;b=2').length, 2);
        assert.doesNotMatch(page, /href="javascript:/);
      } else {
        assert.match(page, new RegExp(`by ${owner}`), `${link} should be ${owner}'s product page`);
        assert.doesNotMatch(page, /(?:id|href)="(?:#)?(?:key-specifications|specifications|variants|operators|sources|news)"/);
        assert.doesNotMatch(page, /class="product-photo"/);
      }
      assert.ok(page.includes(`<a href="/companies/${owner}/">${owner}</a>`));
      const schema = [...page.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)]
        .map(([, json]) => JSON.parse(json));
      assert.equal(schema.find((item) => item['@type'] === 'Product').brand['@id'],
        `https://xsonomy.com/companies/${owner}/#organization`);
      assert.equal(schema.find((item) => item['@type'] === 'BreadcrumbList').itemListElement.at(-1).item,
        `https://xsonomy.com${link}`);
    }

    const about = await readFile(join(root, 'public/about/index.html'), 'utf8');
    const sitemap = await readFile(join(root, 'public/sitemap.xml'), 'utf8');
    assert.match(about, /<h1>About the catalogue data<\/h1>/);
    assert.ok(sitemap.includes('<loc>https://xsonomy.com/about/</loc>'));

    // the landscape JSON is built from the same lookup and must agree
    const landscape = JSON.parse(await readFile(join(root, 'public/data/landscape.json'), 'utf8'));
    const urlFor = (id) => (landscape.companies.find((c) => c.id === id)?.products || [])[0]?.url;
    assert.equal(urlFor('alpha'), alpha);
    assert.equal(urlFor('beta'), beta);
    assert.notEqual(urlFor('gamma'), urlFor('delta'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(root, { recursive: true, force: true });
  }
});
