// Spots proposés au premier lancement (chacun les remplace par les siens dans les réglages de l'appli Zepp)
// med : spot en Méditerranée -> le cadran n'affiche pas le coefficient de marée (marée de 20 à 30 cm)
export const SPOTS_DEFAUT = [
  { nom: 'Vieille-Nouvelle', lieu: 'Gruissan, France', lat: 43.0642, lon: 3.0898, med: true },
  { nom: 'Sant Pere Pescador', lieu: 'Catalogne, Espagne', lat: 42.1900, lon: 3.1050, med: true },
  { nom: 'La Franqui', lieu: 'Leucate, France', lat: 42.9400, lon: 3.0380, med: true },
  { nom: 'Barcarès 3 Colonnes', lieu: 'Le Barcarès, France', lat: 42.7950, lon: 3.0400, med: true },
  { nom: 'La Nautique', lieu: 'Narbonne, France', lat: 43.1380, lon: 3.0120, med: true },
]
export const MAX_SPOTS = 10

// Nom court affiché en doré sur le cadran (12 caractères au plus, en majuscules)
export function nomCourt(nom) {
  const n = String(nom || '').trim().toUpperCase()
  return n.length > 12 ? n.slice(0, 11) + '.' : n
}
