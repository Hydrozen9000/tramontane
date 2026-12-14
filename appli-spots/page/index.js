// Côté montre : choix du spot (liste réglée dans l'appli Zepp), météo réelle du spot, enregistrement dans spot.json pour le cadran Tramontane
// Ensuite, le service en arrière-plan la remet à jour toutes les 30 minutes
import * as hmUI from '@zos/ui'
import { BasePage } from '@zeppos/zml/base-page'
import { lireSpots, sauverSpots, lireChoix, sauverChoix, demandeSpot, sauverSpot, programmerReveil, lireDernier } from '../utils/spots'
import { nomCourt } from '../utils/defauts'

import { getLanguage } from '@zos/settings'

// Français si la montre est en français (code 6), anglais sinon
let FR = true
try { FR = getLanguage() === 6 } catch (e) {}
const T = FR ? {
  maj: 'Actualiser', position: 'Ma position', meteoMontre: 'météo de la montre', spot: 'spot',
  montre: 'Montre', desactive: 'Spot désactivé :\nle cadran suit la montre', rien: 'Aucune mise à jour à faire',
  enCours: 'Mise à jour…', pasDonnees: 'Pas de données (internet ?)', rafales: 'rafales', nd: 'nd', majA: 'Mis à jour à',
  ancien: 'Téléphone : ancienne version', erreur: 'Erreur d\'enregistrement', injoignable: 'Téléphone injoignable',
} : {
  maj: 'Refresh', position: 'My location', meteoMontre: 'watch weather', spot: 'spot',
  montre: 'Watch', desactive: 'Spot off:\nthe face follows the watch', rien: 'Nothing to update',
  enCours: 'Updating…', pasDonnees: 'No data (internet?)', rafales: 'gusts', nd: 'kn', majA: 'Updated at',
  ancien: 'Phone: old version', erreur: 'Save error', injoignable: 'Phone unreachable',
}
const SECTEURS = FR ? ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'] : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
const secteur = (deg) => SECTEURS[Math.round(((deg % 360) + 360) % 360 / 45) % 8]

let titre, numero, vent, detail, etat
let idx = 0
let SPOTS = []
const AUCUN = () => SPOTS.length // dernier choix : « Ma position »

