// Service en arrière-plan : réveillé toutes les 30 minutes par une alarme de la montre,
// il redemande la météo du spot choisi au téléphone et met à jour spot.json pour le cadran.
import { BasePage } from '@zeppos/zml/base-page'
import { exit } from '@zos/app-service'
import { lireSpots, lireChoix, demandeSpot, sauverSpot, programmerReveil } from '../utils/spots'

AppService(BasePage({
  onInit() {
    programmerReveil(true) // prochain réveil dans 30 min, même si le téléphone ne répond pas
    const fin = () => { try { exit() } catch (e) {} }
    setTimeout(fin, 45000) // sécurité : jamais plus de 45 s
    const spots = lireSpots()
    const i = lireChoix(spots.length)
    if (i >= spots.length) { fin(); return } // « Ma position » : rien à mettre à jour
    this.request(demandeSpot(spots[i]))
      .then((d) => { if (d && d.ok) { try { sauverSpot(d) } catch (e) {} } fin() })
      .catch(fin)
  },
  onDestroy() {},
}))
