// Cadran « Tramontane » (aiguilles + affichage digital) — v1.7.0 : mode spot complet (vent/rafales, météo, pression, soleil, marée du spot) — Amazfit Balance 2 (rond 480 x 480, Zepp OS)
// Angles des jauges : 0° = 12 h, sens horaire.

const CLAIR = 0xcfcfcf;
const GRIS = 0x969696;
// Langue de la montre : français si la montre est en français (code 6), anglais sinon
let FR = true;
try { FR = hmSetting.getLanguage() === 6; } catch (e) {}
const JOURS = FR ? ['LUN.', 'MAR.', 'MER.', 'JEU.', 'VEN.', 'SAM.', 'DIM.']
  : ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const TXT = FR ? { maison: 'MAISON', mer: 'MER' } : { maison: 'HOME', mer: 'SEA' };
// Index météo Zepp OS (0 à 28) -> icône
const METEO = ['partly', 'rain', 'snow', 'sunny', 'overcast', 'rain', 'snow', 'rain', 'snow',
  'snow', 'rain', 'fog', 'snow', 'fog', 'fog', 'storm', 'snow', 'fog', 'rain', 'storm',
  'storm', 'rain', 'fog', 'fog', 'storm', '', 'partly-night', 'rain', 'clear-night'];
const N = hmUI.show_level.ONLY_NORMAL;
const AOD = hmUI.show_level.ONAL_AOD;

const chiffres = (dossier) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `${dossier}/${i}.png`);
const DATA = chiffres('data');

// Heure digitale HH:MM (176 px) + secondes en petit (2 x 20 px) après un espace de 6 px = 222 px, centrée
const DW = 40, CW = 16, X0 = 129, Y0 = 290;

// Pression : dernière mesure du baromètre de la montre (fichier système, pascals, flottants 32 bits),
// ramenée au niveau de la mer pour l'altitude réglée par l'utilisateur (comparable aux cartes météo).
// Méthode non officielle : si le fichier est absent ou illisible, on affiche un tiret.
const FICHIER_BARO = '../../../../baro_altim/pressure.dat';

// Réglages mémorisés dans un fichier de la montre (survivent au redémarrage) :
// alt = [altitude maison, altitude mer] en mètres, lieu = 0 (maison) ou 1 (mer),
// ph = historique de pression brute [[tranche de 30 min, pascals], ...] sur 4 heures
const FICHIER_REGLAGES = 'tramontane.json';
let reglages = { alt: [0, 0], lieu: 0, ph: [] };
function chargerReglages() {
  try {
    const [st, err] = hmFS.stat(FICHIER_REGLAGES);
    if (err === 0 && st.size > 0) {
      const buf = new Uint8Array(st.size);
      const fd = hmFS.open(FICHIER_REGLAGES, hmFS.O_RDONLY);
      hmFS.read(fd, buf.buffer, 0, st.size);
      hmFS.close(fd);
      let txt = '';
      for (let i = 0; i < buf.length; i++) txt += String.fromCharCode(buf[i]);
      const r = JSON.parse(txt);
      if (r && Array.isArray(r.alt)) reglages = { alt: r.alt, lieu: r.lieu ? 1 : 0, ph: Array.isArray(r.ph) ? r.ph : [] };
      return;
    }
  } catch (e) {}
  // première utilisation : reprise de l'altitude des versions précédentes s'il y en a une
  try { const v = hmFS.SysProGetInt('tramontane_altitude_m'); if (typeof v === 'number') reglages.alt[0] = v; } catch (e) {}
}
function sauverReglages() {
  try {
    const txt = JSON.stringify(reglages);
    const buf = new Uint8Array(txt.length);
    for (let i = 0; i < txt.length; i++) buf[i] = txt.charCodeAt(i);
    const fd = hmFS.open(FICHIER_REGLAGES, hmFS.O_WRONLY | hmFS.O_CREAT | hmFS.O_TRUNC);
    hmFS.write(fd, buf.buffer, 0, buf.length);
    hmFS.close(fd);
  } catch (e) {}
}
const lireAltitude = () => reglages.alt[reglages.lieu] || 0;
function ecrireAltitude(m) { reglages.alt[reglages.lieu] = m; sauverReglages(); }
// formule du nivellement barométrique (atmosphère standard)
const kMer = (alt) => Math.pow(1 - 0.0065 * alt / 288.15, -5.255);

