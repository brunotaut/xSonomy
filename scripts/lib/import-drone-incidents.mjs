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
export async function importDroneIncidents() {
  const archive = process.argv[2] ? JSON.parse(await readFile(process.argv[2], 'utf8')) :
    await checkedFetch(archiveUrl);
  const incidents = [];
  for (const { properties: event } of archive.features) {
    const eventDate = event.tiempo?.inicio?.valor?.slice(0, 10);
    const countryCode = event.lugar?.pais;
    if (!eventDate || eventDate < cutoff || eventDate > today || !/^[A-Z]{2}$/.test(countryCode ?? '')) continue;
    if (!/^EODI-\d{4}-\d+$/.test(event.id) || !types[event.tipo] || !event.titulo?.en) continue;
    const sources = (event.fuentes ?? []).filter(source => /^https:\/\/[^\s]+$/.test(source.enlace ?? ''))
      .slice(0, 5).map(source => ({ url: source.enlace, publisher: source.medio || new URL(source.enlace).hostname }));
    if (!sources.length) continue;
    sources.push({ url: 'https://droneobservatory.eu/' + event.id, publisher: attribution });
    const city = event.nombres?.localidad?.en || event.lugar?.localidad || null;
    const airport = event.objetivo?.categoria === 'aeropuerto' || event.tipo === 'interrupcion_aeroportuaria';
    incidents.push({
      slug: event.id.toLowerCase(), event_date: eventDate, city,
      country: regions.of(countryCode),
      place: event.nombres?.objetivo?.en || event.objetivo?.nombre || event.nombres?.lugar?.en || city || regions.of(countryCode),
      site_type: airport ? 'Airport' : 'Other',
      incident_type: types[event.tipo], evidence: statuses[event.presencia_dron] || 'Reported',
      summary: event.titulo.en, impact: event.consecuencias?.cierre?.valor === 'si' ? 'Temporary closure' : null,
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
