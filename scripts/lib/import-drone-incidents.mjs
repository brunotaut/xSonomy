import { readFile } from 'node:fs/promises';

const archiveUrl = 'https://droneobservatory.eu/datos/incidentes.geojson';
const attribution = 'European Observatory of Drone Incidents · Lucas Alaniz Pintos · CC BY 4.0 (adapted)';
const date = new Date();
const today = date.toISOString().slice(0, 10);
date.setUTCFullYear(date.getUTCFullYear() - 3);
const cutoff = date.toISOString().slice(0, 10);
const types = { sobrevuelo: 'Overflight', interrupcion_aeroportuaria: 'Sighting', incursion: 'Airspace incursion' };
const statuses = { confirmada: 'Confirmed', descartada: 'Refuted', no_acreditada: 'Disputed' };
const regions = new Intl.DisplayNames('en', { type: 'region' });
const siteTypes = {
  aeropuerto: 'Airport', puerto: 'Port', energia: 'Energy infrastructure', base_militar: 'Military facility'
};

function eventDetails(event, airport) {
  const title = event.titulo.en;
  let site = airport ? 'Airport' : siteTypes[event.objetivo?.categoria];
  if (!site) {
    if (/prison|penitentiary/i.test(title)) site = 'Prison';
    else if (/residential|apartment|house\b/i.test(title)) site = 'Residential';
    else if (/stadium|football match/i.test(title)) site = 'Sports venue';
    else if (/power plant|refinery|pipeline/i.test(title)) site = 'Energy infrastructure';
    else if (/airspace|overflight|overfl|incursion/i.test(title)) site = 'Airspace';
    else site = 'Other';
  }

  const effects = event.consecuencias ?? {};
  const impact = [];
  if (effects.cierre?.valor === 'si') impact.push('Temporary closure');
  for (const [field, label] of Object.entries({
    vuelos_desviados: 'Flight diversions', vuelos_retrasados: 'Flight delays', vuelos_cancelados: 'Flight cancellations'
  })) {
    const count = effects[field];
    if (count?.min > 0) impact.push(count.min === count.max ? label + ' (' + count.min + ')' : label);
  }
  if (!impact.length) {
    if (/divert/i.test(title)) impact.push('Flight diversions');
    if (/cancel/i.test(title)) impact.push('Flight cancellations');
    if (/delay/i.test(title)) impact.push('Flight delays');
    if (/evacuat/i.test(title)) impact.push('Evacuation');
    if (/flights? (?:halted|suspended)|halts? flights|suspends? flights|disrupts? flights/i.test(title)) impact.push('Flight disruption');
  }

  const dates = (event.fuentes ?? []).filter(source => source.enlace?.startsWith('https://'))
    .map(source => source.fecha).filter(date => /^\d{4}-\d\d-\d\d/.test(date?.valor) && date.valor.slice(0,10) >= event.tiempo.inicio.valor.slice(0,10) && date.valor.slice(0,10) <= today)
    .sort((a,b) => a.valor.localeCompare(b.valor));
  const first = dates[0]?.valor.slice(0,10);
  const models = {
    'dron de construcción para transporte de materiales': 'Cargo drone',
    'dronă de recunoaștere': 'Reconnaissance drone',
    'dron con propulsión a reacción': 'Jet-powered drone',
    'безпилотен летателен апарат тип "витлов самолет"': 'Propeller aircraft'
  };
  const model = event.drones?.modelo;
  return {
    first_published_on: first || null,
    publication_estimated: Boolean(first && !dates.some(date => date.valor.startsWith(first) && ['dia','minuto'].includes(date.precision))),
    drone_type: models[model] || model || null,
    site_type: site,
    impact: impact.join(' · ') || null
  };
}

export async function importDroneIncidents() {
  const archive = process.argv[2] ? JSON.parse(await readFile(process.argv[2], 'utf8')) :
    await checkedFetch(archiveUrl);
  const incidents = [];
  for (const { properties: event } of archive.features) {
    const eventDate = event.tiempo?.inicio?.valor?.slice(0, 10);
    const countryCode = event.lugar?.pais;
    if (countryCode === 'RU' || countryCode === 'UA') continue;
    if (!eventDate || eventDate < cutoff || eventDate > today || !/^[A-Z]{2}$/.test(countryCode ?? '')) continue;
    if (!/^EODI-\d{4}-\d+$/.test(event.id) || !types[event.tipo] || !event.titulo?.en) continue;
    const sources = (event.fuentes ?? []).filter(source => /^https:\/\/[^\s]+$/.test(source.enlace ?? ''))
      .sort((a,b) => (a.fecha?.valor ?? '9999').localeCompare(b.fecha?.valor ?? '9999'))
      .slice(0, 5).map(source => ({ url: source.enlace, publisher: source.medio || new URL(source.enlace).hostname }));
    if (!sources.length) continue;
    sources.push({ url: 'https://droneobservatory.eu/' + event.id, publisher: attribution });
    const city = event.nombres?.localidad?.en || event.lugar?.localidad || null;
    const airport = event.objetivo?.categoria === 'aeropuerto' || event.tipo === 'interrupcion_aeroportuaria';
    incidents.push({
      slug: event.id.toLowerCase(), event_date: eventDate, city,
      country: regions.of(countryCode),
      place: event.nombres?.objetivo?.en || event.objetivo?.nombre || event.nombres?.lugar?.en || city || regions.of(countryCode),
      ...eventDetails(event, airport),
      incident_type: types[event.tipo], evidence: statuses[event.presencia_dron] || 'Reported',
      summary: event.titulo.en,
      sources
    });
  }
  if (!incidents.length) throw new Error('The EODI export provided no eligible incidents');
  if (process.argv[2]) {
    console.log(JSON.stringify(incidents));
  } else {
    const { SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env;
    if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) throw new Error('Missing Supabase configuration');
    let added = 0;
    for (let offset = 0; offset < incidents.length; offset += 40) {
      added += await checkedFetch(SUPABASE_URL + '/rest/v1/rpc/import_eodi_incidents', {
        method: 'POST',
        headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ batch: incidents.slice(offset, offset + 40) })
      });
    }
    console.log(`Checked ${incidents.length} eligible EODI incident records. Added ${added}.`);
  }

}

async function checkedFetch(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`Incident import request failed (${response.status})`);
  return response.json();
}