// Tendance sur 3 heures (convention météo marine) : baisse de 3 hPa ou plus = alerte (flèche orange),
// 6 hPa ou plus = coup de vent probable (flèche rouge). L'écart est calculé sur la pression brute,
// il ne dépend donc pas de l'altitude réglée.
function noterPression(pa, utc) {
  const tranche = Math.floor(utc / 1800000);
  if (reglages.ph.some(([k]) => k === tranche)) return; // une mesure par demi-heure suffit
  const ph = reglages.ph.filter(([k]) => k > tranche - 9);
  ph.push([tranche, Math.round(pa)]);
  reglages.ph = ph;
  sauverReglages();
}
function ecart3h(pa, utc) {
  const tranche = Math.floor(utc / 1800000);
  // mesure la plus proche de 3 h plus tôt (entre 2 h 30 et 3 h 30)
  let ref = null;
  reglages.ph.forEach(([k, v]) => {
    const d = tranche - k;
    if (d >= 5 && d <= 7 && (ref === null || Math.abs(d - 6) < Math.abs(ref[0] - 6))) ref = [d, v];
  });
  return ref ? (pa - ref[1]) / 100 : null;
}

function lirePression() {
  // renvoie { hpa, brut } ; brut en pascals (0 si indisponible)
  try {
    const [st, err] = hmFS.stat(FICHIER_BARO);
    if (err !== 0 || !st.size) return { hpa: 0, brut: 0 };
    const n = Math.floor(st.size / 4);
    const buf = new Float32Array(n);
    const fd = hmFS.open(FICHIER_BARO, hmFS.O_RDONLY);
    hmFS.read(fd, buf.buffer, 0, n * 4);
    hmFS.close(fd);
    const valide = (pa) => pa > 30000 && pa < 120000;
    let i = n - 1;
    while (i >= 0 && !valide(buf[i])) i--;
    if (i < 0) return { hpa: 0, brut: 0 };
    return { hpa: Math.round(buf[i] * kMer(lireAltitude()) / 100), brut: buf[i] };
  } catch (e) {}
  return { hpa: 0, brut: 0 };
}

// === Marée (référence Brest, calcul harmonique hors ligne) ===
// Constantes harmoniques du marégraphe de Brest (TICON-3) : [amplitude cm, phase de Greenwich en degrés]
// Le coefficient se calcule comme celui du SHOM : sur les seules ondes semi-diurnes, à la pleine mer.
const MAREE_ONDES = {
  M2: [205.113, 109.006], S2: [74.876, 148.283], N2: [41.695, 90.633], K2: [21.361, 145.892],
  T2: [4.171, 138.535], '2N2': [5.699, 72.786], L2: [6.392, 102.910], MU2: [8.566, 105.087], NU2: [7.780, 86.614],
  K1: [6.434, 75.067], O1: [6.587, 327.857], P1: [2.252, 63.658], Q1: [2.040, 281.362],
  M4: [5.437, 105.940], MS4: [3.258, 181.835], MN4: [1.937, 60.491], M6: [3.153, 354.764],
};
const SEMI_DIURNES = ['M2', 'S2', 'N2', 'K2', 'T2', '2N2', 'L2', 'MU2', 'NU2'];
const RAD = Math.PI / 180;
// Hauteur de marée à Brest (mètres, autour du niveau moyen) ; semi = ondes semi-diurnes seules
function hauteurMaree(utc, semi) {
  const j = (utc - 946728000000) / 86400000, T = j / 36525;
  const s = 218.3164 + 481267.8812 * T, h = 280.4661 + 36000.7698 * T, p = 83.3535 + 4069.0137 * T;
  const N = (125.0445 - 1934.1363 * T) * RAD, pp = 282.94 + 1.7192 * T;
  const ut = ((utc % 86400000) + 86400000) % 86400000 / 3600000, T0 = 180 + 15 * ut;
  const c = Math.cos, sn = Math.sin;
  const fM2 = 1.0004 - 0.0373 * c(N) + 0.0002 * c(2 * N), uM2 = -2.14 * sn(N);
  const fK1 = 1.0060 + 0.1150 * c(N) - 0.0088 * c(2 * N) + 0.0006 * c(3 * N), uK1 = -8.86 * sn(N) + 0.68 * sn(2 * N) - 0.07 * sn(3 * N);
  const fO1 = 1.0089 + 0.1871 * c(N) - 0.0147 * c(2 * N) + 0.0014 * c(3 * N), uO1 = 10.80 * sn(N) - 1.34 * sn(2 * N) + 0.19 * sn(3 * N);
  const fK2 = 1.0241 + 0.2863 * c(N) + 0.0083 * c(2 * N) - 0.0015 * c(3 * N), uK2 = -17.74 * sn(N) + 0.68 * sn(2 * N) - 0.04 * sn(3 * N);
  const M2 = 2 * T0 + 2 * h - 2 * s;
  const V = {
    M2: [M2, fM2, uM2], S2: [2 * T0, 1, 0], N2: [2 * T0 + 2 * h - 3 * s + p, fM2, uM2], K2: [2 * T0 + 2 * h, fK2, uK2],
    '2N2': [2 * T0 + 2 * h - 4 * s + 2 * p, fM2, uM2], MU2: [2 * T0 + 4 * h - 4 * s, fM2, uM2],
    NU2: [2 * T0 + 4 * h - 3 * s - p, fM2, uM2], L2: [2 * T0 + 2 * h - s - p + 180, fM2, uM2], T2: [2 * T0 - h + pp, 1, 0],
    K1: [T0 + h + 90, fK1, uK1], O1: [T0 + h - 2 * s - 90, fO1, uO1], P1: [T0 - h - 90, 1, 0],
    Q1: [T0 + h - 3 * s + p - 90, fO1, uO1], M4: [2 * M2, fM2 * fM2, 2 * uM2], MS4: [M2 + 2 * T0, fM2, uM2],
    MN4: [M2 + 2 * T0 + 2 * h - 3 * s + p, fM2 * fM2, 2 * uM2], M6: [3 * M2, fM2 * fM2 * fM2, 3 * uM2],
  };
  let z = 0;
  const noms = semi ? SEMI_DIURNES : Object.keys(MAREE_ONDES);
  for (let i = 0; i < noms.length; i++) {
    const k = noms[i], [H, g] = MAREE_ONDES[k], [v, f, u] = V[k];
    z += f * H * Math.cos((v + u - g) * RAD);
  }
  return z / 100;
}
// Coefficient de la prochaine pleine mer (calé sur les coefficients publiés : ±2 en général)
// et sens de la marée à Brest maintenant : 1 = montante, -1 = descendante
function etatMaree(utc) {
  const pas = 300000; // 5 min
  let prev = hauteurMaree(utc, true), cur = hauteurMaree(utc + pas, true), coef = 0;
  for (let i = 2; i < 160; i++) {
    const next = hauteurMaree(utc + i * pas, true);
    if (cur > prev && cur >= next) { coef = Math.round(31.57 * cur + 2.19); break; }
    prev = cur; cur = next;
  }
  const sens = hauteurMaree(utc + 600000, false) >= hauteurMaree(utc, false) ? 1 : -1;
  return { coef: Math.max(20, Math.min(120, coef)), sens };
}

