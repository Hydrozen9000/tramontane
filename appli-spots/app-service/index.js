// Service en arrière-plan : réveillé toutes les 30 minutes par une alarme de la montre,
// il redemande la météo du spot choisi au téléphone et met à jour spot.json pour le cadran.
import { BasePage } from '@zeppos/zml/base-page'
import { exit } from '@zos/app-service'
import { lireChoix, demandeSpot, sauverSpot, programmerReveil, AUCUN } from '../utils/spots'

AppService(BasePage({
  onInit() {
    programmerReveil(true) // prochain réveil dans 30 min, même si le téléphone ne répond pas
    const fin = () => { try { exit() } catch (e) {} }
    setTimeout(fin, 45000) // sécurité : jamais plus de 45 s
    const i = lireChoix()
    if (i === AUCUN) { fin(); return }
    this.request(demandeSpot(i))
      .then((d) => { if (d && d.ok) { try { sauverSpot(d) } catch (e) {} } fin() })
      .catch(fin)
  },
  onDestroy() {},
}))