Page(BasePage({
  build() {
    SPOTS = lireSpots()
    idx = lireChoix(SPOTS.length)
    const fleche = (x, txt, d) => hmUI.createWidget(hmUI.widget.BUTTON, {
      x, y: 40, w: 80, h: 80, radius: 40, text: txt, text_size: 40,
      normal_color: 0x23345e, press_color: 0x3c5590, color: 0xd4af5a,
      click_func: () => this.changer(d),
    })
    fleche(40, '‹', -1)
    fleche(360, '›', 1)
    titre = hmUI.createWidget(hmUI.widget.TEXT, {
      x: 120, y: 34, w: 240, h: 70, text: '', text_size: 30, color: 0xd4af5a,
      align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V, text_style: hmUI.text_style.WRAP,
    })
    numero = hmUI.createWidget(hmUI.widget.TEXT, {
      x: 120, y: 102, w: 240, h: 26, text: '', text_size: 20, color: 0x969696,
      align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V,
    })
    vent = hmUI.createWidget(hmUI.widget.TEXT, {
      x: 40, y: 130, w: 400, h: 96, text: '--', text_size: 80, color: 0xffffff,
      align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V,
    })
    detail = hmUI.createWidget(hmUI.widget.TEXT, {
      x: 40, y: 226, w: 400, h: 84, text: '', text_size: 30, color: 0xcfcfcf,
      align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V, text_style: hmUI.text_style.WRAP,
    })
    etat = hmUI.createWidget(hmUI.widget.TEXT, {
      x: 40, y: 310, w: 400, h: 40, text: '', text_size: 24, color: 0x969696,
      align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V,
    })
    hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 140, y: 360, w: 200, h: 60, radius: 18, text: T.maj, text_size: 28,
      normal_color: 0x23345e, press_color: 0x3c5590, color: 0xffffff,
      click_func: () => this.actualiser(),
    })
    this.afficherSpot()
    this.afficherDernier()
    // d'abord la météo du spot, ensuite seulement la liste des spots (les deux demandes ne se gênent plus)
    this.actualiser(() => this.chargerSpots())
    programmerReveil(false) // mise à jour automatique toutes les 30 min, même appli fermée
  },
  // À l'ouverture : affiche tout de suite les dernières valeurs connues du spot
  afficherDernier() {
    if (idx === AUCUN()) return
    const d = lireDernier()
    if (!d || !d.ok || d.nom !== nomCourt(SPOTS[idx].nom)) return
    this.afficherMeteo(d)
  },
  afficherMeteo(d) {
    vent.setProperty(hmUI.prop.TEXT, `${d.vent} ${T.nd}`)
    const temp = typeof d.temp === 'number' ? `${d.temp}° · ` : ''
    detail.setProperty(hmUI.prop.TEXT, `${T.rafales} ${d.rafales} ${T.nd} · ${secteur(d.dir)}\n${temp}${d.hpa} hPa`)
  },
  // Liste des spots réglée dans l'appli Zepp du téléphone
  chargerSpots() {
    this.request({ method: 'LISTE_SPOTS' })
      .then((l) => {
        if (!Array.isArray(l) || !l.length || JSON.stringify(l) === JSON.stringify(SPOTS)) return
        const actuel = idx < SPOTS.length ? SPOTS[idx].nom : null
        SPOTS = l
        sauverSpots(l)
        const j = l.findIndex((s) => s.nom === actuel)
        idx = actuel === null ? AUCUN() : (j >= 0 ? j : 0)
        sauverChoix(idx)
        this.afficherSpot()
        this.actualiser()
      })
      .catch(() => {})
  },
  afficherSpot() {
    titre.setProperty(hmUI.prop.TEXT, idx === AUCUN() ? T.position : SPOTS[idx].nom)
    numero.setProperty(hmUI.prop.TEXT, idx === AUCUN() ? T.meteoMontre : `${T.spot} ${idx + 1} / ${SPOTS.length}`)
    vent.setProperty(hmUI.prop.TEXT, '--')
    detail.setProperty(hmUI.prop.TEXT, '')
  },
  changer(d) {
    idx = (idx + d + AUCUN() + 1) % (AUCUN() + 1)
    sauverChoix(idx)
    this.afficherSpot()
    this.actualiser()
    programmerReveil(false) // mise à jour automatique toutes les 30 min, même appli fermée
  },
  actualiser(ensuite) {
    const suite = () => { if (ensuite) ensuite() }
    const demande = idx
    if (idx === AUCUN()) {
      // spot désactivé : le cadran reprend la météo, la pression et le coefficient de la montre
      try { sauverSpot({ ok: false, utc: Date.now() }) } catch (e) {}
      vent.setProperty(hmUI.prop.TEXT, T.montre)
      detail.setProperty(hmUI.prop.TEXT, T.desactive)
      etat.setProperty(hmUI.prop.TEXT, T.rien)
      suite()
      return
    }
    etat.setProperty(hmUI.prop.TEXT, T.enCours)
    this.request(demandeSpot(SPOTS[idx]))
      .then((d) => {
        suite()
        if (demande !== idx) return // on a changé de spot entre-temps
        if (!d || !d.ok) { etat.setProperty(hmUI.prop.TEXT, T.pasDonnees); return }
        this.afficherMeteo(d)
        const h = new Date(d.utc)
        etat.setProperty(hmUI.prop.TEXT, d.v >= 3
          ? `${T.majA} ${h.getHours()}:${String(h.getMinutes()).padStart(2, '0')}`
          : T.ancien)
        try {
          sauverSpot(d)
        } catch (e) {
          etat.setProperty(hmUI.prop.TEXT, T.erreur)
        }
      })
      .catch(() => { suite(); if (demande === idx) etat.setProperty(hmUI.prop.TEXT, T.injoignable) })
  },
}))