// Mise en cache : le coefficient ne change qu'à chaque pleine mer, le sens est recalculé toutes les 5 min
let mareeCache = { k: -1, v: null };
function mareeDuMoment(utc) {
  const k = Math.floor(utc / 300000);
  if (k !== mareeCache.k) { try { mareeCache = { k, v: etatMaree(utc) }; } catch (e) { mareeCache = { k, v: null }; } }
  return mareeCache.v;
}

// === Vent du spot (prototype appli compagnon « Tramontane Spots ») ===
// L'appli écrit spot.json (vent réel en nœuds, rafales, direction, nom du spot) ; le cadran le lit.
// L'appli le remet à jour toutes les 30 min ; si le fichier manque ou a plus de 3 heures,
// le cadran revient aux données de la montre (Zepp, baromètre, coefficient).
// Numéros de l'appli : celui de la boutique Zepp, puis des numéros réservés aux versions d'essai.
// Le cadran prend le fichier le plus récent parmi eux.
const SPOTS_APPIDS = [1141197, 27142, 27143, 27144, 27145, 27146, 27147, 27148, 27149];
let spotsAppid = SPOTS_APPIDS[0]; // appli à ouvrir d'un appui sur le vent
const SPOT_MAX_AGE = 3 * 3600000;
function utf8(buf) {
  let txt = '';
  for (let i = 0; i < buf.length; i++) {
    const c = buf[i];
    if (c < 0x80) txt += String.fromCharCode(c);
    else if (c >= 0xc0 && c < 0xe0 && i + 1 < buf.length) { txt += String.fromCharCode(((c & 0x1f) << 6) | (buf[++i] & 0x3f)); }
    else if (c >= 0xe0 && c < 0xf0 && i + 2 < buf.length) { txt += String.fromCharCode(((c & 0x0f) << 12) | ((buf[++i] & 0x3f) << 6) | (buf[++i] & 0x3f)); }
    else if (c >= 0xf0) i += 3;
  }
  return txt;
}
function lireFichierSpot(appid) {
  try {
    const opt = { appid };
    const [st, err] = hmFS.stat('spot.json', opt);
    if (err !== 0 || !st.size) return null;
    const buf = new Uint8Array(st.size);
    const fd = hmFS.open('spot.json', hmFS.O_RDONLY, opt);
    hmFS.read(fd, buf.buffer, 0, st.size);
    hmFS.close(fd);
    return JSON.parse(utf8(buf));
  } catch (e) { return null; }
}
function lireSpot(utc) {
  let d = null;
  for (const id of SPOTS_APPIDS) {
    const x = lireFichierSpot(id);
    if (x && typeof x.utc === 'number' && (!d || x.utc > d.utc)) { d = x; spotsAppid = id; }
  }
  // « Ma position » écrit ok: false : le cadran revient alors aux données de la montre
  if (!d || !d.ok || typeof d.vent !== 'number' || !(utc - d.utc < SPOT_MAX_AGE)) return null;
  return d;
}

