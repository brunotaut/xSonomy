function incidentOverview(rows, esc) {
  const year = '2026'
  const events = rows.filter(row => row.event_date?.slice(0, 4) === year &&
    row.country?.trim().toLowerCase() !== 'ukraine')
  if (!events.length) return ''

  const rank = field => {
    const counts = new Map()
    for (const row of events) {
      const label = row[field]?.trim() || 'Unspecified'
      counts.set(label, (counts.get(label) || 0) + 1)
    }
    return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'en'))
  }
  const countries = rank('country')
  const months = Array(12).fill(0)
  for (const event of events) months[Number(event.event_date.slice(5, 7)) - 1]++
  const bars = (title, entries) => `<section><h3>${title}</h3><ul class="overview-bars">${entries.slice(0, 5).map(([label, count]) =>
    `<li><span>${esc(label)}</span><strong>${count}</strong><div class="overview-track" aria-hidden="true"><i style="width:${100 * count / entries[0][1]}%"></i></div></li>`
  ).join('')}</ul></section>`

  return `<figure class="incident-overview" aria-labelledby="incident-overview-title">
    <figcaption><h2 id="incident-overview-title">2026 Drone Incidents</h2><p>Worldwide excluding Ukraine</p></figcaption>
    <p class="overview-totals"><span><strong>${events.length}</strong> records</span><span><strong>${countries.length}</strong> countries</span></p>
    <div class="overview-grid">${bars('Top countries', countries)}${bars('Top incident types', rank('incident_type'))}</div>
    <section><h3>Records by month</h3><ul class="overview-months">${months.map((count, month) =>
      `<li><strong>${count}</strong><div class="overview-column" aria-hidden="true"><i style="height:${100 * count / Math.max(...months)}%"></i></div><span>${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][month]}</span></li>`
    ).join('')}</ul></section>
    <p class="overview-note">Counts reflect the xSonomy register and include all evidence statuses. Monthly totals use local event dates and update with the catalogue.</p>
  </figure>`
}

