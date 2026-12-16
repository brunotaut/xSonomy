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
${analytics}
</head><body>
<header class="site-header"><div class="wrap"><a class="brand" href="/">xSonomy</a>
<nav class="nav-secondary" aria-label="Main navigation">
<a href="/">Products</a><a href="/companies/">Companies</a><a href="/landscape/">European Landscape</a>
<a href="/drone-incidents/" aria-current="page">Drone Incidents</a><a href="https://uav360.xyz/">News</a></nav></div></header>
<main class="wrap register">
<h1>Drone Incidents</h1>
<p>Selected incidents affecting civil aviation, public spaces and infrastructure. Event dates use local time. First published refers to the earliest dated source available to xSonomy. Last updated records changes to the entry or its sources.</p>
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
