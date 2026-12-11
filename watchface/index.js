// Cadran « Tramontane » (aiguilles + affichage digital) — Amazfit Balance 2 (rond 480 x 480, Zepp OS)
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
    // Coucher du soleil, sous la date
    hmUI.createWidget(hmUI.widget.IMG, { x: 328, y: 266, src: 'icons/sunset.png', show_level: N });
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
    hmUI.createWidget(hmUI.widget.IMG_LEVEL, {
      x: 314, y: 110, w: 72, h: 34,
      image_array: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `${FR ? 'wind_dir' : 'wind_dir_en'}/${i}.png`),
      image_length: 8, type: hmUI.data_type.WIND_DIRECTION, show_level: N,
    });
    hmUI.createWidget(hmUI.widget.IMG_LEVEL, {
      x: 302, y: 146, w: 96, h: 34,
      image_array: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => `${FR ? 'wind_kn' : 'wind_kn_en'}/${i}.png`),
      image_length: 13, type: hmUI.data_type.WIND, show_level: N,
    });
    const meteoIcone = hmUI.createWidget(hmUI.widget.IMG, {
      x: 110, y: 107, w: 40, h: 40, src: '', show_level: N,
    });
    hmUI.createWidget(hmUI.widget.TEXT_IMG, {
      x: 80, y: 146, w: 100, font_array: DATA, h_space: 0, align_h: hmUI.align.CENTER_H,
      type: hmUI.data_type.WEATHER_CURRENT,
      negative_image: 'data/minus.png', invalid_image: 'data/dash.png',
      unit_sc: 'data/degree.png', unit_tc: 'data/degree.png', unit_en: 'data/degree.png',
      show_level: N,
    });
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
      meteoIcone.setProperty(hmUI.prop.SRC, nom ? `weather/${nom}.png` : '');
      let cs = '';
      try {
        const s = meteo.getForecastWeather().tideData.data[0].sunset;
        if (s && typeof s.hour === 'number') cs = `${s.hour}:${s.minute < 10 ? '0' : ''}${s.minute}`;
      } catch (e) {}
      coucher.setProperty(hmUI.prop.TEXT, cs);
    };
    const majPression = () => {
      const { hpa, brut } = lirePression();
      const ok = hpa > 0;
      let fleche = '';
      if (ok) {
        const utc = t.utc;
        noterPression(brut, utc);
        const e = ecart3h(brut, utc);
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
    const majTout = () => { majDate(); majMeteo(); majPression(); };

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
