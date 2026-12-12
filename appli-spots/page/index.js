// Côté montre : choix du spot (5 spots), météo réelle du spot, enregistrement dans spot.json pour le cadran Tramontane
// Ensuite, le service en arrière-plan la remet à jour toutes les 30 minutes
import * as hmUI from '@zos/ui'
import { BasePage } from '@zeppos/zml/base-page'
import { SPOTS, NB_SPOTS, AUCUN, lireChoix, sauverChoix, demandeSpot, sauverSpot, programmerReveil } from '../utils/spots'

const SECTEURS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']
const secteur = (deg) => SECTEURS[Math.round(((deg % 360) + 360) % 360 / 45) % 8]

let titre, numero, vent, detail, etat
let idx = 0

Page(BasePage({
  build() {
    idx = lireChoix()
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
      x: 140, y: 360, w: 200, h: 60, radius: 18, text: 'Actualiser', text_size: 28,
      normal_color: 0x23345e, press_color: 0x3c5590, color: 0xffffff,
      click_func: () => this.actualiser(),
    })
    this.afficherSpot()
    this.actualiser()
    programmerReveil(false) // mise à jour automatique toutes les 30 min, même appli fermée
  },
  afficherSpot() {
    titre.setProperty(hmUI.prop.TEXT, idx === AUCUN ? 'Ma position' : SPOTS[idx].nom)
    numero.setProperty(hmUI.prop.TEXT, idx === AUCUN ? 'météo de la montre' : (SPOTS[idx].terre ? 'chez toi' : `spot ${idx + 1} / ${NB_SPOTS}`))
    vent.setProperty(hmUI.prop.TEXT, '--')
    detail.setProperty(hmUI.prop.TEXT, '')
  },
  changer(d) {
    idx = (idx + d + AUCUN + 1) % (AUCUN + 1)
    sauverChoix(idx)
    this.afficherSpot()
    this.actualiser()
    programmerReveil(false) // mise à jour automatique toutes les 30 min, même appli fermée
  },
  actualiser() {
    const demande = idx
    if (idx === AUCUN) {
      // spot désactivé : le cadran reprend la météo, la pression et le coefficient de la montre
      try { sauverSpot({ ok: false, utc: Date.now() }) } catch (e) {}
      vent.setProperty(hmUI.prop.TEXT, 'Montre')
      detail.setProperty(hmUI.prop.TEXT, 'Spot désactivé :\nle cadran suit la montre')
      etat.setProperty(hmUI.prop.TEXT, 'Aucune mise à jour à faire')
      return
    }
    etat.setProperty(hmUI.prop.TEXT, 'Mise à jour…')
    this.request(demandeSpot(idx))
      .then((d) => {
        if (demande !== idx) return // on a changé de spot entre-temps
        if (!d || !d.ok) { etat.setProperty(hmUI.prop.TEXT, 'Pas de données (internet ?)'); return }
        vent.setProperty(hmUI.prop.TEXT, `${d.vent} nd`)
        const temp = typeof d.temp === 'number' ? `${d.temp}° · ` : ''
        detail.setProperty(hmUI.prop.TEXT, `rafales ${d.rafales} nd · ${secteur(d.dir)}\n${temp}${d.hpa} hPa`)
        const h = new Date(d.utc)
        etat.setProperty(hmUI.prop.TEXT, d.v >= 3
          ? `Mis à jour à ${h.getHours()}:${String(h.getMinutes()).padStart(2, '0')}`
          : 'Téléphone : ancienne version')
        try {
          sauverSpot(d)
        } catch (e) {
          etat.setProperty(hmUI.prop.TEXT, 'Erreur d\'enregistrement')
        }
      })
      .catch(() => { if (demande === idx) etat.setProperty(hmUI.prop.TEXT, 'Téléphone injoignable') })
  },
}))
