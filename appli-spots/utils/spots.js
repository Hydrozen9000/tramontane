// Côté montre : liste des spots (reçue des réglages de l'appli Zepp), choix en cours, données pour le cadran
import { writeFileSync, readFileSync } from '@zos/fs'
import { set, getAllAlarms } from '@zos/alarm'
import { SPOTS_DEFAUT, nomCourt } from './defauts'

const lireJson = (path) => {
  try { return JSON.parse(readFileSync({ path, options: { encoding: 'utf8' } })) } catch (e) { return null }
}
const ecrireJson = (path, v) => writeFileSync({ path, data: JSON.stringify(v), options: { encoding: 'utf8' } })

// Liste des spots enregistrée sur la montre (spots.json), sinon les spots d'exemple
export function lireSpots() {
  const l = lireJson('spots.json')
  return Array.isArray(l) && l.length ? l : SPOTS_DEFAUT
}
export function sauverSpots(l) {
  try { ecrireJson('spots.json', l) } catch (e) {}
}

// Choix en cours : un numéro de spot, ou spots.length pour « Ma position » (spot désactivé)
export function lireChoix(nb) {
  const c = lireJson('choix.json')
  const n = c ? c.i : 0
  return n >= 0 && n <= nb ? n : 0
}
export function sauverChoix(i) {
  try { ecrireJson('choix.json', { i }) } catch (e) {}
}

export function demandeSpot(s) {
  return { method: 'METEO_SPOT', params: { nom: nomCourt(s.nom), lat: s.lat, lon: s.lon, med: !!s.med } }
}
export function lireDernier() {
  return lireJson('spot.json')
}
export function sauverSpot(d) {
  ecrireJson('spot.json', d)
}

// Réveil du service toutes les 30 minutes : une alarme unique, reprogrammée à chaque passage
export const PERIODE_S = 1800
export function programmerReveil(forcer) {
  try {
    if (!forcer) { const l = getAllAlarms(); if (l && l.length) return }
    set({ url: 'app-service/index', delay: PERIODE_S, store: true })
  } catch (e) {}
}
