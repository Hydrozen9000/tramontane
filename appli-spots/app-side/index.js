// Côté téléphone (dans l'appli Zepp) : va chercher la météo du spot sur Open-Meteo (gratuit, sans clé)
// vent, rafales, direction, température, ciel, pression + tendance 3 h, lever/coucher du soleil, sens de la marée
import { BaseSideService, settingsLib } from '@zeppos/zml/base-side'
import { SPOTS_DEFAUT, MAX_SPOTS } from '../utils/defauts'

const lire = (r) => (typeof r.body === 'string' ? JSON.parse(r.body) : r.body)

// Liste des spots réglée dans l'appli Zepp (clé « spots » des réglages), sinon les spots d'exemple
function listeReglages() {
  try {
    const l = JSON.parse(settingsLib.getItem('spots') || 'null')
    if (Array.isArray(l)) return l
  } catch (e) {}
  return null
}
function listePourMontre() {
  const l = listeReglages() || SPOTS_DEFAUT
  const ok = l.filter((s) => typeof s.lat === 'number' && typeof s.lon === 'number')
    .slice(0, MAX_SPOTS).map((s) => ({ nom: s.nom, lat: s.lat, lon: s.lon, med: !!s.med }))
  return ok.length ? ok : SPOTS_DEFAUT.map((s) => ({ nom: s.nom, lat: s.lat, lon: s.lon, med: s.med }))
}

// Recherche des coordonnées des spots ajoutés par leur nom (service gratuit Open-Meteo, sans clé)
let enCours = false
let dernierEchec = 0 // après un échec réseau, on attend 2 min avant de réessayer (évite une boucle)
async function chercherLieux() {
  if (enCours || Date.now() - dernierEchec < 120000) return
  const l = listeReglages()
  if (!l || !l.some((s) => s.attente)) return
  enCours = true
  let change = false
  try {
    for (const s of l) {
      if (!s.attente) continue
      try {
        // essais : le nom tel quel, puis avec des tirets à la place des espaces (« Saint Pierre la Mer »)
        let g = null
        for (const nom of [s.nom, s.nom.replace(/\s+/g, '-')]) {
          const url = 'https://geocoding-api.open-meteo.com/v1/search?count=1&format=json&language=fr&name=' + encodeURIComponent(nom)
          const r = lire(await fetch({ url, method: 'GET' }))
          g = r && r.results && r.results[0]
          if (g) break
        }
        if (g) {
          s.lat = Math.round(g.latitude * 10000) / 10000
          s.lon = Math.round(g.longitude * 10000) / 10000
          s.lieu = [g.admin1, g.country].filter(Boolean).join(', ')
          delete s.introuvable
          delete s.erreur
        } else s.introuvable = true
        delete s.attente
        change = true
      } catch (e) {
        // pas de réseau ou erreur passagère : on garde la recherche en attente et on note l'erreur
        s.erreur = String((e && e.message) || e).slice(0, 80)
        dernierEchec = Date.now()
      }
    }
    if (change) settingsLib.setItem('spots', JSON.stringify(l))
  } finally { enCours = false }
}

// Code météo international (WMO) -> icône du cadran
function icone(code, jour) {
  let n = 'overcast'
  if (code === 0) n = 'sunny'
  else if (code === 1 || code === 2) n = 'partly'
  else if (code === 3) n = 'overcast'
  else if (code === 45 || code === 48) n = 'fog'
  else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) n = 'rain'
  else if ((code >= 71 && code <= 77) || code === 85 || code === 86) n = 'snow'
  else if (code >= 95) n = 'storm'
  if (!jour && n === 'sunny') n = 'clear-night'
  if (!jour && n === 'partly') n = 'partly-night'
  return n
}

// Sens de la marée au spot : +1 montante, -1 descendante, 0 inconnu (hauteur d'eau du modèle marin)
async function sensMaree(spot) {
  try {
    const url = 'https://marine-api.open-meteo.com/v1/marine?latitude=' + spot.lat + '&longitude=' + spot.lon +
      '&hourly=sea_level_height_msl&past_hours=1&forecast_hours=2&timeformat=unixtime'
    const h = lire(await fetch({ url, method: 'GET' })).hourly
    const now = Date.now() / 1000
    let i = 0
    while (i < h.time.length - 2 && h.time[i + 1] <= now) i++
    const a = h.sea_level_height_msl[i], b = h.sea_level_height_msl[i + 1]
    if (typeof a !== 'number' || typeof b !== 'number' || Math.abs(b - a) < 0.005) return 0
    return b > a ? 1 : -1
  } catch (e) { return 0 }
}

async function meteoDuSpot(spot, res) {
  const maree = spot.terre ? Promise.resolve(0) : sensMaree(spot) // lancée en même temps que la météo
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + spot.lat + '&longitude=' + spot.lon +
      '&current=temperature_2m,weather_code,is_day,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl' +
      '&hourly=pressure_msl&past_hours=3&forecast_hours=1&daily=sunrise,sunset&forecast_days=2' +
      '&wind_speed_unit=kn&timeformat=unixtime&timezone=auto'
    const b = lire(await fetch({ url, method: 'GET' }))
    const c = b.current
    const p = b.hourly.pressure_msl
    const soleil = []
    for (let j = 0; j < b.daily.sunrise.length; j++) soleil.push(['l', b.daily.sunrise[j]], ['c', b.daily.sunset[j]])
    res(null, {
      ok: true,
      v: 3, // version du programme côté téléphone
      nom: spot.nom,
      med: !!spot.med,
      vent: Math.round(c.wind_speed_10m),
      rafales: Math.round(c.wind_gusts_10m),
      dir: Math.round(c.wind_direction_10m),
      temp: Math.round(c.temperature_2m),
      icone: icone(c.weather_code, c.is_day === 1),
      hpa: Math.round(c.pressure_msl),
      dp3: (p && p.length >= 4) ? Math.round((p[p.length - 1] - p[0]) * 10) / 10 : null,
      soleil,
      maree: await maree,
      utc: Date.now(),
    })
  } catch (e) {
    res(null, { ok: false })
  }
}

AppSideService(BaseSideService({
  onInit() {
    chercherLieux()
  },
  onSettingsChange() {
    chercherLieux()
  },
  onRequest(req, res) {
    if (req.method === 'LISTE_SPOTS') { res(null, listePourMontre()); chercherLieux(); return }
    if (req.method === 'METEO_SPOT' || req.method === 'VENT_SPOT') meteoDuSpot(req.params, res)
  },
  onRun() {},
  onDestroy() {},
}))