export function incidentPage(events,sources,esc,analytics){
  const links = new Map()
  for (const {incident_slug, url, publisher} of sources) {
    if (!url.startsWith('https://')) continue
    if (!links.has(incident_slug)) links.set(incident_slug, [])
    links.get(incident_slug).push(`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(publisher)} ↗</a>`)
  }
  const rows = events.filter(event => links.has(event.slug))
  const options = (field, label) => {
    const values = [...new Set(rows.map(row => row[field]))].sort()
    return `<select name="${field}" aria-label="${label}"><option value="">${label}</option>${values.map(value => `<option>${esc(value)}</option>`).join('')}</select>`
  }
  const date = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
  const displayDate = value => value ? date.format(new Date(value)) : 'Unknown'
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Drone Incidents | xSonomy</title>
<meta name="description" content="Search documented drone incidents by date, location, incident type and evidence. Browse original reporting and official updates.">
<link rel="canonical" href="https://xsonomy.com/drone-incidents/">
<link rel="stylesheet" href="/assets/styles.css">
<link rel="stylesheet" href="/assets/catalogue.css">
<link rel="stylesheet" href="/assets/incidents.css">
<style>
.incident-overview{margin:1.5rem 0;padding:clamp(1rem,4vw,2rem);border-radius:1rem;background:#111c32;color:#f4f7ff;border:1px solid #344361}
.incident-overview h2,.incident-overview h3,.incident-overview p{margin:0}
.incident-overview h2{font-size:clamp(1.5rem,4vw,2.35rem);letter-spacing:-.035em}
.incident-overview figcaption p,.incident-overview .overview-note{color:#b8c9e5}
.incident-overview .overview-totals{display:flex;flex-wrap:wrap;gap:.5rem 1.5rem;margin:1rem 0;color:#d7e4fd}
.overview-totals strong{font-size:1.55rem;color:#78ead3}
.overview-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin-bottom:1rem}
.incident-overview section{padding:1rem;border-radius:.75rem;background:#1a2842;min-width:0}
.incident-overview h3{font-size:1rem}
.incident-overview ul{list-style:none;padding:0;margin:.7rem 0 0}
.overview-bars li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.25rem .75rem;margin-top:.55rem}
.overview-bars span{overflow-wrap:anywhere}
.overview-track{grid-column:1/-1;height:.35rem;background:#344563;border-radius:1rem;overflow:hidden}
.overview-track i,.overview-column i{display:block;background:#69e3ca;border-radius:.25rem}
.overview-grid section:nth-child(2) i{background:#a9b8ff}
.overview-months{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:.3rem}
.overview-months li{display:grid;justify-items:center;gap:.25rem;font-size:clamp(.62rem,2.2vw,.85rem)}
.overview-column{display:flex;align-items:flex-end;height:4.5rem;width:66%;background:#283951;border-radius:.25rem;overflow:hidden}
.overview-column i{width:100%;background:#8fb7ff}
.incident-overview .overview-note{margin-top:.85rem;font-size:.8rem}
@media(max-width:620px){.overview-grid{grid-template-columns:1fr}.overview-months{grid-template-columns:repeat(6,minmax(0,1fr));row-gap:.65rem}}
</style>
${analytics}
</head><body>
<header class="site-header"><div class="wrap"><a class="brand" href="/">xSonomy</a>
<nav class="nav-secondary" aria-label="Main navigation">
<a href="/">Products</a><a href="/companies/">Companies</a><a href="/landscape/">European Landscape</a>
<a href="/drone-incidents/" aria-current="page">Drone Incidents</a><a href="https://uav360.xyz/">News</a></nav></div></header>
<main class="wrap register">
<h1>Drone Incidents</h1>
<p>Selected incidents affecting civil aviation, public spaces and infrastructure. Event dates use local time. First published refers to the earliest dated source available to xSonomy. Last updated records changes to the entry or its sources.</p>
${incidentOverview(rows, esc)}
<details><summary>How to read the evidence labels</summary>
Confirmed means the sources substantiate drone involvement. Reported means it remains unverified. Disputed indicates conflicting or inconclusive follow-up evidence. Refuted means investigators ruled it out. A disruption can be confirmed even when the cause is uncertain.
<br>Historical leads include <a href="https://impact-drones.com/#threat">IMPACT</a>. Each entry links to its own sources.</details>
<form id="filters" role="search" hidden>
<input type="search" placeholder="Search city, place or keyword" aria-label="Search incidents">
${options('country','All countries')}${options('incident_type','All types')}${options('evidence','All evidence')}
<button type="reset">Reset</button></form>
<output aria-live="polite">${rows.length} incidents</output>
${rows.map(row => `<article id="${esc(row.slug)}" data-country="${esc(row.country)}" data-incident_type="${esc(row.incident_type)}" data-evidence="${esc(row.evidence)}">
<div><time datetime="${esc(row.event_date)}">${date.format(new Date(row.event_date))}</time>
<span class="status"><small>Status</small> ${esc(row.evidence)}</span></div>
<div><h2><a href="#${esc(row.slug)}">${esc(row.place)}</a></h2>
<span>${[row.city,row.country].filter(Boolean).map(esc).join(', ')}</span></div>
<div><strong>${esc(row.incident_type)}</strong>
<p>${esc(row.summary)}</p>
<dl class="facts">
  <dt>Site type</dt><dd>${esc(row.site_type === 'Other' ? 'Other / unspecified' : row.site_type)}</dd>
  <dt>Impact</dt><dd>${esc(row.impact || 'Not reported')}</dd>
  <dt>Drone type</dt><dd>${esc(row.drone_type || 'Unknown')}</dd>
  <dt>First published</dt><dd>${row.publication_estimated && row.first_published_on ? 'Approx. ' : ''}${displayDate(row.first_published_on)}</dd>
  <dt>Last updated</dt><dd>${displayDate(row.updated_at)}</dd>
  <dt>Sources</dt><dd class="sources">${links.get(row.slug).join(' ')}</dd>
</dl></div>
</article>`).join('\n')}
</main>
<script>
const filters = document.querySelector('#filters')
const entries = [...document.querySelectorAll('article')]
const normalize = text => text.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()
const index = entries.map(entry => normalize(entry.textContent + ' ' + entry.id))
function update() {
  const words = normalize(filters.querySelector('input').value.trim()).split(/\\s+/)
  const choices = [...new FormData(filters)]
  let count = 0
  entries.forEach((entry, i) => {
    entry.hidden = !words.every(word => index[i].includes(word)) ||
      choices.some(([name, value]) => value && entry.dataset[name] !== value)
    if (!entry.hidden) count++
  })
  document.querySelector('output').textContent = count ? count + (count === 1 ? ' incident' : ' incidents') : 'No matches. Try another search or reset the filters.'
}
filters.hidden = false
filters.addEventListener('input', update)
filters.addEventListener('reset', () => requestAnimationFrame(update))
filters.addEventListener('submit', event => event.preventDefault())
window.addEventListener('pageshow', update)
</script></body></html>`
}