WatchFace({
  build() {
    chargerReglages();
    // Fonds
    hmUI.createWidget(hmUI.widget.IMG, { x: 0, y: 0, src: 'bg.png', show_level: N });
    hmUI.createWidget(hmUI.widget.IMG, { x: 0, y: 0, src: 'bg_aod.png', show_level: AOD });

    // Heure digitale (blanche ; grise en AOD)
    const heure = (d, colon, level, secondes) => hmUI.createWidget(hmUI.widget.IMG_TIME, Object.assign({
      hour_zero: 1, hour_startX: X0, hour_startY: Y0, hour_array: chiffres(d), hour_space: 0,
      hour_unit_sc: colon, hour_unit_tc: colon, hour_unit_en: colon,
      minute_zero: 1, minute_startX: X0 + 2 * DW + CW, minute_startY: Y0,
      minute_array: chiffres(d), minute_space: 0,
      show_level: level,
    }, secondes ? {
      second_zero: 1, second_startX: X0 + 4 * DW + CW + 6, second_startY: Y0 + 26,
      second_array: DATA, second_space: 0,
    } : {}));
    heure('time', 'time/colon.png', N, true);
    // En AOD (écran toujours allumé) la montre ne rafraîchit pas les secondes : HH:MM seul, recentré
    hmUI.createWidget(hmUI.widget.IMG_TIME, {
      hour_zero: 1, hour_startX: 152, hour_startY: Y0, hour_array: chiffres('time_aod'), hour_space: 0,
      hour_unit_sc: 'time_aod/colon.png', hour_unit_tc: 'time_aod/colon.png', hour_unit_en: 'time_aod/colon.png',
      minute_zero: 1, minute_startX: 152 + 2 * DW + CW, minute_startY: Y0,
      minute_array: chiffres('time_aod'), minute_space: 0, show_level: AOD,
    });

    // Date en français, dans le guichet à 3 h
    const date = (couleur, level) => hmUI.createWidget(hmUI.widget.TEXT, {
      x: 322, y: 221, w: 96, h: 38, text_size: 24, color: couleur,
      align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V, text: '', show_level: level,
    });
    const dateN = date(0xf0f2f7, N);
    const dateA = date(0x6e6e6e, AOD);
    // Prochain événement solaire, sous la date : lever avant le lever du soleil (et après le coucher),
    // coucher dans la journée
    const soleilIcone = hmUI.createWidget(hmUI.widget.IMG, { x: 328, y: 266, src: 'icons/sunset.png', show_level: N });
    const coucher = hmUI.createWidget(hmUI.widget.TEXT, {
      x: 352, y: 262, w: 70, h: 30, text_size: 22, color: GRIS,
      align_h: hmUI.align.LEFT, align_v: hmUI.align.CENTER_V, text: '', show_level: N,
    });

    // En bas : cœur | batterie | pas (icône au-dessus, valeur en dessous)
    const bloc = (cx, icone, type, extra) => {
      hmUI.createWidget(hmUI.widget.IMG, { x: cx - 15, y: 354, src: `icons/${icone}.png`, show_level: N });
      hmUI.createWidget(hmUI.widget.TEXT_IMG, Object.assign({
        x: cx - 55, y: 388, w: 110, font_array: DATA, h_space: 0,
        align_h: hmUI.align.CENTER_H, type, show_level: N,
      }, extra));
    };
    bloc(145, 'heart', hmUI.data_type.HEART, { invalid_image: 'data/dash.png' });
    bloc(238, 'battery', hmUI.data_type.BATTERY, {
      unit_sc: 'data/percent.png', unit_tc: 'data/percent.png', unit_en: 'data/percent.png',
    });
    bloc(335, 'steps', hmUI.data_type.STEP, {});

    // En haut : météo (gauche) | pression (centre) | force du vent (droite)
    // Vent en nœuds : Zepp fournit la force (échelle de Beaufort 0 à 12),
    // chaque image affiche la vitesse moyenne de la classe en nœuds (nd)
    // Direction du vent : flèche vers où souffle le vent + secteur d'origine (N, NE, E, SE, S, SO, O, NO)
    const dirZepp = hmUI.createWidget(hmUI.widget.IMG_LEVEL, {
      x: 314, y: 110, w: 72, h: 34,
      image_array: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `${FR ? 'wind_dir' : 'wind_dir_en'}/${i}.png`),
      image_length: 8, type: hmUI.data_type.WIND_DIRECTION, show_level: N,
    });
    const ventZepp = hmUI.createWidget(hmUI.widget.IMG_LEVEL, {
      x: 302, y: 146, w: 96, h: 34,
      image_array: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => `${FR ? 'wind_kn' : 'wind_kn_en'}/${i}.png`),
      image_length: 13, type: hmUI.data_type.WIND, show_level: N,
    });
    // Vent réel du spot (appli Tramontane Spots) : direction, nœuds, nom du spot en doré
    const dirSpot = hmUI.createWidget(hmUI.widget.IMG, { x: 314, y: 110, w: 72, h: 34, src: '', show_level: N });
    // vent moyen / rafales en nœuds (« 20/33 nd ») : la barre est l'image du point décimal
    const ventSpot = hmUI.createWidget(hmUI.widget.TEXT_IMG, {
      x: 299, y: 146, w: 126, font_array: DATA, h_space: 0, align_h: hmUI.align.CENTER_H, text: '',
      dot_image: 'data/slash.png',
      unit_sc: FR ? 'data/kn_fr.png' : 'data/kn_en.png', unit_tc: FR ? 'data/kn_fr.png' : 'data/kn_en.png',
      unit_en: FR ? 'data/kn_fr.png' : 'data/kn_en.png', show_level: N,
    });
    const nomSpot = hmUI.createWidget(hmUI.widget.TEXT, {
      x: 280, y: 86, w: 140, h: 24, text_size: 18, color: 0xd4af5a,
      align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V, text: '', show_level: N,
    });
    // Marée sous le vent : coefficient de la prochaine pleine mer + flèche montante / descendante
    // (référence Brest, calcul dans la montre, sans internet)
    hmUI.createWidget(hmUI.widget.IMG, { x: 292, y: 184, src: 'icons/tide.png', show_level: N });
    const mareeTxt = hmUI.createWidget(hmUI.widget.TEXT_IMG, {
      x: 318, y: 180, w: 60, font_array: DATA, h_space: 0, align_h: hmUI.align.RIGHT,
      text: '', show_level: N,
    });
    const mareeFleche = hmUI.createWidget(hmUI.widget.IMG, { x: 382, y: 188, w: 18, h: 18, src: '', show_level: N });
    const meteoIcone = hmUI.createWidget(hmUI.widget.IMG, {
      x: 110, y: 107, w: 40, h: 40, src: '', show_level: N,
    });
    const tempZepp = hmUI.createWidget(hmUI.widget.TEXT_IMG, {
      x: 80, y: 146, w: 100, font_array: DATA, h_space: 0, align_h: hmUI.align.CENTER_H,
      type: hmUI.data_type.WEATHER_CURRENT,
      negative_image: 'data/minus.png', invalid_image: 'data/dash.png',
      unit_sc: 'data/degree.png', unit_tc: 'data/degree.png', unit_en: 'data/degree.png',
      show_level: N,
    });
    // température du spot (appli Tramontane Spots), à la place de celle de Zepp
    const tempSpot = hmUI.createWidget(hmUI.widget.TEXT_IMG, {
      x: 80, y: 146, w: 100, font_array: DATA, h_space: 0, align_h: hmUI.align.CENTER_H, text: '',
      negative_image: 'data/minus.png',
      unit_sc: 'data/degree.png', unit_tc: 'data/degree.png', unit_en: 'data/degree.png',
      show_level: N,
    });
    tempSpot.setProperty(hmUI.prop.VISIBLE, false);
    // Pression atmosphérique (hPa, ramenée au niveau de la mer) + flèche de tendance
    hmUI.createWidget(hmUI.widget.IMG, { x: 222, y: 112, src: 'icons/baro.png', show_level: N });
    const pressionTxt = hmUI.createWidget(hmUI.widget.TEXT_IMG, {
      x: 178, y: 146, w: 80, font_array: DATA, h_space: 0, align_h: hmUI.align.RIGHT,
      text: '', show_level: N,
    });
    const pressionUnite = hmUI.createWidget(hmUI.widget.IMG, { x: 261, y: 146, src: 'data/hpa.png', show_level: N });
    const pressionFleche = hmUI.createWidget(hmUI.widget.IMG, { x: 254, y: 114, w: 18, h: 18, src: '', show_level: N });
    const pressionTiret = hmUI.createWidget(hmUI.widget.IMG, { x: 230, y: 146, src: 'data/dash.png', show_level: N });

    // Boussole ronde à 9 h : un appui ouvre l'appli Boussole de la montre
    hmUI.createWidget(hmUI.widget.IMG, { x: 48, y: 198, src: 'icons/compass.png', show_level: N });
    const boutonBoussole = hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 44, y: 194, w: 92, h: 92, text: '', normal_src: 'empty.png', press_src: 'empty.png',
      click_func: () => { try { hmApp.startApp({ appid: 1, url: 'CompassScreen', native: true }); } catch (e) {} },
      show_level: N,
    });

    // Raccourcis vers les applis de la montre (widget officiel IMG_CLICK)
    // météo et vent -> Météo (prévisions) ; cœur -> Fréquence cardiaque ; batterie ; pas -> Activité
    const raccourcis = [
      [76, 100, 100, 84, hmUI.data_type.WEATHER_CURRENT],
      [304, 100, 100, 84, hmUI.data_type.WEATHER_CURRENT],
      [105, 348, 80, 80, hmUI.data_type.HEART],
      [198, 348, 80, 80, hmUI.data_type.BATTERY],
      [295, 348, 80, 80, hmUI.data_type.STEP],
    ].map(([x, y, w, h, type]) => hmUI.createWidget(hmUI.widget.IMG_CLICK, {
      x, y, w, h, src: 'empty.png', type, show_level: N,
    }));

    // Appui sur le vent quand un spot est actif : ouvre l'appli Tramontane Spots (pour actualiser)
    const boutonSpot = hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 304, y: 100, w: 100, h: 84, text: '', normal_src: 'empty.png', press_src: 'empty.png',
      click_func: () => { try { hmApp.startApp({ appid: spotsAppid, url: 'page/index', native: false }); } catch (e) {} },
      show_level: N,
    });
    let spotActif = false;
    let spotD = null; // données du spot en cours (null = position de la montre)

    const meteo = hmSensor.createSensor(hmSensor.id.WEATHER);

    // Aiguilles (créées en dernier pour passer au-dessus de tout)
    hmUI.createWidget(hmUI.widget.TIME_POINTER, {
      hour_path: 'hands/hour.png', hour_centerX: 240, hour_centerY: 240, hour_posX: 11, hour_posY: 120,
      minute_path: 'hands/minute.png', minute_centerX: 240, minute_centerY: 240, minute_posX: 8, minute_posY: 188,
      second_path: 'hands/second.png', second_centerX: 240, second_centerY: 240, second_posX: 8, second_posY: 206,
      show_level: N,
    });
    hmUI.createWidget(hmUI.widget.TIME_POINTER, {
      hour_path: 'hands/hour_aod.png', hour_centerX: 240, hour_centerY: 240, hour_posX: 11, hour_posY: 120,
      minute_path: 'hands/minute_aod.png', minute_centerX: 240, minute_centerY: 240, minute_posX: 8, minute_posY: 188,
      show_level: AOD,
    });
    hmUI.createWidget(hmUI.widget.IMG, { x: 228, y: 228, src: 'hands/cap.png', show_level: N });

    // Mise à jour de la date
    const t = hmSensor.createSensor(hmSensor.id.TIME);
    const majDate = () => {
      const txt = `${JOURS[t.week - 1]} ${t.day}`;
      dateN.setProperty(hmUI.prop.TEXT, txt);
      dateA.setProperty(hmUI.prop.TEXT, txt);
    };
    const majMeteo = () => {
      const i = meteo.curAirIconIndex;
      let nom = (typeof i === 'number' && i >= 0 && i < METEO.length) ? METEO[i] : '';
      const nuit = t.hour < 7 || t.hour >= 20;
      if (nuit && nom === 'sunny') nom = 'clear-night';
      if (nuit && nom === 'partly') nom = 'partly-night';
      if (spotD && spotD.icone) nom = spotD.icone;
      meteoIcone.setProperty(hmUI.prop.SRC, nom ? `weather/${nom}.png` : '');
      tempZepp.setProperty(hmUI.prop.VISIBLE, !(spotD && typeof spotD.temp === 'number'));
      tempSpot.setProperty(hmUI.prop.VISIBLE, !!(spotD && typeof spotD.temp === 'number'));
      if (spotD && typeof spotD.temp === 'number') tempSpot.setProperty(hmUI.prop.TEXT, String(spotD.temp));
      // lever tant que le soleil n'est pas levé, coucher dans la journée, lever du lendemain après le coucher
      let cs = '', ic = 'icons/sunset.png';
      if (spotD && spotD.soleil && spotD.soleil.length) {
        // heures du spot : premier lever ou coucher à venir, converti à l'heure de la montre
        const ev = spotD.soleil.find((e) => e[1] * 1000 > t.utc);
        if (ev) {
          const m = (((t.hour * 60 + t.minute + Math.round((ev[1] * 1000 - t.utc) / 60000)) % 1440) + 1440) % 1440;
          soleilIcone.setProperty(hmUI.prop.SRC, ev[0] === 'l' ? 'icons/sunrise.png' : 'icons/sunset.png');
          coucher.setProperty(hmUI.prop.TEXT, `${Math.floor(m / 60)}:${m % 60 < 10 ? '0' : ''}${m % 60}`);
          return;
        }
      }
      try {
        const jours = meteo.getForecastWeather().tideData.data;
        const hm = (o) => (o && typeof o.hour === 'number') ? o.hour * 60 + o.minute : -1;
        const txt = (o) => `${o.hour}:${o.minute < 10 ? '0' : ''}${o.minute}`;
        const now = t.hour * 60 + t.minute, lev = hm(jours[0].sunrise), cou = hm(jours[0].sunset);
        if (lev >= 0 && now < lev) { cs = txt(jours[0].sunrise); ic = 'icons/sunrise.png'; }
        else if (cou >= 0 && now < cou) { cs = txt(jours[0].sunset); }
        else if (jours.length > 1 && hm(jours[1].sunrise) >= 0) { cs = txt(jours[1].sunrise); ic = 'icons/sunrise.png'; }
        else if (cou >= 0) { cs = txt(jours[0].sunset); }
      } catch (e) {}
      soleilIcone.setProperty(hmUI.prop.SRC, ic);
      coucher.setProperty(hmUI.prop.TEXT, cs);
    };
    const majMaree = () => {
      const m = mareeDuMoment(t.utc);
      // spot en Méditerranée : pas de coefficient (marée de 20 à 30 cm) ; sens de la marée au spot
      const coef = (spotD && spotD.med) ? '' : (m ? String(m.coef) : '');
      let sens = m ? m.sens : 0;
      if (spotD) sens = spotD.maree || 0;
      mareeTxt.setProperty(hmUI.prop.TEXT, coef);
      mareeFleche.setProperty(hmUI.prop.SRC, sens > 0 ? 'icons/arrow_up.png' : (sens < 0 ? 'icons/arrow_down.png' : ''));
    };
    const majPression = () => {
      let { hpa, brut } = lirePression();
      let fleche = '';
      let e = null;
      if (brut > 0) { noterPression(brut, t.utc); e = ecart3h(brut, t.utc); }
      // spot actif : pression du spot (niveau de la mer) et tendance sur 3 h de la prévision
      if (spotD && spotD.hpa > 0) { hpa = spotD.hpa; e = (typeof spotD.dp3 === 'number') ? spotD.dp3 : null; }
      const ok = hpa > 0;
      if (ok) {
        if (e !== null) {
          if (e <= -6) fleche = 'icons/arrow_down_red.png';
          else if (e <= -3) fleche = 'icons/arrow_down_orange.png';
          else if (e <= -1) fleche = 'icons/arrow_down.png';
          else if (e >= 1) fleche = 'icons/arrow_up.png';
        }
      }
      pressionTxt.setProperty(hmUI.prop.TEXT, ok ? String(hpa) : '');
      pressionFleche.setProperty(hmUI.prop.SRC, fleche);
      pressionUnite.setProperty(hmUI.prop.VISIBLE, ok);
      pressionTiret.setProperty(hmUI.prop.VISIBLE, !ok);
    };
    const majSpot = () => {
      const d = lireSpot(t.utc);
      spotActif = !!d;
      spotD = d;
      ventZepp.setProperty(hmUI.prop.VISIBLE, !d);
      dirZepp.setProperty(hmUI.prop.VISIBLE, !d);
      ventSpot.setProperty(hmUI.prop.VISIBLE, !!d);
      dirSpot.setProperty(hmUI.prop.VISIBLE, !!d);
      nomSpot.setProperty(hmUI.prop.VISIBLE, !!d);
      boutonSpot.setProperty(hmUI.prop.VISIBLE, !!d);
      raccourcis[1].setProperty(hmUI.prop.VISIBLE, !d);
      if (!d) return;
      const sect = Math.round((((d.dir % 360) + 360) % 360) / 45) % 8;
      ventSpot.setProperty(hmUI.prop.TEXT, typeof d.rafales === 'number' ? `${d.vent}.${d.rafales}` : String(d.vent));
      dirSpot.setProperty(hmUI.prop.SRC, `${FR ? 'wind_dir' : 'wind_dir_en'}/${sect}.png`);
      nomSpot.setProperty(hmUI.prop.TEXT, String(d.nom || '').toUpperCase());
    };
    const majTout = () => { majSpot(); majDate(); majMeteo(); majPression(); majMaree(); };

    // Réglage de l'altitude : appui sur la pression -> panneau MAISON / MER, -100 à +100 m, OK pour fermer
    const panneau = [];
    const ajout = (w) => { w.setProperty(hmUI.prop.VISIBLE, false); panneau.push(w); return w; };
    ajout(hmUI.createWidget(hmUI.widget.FILL_RECT, {
      x: 70, y: 100, w: 340, h: 292, radius: 28, color: 0x0a1430, show_level: N,
    }));
    ajout(hmUI.createWidget(hmUI.widget.STROKE_RECT, {
      x: 70, y: 100, w: 340, h: 292, radius: 28, line_width: 2, color: 0xaab4cd, show_level: N,
    }));
    // Deux altitudes mémorisées : MAISON et MER (le lieu actif est en doré)
    const fondLieu = [0, 1].map((k) => ajout(hmUI.createWidget(hmUI.widget.FILL_RECT, {
      x: 92 + k * 156, y: 110, w: 140, h: 40, radius: 14, color: 0x23345e, show_level: N,
    })));
    const orLieu = [0, 1].map((k) => ajout(hmUI.createWidget(hmUI.widget.FILL_RECT, {
      x: 92 + k * 156, y: 110, w: 140, h: 40, radius: 14, color: 0xd4af5a, show_level: N,
    })));
    const altTexte = ajout(hmUI.createWidget(hmUI.widget.TEXT, {
      x: 70, y: 152, w: 340, h: 56, text_size: 44, color: 0xffffff, align_h: hmUI.align.CENTER_H,
      text: '', show_level: N,
    }));
    const afficherAlt = () => {
      altTexte.setProperty(hmUI.prop.TEXT, `${lireAltitude()} m`);
      orLieu.forEach((w, k) => w.setProperty(hmUI.prop.VISIBLE, k === reglages.lieu));
    };
    [TXT.maison, TXT.mer].forEach((nom, k) => ajout(hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 92 + k * 156, y: 110, w: 140, h: 40, text: nom, text_size: 22, color: 0xffffff,
      normal_src: 'empty.png', press_src: 'empty.png',
      click_func: () => { reglages.lieu = k; sauverReglages(); afficherAlt(); },
      show_level: N,
    })));
    // zone d'appui sur la pression : ouvre le panneau de réglage
    hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 176, y: 104, w: 128, h: 80, text: '', normal_src: 'empty.png', press_src: 'empty.png',
      click_func: () => {
        boutonBoussole.setProperty(hmUI.prop.VISIBLE, false);
        raccourcis.forEach((w) => w.setProperty(hmUI.prop.VISIBLE, false));
        boutonSpot.setProperty(hmUI.prop.VISIBLE, false);
        panneau.forEach((w) => w.setProperty(hmUI.prop.VISIBLE, true));
        afficherAlt();
      },
      show_level: N,
    });
    const pas = [-100, -10, -1, 1, 10, 100];
    pas.forEach((d, k) => {
      ajout(hmUI.createWidget(hmUI.widget.BUTTON, {
        x: 92 + (k % 3) * 102, y: 214 + Math.floor(k / 3) * 60, w: 92, h: 50, radius: 14, text: (d > 0 ? '+' : '') + d, text_size: 24,
        color: 0xffffff, normal_color: 0x23345e, press_color: 0x3c5590,
        click_func: () => {
          const v = Math.max(-400, Math.min(6000, lireAltitude() + d));
          ecrireAltitude(v); afficherAlt();
        },
        show_level: N,
      }));
    });
    const fermer = () => {
      panneau.forEach((w) => w.setProperty(hmUI.prop.VISIBLE, false));
      boutonBoussole.setProperty(hmUI.prop.VISIBLE, true);
      raccourcis.forEach((w) => w.setProperty(hmUI.prop.VISIBLE, true));
      majPression();
      majSpot();
    };
    ajout(hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 180, y: 336, w: 120, h: 46, radius: 14, text: 'OK', text_size: 26,
      color: 0x0a1430, normal_color: 0xd4af5a, press_color: 0xb8964a,
      click_func: fermer, show_level: N,
    }));

    majTout();
    hmUI.createWidget(hmUI.widget.WIDGET_DELEGATE, {
      resume_call: () => {
        majTout();
        t.addEventListener(t.event.MINUTEEND, majTout);
      },
      pause_call: () => {
        t.removeEventListener(t.event.MINUTEEND, majTout);
      },
    });
  },
  onDestroy() {},
});
