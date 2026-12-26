function incidentOverview(rows, esc) {
  const year = 2026
  const until = new Date().toISOString().slice(0, 10)
  const end = until < `${year}-12-31` ? until : `${year}-12-31`
  const events = rows.filter(row => row.event_date?.startsWith(`${year}-`) &&
    row.event_date <= end)
  const total = events.length
  if (!total) return ''
  const percent = count => `${(count * 100 / total).toFixed(1)}%`
  const countBy = field => {
    const counts = new Map()
    for (const row of events) {
      const label = row[field]?.trim() || 'Other'
      counts.set(label, (counts.get(label) || 0) + 1)
    }
    return [...counts].sort(([a,x],[b,y]) => y - x || a.localeCompare(b,'en'))
  }
  const countries = countBy('country')
  const types = countBy('incident_type')
  const sites = countBy('site_type')
  const days = new Map(countBy('event_date'))
  const evidence = [
    ['Confirmed','Confirmed','#BBF775','#5DE7D0'],
    ['Reported','Unconfirmed','#6BCEFF','#A395FF'],
    ['Disputed','Disputed','#FFBD56','#FFBD56'],
    ['Refuted','Refuted','#FF886D','#FF768E']
  ].map(([key,label,dot,bar]) => ({key,label,dot,bar,count:events.filter(e => e.evidence === key).length}))
    .filter(item => item.count)
  const date = new Date(end)
  const dateLabel = date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
  const monthNames = 'January February March April May June July August September October November December'.split(' ')
  const rect = (x,y,w,h,color,r=0) => `<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${h}" rx="${r}" fill="${color}"/>`
  const dot = (x,y,r,color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
  const label = (x,y,value,size,font='body',color='currentColor',anchor='start',limit=850) => {
    const str = String(value)
    const factor = {body:.54,bold:.59,display:.56,condensed:.49,italic:.49}[font]
    const fit = str.length * factor * size > limit ? ` textLength="${limit}" lengthAdjust="spacingAndGlyphs"` : ''
    return `<text x="${x}" y="${y}" font-size="${size}" class="chart-${font}" fill="${color}" text-anchor="${anchor}"${fit}>${esc(str)}</text>`
  }
  function panel(name,bg,ink,muted,line,content) {
    return `<svg viewBox="0 0 900 1125" style="color:${ink}" role="img" aria-label="${esc(name)} · ${total} records">
      ${rect(0,0,900,1125,bg)}
      ${label(48,59,'xSonomy',29,'display')}
      ${label(850,55,`DRONE INCIDENTS    /    ${name}`,15,'bold',ink,'end')}
      ${rect(48,80,804,1,line)}
      ${label(48,111,`1 JAN – ${dateLabel.toUpperCase()}     /     EXCLUDING UKRAINE AND RUSSIA`,15,'bold',muted)}
      ${label(850,111,`${total} RECORDS`,15,'bold',muted,'end')}
      ${content}
      ${rect(48,1037,804,1,line)}
      ${label(48,1067,'Source    xSonomy Drone Incidents  ·  xsonomy.com/drone-incidents',15,'bold')}
      ${label(48,1094,'Counts include unconfirmed and refuted reports. Coverage varies by country and source.',15,'body',muted)}
    </svg>`
  }

  function geography() {
    const [first,second] = countries
    const top = first[1] + (second?.[1] || 0)
    const summary = second ? `${first[0]} and ${second[0]} account for ${top} of ${total} records (${Math.round(top * 100 / total)}%).` : `${total} records in ${first[0]}.`
    const step = Math.min(25.1,722 / countries.length)
    const gap = Math.min(12.55,555 / first[1])
    let chart = label(46,183,'Drone reports by country',54,'display') +
      label(49,223,summary,23,'body','currentColor','start',800)
    evidence.forEach(({label:name,count,dot:color},i) => {
      const x = 55 + i * (evidence.length > 3 ? 175 : 210)
      chart += dot(x,267,7,color) + label(x+16,273,`${name}  ${count}`,17,'bold','currentColor','start',155)
    })
    chart += label(850,273,'1 dot = 1 record',16,'body','#A6BDBE','end')
    countries.forEach(([country,count],i) => {
      const y = 297 + (i + .5) * step
      chart += rect(48,y-step/2,804,.7,'#35484B') +
        label(48,y+5,country,Math.min(16,step*.72),i<3?'bold':'body','currentColor','start',182) +
        label(850,y+5,count,Math.min(19,step*.78),'display','currentColor','end')
      let index = 0
      for (const {key,dot:color} of evidence) {
        const n = events.filter(e => (e.country?.trim() || 'Other') === country && e.evidence === key).length
        for (let j=0;j<n;j++) chart += dot(239+gap*index++,y,Math.min(gap*.405,step*.35),color)
      }
    })
    return panel('GEOGRAPHY','#0C191C','#EDF5F0','#A6BDBE','#35484B',chart)
  }

  function calendar() {
    const palette = ['#E9E5DB','#FED5AC','#FFAB71','#F47047','#C63C2C','#7F1E29']
    const monthly = monthNames.map((_,m) => events.filter(e => Number(e.event_date.slice(5,7)) === m+1).length)
    const peak = Math.max(...monthly)
    const highest = Math.max(...days.values())
    const leading = monthNames[monthly.indexOf(peak)]
    const peakDay = [...days.keys()].filter(day => days.get(day) === highest).sort()[0]
    const when = new Date(peakDay).toLocaleDateString('en-GB',{day:'numeric',month:'long',timeZone:'UTC'})
    let chart = label(45,185,'A calendar of drone reports',55,'italic') +
      label(48,222,`${leading} led with ${peak} reports. The daily peak was ${highest} on ${when}.`,18)
    monthNames.forEach((name,m) => {
      const x = 48 + m%3*275
      const y = 271 + Math.floor(m/3)*181
      const length = new Date(Date.UTC(year,m+1,0)).getUTCDate()
      const offset = (new Date(Date.UTC(year,m,1)).getUTCDay()+6)%7
      const partial = m === date.getUTCMonth() && date.getUTCDate() < length
      chart += label(x,y,partial?`1–${date.getUTCDate()} ${name}`:name,21,'display') +
        label(x+248,y,monthly[m],23,'display','#B43224','end')
      for (const [i,letter] of [...'MTWTFSS'].entries()) chart += label(x+16+i*36,y+20,letter,11,'bold','#535C66','middle')
      for (let d=1;d<=length;d++) {
        const key = new Date(Date.UTC(year,m,d)).toISOString().slice(0,10)
        const pos = offset+d-1
        const a = x+36*(pos%7)
        const b = y+27+21*Math.floor(pos/7)
        if (key>end) {
          chart += label(a+16,b+14,'–',12,'body','#A69F94','middle')
          continue
        }
        const count = days.get(key) || 0
        chart += `<g><title>${key} · ${count} records</title>` +
          rect(a,b,32,18,palette[Math.min(count,5)],3) +
          label(a+16,b+13.5,d,12,count?'bold':'body',count>=4?'white':count?'#182431':'#535C66','middle') + '</g>'
      }
    })
    chart += label(48,1002,'Records per day',17,'bold')
    palette.forEach((color,i) => {
      chart += rect(213+i*47,981,42,30,color,4) +
        label(234+i*47,1002,i===5 && highest>5?'5+':i,15,'bold',i<4?'#182431':'white','middle')
    })
    if (end < `${year}-12-31`) chart += label(850,1002,`–   After ${dateLabel}`,16,'body','#535C66','end')
    return panel('CALENDAR','#F9F5EC','#182431','#535C66','#CAC8BD',chart)
  }
  function incidentTypes() {
    const colors = ['#A395FF','#5DE7D0','#FFB95F','#FF768E','#57BCFF','#FFFAF3']
    const groups = types.length > 6 ? [...types.slice(0,5),['Other types',types.slice(5).reduce((n,[,count])=>n+count,0)]] : types
    const top = types[0][0] === 'Overflight' ? 'Overflights' : types[0][0]
    let chart = label(45,191,`${top} accounted for ${Math.round(types[0][1]*100/total)}%`,54,'display','currentColor','start',804) +
      label(48,234,`The register lists ${total} records across ${types.length} incident types.`,22)
    const circumference = 2*Math.PI*183
    let start = 0
    groups.forEach(([name,n],i) => {
      const part = n*100/total
      const gap = groups.length>1 ? Math.min(.14,part*.2) : 0
      const y = 289+78*i
      chart += `<circle cx="281" cy="505" r="183" fill="none" stroke="${colors[i]}" stroke-width="79" stroke-dasharray="${(part-gap)*circumference/100} ${circumference}" stroke-dashoffset="${-start*circumference/100}" transform="rotate(-90 281 505)"/>` +
        rect(547,y,12,52,colors[i],4) + label(575,y+15,name,20,'bold','currentColor','start',272) +
        label(575,y+55,n,36,'display',colors[i]) + label(846,y+53,percent(n),24,'body','#BFBBD4','end')
      start += part
    })
    chart += label(281,521,total,83,'display','currentColor','middle') +
      label(281,556,'TOTAL RECORDS',16,'bold','currentColor','middle') +
      rect(48,783,804,1,'#49425F') + label(48,836,'Was a drone confirmed?',28,'display')
    let cursor = 48
    evidence.forEach(({bar,count,label:name},i) => {
      const x = 48+i*(evidence.length===3?295:804/evidence.length)
      const width = 804*count/total
      chart += rect(cursor,867,width-1.5,44,bar) + dot(x+7,956,7,bar) +
        label(x+25,963,name,18,'bold') + label(x+25,1000,`${count}   /   ${percent(count)}`,23,'display',bar)
      cursor += width
    })
    return panel('INCIDENT TYPE','#16132C','#F7F5FF','#BFBBD4','#49425F',chart)
  }

  function siteTypes() {
    const rest = sites.filter(([k])=>!['Airport','Airspace','Other'].includes(k))
    const remainder = rest.reduce((n,[,count])=>n+count,0)
    const count = name => sites.find(([key])=>key===name)?.[1] || 0
    const groups = [
      ['Airports',count('Airport'),'#1148DB','white'],
      ['Airspace',count('Airspace'),'#55C6EE','#082958'],
      ['Other / unspecified',count('Other'),'#BBC9E1','#10284F'],
      ['Other site types',remainder,'#113463','white']
    ]
    const title = sites[0][0]==='Airport' ? `AIRPORTS LED WITH ${sites[0][1]} REPORTS` : 'DRONE REPORTS BY SITE TYPE'
    let chart = label(46,196,title,55,'condensed','currentColor','start',804) +
      label(49,238,`Airports accounted for ${percent(count('Airport'))} of reports and airspace for ${percent(count('Airspace'))}.`,21)
    let y = 284
    for (const pair of [groups.slice(0,2),groups.slice(2)]) {
      const sum = pair[0][1]+pair[1][1]
      if (!sum) continue
      const height = 492*sum/total
      let x = 48
      for (const [name,n,bg,fg] of pair) {
        if (!n) continue
        const w = 804*n/sum
        chart += rect(x,y,w-5,height-5,bg,7) +
          label(x+23,y+45,name,22,'bold',fg,'start',Math.max(1,w-50)) +
          label(x+21,y+height-32,n,91,'condensed',fg) +
          label(x+w-25,y+height-33,percent(n),22,'display',fg,'end')
        x += w
      }
      y += height
    }
    chart += label(48,824,`${remainder} records across ${rest.length} other site types`,25,'display')
    const perColumn = Math.ceil(rest.length/2)
    const step = Math.min(32,180/perColumn)
    rest.forEach(([name,n],i) => {
      const x = 48+Math.floor(i/perColumn)*423
      const y = 853+i%perColumn*step
      const unit = Math.min(18,135/rest[0][1])
      chart += label(x,y,name,Math.min(17,step*.8),'body','currentColor','start',213) +
        label(x+373,y,n,18,'bold','currentColor','end')
      for (let j=0;j<n;j++) chart += rect(x+220+unit*j,y-12,unit*.82,11,'#1148DB',2)
    })
    return panel('SITE TYPE','#EEF3F9','#10284F','#435D7D','#B5C6DD',chart)
  }

  return '<figure class="incident-overview" aria-label="2026 drone reports worldwide excluding Ukraine and Russia">' + [geography(),calendar(),incidentTypes(),siteTypes()].join('') + '</figure>'
}

export function incidentPage(events,sources,esc,analytics){
  const links = new Map()
  for (const {incident_slug, url, publisher} of sources) {
    if (!url.startsWith('https://')) continue
    if (!links.has(incident_slug)) links.set(incident_slug, [])
    links.get(incident_slug).push(`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(publisher)} ↗</a>`)
  }
  const excluded = new Set(['russia', 'russian federation', 'ru', 'rus', 'ukraine', 'ua', 'ukr'])
  const rows = events.filter(event => links.has(event.slug) && !excluded.has(event.country?.trim().toLowerCase()))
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
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700&amp;family=Inter:wght@400;700&amp;family=Playfair+Display:ital@1&amp;family=Space+Grotesk:wght@700&amp;display=swap">
<style>
.incident-overview{margin:24px 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:7px;background:#d5d7d6}
.incident-overview svg{display:block;width:100%;height:auto;white-space:pre;font-family:Inter,Arial,sans-serif}
.incident-overview .chart-bold{font-weight:700}
.incident-overview .chart-display{font-family:"Space Grotesk",Arial,sans-serif;font-weight:700}
.incident-overview .chart-italic{font-family:"Playfair Display",Georgia,serif;font-style:italic}
.incident-overview .chart-condensed{font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;font-weight:700}
@media(max-width:900px){.incident-overview{grid-template-columns:minmax(0,1fr);padding:4px;gap:5px;margin-inline:-12px}}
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
