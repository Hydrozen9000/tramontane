// Réglages de Tramontane Spots, dans l'appli Zepp du téléphone : chacun gère sa liste de spots
import { SPOTS_DEFAUT, MAX_SPOTS } from '../utils/defauts'

let FR = true
try { FR = !/^en/i.test(navigator.language || '') } catch (e) {}
const T = FR ? {
  titre: 'Mes spots', aide: 'Les flèches ‹ › de l\'appli montre font défiler ces spots dans cet ordre. Après un changement, ouvre l\'appli sur la montre pour recevoir la liste.',
  ajouter: 'Ajouter un spot (nom de la plage ou de la ville)', exemple: 'ex. : Leucate, Hossegor, Tarifa',
  med: 'En Méditerranée (pas de coefficient de marée)', suppr: 'Supprimer', monter: 'Monter',
  attente: 'recherche des coordonnées…', introuvable: 'lieu introuvable : essaie un autre nom',
  max: `${MAX_SPOTS} spots au plus`, defaut: 'Remettre les spots d\'exemple', relancer: 'Relancer la recherche',
} : {
  titre: 'My spots', aide: 'The ‹ › arrows of the watch app scroll through these spots in this order. After a change, open the app on the watch to receive the list.',
  ajouter: 'Add a spot (beach or town name)', exemple: 'e.g. Leucate, Hossegor, Tarifa',
  med: 'In the Mediterranean (no tide coefficient)', suppr: 'Delete', monter: 'Move up',
  attente: 'looking up coordinates…', introuvable: 'place not found: try another name',
  max: `${MAX_SPOTS} spots at most`, defaut: 'Restore the example spots', relancer: 'Search again',
}

const OR = '#B8923A'
const bouton = (label, onClick, fond) => Button({
  label, onClick,
  style: { fontSize: '13px', borderRadius: '20px', background: fond || '#23345E', color: 'white', margin: '4px 6px 0 0', padding: '4px 12px' },
})

AppSettingsPage({
  state: { spots: [] },
  lire(props) {
    let l = null
    try { l = JSON.parse(props.settingsStorage.getItem('spots') || 'null') } catch (e) {}
    this.state.spots = Array.isArray(l) ? l : SPOTS_DEFAUT.map((s) => ({ ...s }))
  },
  ecrire(props, l) {
    props.settingsStorage.setItem('spots', JSON.stringify(l))
  },
  build(props) {
    this.lire(props)
    const l = this.state.spots
    const lignes = l.map((s, i) => View({
      style: { borderBottom: '1px solid #DDDDDD', padding: '10px 0' },
    }, [
      Text({ bold: true, style: { fontSize: '16px', color: OR } }, `${i + 1}. ${s.nom}`),
      Text({ style: { fontSize: '12px', color: '#777777', display: 'block' } },
        s.attente ? (s.erreur ? `${T.attente} (${s.erreur})` : T.attente) : (s.introuvable ? T.introuvable : (s.lieu || `${s.lat}, ${s.lon}`))),
      Toggle({
        label: T.med, value: !!s.med,
        onChange: (v) => { l[i].med = v; this.ecrire(props, l) },
      }),
      View({ style: { display: 'flex', flexDirection: 'row' } }, [
        i > 0 ? bouton(T.monter, () => { const t = l[i - 1]; l[i - 1] = l[i]; l[i] = t; this.ecrire(props, l) }) : null,
        bouton(T.suppr, () => { l.splice(i, 1); this.ecrire(props, l) }, '#8A2B2B'),
        s.introuvable || s.erreur ? bouton(T.relancer, () => { l[i].attente = true; delete l[i].introuvable; this.ecrire(props, l) }) : null,
      ].filter(Boolean)),
    ]))
    return View({ style: { padding: '12px 16px' } }, [
      Text({ bold: true, style: { fontSize: '20px' } }, T.titre),
      Text({ style: { fontSize: '13px', color: '#555555', display: 'block', margin: '6px 0 10px' } }, T.aide),
      ...lignes,
      l.length < MAX_SPOTS
        ? TextInput({
          label: T.ajouter, placeholder: T.exemple, value: '',
          onChange: (v) => {
            const nom = String(v || '').trim()
            if (!nom) return
            l.push({ nom, attente: true, med: false })
            this.ecrire(props, l)
          },
        })
        : Text({ style: { fontSize: '13px', color: '#777777' } }, T.max),
      View({ style: { marginTop: '16px' } }, [
        bouton(T.defaut, () => this.ecrire(props, SPOTS_DEFAUT.map((s) => ({ ...s }))), '#555555'),
      ]),
    ])
  },
})
