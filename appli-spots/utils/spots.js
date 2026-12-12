// Les 5 spots (coordonnées de la plage ou de la zone de kite)
// nom : affiché dans l'appli ; court : affiché sur le cadran (12 caractères au plus)
// med : spot en Méditerranée -> le cadran n'affiche pas le coefficient de marée (marée de 20 à 30 cm)
export const SPOTS = [
  { nom: 'Vieille-Nouvelle', court: 'V. NOUVELLE', lat: 43.0642, lon: 3.0898, med: true },
  { nom: 'Sant Pere Pescador', court: 'SANT PERE', lat: 42.1900, lon: 3.1050, med: true },
  { nom: 'La Franqui', court: 'LA FRANQUI', lat: 42.9400, lon: 3.0380, med: true },
  { nom: 'Barcarès 3 Colonnes', court: '3 COLONNES', lat: 42.7950, lon: 3.0400, med: true },
  { nom: 'La Nautique', court: 'NAUTIQUE', lat: 43.1380, lon: 3.0120, med: true },
  // Exemple de lieu à terre (pas de modèle marin) : décommentez et mettez vos coordonnées
  // { nom: 'Maison', court: 'MAISON', lat: 0.0, lon: 0.0, terre: true },
]
export const NB_SPOTS = SPOTS.filter((s) => !s.terre).length

import { writeFileSync, readFileSync } from '@zos/fs'

export function lireChoix() {
  try {
    const n = JSON.parse(readFileSync({ path: 'choix.json', options: { encoding: 'utf8' } })).i
    if (n >= 0 && n <= SPOTS.length) return n // SPOTS.length = « Ma position » (spot désactivé)
  } catch (e) {}
  return 0
}
export function sauverChoix(i) {
  try { writeFileSync({ path: 'choix.json', data: JSON.stringify({ i }), options: { encoding: 'utf8' } }) } catch (e) {}
}
export function demandeSpot(i) {
  const s = SPOTS[i]
  return { method: 'METEO_SPOT', params: { nom: s.court, lat: s.lat, lon: s.lon, med: s.med, terre: s.terre } }
}
export const AUCUN = SPOTS.length // choix « Ma position » : le cadran reprend la météo de la montre
export function sauverSpot(d) {
  writeFileSync({ path: 'spot.json', data: JSON.stringify(d), options: { encoding: 'utf8' } })
}

// Réveil du service toutes les 30 minutes : une alarme unique, reprogrammée à chaque passage
import { set, getAllAlarms } from '@zos/alarm'
export const PERIODE_S = 1800
export function programmerReveil(forcer) {
  try {
    if (!forcer) { const l = getAllAlarms(); if (l && l.length) return }
    set({ url: 'app-service/index', delay: PERIODE_S, store: true })
  } catch (e) {}
}
