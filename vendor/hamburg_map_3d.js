/**
 * HAMBURG & GERMANY — ARCHIVAL 3D VECTOR MAP ENGINE (MapLibre GL JS + OpenFreeMap)
 * ---------------------------------------------------------------------------------
 * - Real OpenStreetMap vector tiles styled in a custom warm archival palette
 * - Real dense 3D extruded Hamburg architecture (zero toy blocks, zero empty gaps)
 * - Accurate historical May 1842 Great Fire perimeter overlay (toggleable)
 * - Native 60fps WebGL flyTo transitions between 16 German Bundesländer and 3D Hamburg
 * - Instant GPU feature-state hover on Bundesländer
 * - Compact circular numbered pins (01..07) with short hover tooltips (no giant bars)
 * - Tight native maxBounds invisible camera walls
 */
(function () {
  'use strict';

  const ROOT_PREFIX = (document.body && document.body.dataset && document.body.dataset.root) || '';
  const SITE_ROOT_URL = new URL(ROOT_PREFIX || './', window.location.href).href.replace(/\/?$/, '/');

  function hasLocalTile(z, x, y) {
    const manifest = window.LOCAL_MAP_MANIFEST;
    if (!manifest || !manifest.tiles) return false;
    const boxes = manifest.tiles[String(z)];
    if (!Array.isArray(boxes)) return false;
    let inBox = false;
    for (let i = 0; i < boxes.length; i += 1) {
      const b = boxes[i];
      if (x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3]) {
        inBox = true;
        break;
      }
    }
    if (!inBox) return false;
    if (Array.isArray(manifest.missing) && manifest.missing.indexOf(`${z}/${x}/${y}`) !== -1) {
      return false;
    }
    return true;
  }

  let localProtocolRegistered = false;
  function ensureLocalProtocol() {
    if (localProtocolRegistered || !window.maplibregl || typeof window.maplibregl.addProtocol !== 'function') return;
    localProtocolRegistered = true;

    window.maplibregl.addProtocol('localmap', async (params, abortController) => {
      const url = params && params.url ? String(params.url) : '';
      const signal = abortController ? abortController.signal : undefined;

      const tileMatch = url.match(/^localmap:\/\/tiles\/(\d+)\/(\d+)\/(\d+)(?:\.pbf)?$/);
      if (tileMatch) {
        const z = Number(tileMatch[1]);
        const x = Number(tileMatch[2]);
        const y = Number(tileMatch[3]);
        if (!hasLocalTile(z, x, y)) {
          return { data: new ArrayBuffer(0) };
        }
        try {
          const res = await fetch(`${SITE_ROOT_URL}vendor/map-tiles/${z}/${x}/${y}.pbf`, { signal });
          if (!res.ok) return { data: new ArrayBuffer(0) };
          return { data: await res.arrayBuffer() };
        } catch (err) {
          if (err && err.name === 'AbortError') throw err;
          return { data: new ArrayBuffer(0) };
        }
      }

      const fontMatch = url.match(/^localmap:\/\/fonts\/([^/]+)\/(\d+-\d+)(?:\.pbf)?$/);
      if (fontMatch) {
        const rawStack = decodeURIComponent(fontMatch[1]).split(',')[0].trim();
        const range = fontMatch[2];
        const manifest = window.LOCAL_MAP_MANIFEST;
        const okStack = manifest && Array.isArray(manifest.fonts) && manifest.fonts.indexOf(rawStack) !== -1;
        const okRange = manifest && Array.isArray(manifest.fontRanges) && manifest.fontRanges.indexOf(range) !== -1;
        if (!okStack || !okRange) {
          return { data: new ArrayBuffer(0) };
        }
        try {
          const res = await fetch(`${SITE_ROOT_URL}vendor/map-fonts/${encodeURIComponent(rawStack)}/${range}.pbf`, { signal });
          if (!res.ok) return { data: new ArrayBuffer(0) };
          return { data: await res.arrayBuffer() };
        } catch (err) {
          if (err && err.name === 'AbortError') throw err;
          return { data: new ArrayBuffer(0) };
        }
      }

      return { data: new ArrayBuffer(0) };
    });
  }

  const GERMANY_VIEW = {
    center: [11.52, 50.90],
    zoom: 4.64,
    mobileZoom: 4.22,
    pitch: 0,
    bearing: 0
  };

  const HAMBURG_VIEW = {
    center: [9.9899, 53.5506],
    zoom: 13.5,
    pitch: 50,
    bearing: -14
  };

  const STUTTGART_VIEW = {
    center: [9.1735, 48.7767],
    zoom: 13.8,
    pitch: 50,
    bearing: -14
  };

  const BERLIN_VIEW = {
    center: [13.4033, 52.5183],
    zoom: 14.4,
    pitch: 50,
    bearing: -14
  };

  const BERLIN_ARCHITECTS_VIEW = {
    center: [13.379, 52.5175],
    zoom: 13.6,
    pitch: 50,
    bearing: -12
  };

  const BERLIN_WRITERS_VIEW = {
    center: [13.3925, 52.5162],
    zoom: 14.5,
    pitch: 52,
    bearing: -14
  };

  const FRANKFURT_VIEW = {
    center: [8.6815, 50.1082],
    zoom: 14.3,
    pitch: 50,
    bearing: -14
  };

  const DUSSELDORF_VIEW = {
    center: [6.7755, 51.2286],
    zoom: 14.3,
    pitch: 52,
    bearing: -14
  };

  const VIENNA_VIEW = {
    center: [16.3755, 48.2005],
    zoom: 13.65,
    pitch: 50,
    bearing: -14
  };

  const MUNICH_VIEW = {
    center: [11.5735, 48.1445],
    zoom: 14.0,
    pitch: 52,
    bearing: -14
  };

  const TUEBINGEN_VIEW = {
    center: [9.0558, 48.5194],
    zoom: 14.9,
    pitch: 52,
    bearing: -16
  };

  const KASSEL_VIEW = {
    center: [9.496, 51.310],
    zoom: 14.3,
    pitch: 50,
    bearing: -14
  };

  const BAIERSBRONN_VIEW = {
    center: [8.374, 48.5055],
    zoom: 14.6,
    pitch: 48,
    bearing: -12
  };

  const NEUHAUSEN_VIEW = {
    center: [13.4675, 50.6782],
    zoom: 14.8,
    pitch: 48,
    bearing: -12
  };

  const DRESDEN_VIEW = {
    center: [13.743, 51.0545],
    zoom: 14.1,
    pitch: 52,
    bearing: -16
  };

  const JENA_VIEW = {
    center: [11.5865, 50.9284],
    zoom: 15.6,
    pitch: 52,
    bearing: -14
  };

  const WEIMAR_VIEW = {
    center: [11.3305, 50.9772],
    zoom: 15.0,
    pitch: 52,
    bearing: -14
  };

  const FRANKFURT_ODER_VIEW = {
    center: [14.5548, 52.3438],
    zoom: 15.0,
    pitch: 52,
    bearing: -14
  };

  const GERMANY_BOUNDS = [
    [0.5, 44.8],
    [22.5, 56.6]
  ];

  // Tight invisible walls covering Hamburg historic center up through Ohlsdorf
  const HAMBURG_BOUNDS = [
    [9.925, 53.516],
    [10.082, 53.648]
  ];

  // Tight invisible walls covering Stuttgart historic basin (Kessel)
  const STUTTGART_BOUNDS = [
    [9.115, 48.742],
    [9.235, 48.812]
  ];

  // Tight invisible walls covering Berlin historic Mitte / Museum Island / Schinkel Axis
  const BERLIN_BOUNDS = [
    [13.368, 52.505],
    [13.432, 52.532]
  ];

  // Bounds covering Tiergarten / Großer Stern, Brandenburg Gate, Unter den Linden & Museum Island
  const BERLIN_ARCHITECTS_BOUNDS = [
    [13.335, 52.502],
    [13.422, 52.532]
  ];

  // Bounds covering Berlin Mitte (Salons, Gendarmenmarkt, Humboldt Univ., Hippel's) through Friedrichshain (Märzgefallene)
  const BERLIN_WRITERS_BOUNDS = [
    [13.360, 52.500],
    [13.462, 52.542]
  ];

  // Tight invisible walls covering Frankfurt Altstadt, Rothschild-Palais, Judengasse & Städel Museumsufer
  const FRANKFURT_BOUNDS = [
    [8.652, 50.094],
    [8.712, 50.124]
  ];

  // Tight invisible walls covering Düsseldorf Kunstakademie, Ehrenhof/Kunstpalast, Altstadt, Stadtmuseum & Malkasten
  const DUSSELDORF_BOUNDS = [
    [6.748, 51.212],
    [6.804, 51.244]
  ];

  // Tight invisible walls covering Vienna Upper Belvedere, Hofburg, Albertina, KHM, Stephansdom & Prater/Stadtpark
  const VIENNA_BOUNDS = [
    [16.342, 48.182],
    [16.408, 48.225]
  ];

  // Tight invisible walls covering Munich Königsplatz, Kunstareal, Ludwigskirche, Residenz & Nymphenburg
  const MUNICH_BOUNDS = [
    [11.488, 48.126],
    [11.608, 48.168]
  ];

  // Regional corridor covering Tübingen (core) + Leonberg Schellinghaus & Stuttgart Hegel-Haus
  const TUEBINGEN_BOUNDS = [
    [8.920, 48.460],
    [9.260, 48.850]
  ];

  // Tight bounds covering Kassel Friedrichsplatz, GRIMMWELT & Karlsaue/Orangerie
  const KASSEL_BOUNDS = [
    [9.462, 51.295],
    [9.528, 51.326]
  ];

  // Tight bounds covering Baiersbronn Rosenplatz, Märchenmuseum & Murgtal
  const BAIERSBRONN_BOUNDS = [
    [8.342, 48.490],
    [8.400, 48.522]
  ];

  // Tight bounds covering Neuhausen Nussknackermuseum & Schloss Purschenstein
  const NEUHAUSEN_BOUNDS = [
    [13.440, 50.662],
    [13.492, 50.692]
  ];

  // Bounds covering Dresden historic center through Elbe valley to Bastei & Kaiserkrone
  const DRESDEN_BOUNDS = [
    [13.660, 50.850],
    [14.240, 51.090]
  ];

  // Tight bounds covering Jena Old Town, Leutragasse, Collegium & Botanical Garden
  const JENA_BOUNDS = [
    [11.552, 50.910],
    [11.622, 50.946]
  ];

  // Tight bounds covering Weimar Schloss, Theaterplatz, Schillerhaus, Frauenplan & Park an der Ilm
  const WEIMAR_BOUNDS = [
    [11.295, 50.958],
    [11.370, 51.002]
  ];

  // Corridor bounds covering Frankfurt (Oder) core + Berlin Friedrichstadt & Kleiner/Großer Wannsee
  const FRANKFURT_ODER_BOUNDS = [
    [13.110, 52.300],
    [14.610, 52.570]
  ];

  const CITY_3D_PRESETS = {
    stuttgart: {
      view: STUTTGART_VIEW,
      homeZoom: 13.5,
      mobileZoom: 13.15,
      minZoom: 12.6,
      bounds: STUTTGART_BOUNDS,
      accent: '#7A2E3A',
      zoneLayers: ['stuttgart-zone-fill', 'stuttgart-zone-outline', 'stuttgart-zone-label']
    },
    hamburg: {
      view: HAMBURG_VIEW,
      homeZoom: 13.2,
      mobileZoom: 12.95,
      minZoom: 12.2,
      bounds: HAMBURG_BOUNDS,
      accent: '#C23B1A',
      zoneLayers: ['great-fire-fill', 'great-fire-outline', 'great-fire-label']
    },
    berlin: {
      view: BERLIN_VIEW,
      homeZoom: 14.0,
      mobileZoom: 13.6,
      minZoom: 13.2,
      bounds: BERLIN_BOUNDS,
      accent: '#2C4A52',
      zoneLayers: ['berlin-zone-fill', 'berlin-zone-outline', 'berlin-zone-label']
    },
    'berlin-architects': {
      view: BERLIN_ARCHITECTS_VIEW,
      homeZoom: 13.3,
      mobileZoom: 12.9,
      minZoom: 12.2,
      bounds: BERLIN_ARCHITECTS_BOUNDS,
      accent: '#1D4D6B',
      zoneLayers: ['berlin-architects-zone-fill', 'berlin-architects-zone-outline', 'berlin-architects-zone-label']
    },
    'berlin-writers': {
      view: BERLIN_WRITERS_VIEW,
      homeZoom: 14.4,
      mobileZoom: 13.7,
      minZoom: 11.4,
      bounds: BERLIN_WRITERS_BOUNDS,
      accent: '#5E2B3B',
      zoneLayers: ['berlin-writers-zone-fill', 'berlin-writers-zone-outline', 'berlin-writers-zone-label']
    },
    frankfurt: {
      view: FRANKFURT_VIEW,
      homeZoom: 13.9,
      mobileZoom: 13.5,
      minZoom: 13.0,
      bounds: FRANKFURT_BOUNDS,
      accent: '#6E2B35',
      zoneLayers: ['frankfurt-zone-fill', 'frankfurt-zone-outline', 'frankfurt-zone-label']
    },
    dusseldorf: {
      view: DUSSELDORF_VIEW,
      homeZoom: 13.85,
      mobileZoom: 13.4,
      minZoom: 13.0,
      bounds: DUSSELDORF_BOUNDS,
      accent: '#3C5A4B',
      zoneLayers: ['dusseldorf-zone-fill', 'dusseldorf-zone-outline', 'dusseldorf-zone-label']
    },
    vienna: {
      view: VIENNA_VIEW,
      homeZoom: 13.65,
      mobileZoom: 13.15,
      minZoom: 12.9,
      bounds: VIENNA_BOUNDS,
      accent: '#6E2B35',
      zoneLayers: ['vienna-zone-fill', 'vienna-zone-outline', 'vienna-zone-label']
    },
    munich: {
      view: MUNICH_VIEW,
      homeZoom: 13.85,
      mobileZoom: 13.25,
      minZoom: 12.8,
      bounds: MUNICH_BOUNDS,
      accent: '#9A6B26',
      zoneLayers: ['munich-zone-fill', 'munich-zone-outline', 'munich-zone-label']
    },
    tuebingen: {
      view: TUEBINGEN_VIEW,
      homeZoom: 14.5,
      mobileZoom: 14.1,
      minZoom: 9.3,
      bounds: TUEBINGEN_BOUNDS,
      accent: '#6B2D3E',
      zoneLayers: ['tuebingen-zone-fill', 'tuebingen-zone-outline', 'tuebingen-zone-label']
    },
    kassel: {
      view: KASSEL_VIEW,
      homeZoom: 13.9,
      mobileZoom: 13.5,
      minZoom: 12.6,
      bounds: KASSEL_BOUNDS,
      accent: '#2E5A44',
      zoneLayers: ['kassel-zone-fill', 'kassel-zone-outline', 'kassel-zone-label']
    },
    baiersbronn: {
      view: BAIERSBRONN_VIEW,
      homeZoom: 14.2,
      mobileZoom: 13.8,
      minZoom: 12.8,
      bounds: BAIERSBRONN_BOUNDS,
      accent: '#35634C',
      zoneLayers: ['baiersbronn-zone-fill', 'baiersbronn-zone-outline', 'baiersbronn-zone-label']
    },
    neuhausen: {
      view: NEUHAUSEN_VIEW,
      homeZoom: 14.3,
      mobileZoom: 13.9,
      minZoom: 12.8,
      bounds: NEUHAUSEN_BOUNDS,
      accent: '#254E42',
      zoneLayers: ['neuhausen-zone-fill', 'neuhausen-zone-outline', 'neuhausen-zone-label']
    },
    dresden: {
      view: DRESDEN_VIEW,
      homeZoom: 13.7,
      mobileZoom: 13.2,
      minZoom: 9.8,
      bounds: DRESDEN_BOUNDS,
      accent: '#3B5B6D',
      zoneLayers: ['dresden-zone-fill', 'dresden-zone-outline', 'dresden-zone-label']
    },
    jena: {
      view: JENA_VIEW,
      homeZoom: 15.2,
      mobileZoom: 14.5,
      minZoom: 12.2,
      bounds: JENA_BOUNDS,
      accent: '#6B3A42',
      zoneLayers: ['jena-zone-fill', 'jena-zone-outline', 'jena-zone-label']
    },
    weimar: {
      view: WEIMAR_VIEW,
      homeZoom: 14.8,
      mobileZoom: 14.2,
      minZoom: 12.2,
      bounds: WEIMAR_BOUNDS,
      accent: '#6B3A42',
      zoneLayers: ['weimar-zone-fill', 'weimar-zone-outline', 'weimar-zone-label']
    },
    'frankfurt-oder': {
      view: FRANKFURT_ODER_VIEW,
      homeZoom: 14.8,
      mobileZoom: 14.2,
      minZoom: 8.6,
      bounds: FRANKFURT_ODER_BOUNDS,
      accent: '#6B3A42',
      zoneLayers: ['frankfurt-oder-zone-fill', 'frankfurt-oder-zone-outline', 'frankfurt-oder-zone-label']
    }
  };

  const TRACK_META = {
    artists: { sym: '●', col: '#C23B1A', cls: 'is-track-artists' },
    writers: { sym: '◆', col: '#7A2E3A', cls: 'is-track-writers' },
    architects: { sym: '▲', col: '#1D4D6B', cls: 'is-track-architects' },
    kids: { sym: '✦', col: '#2E5A44', cls: 'is-track-kids' }
  };

  function fmtIssue(issueNo) {
    const s = String(issueNo || '').trim();
    return /^\d+$/.test(s) ? `№${s}` : s;
  }

  const CITY_COORDS = {
    stuttgart: [9.1829, 48.7758],
    tuebingen: [9.0576, 48.5216],
    hamburg: [9.9937, 53.5511],
    dresden: [13.7373, 51.0504],
    berlin: [13.405, 52.52],
    'berlin-architects': [13.405, 52.52],
    'berlin-writers': [13.405, 52.52],
    frankfurt: [8.6821, 50.1109],
    'frankfurt-oder': [14.5506, 52.3471],
    munich: [11.582, 48.1351],
    vienna: [16.3738, 48.2082],
    dusseldorf: [6.7735, 51.2277],
    weimar: [11.3235, 50.9795],
    jena: [11.5865, 50.9284],
    kassel: [9.4945, 51.3112],
    baiersbronn: [8.3712, 48.5067],
    neuhausen: [13.4658, 50.6762]
  };

  const CITY_TO_STATE = {
    stuttgart: 'baden',
    tuebingen: 'baden',
    hamburg: 'hamburg',
    dresden: 'sachsen',
    berlin: 'berlin',
    'berlin-architects': 'berlin',
    'berlin-writers': 'berlin',
    frankfurt: 'hessen',
    'frankfurt-oder': 'brandenburg',
    munich: 'bayern',
    vienna: 'austria',
    dusseldorf: 'nrw',
    weimar: 'thueringen',
    jena: 'thueringen',
    kassel: 'hessen',
    baiersbronn: 'baden',
    neuhausen: 'sachsen'
  };

  const SHORT_LANDMARK_NAMES = {
    'st-1': {
      ru: 'StadtPalais · Зюсс',
      ua: 'StadtPalais · Зюсс',
      de: 'StadtPalais · Süß',
      en: 'StadtPalais · Süß'
    },
    'st-2': {
      ru: 'Hospitalkirche · Шубарт',
      ua: 'Hospitalkirche · Шубарт',
      de: 'Hospitalkirche · Schubart',
      en: 'Hospitalkirche · Schubart'
    },
    'st-3': {
      ru: 'Altes Schloss · Karlsschule',
      ua: 'Altes Schloss · Karlsschule',
      de: 'Altes Schloss · Karlsschule',
      en: 'Altes Schloss · Karlsschule'
    },
    'st-4': {
      ru: 'Hoppenlau · В. Гауф',
      ua: 'Hoppenlau · В. Гауф',
      de: 'Hoppenlau · W. Hauff',
      en: 'Hoppenlau · W. Hauff'
    },
    'st-5': {
      ru: 'Schillerplatz (1839)',
      ua: 'Schillerplatz (1839)',
      de: 'Schillerplatz (1839)',
      en: 'Schillerplatz (1839)'
    },
    'st-6': {
      ru: 'Staatsgalerie · 1848',
      ua: 'Staatsgalerie · 1848',
      de: 'Staatsgalerie · 1848',
      en: 'Staatsgalerie · 1848'
    },
    'st-7': {
      ru: 'Дом Гегеля (Hegel-Haus)',
      ua: 'Дім Гегеля (Hegel-Haus)',
      de: 'Hegel-Haus',
      en: 'Hegel-Haus'
    },
    'st-8': {
      ru: 'Silberburg · Мёрике',
      ua: 'Silberburg · Мьоріке',
      de: 'Silberburg · Mörike',
      en: 'Silberburg · Mörike'
    },
    'hm-1': {
      ru: 'Зал у Альстера',
      ua: 'Зал біля Альстера',
      de: 'Tagungsort · Alster',
      en: 'Alster Seminar Hall'
    },
    'hm-2': {
      ru: 'Hamburger Kunsthalle',
      ua: 'Hamburger Kunsthalle',
      de: 'Hamburger Kunsthalle',
      en: 'Hamburger Kunsthalle'
    },
    'hm-3': {
      ru: 'Deichstraße (1842)',
      ua: 'Deichstraße (1842)',
      de: 'Deichstraße (1842)',
      en: 'Deichstraße (1842)'
    },
    'hm-4': {
      ru: 'St. Nikolai · Ратуша',
      ua: 'St. Nikolai · Ратуша',
      de: 'St. Nikolai · Rathaus',
      en: 'St. Nikolai · Old Hall'
    },
    'hm-5': {
      ru: 'Музей истории',
      ua: 'Музей історії',
      de: 'Hamburg Museum',
      en: 'History Museum'
    },
    'hm-6': {
      ru: 'Caffamacherreihe (1843)',
      ua: 'Caffamacherreihe (1843)',
      de: 'Caffamacherreihe (1843)',
      en: 'Caffamacherreihe (1843)'
    },
    'hm-7': {
      ru: 'Некрополь Ольсдорф',
      ua: 'Некрополь Ольсдорф',
      de: 'Friedhof Ohlsdorf',
      en: 'Ohlsdorf Cemetery'
    },
    'bln-1': {
      ru: 'Lustgarten · Гранитная чаша',
      ua: 'Lustgarten · Гранітна чаша',
      de: 'Lustgarten · Granitschale',
      en: 'Lustgarten · Granite Bowl'
    },
    'bln-2': {
      ru: 'Alte Nationalgalerie',
      ua: 'Alte Nationalgalerie',
      de: 'Alte Nationalgalerie',
      en: 'Alte Nationalgalerie'
    },
    'bln-3': {
      ru: 'Friedrichswerdersche Kirche',
      ua: 'Friedrichswerdersche Kirche',
      de: 'Friedrichswerdersche Kirche',
      en: 'Friedrichswerder Church'
    },
    'bln-4': {
      ru: 'Opernplatz · Крюгер',
      ua: 'Opernplatz · Крюгер',
      de: 'Bebelplatz · Krüger',
      en: 'Opernplatz · Krüger'
    },
    'bln-5': {
      ru: 'Bauakademie · Schloßbrücke',
      ua: 'Bauakademie · Schloßbrücke',
      de: 'Bauakademie · Schloßbrücke',
      en: 'Bauakademie · Schloßbrücke'
    },
    'bln-6': {
      ru: 'Schloßplatz · Breite Straße',
      ua: 'Schloßplatz · Breite Straße',
      de: 'Schloßplatz · Breite Straße',
      en: 'Schloßplatz · Breite Straße'
    },
    'bln-7': {
      ru: 'Parochialstraße · Гертнер',
      ua: 'Parochialstraße · Гертнер',
      de: 'Parochialstraße · Gaertner',
      en: 'Parochialstraße · Gaertner'
    },
    'ba-1': {
      ru: 'Бранденбургские ворота',
      ua: 'Бранденбурзькі ворота',
      de: 'Brandenburger Tor',
      en: 'Brandenburg Gate'
    },
    'ba-2': {
      ru: 'Люстгартен · Чаша',
      ua: 'Люстгартен · Чаша',
      de: 'Lustgarten · Granitschale',
      en: 'Lustgarten · Granite Bowl'
    },
    'ba-3': {
      ru: 'Старый музей · Ротонда',
      ua: 'Старий музей · Ротонда',
      de: 'Altes Museum · Rotunde',
      en: 'Altes Museum · Rotunda'
    },
    'ba-4': {
      ru: 'Мост · Академия · Новая вахта',
      ua: 'Міст · Академія · Нова вахта',
      de: 'Schloßbrücke · Neue Wache',
      en: 'Schloßbrücke · Neue Wache'
    },
    'ba-5': {
      ru: 'Старая нац. галерея',
      ua: 'Стара нац. галерея',
      de: 'Alte Nationalgalerie',
      en: 'Alte Nationalgalerie'
    },
    'ba-6': {
      ru: 'Фридрих II · Опера',
      ua: 'Фрідріх II · Опера',
      de: 'Friedrich II. · Oper',
      en: 'Frederick II · Opera'
    },
    'ba-7': {
      ru: 'Тиргартен · Колонна победы',
      ua: 'Тіргартен · Колона перемоги',
      de: 'Tiergarten · Siegessäule',
      en: 'Tiergarten · Victory Column'
    },
    'bw-1': { ru: 'Фридрихсвердер · Остров', ua: 'Фрідріхсвердер · Острів', de: 'Friedrichswerder', en: 'Friedrichswerder' },
    'bw-2': { ru: 'Салон Рахель Левин', ua: 'Салон Рахель Левін', de: 'Salon Rahel Levin', en: 'Rahel Levin Salon' },
    'bw-3': { ru: 'Lutter & Wegner · Гофман', ua: 'Lutter & Wegner · Гофман', de: 'Gendarmenmarkt · Lutter', en: 'Gendarmenmarkt · Lutter' },
    'bw-4': { ru: 'Университет Гумбольдта', ua: 'Університет Гумбольдта', de: 'Humboldt-Universität', en: 'Humboldt University' },
    'bw-5': { ru: 'Троицкая ц. · Шлейермахер', ua: 'Троїцька ц. · Шляєрмахер', de: 'Dreifaltigkeitsquartier', en: 'Trinity Church Quarter' },
    'bw-6': { ru: 'Дом Хиппеля · «Свободные»', ua: 'Дім Хіппеля · «Вільні»', de: 'Hippels Weinstube', en: 'Hippel’s Weinstube' },
    'bw-7': { ru: 'Кладбище 1848 · Фридрихсхайн', ua: 'Кладовище 1848 · Фрідріхсхайн', de: 'Friedhof Märzgefallene', en: 'March Fallen Cemetery' },
    'fr-1': {
      ru: 'Майнуфер · Eiserner Steg',
      ua: 'Майнуфер · Eiserner Steg',
      de: 'Mainufer · Eiserner Steg',
      en: 'Mainufer · Eiserner Steg'
    },
    'fr-2': {
      ru: 'Исторический музей · Рёмерберг',
      ua: 'Історичний музей · Ремерберг',
      de: 'Historisches Museum · Römerberg',
      en: 'Historisches Museum · Römerberg'
    },
    'fr-3': {
      ru: 'Еврейский музей · Ротшильды',
      ua: 'Єврейський музей · Ротшильди',
      de: 'Jüdisches Museum · Rothschild',
      en: 'Jüdisches Museum · Rothschild'
    },
    'fr-4': {
      ru: 'Музей Юденгассе · Синагога',
      ua: 'Музей Юденгассе · Синагога',
      de: 'Museum Judengasse · Börneplatz',
      en: 'Museum Judengasse · Börneplatz'
    },
    'fr-5': {
      ru: 'Штедель · Назарейцы',
      ua: 'Штедель · Назарейці',
      de: 'Städel Museum · Nazarener',
      en: 'Städel Museum · Nazarenes'
    },
    'fr-6': {
      ru: 'Паульскирхе (1848)',
      ua: 'Паульскірхе (1848)',
      de: 'Paulskirche (1848)',
      en: 'Paulskirche (1848)'
    },
    'fr-7': {
      ru: 'Кайзердом · Конференц-зал',
      ua: 'Кайзердом · Конференц-зал',
      de: 'Kaiserdom · Konferenzraum',
      en: 'Kaiserdom · Seminar Hall'
    },
    'dus-1': {
      ru: 'Кунстакадемия · Шадов',
      ua: 'Кунстакадемія · Шадов',
      de: 'Kunstakademie · Schadow',
      en: 'Kunstakademie · Schadow'
    },
    'dus-2': {
      ru: 'Кунстпаласт · Галерея 57',
      ua: 'Кунстпаласт · Галерея 57',
      de: 'Kunstpalast · Freundschaft',
      en: 'Kunstpalast · Friendship'
    },
    'dus-3': {
      ru: 'Бургплац · Рейн',
      ua: 'Бургплац · Рейн',
      de: 'Burgplatz · Rheinufer',
      en: 'Burgplatz · Rhine Pier'
    },
    'dus-4': {
      ru: 'Штадтмузеум · Галерея 26',
      ua: 'Штадтмузеум · Галерея 26',
      de: 'Stadtmuseum · Galerie 26',
      en: 'Stadtmuseum · Gallery 26'
    },
    'dus-5': {
      ru: 'Малькастен (1848)',
      ua: 'Малькастен (1848)',
      de: 'Malkasten · 1848',
      en: 'Malkasten · 1848'
    },
    'dus-6': {
      ru: 'Хофгартен · Пейзаж',
      ua: 'Хофгартен · Пейзаж',
      de: 'Hofgarten · Landschaft',
      en: 'Hofgarten · Landscape'
    },
    'vie-1': {
      ru: 'Верхний Бельведер',
      ua: 'Верхній Бельведер',
      de: 'Oberes Belvedere',
      en: 'Upper Belvedere'
    },
    'vie-2': {
      ru: 'Хофбург · Аудиенции',
      ua: 'Гофбург · Аудієнції',
      de: 'Hofburg · Audienzsaal',
      en: 'Hofburg & Audience'
    },
    'vie-3': {
      ru: 'Альбертина и Академия',
      ua: 'Альбертіна й Академія',
      de: 'Albertina & Akademie',
      en: 'Albertina & Academy'
    },
    'vie-4': {
      ru: 'Музей истории искусств',
      ua: 'Музей історії мистецтв',
      de: 'KHM & Ringstraße',
      en: 'KHM & Rings'
    },
    'vie-5': {
      ru: 'Петерскирхе и собор Св. Стефана',
      ua: 'Петерскірхе і собор Св. Стефана',
      de: 'Peterskirche & St. Stephan',
      en: 'Peterskirche & Stephansdom'
    },
    'vie-6': {
      ru: 'Пратер и Штадтпарк',
      ua: 'Пратер і Штадтпарк',
      de: 'Prater & Stadtpark',
      en: 'Prater & Stadtpark'
    },
    'dr-1': {
      ru: 'Альбертинум и Терраса',
      ua: 'Альбертінум і Тераса',
      de: 'Albertinum & Terrasse',
      en: 'Albertinum & Terrace'
    },
    'dr-2': {
      ru: 'Старый город · Окно',
      ua: 'Старе місто · Вікно',
      de: 'Altstadt · Fensterlicht',
      en: 'Altstadt · Window'
    },
    'dr-3': {
      ru: 'Острагеге (Эльба)',
      ua: 'Острагеге (Ельба)',
      de: 'Ostragehege (Elbe)',
      en: 'Ostragehege (Elbe)'
    },
    'dr-4': {
      ru: 'Тринитатисфридхоф',
      ua: 'Тринітатісфрідгоф',
      de: 'Trinitatisfriedhof',
      en: 'Trinitatisfriedhof'
    },
    'dr-5': {
      ru: 'Бастай и Утенвальдер',
      ua: 'Бастай і Утенвальдер',
      de: 'Bastei & Uttewalder',
      en: 'Bastei & Uttewalder'
    },
    'dr-6': {
      ru: 'Гора Кайзеркроне',
      ua: 'Гора Кайзеркроне',
      de: 'Kaiserkrone',
      en: 'Kaiserkrone Peak'
    },
    'mu-1': {
      ru: 'Кёнигсплац и Глиптотека',
      ua: 'Кенігсплац і Гліптотека',
      de: 'Königsplatz & Glyptothek',
      en: 'Königsplatz & Glyptothek'
    },
    'mu-2': {
      ru: 'Резиденция и Хофгартен',
      ua: 'Резиденція і Гофгартен',
      de: 'Residenz & Hofgarten',
      en: 'Residenz & Hofgarten'
    },
    'mu-3': {
      ru: 'Людвигскирхе',
      ua: 'Людвігскірхе',
      de: 'Ludwigskirche & Achse',
      en: 'Ludwigskirche & Axis'
    },
    'mu-4': {
      ru: 'Кунстареал и Пинакотека',
      ua: 'Кунстареал і Пінакотека',
      de: 'Kunstareal & Pinakothek',
      en: 'Kunstareal & Pinakothek'
    },
    'mu-5': {
      ru: 'Площадь Макса Иосифа',
      ua: 'Площа Макса Йосифа',
      de: 'Max-Joseph-Platz',
      en: 'Max-Joseph-Platz'
    },
    'mu-6': {
      ru: 'Замок Нимфенбург',
      ua: 'Замок Німфенбург',
      de: 'Schloss Nymphenburg',
      en: 'Nymphenburg Palace'
    },
    'sp-1': { ru: 'Тюбингенский штифт', ua: 'Тюбінгенський штіфт', de: 'Tübinger Stift', en: 'Tübinger Stift' },
    'sp-2': { ru: 'Башня Гёльдерлина', ua: 'Вежа Гельдерліна', de: 'Hölderlinturm', en: 'Hölderlin Tower' },
    'sp-3': { ru: 'Неккарский мост', ua: 'Неккарський міст', de: 'Neckarbrücke', en: 'Neckar Bridge' },
    'sp-4': { ru: 'Старый университет', ua: 'Старий університет', de: 'Alte Universität', en: 'Old University' },
    'sp-5': { ru: 'Дом Шеллинга · Леонберг', ua: 'Будинок Шеллінга · Леонберг', de: 'Schellinghaus · Leonberg', en: 'Schellinghaus · Leonberg' },
    'sp-6': { ru: 'Дом Гегеля · Штутгарт', ua: 'Будинок Гегеля · Штутгарт', de: 'Hegel-Haus · Stuttgart', en: 'Hegel-Haus · Stuttgart' },
    'ks-1': { ru: 'Фридрихсплац', ua: 'Фрідріхсплац', de: 'Friedrichsplatz', en: 'Friedrichsplatz' },
    'ks-2': { ru: 'Музей GRIMMWELT', ua: 'Музей GRIMMWELT', de: 'GRIMMWELT', en: 'GRIMMWELT' },
    'ks-3': { ru: 'Обед у Вайнберга', ua: 'Обід біля Вайнберга', de: 'Pause am Weinberg', en: 'Weinberg Lunch' },
    'ks-4': { ru: 'Карлсауэ · Оранжерея', ua: 'Карлсауе · Оранжерея', de: 'Karlsaue · Orangerie', en: 'Karlsaue · Orangerie' },
    'bb-1': { ru: 'Розенплац · Музей', ua: 'Розенплац · Музей', de: 'Rosenplatz · Museum', en: 'Rosenplatz · Museum' },
    'bb-2': { ru: 'Альманахи Гауфа', ua: 'Альманахи Гауфа', de: 'Hauff-Almanache', en: 'Hauff Almanacs' },
    'bb-3': { ru: 'Кафе · Привал каравана', ua: 'Кафе · Привал каравану', de: 'Café · Karawane', en: 'Café · Caravan' },
    'bb-4': { ru: 'Долина реки Мург', ua: 'Долина річки Мург', de: 'Murgtal · Wald', en: 'Murg Valley' },
    'nh-1': { ru: 'Музей Щелкунчика', ua: 'Музей Лускунчика', de: 'Nussknackermuseum', en: 'Nutcracker Museum' },
    'nh-2': { ru: '5000 фигурок и шкатулки', ua: '5000 фігурок і шкатулки', de: '5.000 Figuren & Uhren', en: '5,000 Figures' },
    'nh-3': { ru: 'Обед · Оживший предмет', ua: 'Обід · Ожилий предмет', de: 'Pause · Spiel', en: 'Lunch · Game' },
    'nh-4': { ru: 'Замок Пуршенштайн', ua: 'Замок Пуршенштайн', de: 'Schloss Purschenstein', en: 'Purschenstein Castle' },
    'jn-1': { ru: 'Romantikerhaus · 1799', ua: 'Romantikerhaus · 1799', de: 'Romantikerhaus · 1799', en: 'Romantikerhaus · 1799' },
    'jn-2': { ru: 'Collegium Jenense · Фихте', ua: 'Collegium Jenense · Фіхте', de: 'Collegium Jenense · Fichte', en: 'Collegium Jenense · Fichte' },
    'jn-3': { ru: 'Рыночная площадь', ua: 'Ринкова площа', de: 'Marktplatz & Rathaus', en: 'Marktplatz & Rathaus' },
    'jn-4': { ru: 'Сад Фроммана · 1800', ua: 'Сад Фроммана · 1800', de: 'Frommannsches Anwesen', en: 'Frommann Estate · 1800' },
    'jn-5': { ru: 'Садовый дом · Лойтра', ua: 'Садовий будинок · Лойтра', de: 'Schillers Gartenhaus', en: 'Schiller’s Garden House' },
    'jn-6': { ru: 'Фюрстенграбен · 1803', ua: 'Фюрстенграбен · 1803', de: 'Fürstengraben · 1803', en: 'Fürstengraben · 1803' },
    'wm-1': { ru: 'Городской дворец', ua: 'Міський палац', de: 'Stadtschloss', en: 'City Palace' },
    'wm-2': { ru: 'Библиотека Анны Амалии', ua: 'Бібліотека Анни Амалії', de: 'Anna Amalia Bibliothek', en: 'Anna Amalia Library' },
    'wm-3': { ru: 'Театр и памятник', ua: 'Театр і пам’ятник', de: 'Nationaltheater & Denkmal', en: 'Nationaltheater & Monument' },
    'wm-4': { ru: 'Дом и музей Шиллера', ua: 'Дім і музей Шиллера', de: 'Schillerhaus & Museum', en: 'Schiller House & Museum' },
    'wm-5': { ru: 'Княжеская усыпальница', ua: 'Князівська усипальниця', de: 'Fürstengruft', en: 'Fürstengruft Vault' },
    'wm-6': { ru: 'Парк на Ильме · Домик Гёте', ua: 'Парк на Ільмі · Будиночок Ґете', de: 'Park an der Ilm · Gartenhaus', en: 'Park an der Ilm · Garden House' },
    'wm-7': { ru: 'Фрауэнплан · Музей Гёте', ua: 'Фрауенплан · Музей Ґете', de: 'Frauenplan · Goethe-Museum', en: 'Frauenplan · Goethe Museum' },
    'fo-1': { ru: 'Музей Генриха Клейста', ua: 'Музей Генріха Клейста', de: 'Kleist-Museum', en: 'Kleist Museum' },
    'fo-2': { ru: 'Мариенкирхе · Виадрина', ua: 'Марієнкірхе · Віадріна', de: 'St. Marienkirche · Viadrina', en: 'St. Mary’s · Viadrina' },
    'fo-3': { ru: 'Набережная Одера · Мост', ua: 'Набережна Одеру · Міст', de: 'Oderufer & Stadtbrücke', en: 'Oder Bank & Bridge' },
    'fo-4': { ru: 'Берлин · Унтер-ден-Лиден', ua: 'Берлін · Унтер-ден-Лінден', de: 'Berlin · Unter den Linden', en: 'Berlin · Unter den Linden' },
    'fo-5': { ru: 'Малый Ванзее · Могила', ua: 'Малий Ванзее · Могила', de: 'Kleiner Wannsee · Kleistgrab', en: 'Kleiner Wannsee · Grave' },
    'fo-6': { ru: 'Большой Ванзее · Эпилог', ua: 'Великий Ванзее · Епілог', de: 'Großer Wannsee · Epilog', en: 'Großer Wannsee · Epilogue' }
  };

  // Historical May 5-8, 1842 Great Fire of Hamburg footprint (real geographic coordinates)
  const GREAT_FIRE_1842_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'BRANDGEBIET · MAI 1842' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [9.9862, 53.5453], // Deichstraße 42 (origin)
            [9.9854, 53.5472], // Rödingsmarkt edge
            [9.9874, 53.5494], // Mühlenbrücke / Alter Wall west
            [9.9906, 53.5515], // Alsterarkaden / Neuer Wall corner
            [9.9922, 53.5535], // Jungfernstieg west waterfront
            [9.9978, 53.5522], // Jungfernstieg / Ballindamm corner
            [10.0014, 53.5558], // Alstertor / Ballindamm north
            [10.0038, 53.5546], // Ferdinandstraße / Gertrudenkirchhof
            [10.0044, 53.5518], // Brandsende / Rosenstraße
            [10.0015, 53.5498], // Mönckebergstraße / St. Petri east
            [9.9974, 53.5484], // Bergstraße / Domplatz
            [9.9936, 53.5471], // Trostbrücke / St. Nikolai south-east
            [9.9904, 53.5456], // Nikolaifleet south
            [9.9862, 53.5453]
          ]]
        }
      }
    ]
  };

  // Historical 18th–19th century Residenzstadt & Literary Core of Stuttgart
  const STUTTGART_RESIDENZ_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'RESIDENZSTADT · 1738–1848' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [9.1722, 48.7796], // Hospitalkirche / Büchsenstraße NW
            [9.1774, 48.7809], // Schlossplatz / Königstraße N
            [9.1852, 48.7798], // Akademiegarten / Kulturmeile NE
            [9.1860, 48.7754], // StadtPalais / Charlottenplatz SE
            [9.1782, 48.7724], // Eberhardstraße / Hegel-Haus S
            [9.1726, 48.7746], // Calwer Straße / Rotebühl SW
            [9.1722, 48.7796]
          ]]
        }
      }
    ]
  };

  // Historical Berlin Schinkel Axis & Museum Island Overlay (1813–1888)
  const BERLIN_SCHINKEL_AXIS_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'MUSEUMSINSEL · SCHINKEL-ACHSE' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [13.3915, 52.5225],
            [13.4040, 52.5218],
            [13.4142, 52.5184],
            [13.4138, 52.5154],
            [13.3915, 52.5146],
            [13.3915, 52.5225]
          ]]
        }
      }
    ]
  };

  // Historical Berlin Sacred Axis: Tiergarten / Großer Stern -> Brandenburg Gate -> Unter den Linden -> Lustgarten
  const BERLIN_ARCHITECTS_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'BRANDENBURGER TOR · LUSTGARTEN · TIERGARTEN' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [13.3460, 52.5192],
            [13.3775, 52.5194],
            [13.4035, 52.5224],
            [13.4050, 52.5148],
            [13.3765, 52.5138],
            [13.3465, 52.5105],
            [13.3460, 52.5192]
          ]]
        }
      }
    ]
  };

  // Literary & Philosophical Berlin Quarter (1797–1848): Unter den Linden, Gendarmenmarkt, Salons & Friedrichstraße
  const BERLIN_WRITERS_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'SALONS · GENDARMENMARKT · UNIVERSITÄT' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [13.3842, 52.5225],
            [13.4002, 52.5222],
            [13.4000, 52.5105],
            [13.3840, 52.5108],
            [13.3842, 52.5225]
          ]]
        }
      }
    ]
  };

  // Historical Frankfurt Altstadt, Rothschild-Palais, Judengasse & Städel Museumsufer Zone (1815–1848)
  const FRANKFURT_1848_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'ALTSTADT · STÄDEL · 1848' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [8.6718, 50.1128],
            [8.6915, 50.1132],
            [8.6920, 50.1088],
            [8.6852, 50.1048],
            [8.6720, 50.1018],
            [8.6718, 50.1128]
          ]]
        }
      }
    ]
  };

  // Historical Düsseldorf School Zone: Ehrenhof, Kunstakademie, Altstadt, Stadtmuseum & Malkasten (1819–1860)
  const DUSSELDORF_ACADEMY_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'KUNSTAKADEMIE · ALTSTADT · MALKASTEN' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [6.7684, 51.2356],
            [6.7768, 51.2358],
            [6.7868, 51.2310],
            [6.7864, 51.2266],
            [6.7745, 51.2206],
            [6.7678, 51.2212],
            [6.7684, 51.2356]
          ]]
        }
      }
    ]
  };

  // Historical Vienna Biedermeier Zone: Belvedere, Hofburg, Albertina, Peterskirche/Stephansdom & Stadtpark
  const VIENNA_BIEDERMEIER_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'BELVEDERE · HOFBURG\nWIENER BIEDERMEIER' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [16.3600, 48.2088],
            [16.3735, 48.2112],
            [16.3822, 48.2080],
            [16.3832, 48.1900],
            [16.3765, 48.1895],
            [16.3595, 48.2022],
            [16.3600, 48.2088]
          ]]
        }
      }
    ]
  };

  // Historical Munich Athens-on-the-Isar Zone: Königsplatz, Kunstareal, Ludwigskirche, Hofgarten & Residenz
  const MUNICH_ATHENS_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'ATHEN AN DER ISAR\nKUNSTAREAL · RESIDENZ' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [11.5632, 48.1462],
            [11.5712, 48.1518],
            [11.5835, 48.1502],
            [11.5825, 48.1388],
            [11.5735, 48.1385],
            [11.5632, 48.1462]
          ]]
        }
      }
    ]
  };

  // Tübingen Idealism Historic Quarter: Stift, Hölderlinturm & Neckarbrücke
  const TUEBINGEN_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'TÜBINGEN · STIFT & NECKAR' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [9.050, 48.522],
            [9.060, 48.522],
            [9.060, 48.516],
            [9.051, 48.516],
            [9.050, 48.522]
          ]]
        }
      }
    ]
  };

  // Kassel Family Grimm Zone: Friedrichsplatz, GRIMMWELT & Karlsaue Orangerie
  const KASSEL_GRIMM_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'GRIMMWELT · KARLSAUE' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [9.486, 51.314],
            [9.500, 51.316],
            [9.506, 51.305],
            [9.493, 51.304],
            [9.486, 51.314]
          ]]
        }
      }
    ]
  };

  // Baiersbronn Hauff Zone: Rosenplatz Märchenmuseum & Murgtal
  const BAIERSBRONN_HAUFF_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'MÄRCHENMUSEUM · MURGTAL' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [8.368, 48.508],
            [8.378, 48.508],
            [8.382, 48.501],
            [8.370, 48.502],
            [8.368, 48.508]
          ]]
        }
      }
    ]
  };

  // Neuhausen Hoffmann Zone: Nussknackermuseum & Schloss Purschenstein
  const NEUHAUSEN_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'NUSSKNACKER · PURSCHENSTEIN' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [13.462, 50.675],
            [13.470, 50.683],
            [13.474, 50.680],
            [13.468, 50.674],
            [13.462, 50.675]
          ]]
        }
      }
    ]
  };

  // Dresden Romantic Zone: Albertinum, Brühlsche Terrasse, Frauenkirche & Elbe Bank
  const DRESDEN_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'ALBERTINUM · BRÜHLSCHE TERRASSE' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [13.733, 51.055],
            [13.750, 51.056],
            [13.751, 51.049],
            [13.734, 51.049],
            [13.733, 51.055]
          ]]
        }
      }
    ]
  };

  // Jena Circle Zone: Leutragasse (Romantikerhaus), Collegium Jenense, Marktplatz & Fürstengraben
  const JENA_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'LEUTRAGASSE · ROMANTIKERKREIS 1799' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [11.5844, 50.9319],
            [11.5886, 50.9315],
            [11.5884, 50.9252],
            [11.5846, 50.9254],
            [11.5844, 50.9319]
          ]]
        }
      }
    ]
  };

  // Weimar Classical Zone: Stadtschloss, Anna Amalia Bibliothek, Theaterplatz, Schillerhaus & Frauenplan
  const WEIMAR_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'KLASSISCHES WEIMAR · 1775–1832' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [11.3230, 50.9809],
            [11.3342, 50.9808],
            [11.3340, 50.9756],
            [11.3232, 50.9756],
            [11.3230, 50.9809]
          ]]
        }
      }
    ]
  };

  // Frankfurt (Oder) Kleist Zone: Garnisonschule / Kleist-Museum, St. Marienkirche, Viadrina & Oderufer
  const FRANKFURT_ODER_ZONE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'KLEIST-STADT · VIADRINA & ODER' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [14.5508, 52.3468],
            [14.5588, 52.3466],
            [14.5586, 52.3412],
            [14.5506, 52.3414],
            [14.5508, 52.3468]
          ]]
        }
      }
    ]
  };

  // Simplified Austrian silhouette bordering southern Germany for Vienna extension
  const AUSTRIA_OUTLINE_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 100,
        properties: { id: 'AT', name: 'Österreich' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [9.53, 47.27],
            [9.56, 47.42],
            [9.72, 47.54],
            [10.18, 47.55],
            [10.45, 47.42],
            [11.15, 47.45],
            [12.18, 47.69],
            [12.90, 47.65],
            [13.02, 47.82],
            [12.82, 48.10],
            [13.45, 48.55],
            [13.84, 48.77],
            [14.32, 48.62],
            [14.95, 49.02],
            [15.65, 48.88],
            [16.38, 48.82],
            [16.94, 48.62],
            [17.02, 48.35],
            [17.16, 48.01],
            [16.94, 47.72],
            [16.62, 47.62],
            [16.58, 47.34],
            [16.46, 47.00],
            [16.05, 46.84],
            [15.42, 46.66],
            [14.68, 46.46],
            [13.71, 46.52],
            [13.00, 46.60],
            [12.35, 46.72],
            [12.15, 47.02],
            [11.48, 47.00],
            [11.02, 46.84],
            [10.47, 46.84],
            [10.16, 46.94],
            [9.78, 47.02],
            [9.53, 47.27]
          ]]
        }
      }
    ]
  };

  const BUNDESLAENDER_LABELS_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      { name: 'SCHLESWIG-HOLSTEIN', coords: [9.75, 54.24] },
      { name: 'MECKLENBURG-VORPOMMERN', coords: [12.55, 53.72] },
      { name: 'NIEDERSACHSEN', coords: [9.15, 52.72] },
      { name: 'BRANDENBURG', coords: [13.45, 52.12] },
      { name: 'SACHSEN-ANHALT', coords: [11.65, 51.92] },
      { name: 'NORDRHEIN-WESTFALEN', coords: [7.55, 51.45] },
      { name: 'HESSEN', coords: [9.05, 50.65] },
      { name: 'THÜRINGEN', coords: [11.05, 50.86] },
      { name: 'SACHSEN', coords: [13.35, 51.02] },
      { name: 'RHEINLAND-PFALZ', coords: [7.35, 49.92] },
      { name: 'BADEN-WÜRTTEMBERG', coords: [9.15, 48.58] },
      { name: 'BAYERN', coords: [11.55, 48.95] },
      { name: 'ÖSTERREICH', coords: [14.30, 47.62] }
    ].map((item) => ({
      type: 'Feature',
      properties: { name: item.name },
      geometry: { type: 'Point', coordinates: item.coords }
    }))
  };

  function buildArchivalStyle() {
    return {
      version: 8,
      name: 'Archival Editorial 3D',
      glyphs: 'localmap://fonts/{fontstack}/{range}',
      light: {
        anchor: 'viewport',
        color: '#FFF6E6',
        intensity: 0.44,
        position: [1.3, 195, 42]
      },
      sources: {
        openfreemap: {
          type: 'vector',
          tiles: ['localmap://tiles/{z}/{x}/{y}'],
          minzoom: 0,
          maxzoom: 14,
          attribution: 'Kartendaten: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap-Mitwirkende</a> (ODbL)'
        }
      },
      layers: [
        {
          id: 'background',
          type: 'background',
          paint: {
            'background-color': '#EFE9DC'
          }
        },
        {
          id: 'landuse-residential',
          type: 'fill',
          source: 'openfreemap',
          'source-layer': 'landuse',
          minzoom: 9,
          filter: ['in', 'class', 'residential', 'commercial', 'industrial', 'suburb', 'neighbourhood'],
          paint: {
            'fill-color': '#EAE2D1',
            'fill-opacity': 0.72
          }
        },
        {
          id: 'landcover-wood-grass',
          type: 'fill',
          source: 'openfreemap',
          'source-layer': 'landcover',
          minzoom: 9,
          filter: ['in', 'class', 'wood', 'grass', 'farmland', 'wetland'],
          paint: {
            'fill-color': [
              'match',
              ['get', 'class'],
              'wood', '#C7D2B9',
              'grass', '#D4DCC7',
              '#D8DEC9'
            ],
            'fill-opacity': 0.85
          }
        },
        {
          id: 'park-cemetery',
          type: 'fill',
          source: 'openfreemap',
          'source-layer': 'landuse',
          minzoom: 9,
          filter: ['in', 'class', 'park', 'cemetery', 'pitch', 'stadium', 'recreation_ground'],
          paint: {
            'fill-color': [
              'match',
              ['get', 'class'],
              'cemetery', '#C5D0B8',
              '#CED7C0'
            ],
            'fill-outline-color': 'rgba(90, 108, 78, 0.25)'
          }
        },
        {
          id: 'park-layer',
          type: 'fill',
          source: 'openfreemap',
          'source-layer': 'park',
          minzoom: 9,
          paint: {
            'fill-color': '#CED7C0',
            'fill-opacity': 0.85
          }
        },
        {
          id: 'water-fill',
          type: 'fill',
          source: 'openfreemap',
          'source-layer': 'water',
          paint: {
            'fill-color': '#5C8090'
          }
        },
        {
          id: 'water-outline',
          type: 'line',
          source: 'openfreemap',
          'source-layer': 'water',
          minzoom: 10,
          paint: {
            'line-color': '#456473',
            'line-width': 1
          }
        },
        {
          id: 'waterway-lines',
          type: 'line',
          source: 'openfreemap',
          'source-layer': 'waterway',
          minzoom: 10,
          paint: {
            'line-color': '#5C8090',
            'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.8, 15, 3.2]
          }
        },
        {
          id: 'roads-railway',
          type: 'line',
          source: 'openfreemap',
          'source-layer': 'transportation',
          minzoom: 11,
          filter: ['==', 'class', 'rail'],
          paint: {
            'line-color': '#B6AA97',
            'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.7, 16, 1.5],
            'line-dasharray': [4, 3],
            'line-opacity': 0.7
          }
        },
        {
          id: 'roads-minor-casing',
          type: 'line',
          source: 'openfreemap',
          'source-layer': 'transportation',
          minzoom: 12.5,
          filter: ['in', 'class', 'minor', 'service', 'track', 'path', 'pedestrian'],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#D2C7B4',
            'line-width': ['interpolate', ['linear'], ['zoom'], 12.5, 1.4, 16, 6.2]
          }
        },
        {
          id: 'roads-minor',
          type: 'line',
          source: 'openfreemap',
          'source-layer': 'transportation',
          minzoom: 12.5,
          filter: ['in', 'class', 'minor', 'service', 'track', 'path', 'pedestrian'],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#F8F4EC',
            'line-width': ['interpolate', ['linear'], ['zoom'], 12.5, 0.9, 16, 4.6]
          }
        },
        {
          id: 'roads-major-casing',
          type: 'line',
          source: 'openfreemap',
          'source-layer': 'transportation',
          minzoom: 10,
          filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary', 'tertiary'],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#BFB29B',
            'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.6, 14, 5.2, 16.5, 11.5]
          }
        },
        {
          id: 'roads-major',
          type: 'line',
          source: 'openfreemap',
          'source-layer': 'transportation',
          minzoom: 10,
          filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary', 'tertiary'],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#FCF9F2',
            'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.0, 14, 3.8, 16.5, 9.2]
          }
        },
        {
          id: 'bridges-casing',
          type: 'line',
          source: 'openfreemap',
          'source-layer': 'transportation',
          minzoom: 12,
          filter: ['==', 'brunnel', 'bridge'],
          layout: { 'line-cap': 'butt', 'line-join': 'round' },
          paint: {
            'line-color': '#8E8272',
            'line-width': ['interpolate', ['linear'], ['zoom'], 12, 2.2, 16, 9.5]
          }
        },
        {
          id: 'bridges-fill',
          type: 'line',
          source: 'openfreemap',
          'source-layer': 'transportation',
          minzoom: 12,
          filter: ['==', 'brunnel', 'bridge'],
          layout: { 'line-cap': 'butt', 'line-join': 'round' },
          paint: {
            'line-color': '#F5EFE3',
            'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1.4, 16, 7.2]
          }
        },
        {
          id: 'country-borders-world',
          type: 'line',
          source: 'openfreemap',
          'source-layer': 'boundary',
          maxzoom: 10,
          filter: ['==', 'admin_level', 2],
          paint: {
            'line-color': '#9A8F7E',
            'line-width': 1,
            'line-opacity': 0.55
          }
        },
        {
          id: 'buildings-2d-mid',
          type: 'fill',
          source: 'openfreemap',
          'source-layer': 'building',
          minzoom: 11,
          maxzoom: 13.4,
          paint: {
            'fill-color': '#DFD5C2',
            'fill-outline-color': '#CBBFA9',
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0.35, 12.6, 0.85, 13.3, 0]
          }
        },
        {
          id: 'buildings-3d',
          type: 'fill-extrusion',
          source: 'openfreemap',
          'source-layer': 'building',
          minzoom: 12.2,
          paint: {
            'fill-extrusion-color': [
              'interpolate',
              ['linear'],
              ['coalesce', ['get', 'render_height'], 12],
              0, '#E7DFCD',
              16, '#DDD1BC',
              32, '#CFC0A7',
              60, '#BCA88C',
              110, '#A89174'
            ],
            'fill-extrusion-height': [
              'interpolate',
              ['linear'],
              ['zoom'],
              12.2, 0,
              13.1, ['coalesce', ['get', 'render_height'], 12]
            ],
            'fill-extrusion-base': [
              'interpolate',
              ['linear'],
              ['zoom'],
              12.2, 0,
              13.1, ['coalesce', ['get', 'render_min_height'], 0]
            ],
            'fill-extrusion-opacity': 0.94,
            'fill-extrusion-vertical-gradient': true
          }
        },
        {
          id: 'water-labels',
          type: 'symbol',
          source: 'openfreemap',
          'source-layer': 'water_name',
          minzoom: 11.5,
          layout: {
            'text-field': ['coalesce', ['get', 'name:de'], ['get', 'name']],
            'text-font': ['Noto Sans Italic'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 11.5, 10, 15, 13],
            'text-letter-spacing': 0.14
          },
          paint: {
            'text-color': '#F4EFE4',
            'text-halo-color': 'rgba(54, 83, 97, 0.85)',
            'text-halo-width': 1.4
          }
        },
        {
          id: 'road-labels',
          type: 'symbol',
          source: 'openfreemap',
          'source-layer': 'transportation_name',
          minzoom: 14.3,
          layout: {
            'symbol-placement': 'line',
            'text-field': ['coalesce', ['get', 'name:de'], ['get', 'name']],
            'text-font': ['Noto Sans Regular'],
            'text-size': 10.5,
            'text-max-angle': 30
          },
          paint: {
            'text-color': '#4F483E',
            'text-halo-color': '#F3EFE6',
            'text-halo-width': 1.6
          }
        },
        {
          id: 'district-labels',
          type: 'symbol',
          source: 'openfreemap',
          'source-layer': 'place',
          minzoom: 11.5,
          maxzoom: 14.6,
          filter: ['in', 'class', 'suburb', 'quarter', 'neighbourhood'],
          layout: {
            'text-field': ['upcase', ['coalesce', ['get', 'name:de'], ['get', 'name']]],
            'text-font': ['Noto Sans Bold'],
            'text-size': 10,
            'text-letter-spacing': 0.16
          },
          paint: {
            'text-color': 'rgba(20, 19, 17, 0.52)',
            'text-halo-color': 'rgba(239, 233, 220, 0.9)',
            'text-halo-width': 1.5
          }
        }
      ]
    };
  }

  class HamburgMapStage {
    constructor(opts) {
      this.container = opts.container;
      this.onSelectLandmark = opts.onSelectLandmark || function () {};
      this.onSelectCityFromCountry = opts.onSelectCityFromCountry || function () {};
      this.onModeChange = opts.onModeChange || function () {};
      this.onHoverCity = opts.onHoverCity || function () {};
      this.onReady = opts.onReady || function () {};
      this.getLandmarksData = opts.getLandmarksData || function () { return []; };
      this.getCitiesData = opts.getCitiesData || function () { return []; };
      this.getLang = opts.getLang || function () { return 'en'; };
      this.loc = opts.loc || function (obj, key) { return obj[key]; };

      this.lockedCityId = opts.lockedCityId || null;
      this.isHomePreview = Boolean(opts.isHomePreview);
      this.mode = this.lockedCityId ? 'city' : (opts.initialMode === 'country' ? 'country' : 'city');
      this.activeLandmarkId = null;
      this.activeCityId = this.lockedCityId || opts.initialCityId || 'stuttgart';
      this.active3DCityId = (this.lockedCityId && CITY_3D_PRESETS[this.lockedCityId])
        ? this.lockedCityId
        : (opts.initialCityId && CITY_3D_PRESETS[opts.initialCityId] ? opts.initialCityId : 'hamburg');
      this.trackFilter = opts.initialTrack || 'all'; // 'all' | 'artists' | 'writers' | 'kids'
      this.fireLayerVisible = true;
      this.hoveredStateId = null;
      this.hoveredAustria = false;
      this.hoveredCityId = null;
      this.landmarkMarkers = {};
      this.countryMarkers = {};
      this.mapReady = false;

      this.initMap();
    }

    prefersReducedMotion() {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    animDuration(ms) {
      return this.prefersReducedMotion() ? 0 : ms;
    }

    getPreset(cityId) {
      return CITY_3D_PRESETS[cityId || this.active3DCityId] || CITY_3D_PRESETS.stuttgart;
    }

    getTargetCityZoom(preset) {
      const w = this.container ? (this.container.clientWidth || 640) : 640;
      if (w < 500) return preset.mobileZoom;
      if (this.isHomePreview || w < 600) return preset.homeZoom || preset.view.zoom;
      return preset.view.zoom;
    }

    getCountryView() {
      const w = Math.max(280, (this.container && this.container.clientWidth) || 540);
      const h = Math.max(300, (this.container && this.container.clientHeight) || 490);
      const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
      const yN = mercY(55.06);
      const yS = mercY(46.37);
      const degSpanX = 17.16 - 5.87;
      const degSpanY = ((yN - yS) * 180) / Math.PI;
      const padX = w < 480 ? 12 : 14;
      const padY = 10;
      const availW = Math.max(180, w - padX * 2);
      const availH = Math.max(180, h - padY * 2);
      const zoomX = Math.log2((availW / degSpanX) / (512 / 360));
      const zoomY = Math.log2((availH / degSpanY) / (512 / 360));
      const zoom = Math.max(3.95, Math.min(5.15, Math.min(zoomX, zoomY)));
      return {
        center: [11.52, 50.90],
        zoom,
        pitch: 0,
        bearing: 0
      };
    }

    getShortLandmarkName(lm) {
      const lang = this.getLang();
      const dict = SHORT_LANDMARK_NAMES[lm.id];
      if (dict && dict[lang]) return dict[lang];
      const full = this.loc(lm, 'name') || lm.id;
      return full.split('(')[0].trim();
    }

    resolveCityForState(stateKey) {
      if (!stateKey) return null;
      const allCities = this.getCitiesData();
      const f = this.trackFilter || 'all';
      if (f !== 'all') {
        const scoped = allCities.find((c) => c.trackId === f && CITY_TO_STATE[c.id] === stateKey);
        if (scoped) return scoped.id;
      }
      const fallback = allCities.find((c) => CITY_TO_STATE[c.id] === stateKey);
      return fallback ? fallback.id : null;
    }

    initMap() {
      if (!window.maplibregl) return;
      ensureLocalProtocol();
      this.container.innerHTML = '';

      const preset = this.getPreset(this.lockedCityId || this.active3DCityId);
      const startCountry = this.mode === 'country';
      const countryView = this.getCountryView();

      this.map = new window.maplibregl.Map({
        container: this.container,
        style: buildArchivalStyle(),
        center: startCountry ? countryView.center : preset.view.center,
        zoom: startCountry ? countryView.zoom : this.getTargetCityZoom(preset),
        pitch: startCountry ? 0 : preset.view.pitch,
        bearing: startCountry ? 0 : preset.view.bearing,
        minZoom: startCountry ? 3.8 : (preset.minZoom || 12.6),
        maxZoom: startCountry ? 6.5 : 17.8,
        maxPitch: 64,
        maxBounds: startCountry ? GERMANY_BOUNDS : preset.bounds,
        cooperativeGestures: true,
        antialias: true,
        attributionControl: false
      });

      if (startCountry) {
        this.map.dragRotate.disable();
        this.map.touchPitch.disable();
      }

      // Subtle minimal zoom buttons bottom-left
      this.map.addControl(
        new window.maplibregl.NavigationControl({ showCompass: false, visualizePitch: false }),
        'bottom-left'
      );

      // Visible OpenStreetMap ODbL attribution
      this.map.addControl(
        new window.maplibregl.AttributionControl({ compact: false }),
        'bottom-right'
      );

      this.map.on('load', () => {
        this.mapReady = true;
        this.addCustomLayers();
        this.buildLandmarkHTMLPins();
        if (!this.lockedCityId) {
          this.buildCountryCityPins();
          this.updateCountryPinSelection();
        }
        this.syncMarkerVisibility();
        this.onReady();
      });

      this.map.on('zoom', () => {
        this.syncMarkerVisibility();
      });
    }

    addCustomLayers() {
      const map = this.map;
      const locked = this.lockedCityId;
      const beforeBuildings = map.getLayer('buildings-3d') ? 'buildings-3d' : undefined;

      // 1–3. MACRO GERMANY / AUSTRIA LAYERS (Home Hub only — omitted on single-city pages)
      if (!locked) {
        if (window.GERMANY_BUNDESLAENDER_GEOJSON) {
          const geo = JSON.parse(JSON.stringify(window.GERMANY_BUNDESLAENDER_GEOJSON));
          const palette = [
            '#E3DBC8', '#DDD3BE', '#E7E0CF', '#D9CEB8',
            '#E0D7C3', '#E8E2D2', '#D8CBB4', '#E2DAC6'
          ];
          this.stateFeatureIds = {};
          geo.features.forEach((f, idx) => {
            f.id = idx + 1;
            const normName = ((f.properties && f.properties.name) || '').toLowerCase();
            const isHH = normName.includes('hamburg');
            const isBW = normName.includes('baden');
            const isBLN = normName === 'berlin' || normName.includes('berlin');
            const isSN = normName === 'sachsen' || normName.includes('saxony');
            const isHE = normName.includes('hessen') || normName.includes('hesse');
            const isBY = normName.includes('bayern') || normName.includes('bavaria');
            const isTH = normName.includes('thür') || normName.includes('thuer') || normName.includes('thur');
            const isNRW = normName.includes('nordrhein') || normName.includes('westfalen') || normName.includes('westphalia');
            const isBB = normName.includes('brandenburg');
            const stateKey = isBW ? 'baden' : isHH ? 'hamburg' : isSN ? 'sachsen' : isBLN ? 'berlin' : isHE ? 'hessen' : isBY ? 'bayern' : isTH ? 'thueringen' : isNRW ? 'nrw' : isBB ? 'brandenburg' : '';
            f.properties._isHamburg = isHH;
            f.properties._isBaden = isBW;
            f.properties._isBerlin = isBLN;
            f.properties._stateKey = stateKey;
            f.properties._cityId = isBW ? 'stuttgart' : isHH ? 'hamburg' : isSN ? 'dresden' : isBLN ? 'berlin' : isHE ? 'frankfurt' : isBY ? 'munich' : isTH ? 'weimar' : isNRW ? 'dusseldorf' : isBB ? 'frankfurt-oder' : '';
            f.properties._baseColor = isBW ? '#D9C2C6' : isHH ? '#C23B1A' : isBLN ? '#C5D1D4' : palette[idx % palette.length];
            if (stateKey) this.stateFeatureIds[stateKey] = f.id;
          });

          map.addSource('bundeslaender', { type: 'geojson', data: geo });

          map.addLayer({
            id: 'bundeslaender-fill',
            type: 'fill',
            source: 'bundeslaender',
            maxzoom: 9.8,
            paint: {
              'fill-color': [
                'case',
                ['boolean', ['feature-state', 'selected'], false],
                ['case', ['get', '_isHamburg'], '#C23B1A', '#DEC7A4'],
                ['boolean', ['feature-state', 'hover'], false],
                ['case', ['get', '_isHamburg'], '#D64825', '#F6F1E4'],
                ['get', '_baseColor']
              ],
              'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7.2, 0.96, 9.5, 0]
            }
          });

          map.addLayer({
            id: 'bundeslaender-border',
            type: 'line',
            source: 'bundeslaender',
            maxzoom: 9.8,
            paint: {
              'line-color': '#141311',
              'line-width': [
                'case',
                ['boolean', ['feature-state', 'selected'], false], 2.1,
                ['boolean', ['feature-state', 'hover'], false], 1.8,
                1.05
              ],
              'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.2, 0.78, 9.5, 0]
            }
          });

          // Instant GPU hover on Bundesländer + bidirectional board sync
          map.on('mousemove', 'bundeslaender-fill', (e) => {
            if (this.mode !== 'country') return;
            if (!e.features || !e.features.length) return;
            const feat = e.features[0];
            const fid = feat.id;
            if (this.hoveredStateId !== null && this.hoveredStateId !== fid) {
              map.setFeatureState({ source: 'bundeslaender', id: this.hoveredStateId }, { hover: false });
            }
            this.hoveredStateId = fid;
            map.setFeatureState({ source: 'bundeslaender', id: fid }, { hover: true });
            const stateKey = feat.properties && feat.properties._stateKey;
            const cid = this.resolveCityForState(stateKey) || (feat.properties && feat.properties._cityId) || null;
            map.getCanvas().style.cursor = cid ? 'pointer' : '';
            if (cid !== this.hoveredCityId) {
              this.hoveredCityId = cid;
              this.onHoverCity(cid);
            }
          });

          map.on('mouseleave', 'bundeslaender-fill', () => {
            if (this.hoveredStateId !== null) {
              map.setFeatureState({ source: 'bundeslaender', id: this.hoveredStateId }, { hover: false });
              this.hoveredStateId = null;
            }
            if (this.hoveredCityId) {
              this.hoveredCityId = null;
              this.onHoverCity(null);
            }
            if (this.mode === 'country') {
              map.getCanvas().style.cursor = '';
            }
          });

          // Calm click: highlight/select city in overview atlas (respect active track filter)
          map.on('click', 'bundeslaender-fill', (e) => {
            if (this.mode !== 'country' || !e.features || !e.features.length) return;
            const stateKey = e.features[0].properties && e.features[0].properties._stateKey;
            const cid = this.resolveCityForState(stateKey) || (e.features[0].properties && e.features[0].properties._cityId);
            if (cid) {
              this.onSelectCityFromCountry(cid, false);
            }
          });
        }

        // 1B. NEIGHBORING AUSTRIA SILHOUETTE (Vienna Extension on Southeast Flank)
        map.addSource('austria-neighbor', { type: 'geojson', data: AUSTRIA_OUTLINE_GEOJSON });

        map.addLayer({
          id: 'austria-neighbor-fill',
          type: 'fill',
          source: 'austria-neighbor',
          maxzoom: 9.8,
          paint: {
            'fill-color': [
              'case',
              ['boolean', ['feature-state', 'selected'], false], '#DEC7A4',
              ['boolean', ['feature-state', 'hover'], false], '#F6F1E4',
              '#E6DFCE'
            ],
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7.2, 0.88, 9.5, 0]
          }
        });

        map.addLayer({
          id: 'austria-neighbor-border',
          type: 'line',
          source: 'austria-neighbor',
          maxzoom: 9.8,
          paint: {
            'line-color': '#141311',
            'line-width': [
              'case',
              ['boolean', ['feature-state', 'selected'], false], 1.8,
              ['boolean', ['feature-state', 'hover'], false], 1.5,
              1.0
            ],
            'line-dasharray': [4, 3],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.2, 0.65, 9.5, 0]
          }
        });

        map.on('mousemove', 'austria-neighbor-fill', () => {
          if (this.mode !== 'country') return;
          this.hoveredAustria = true;
          try { map.setFeatureState({ source: 'austria-neighbor', id: 100 }, { hover: true }); } catch {}
          map.getCanvas().style.cursor = 'pointer';
          if (this.hoveredCityId !== 'vienna') {
            this.hoveredCityId = 'vienna';
            this.onHoverCity('vienna');
          }
        });

        map.on('mouseleave', 'austria-neighbor-fill', () => {
          if (this.hoveredAustria) {
            this.hoveredAustria = false;
            try { map.setFeatureState({ source: 'austria-neighbor', id: 100 }, { hover: false }); } catch {}
          }
          if (this.hoveredCityId === 'vienna') {
            this.hoveredCityId = null;
            this.onHoverCity(null);
          }
          if (this.mode === 'country') {
            map.getCanvas().style.cursor = '';
          }
        });

        map.on('click', 'austria-neighbor-fill', () => {
          if (this.mode !== 'country') return;
          this.onSelectCityFromCountry('vienna', false);
        });

        // 2. BUNDESLÄNDER LABELS
        map.addSource('bundeslaender-labels', { type: 'geojson', data: BUNDESLAENDER_LABELS_GEOJSON });
        map.addLayer({
          id: 'bundeslaender-labels-layer',
          type: 'symbol',
          source: 'bundeslaender-labels',
          maxzoom: 8.2,
          layout: {
            'text-field': ['get', 'name'],
            'text-font': ['Noto Sans Bold'],
            'text-size': 9.2,
            'text-letter-spacing': 0.12
          },
          paint: {
            'text-color': 'rgba(20, 19, 17, 0.54)',
            'text-halo-color': 'rgba(239, 233, 220, 0.75)',
            'text-halo-width': 1.2,
            'text-opacity': ['interpolate', ['linear'], ['zoom'], 6.6, 1, 8.0, 0]
          }
        });

        // 3. SEPARATE CONCEPTUAL TRACK ROUTES
        const citiesList = this.getCitiesData();
        const artistCoords = citiesList.filter((c) => c.trackId === 'artists' && CITY_COORDS[c.id]).map((c) => CITY_COORDS[c.id]);
        const writerCoords = [
          CITY_COORDS.tuebingen,
          CITY_COORDS.stuttgart,
          CITY_COORDS.weimar,
          CITY_COORDS.jena,
          CITY_COORDS['berlin-writers'],
          CITY_COORDS['frankfurt-oder']
        ].filter(Boolean);
        const archCoords = citiesList.filter((c) => c.trackId === 'architects' && CITY_COORDS[c.id]).map((c) => CITY_COORDS[c.id]);
        const kidsCoords = citiesList.filter((c) => c.trackId === 'kids' && CITY_COORDS[c.id]).map((c) => CITY_COORDS[c.id]);

        map.addSource('country-route-architects', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: [
              ...(archCoords.length >= 2 ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: archCoords } }] : []),
              ...archCoords.map((pt) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: pt } }))
            ]
          }
        });
        map.addLayer({
          id: 'country-route-architects-line',
          type: 'line',
          source: 'country-route-architects',
          maxzoom: 9.0,
          filter: ['==', '$type', 'LineString'],
          paint: {
            'line-color': '#1D4D6B',
            'line-width': 2.3,
            'line-dasharray': [5, 3],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.0, 0.78, 8.8, 0]
          }
        });
        map.addLayer({
          id: 'country-route-architects-halo',
          type: 'circle',
          source: 'country-route-architects',
          maxzoom: 9.0,
          filter: ['==', '$type', 'Point'],
          paint: {
            'circle-radius': 20,
            'circle-color': '#1D4D6B',
            'circle-opacity': ['interpolate', ['linear'], ['zoom'], 7.0, 0.16, 8.8, 0],
            'circle-stroke-color': '#1D4D6B',
            'circle-stroke-width': 1.4,
            'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 7.0, 0.62, 8.8, 0]
          }
        });

        map.addSource('country-route-artists', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: artistCoords } }
        });
        map.addLayer({
          id: 'country-route-artists-line',
          type: 'line',
          source: 'country-route-artists',
          maxzoom: 9.0,
          paint: {
            'line-color': '#C23B1A',
            'line-width': 2.2,
            'line-dasharray': [4, 4],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.0, 0.78, 8.8, 0]
          }
        });

        map.addSource('country-route-writers', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: [
              ...(writerCoords.length >= 2 ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: writerCoords } }] : []),
              ...[CITY_COORDS.tuebingen, CITY_COORDS.stuttgart, CITY_COORDS.weimar, CITY_COORDS.jena, CITY_COORDS['berlin-writers'], CITY_COORDS['frankfurt-oder']].filter(Boolean).map((pt) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: pt } }))
            ]
          }
        });
        map.addLayer({
          id: 'country-route-writers-line',
          type: 'line',
          source: 'country-route-writers',
          maxzoom: 9.0,
          filter: ['==', '$type', 'LineString'],
          paint: {
            'line-color': '#7A2E3A',
            'line-width': 2.3,
            'line-dasharray': [3, 3],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.0, 0.78, 8.8, 0]
          }
        });
        map.addLayer({
          id: 'country-route-writers-halo',
          type: 'circle',
          source: 'country-route-writers',
          maxzoom: 9.0,
          filter: ['==', '$type', 'Point'],
          paint: {
            'circle-radius': 15,
            'circle-color': '#7A2E3A',
            'circle-opacity': ['interpolate', ['linear'], ['zoom'], 7.0, 0.16, 8.8, 0],
            'circle-stroke-color': '#7A2E3A',
            'circle-stroke-width': 1.2,
            'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 7.0, 0.55, 8.8, 0]
          }
        });

        map.addSource('country-route-kids', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: kidsCoords } }
        });
        map.addLayer({
          id: 'country-route-kids-line',
          type: 'line',
          source: 'country-route-kids',
          maxzoom: 9.0,
          paint: {
            'line-color': '#2E5A44',
            'line-width': 2.3,
            'line-dasharray': [2.5, 3],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.0, 0.78, 8.8, 0]
          }
        });

        // Exact geographic coordinate dots beneath country city chips (prevents ambiguity when chips offset)
        const geoDotFeatures = [];
        const seenGroups = new Set();
        citiesList.forEach((c) => {
          const gk = c.mapGroup || c.id;
          if (seenGroups.has(gk) || !CITY_COORDS[c.id]) return;
          seenGroups.add(gk);
          geoDotFeatures.push({
            type: 'Feature',
            properties: {
              groupKey: gk,
              color: (TRACK_META[c.trackId] && TRACK_META[c.trackId].col) || '#C23B1A'
            },
            geometry: { type: 'Point', coordinates: CITY_COORDS[c.id] }
          });
        });
        map.addSource('country-city-dots', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: geoDotFeatures }
        });
        map.addLayer({
          id: 'country-city-dots-layer',
          type: 'circle',
          source: 'country-city-dots',
          maxzoom: 9.0,
          paint: {
            'circle-radius': 4,
            'circle-color': '#141311',
            'circle-stroke-color': '#FAF6EC',
            'circle-stroke-width': 1.5,
            'circle-opacity': ['interpolate', ['linear'], ['zoom'], 7.0, 0.9, 8.8, 0]
          }
        });
      }

      // 4. HISTORICAL ZONES (scoped cleanly when lockedCityId is set)
      const wantHamburg = !locked || locked === 'hamburg';
      const wantStuttgart = !locked || locked === 'stuttgart';
      const wantBerlin = !locked || locked === 'berlin';
      const wantBerlinArchitects = !locked || locked === 'berlin-architects';
      const wantBerlinWriters = !locked || locked === 'berlin-writers';
      const wantFrankfurt = !locked || locked === 'frankfurt';
      const wantDusseldorf = !locked || locked === 'dusseldorf';
      const wantVienna = !locked || locked === 'vienna';
      const wantMunich = !locked || locked === 'munich';
      const wantTuebingen = !locked || locked === 'tuebingen';
      const wantKassel = !locked || locked === 'kassel';
      const wantBaiersbronn = !locked || locked === 'baiersbronn';
      const wantNeuhausen = !locked || locked === 'neuhausen';
      const wantDresden = !locked || locked === 'dresden';
      const wantJena = !locked || locked === 'jena';
      const wantWeimar = !locked || locked === 'weimar';
      const wantFrankfurtOder = !locked || locked === 'frankfurt-oder';

      if (wantHamburg) {
        map.addSource('great-fire-1842', { type: 'geojson', data: GREAT_FIRE_1842_GEOJSON });
        map.addLayer({
          id: 'great-fire-fill',
          type: 'fill',
          source: 'great-fire-1842',
          minzoom: 11.2,
          paint: { 'fill-color': '#C23B1A', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.16] }
        }, beforeBuildings);
        map.addLayer({
          id: 'great-fire-outline',
          type: 'line',
          source: 'great-fire-1842',
          minzoom: 11.2,
          paint: { 'line-color': '#C23B1A', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'great-fire-label',
          type: 'symbol',
          source: 'great-fire-1842',
          minzoom: 13.0,
          maxzoom: 15.8,
          layout: { 'text-field': 'BRANDGEBIET · MAI 1842', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.18 },
          paint: { 'text-color': '#9E2A0E', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantStuttgart) {
        map.addSource('stuttgart-residenz', { type: 'geojson', data: STUTTGART_RESIDENZ_GEOJSON });
        map.addLayer({
          id: 'stuttgart-zone-fill',
          type: 'fill',
          source: 'stuttgart-residenz',
          minzoom: 11.2,
          paint: { 'fill-color': '#7A2E3A', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'stuttgart-zone-outline',
          type: 'line',
          source: 'stuttgart-residenz',
          minzoom: 11.2,
          paint: { 'line-color': '#7A2E3A', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.76] }
        }, beforeBuildings);
        map.addLayer({
          id: 'stuttgart-zone-label',
          type: 'symbol',
          source: 'stuttgart-residenz',
          minzoom: 13.0,
          maxzoom: 15.8,
          layout: { 'text-field': 'RESIDENZSTADT · 1738–1848', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#6E222E', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantBerlin) {
        map.addSource('berlin-schinkel-axis', { type: 'geojson', data: BERLIN_SCHINKEL_AXIS_GEOJSON });
        map.addLayer({
          id: 'berlin-zone-fill',
          type: 'fill',
          source: 'berlin-schinkel-axis',
          minzoom: 11.2,
          paint: { 'fill-color': '#2C4A52', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'berlin-zone-outline',
          type: 'line',
          source: 'berlin-schinkel-axis',
          minzoom: 11.2,
          paint: { 'line-color': '#2C4A52', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'berlin-zone-label',
          type: 'symbol',
          source: 'berlin-schinkel-axis',
          minzoom: 13.0,
          maxzoom: 15.8,
          layout: { 'text-field': 'MUSEUMSINSEL · SCHINKEL-ACHSE', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#213B42', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantBerlinArchitects) {
        map.addSource('berlin-architects-axis', { type: 'geojson', data: BERLIN_ARCHITECTS_ZONE_GEOJSON });
        map.addLayer({
          id: 'berlin-architects-zone-fill',
          type: 'fill',
          source: 'berlin-architects-axis',
          minzoom: 11.0,
          paint: { 'fill-color': '#1D4D6B', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.0, 0, 12.4, 0.13] }
        }, beforeBuildings);
        map.addLayer({
          id: 'berlin-architects-zone-outline',
          type: 'line',
          source: 'berlin-architects-axis',
          minzoom: 11.0,
          paint: { 'line-color': '#1D4D6B', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.0, 0, 12.4, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'berlin-architects-zone-label',
          type: 'symbol',
          source: 'berlin-architects-axis',
          minzoom: 12.2,
          maxzoom: 15.8,
          layout: { 'text-field': 'TOR · LUSTGARTEN · TIERGARTEN', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#153950', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantBerlinWriters) {
        map.addSource('berlin-writers-quarter', { type: 'geojson', data: BERLIN_WRITERS_ZONE_GEOJSON });
        map.addLayer({
          id: 'berlin-writers-zone-fill',
          type: 'fill',
          source: 'berlin-writers-quarter',
          minzoom: 11.2,
          paint: { 'fill-color': '#5E2B3B', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.13] }
        }, beforeBuildings);
        map.addLayer({
          id: 'berlin-writers-zone-outline',
          type: 'line',
          source: 'berlin-writers-quarter',
          minzoom: 11.2,
          paint: { 'line-color': '#5E2B3B', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'berlin-writers-zone-label',
          type: 'symbol',
          source: 'berlin-writers-quarter',
          minzoom: 12.6,
          maxzoom: 16.2,
          layout: { 'text-field': 'SALONS · GENDARMENMARKT · UNIVERSITÄT', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#421C28', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantFrankfurt) {
        map.addSource('frankfurt-1848-zone', { type: 'geojson', data: FRANKFURT_1848_ZONE_GEOJSON });
        map.addLayer({
          id: 'frankfurt-zone-fill',
          type: 'fill',
          source: 'frankfurt-1848-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#6E2B35', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'frankfurt-zone-outline',
          type: 'line',
          source: 'frankfurt-1848-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#6E2B35', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'frankfurt-zone-label',
          type: 'symbol',
          source: 'frankfurt-1848-zone',
          minzoom: 13.0,
          maxzoom: 15.8,
          layout: { 'text-field': 'ALTSTADT · STÄDEL · 1848', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#5C212A', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantDusseldorf) {
        map.addSource('dusseldorf-academy-zone', { type: 'geojson', data: DUSSELDORF_ACADEMY_ZONE_GEOJSON });
        map.addLayer({
          id: 'dusseldorf-zone-fill',
          type: 'fill',
          source: 'dusseldorf-academy-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#3C5A4B', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'dusseldorf-zone-outline',
          type: 'line',
          source: 'dusseldorf-academy-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#3C5A4B', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'dusseldorf-zone-label',
          type: 'symbol',
          source: 'dusseldorf-academy-zone',
          minzoom: 13.0,
          maxzoom: 15.8,
          layout: { 'text-field': 'KUNSTAKADEMIE · ALTSTADT · MALKASTEN', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#2B4236', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantVienna) {
        map.addSource('vienna-biedermeier-zone', { type: 'geojson', data: VIENNA_BIEDERMEIER_ZONE_GEOJSON });
        map.addLayer({
          id: 'vienna-zone-fill',
          type: 'fill',
          source: 'vienna-biedermeier-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#6E2B35', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'vienna-zone-outline',
          type: 'line',
          source: 'vienna-biedermeier-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#6E2B35', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'vienna-zone-label',
          type: 'symbol',
          source: 'vienna-biedermeier-zone',
          minzoom: 13.0,
          maxzoom: 15.8,
          layout: { 'text-field': 'BELVEDERE · HOFBURG\nWIENER BIEDERMEIER', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#5C212A', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantMunich) {
        map.addSource('munich-athens-zone', { type: 'geojson', data: MUNICH_ATHENS_ZONE_GEOJSON });
        map.addLayer({
          id: 'munich-zone-fill',
          type: 'fill',
          source: 'munich-athens-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#9A6B26', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'munich-zone-outline',
          type: 'line',
          source: 'munich-athens-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#9A6B26', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'munich-zone-label',
          type: 'symbol',
          source: 'munich-athens-zone',
          minzoom: 13.0,
          maxzoom: 15.8,
          layout: { 'text-field': 'ATHEN AN DER ISAR\nKUNSTAREAL · RESIDENZ', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#7A521B', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantTuebingen) {
        map.addSource('tuebingen-zone', { type: 'geojson', data: TUEBINGEN_ZONE_GEOJSON });
        map.addLayer({
          id: 'tuebingen-zone-fill',
          type: 'fill',
          source: 'tuebingen-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#6B2D3E', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'tuebingen-zone-outline',
          type: 'line',
          source: 'tuebingen-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#6B2D3E', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'tuebingen-zone-label',
          type: 'symbol',
          source: 'tuebingen-zone',
          minzoom: 13.0,
          maxzoom: 16.0,
          layout: { 'text-field': 'TÜBINGEN · STIFT & NECKAR', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#4F1E2B', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantKassel) {
        map.addSource('kassel-grimm-zone', { type: 'geojson', data: KASSEL_GRIMM_ZONE_GEOJSON });
        map.addLayer({
          id: 'kassel-zone-fill',
          type: 'fill',
          source: 'kassel-grimm-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#2E5A44', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'kassel-zone-outline',
          type: 'line',
          source: 'kassel-grimm-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#2E5A44', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'kassel-zone-label',
          type: 'symbol',
          source: 'kassel-grimm-zone',
          minzoom: 13.0,
          maxzoom: 16.0,
          layout: { 'text-field': 'GRIMMWELT · KARLSAUE', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#214433', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantBaiersbronn) {
        map.addSource('baiersbronn-hauff-zone', { type: 'geojson', data: BAIERSBRONN_HAUFF_ZONE_GEOJSON });
        map.addLayer({
          id: 'baiersbronn-zone-fill',
          type: 'fill',
          source: 'baiersbronn-hauff-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#35634C', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'baiersbronn-zone-outline',
          type: 'line',
          source: 'baiersbronn-hauff-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#35634C', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'baiersbronn-zone-label',
          type: 'symbol',
          source: 'baiersbronn-hauff-zone',
          minzoom: 13.0,
          maxzoom: 16.0,
          layout: { 'text-field': 'MÄRCHENMUSEUM · MURGTAL', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#244735', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantNeuhausen) {
        map.addSource('neuhausen-hoffmann-zone', { type: 'geojson', data: NEUHAUSEN_ZONE_GEOJSON });
        map.addLayer({
          id: 'neuhausen-zone-fill',
          type: 'fill',
          source: 'neuhausen-hoffmann-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#254E42', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'neuhausen-zone-outline',
          type: 'line',
          source: 'neuhausen-hoffmann-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#254E42', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'neuhausen-zone-label',
          type: 'symbol',
          source: 'neuhausen-hoffmann-zone',
          minzoom: 13.0,
          maxzoom: 16.0,
          layout: { 'text-field': 'NUSSKNACKER · PURSCHENSTEIN', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#1B3B32', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantDresden) {
        map.addSource('dresden-romantic-zone', { type: 'geojson', data: DRESDEN_ZONE_GEOJSON });
        map.addLayer({
          id: 'dresden-zone-fill',
          type: 'fill',
          source: 'dresden-romantic-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#3B5B6D', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'dresden-zone-outline',
          type: 'line',
          source: 'dresden-romantic-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#3B5B6D', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'dresden-zone-label',
          type: 'symbol',
          source: 'dresden-romantic-zone',
          minzoom: 13.0,
          maxzoom: 16.0,
          layout: { 'text-field': 'ALBERTINUM · ELBTERRASSE', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#253D4B', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantJena) {
        map.addSource('jena-romantic-zone', { type: 'geojson', data: JENA_ZONE_GEOJSON });
        map.addLayer({
          id: 'jena-zone-fill',
          type: 'fill',
          source: 'jena-romantic-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#6B3A42', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'jena-zone-outline',
          type: 'line',
          source: 'jena-romantic-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#6B3A42', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'jena-zone-label',
          type: 'symbol',
          source: 'jena-romantic-zone',
          minzoom: 13.0,
          maxzoom: 16.5,
          layout: { 'text-field': 'LEUTRAGASSE · ATHENÄUM 1799', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#4F242D', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantWeimar) {
        map.addSource('weimar-classical-zone', { type: 'geojson', data: WEIMAR_ZONE_GEOJSON });
        map.addLayer({
          id: 'weimar-zone-fill',
          type: 'fill',
          source: 'weimar-classical-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#6B3A42', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'weimar-zone-outline',
          type: 'line',
          source: 'weimar-classical-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#6B3A42', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'weimar-zone-label',
          type: 'symbol',
          source: 'weimar-classical-zone',
          minzoom: 13.0,
          maxzoom: 16.5,
          layout: { 'text-field': 'KLASSISCHES WEIMAR · 1775–1832', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#4F242D', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      if (wantFrankfurtOder) {
        map.addSource('frankfurt-oder-kleist-zone', { type: 'geojson', data: FRANKFURT_ODER_ZONE_GEOJSON });
        map.addLayer({
          id: 'frankfurt-oder-zone-fill',
          type: 'fill',
          source: 'frankfurt-oder-kleist-zone',
          minzoom: 11.2,
          paint: { 'fill-color': '#6B3A42', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.14] }
        }, beforeBuildings);
        map.addLayer({
          id: 'frankfurt-oder-zone-outline',
          type: 'line',
          source: 'frankfurt-oder-kleist-zone',
          minzoom: 11.2,
          paint: { 'line-color': '#6B3A42', 'line-width': 2, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'frankfurt-oder-zone-label',
          type: 'symbol',
          source: 'frankfurt-oder-kleist-zone',
          minzoom: 13.0,
          maxzoom: 16.5,
          layout: { 'text-field': 'KLEIST-STADT · VIADRINA & ODER', 'text-font': ['Noto Sans Bold'], 'text-size': 9.5, 'text-letter-spacing': 0.16 },
          paint: { 'text-color': '#4F242D', 'text-halo-color': 'rgba(243, 239, 230, 0.92)', 'text-halo-width': 1.6 }
        });
      }

      // 5. EXPEDITION WALKING ROUTES (scoped cleanly to active/requested cities)
      const allCities = this.getCitiesData();
      const getLm = (cid) => {
        const c = allCities.find((x) => x.id === cid);
        return (c && c.cityMap && c.cityMap.landmarks) || [];
      };
      const hhLandmarks = wantHamburg ? getLm('hamburg') : [];
      const stLandmarks = wantStuttgart ? getLm('stuttgart') : [];
      const blnLandmarks = wantBerlin ? getLm('berlin') : [];
      const baLandmarks = wantBerlinArchitects ? getLm('berlin-architects') : [];
      const bwLandmarks = wantBerlinWriters ? getLm('berlin-writers') : [];
      const frLandmarks = wantFrankfurt ? getLm('frankfurt') : [];
      const dusLandmarks = wantDusseldorf ? getLm('dusseldorf') : [];
      const vieLandmarks = wantVienna ? getLm('vienna') : [];
      const munLandmarks = wantMunich ? getLm('munich') : [];
      const tueLandmarks = wantTuebingen ? getLm('tuebingen') : [];
      const ksLandmarks = wantKassel ? getLm('kassel') : [];
      const bbLandmarks = wantBaiersbronn ? getLm('baiersbronn') : [];
      const nhLandmarks = wantNeuhausen ? getLm('neuhausen') : [];
      const drLandmarks = wantDresden ? getLm('dresden') : [];
      const jnLandmarks = wantJena ? getLm('jena') : [];
      const wmLandmarks = wantWeimar ? getLm('weimar') : [];
      const foLandmarks = wantFrankfurtOder ? getLm('frankfurt-oder') : [];

      if (wantHamburg) {
        const hhCoreCoords = hhLandmarks.filter((l) => l.id !== 'hm-7' && Array.isArray(l.lngLat)).map((l) => l.lngLat);
        const lm6 = hhLandmarks.find((l) => l.id === 'hm-6');
        const lm7 = hhLandmarks.find((l) => l.id === 'hm-7');
        map.addSource('hamburg-route', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: [
              { type: 'Feature', properties: { kind: 'core' }, geometry: { type: 'LineString', coordinates: hhCoreCoords } },
              ...(lm6 && lm7
                ? [{ type: 'Feature', properties: { kind: 'ohlsdorf' }, geometry: { type: 'LineString', coordinates: [lm6.lngLat, [10.0014, 53.5562], [10.015, 53.582], lm7.lngLat] } }]
                : [])
            ]
          }
        });
        map.addLayer({
          id: 'hamburg-route-core',
          type: 'line',
          source: 'hamburg-route',
          minzoom: 11.2,
          filter: ['==', 'kind', 'core'],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#C23B1A', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
        map.addLayer({
          id: 'hamburg-route-ohlsdorf',
          type: 'line',
          source: 'hamburg-route',
          minzoom: 11.2,
          filter: ['==', 'kind', 'ohlsdorf'],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#C23B1A', 'line-width': 1.6, 'line-dasharray': [1.5, 3.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.52] }
        }, beforeBuildings);
      }

      if (wantStuttgart) {
        const stCoreCoords = stLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => l.lngLat);
        map.addSource('stuttgart-route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: stCoreCoords } }
        });
        map.addLayer({
          id: 'stuttgart-route-core',
          type: 'line',
          source: 'stuttgart-route',
          minzoom: 11.2,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#7A2E3A', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
      }

      if (wantBerlin) {
        const blnCoreCoords = blnLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => l.lngLat);
        map.addSource('berlin-route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: blnCoreCoords } }
        });
        map.addLayer({
          id: 'berlin-route-core',
          type: 'line',
          source: 'berlin-route',
          minzoom: 11.2,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#2C4A52', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
      }

      if (wantBerlinArchitects) {
        const baCoreCoords = baLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => l.lngLat);
        if (baCoreCoords.length >= 2) {
          map.addSource('berlin-architects-route', {
            type: 'geojson',
            data: { type: 'Feature', geometry: { type: 'LineString', coordinates: baCoreCoords } }
          });
          map.addLayer({
            id: 'berlin-architects-route-core',
            type: 'line',
            source: 'berlin-architects-route',
            minzoom: 11.0,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': '#1D4D6B', 'line-width': 2.5, 'line-dasharray': [4, 2.5], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.0, 0, 12.4, 0.84] }
          }, beforeBuildings);
        }
      }

      if (wantBerlinWriters) {
        const bwCoreCoords = bwLandmarks.filter((l) => !l.distant && Array.isArray(l.lngLat)).map((l) => l.lngLat);
        const bwDistant = bwLandmarks.filter((l) => l.distant && Array.isArray(l.lngLat)).map((l) => l.lngLat);
        const bwAnchor = bwLandmarks.find((l) => l.id === 'bw-6');
        const bwExtCoords = bwAnchor && bwDistant.length ? [bwAnchor.lngLat, ...bwDistant] : bwDistant;
        map.addSource('berlin-writers-route', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: [
              ...(bwCoreCoords.length >= 2 ? [{ type: 'Feature', properties: { kind: 'core' }, geometry: { type: 'LineString', coordinates: bwCoreCoords } }] : []),
              ...(bwExtCoords.length >= 2 ? [{ type: 'Feature', properties: { kind: 'ext' }, geometry: { type: 'LineString', coordinates: bwExtCoords } }] : [])
            ]
          }
        });
        map.addLayer({
          id: 'berlin-writers-route-core',
          type: 'line',
          source: 'berlin-writers-route',
          filter: ['==', ['get', 'kind'], 'core'],
          minzoom: 11.0,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#5E2B3B', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.0, 0, 12.4, 0.82] }
        }, beforeBuildings);
        map.addLayer({
          id: 'berlin-writers-route-ext',
          type: 'line',
          source: 'berlin-writers-route',
          filter: ['==', ['get', 'kind'], 'ext'],
          minzoom: 10.6,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#5E2B3B', 'line-width': 2, 'line-dasharray': [2, 4], 'line-opacity': 0.72 }
        }, beforeBuildings);
      }

      if (wantFrankfurt) {
        const frCoreCoords = frLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => l.lngLat);
        map.addSource('frankfurt-route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: frCoreCoords } }
        });
        map.addLayer({
          id: 'frankfurt-route-core',
          type: 'line',
          source: 'frankfurt-route',
          minzoom: 11.2,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#6E2B35', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
      }

      if (wantDusseldorf) {
        const dusCoreCoords = dusLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => l.lngLat);
        map.addSource('dusseldorf-route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: dusCoreCoords } }
        });
        map.addLayer({
          id: 'dusseldorf-route-core',
          type: 'line',
          source: 'dusseldorf-route',
          minzoom: 11.2,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#3C5A4B', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
      }

      if (wantVienna) {
        const vieCoreCoords = vieLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => l.lngLat);
        map.addSource('vienna-route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: vieCoreCoords } }
        });
        map.addLayer({
          id: 'vienna-route-core',
          type: 'line',
          source: 'vienna-route',
          minzoom: 11.2,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#6E2B35', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
      }

      if (wantMunich) {
        const munCoreCoords = munLandmarks.filter((l) => Array.isArray(l.lngLat) && !l.distant).map((l) => l.lngLat);
        map.addSource('munich-route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: munCoreCoords } }
        });
        map.addLayer({
          id: 'munich-route-core',
          type: 'line',
          source: 'munich-route',
          minzoom: 11.2,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#9A6B26', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.78] }
        }, beforeBuildings);
      }

      if (wantTuebingen) {
        const tueCoreCoords = tueLandmarks.filter((l) => !l.distant && Array.isArray(l.lngLat)).map((l) => l.lngLat);
        const tueDistant = tueLandmarks.filter((l) => l.distant && Array.isArray(l.lngLat)).map((l) => l.lngLat);
        const tueAnchor = tueLandmarks.find((l) => l.id === 'sp-1');
        const tueExtCoords = tueAnchor && tueDistant.length ? [tueAnchor.lngLat, ...tueDistant] : tueDistant;
        map.addSource('tuebingen-route', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: [
              ...(tueCoreCoords.length >= 2 ? [{ type: 'Feature', properties: { kind: 'core' }, geometry: { type: 'LineString', coordinates: tueCoreCoords } }] : []),
              ...(tueExtCoords.length >= 2 ? [{ type: 'Feature', properties: { kind: 'ext' }, geometry: { type: 'LineString', coordinates: tueExtCoords } }] : [])
            ]
          }
        });
        map.addLayer({
          id: 'tuebingen-route-core',
          type: 'line',
          source: 'tuebingen-route',
          filter: ['==', ['get', 'kind'], 'core'],
          minzoom: 11.2,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#6B2D3E', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.82] }
        }, beforeBuildings);
        map.addLayer({
          id: 'tuebingen-route-ext',
          type: 'line',
          source: 'tuebingen-route',
          filter: ['==', ['get', 'kind'], 'ext'],
          minzoom: 8.8,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#6B2D3E', 'line-width': 2, 'line-dasharray': [2, 4], 'line-opacity': 0.72 }
        }, beforeBuildings);
      }

      if (wantKassel) {
        const ksCoreCoords = ksLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => l.lngLat);
        map.addSource('kassel-route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: ksCoreCoords } }
        });
        map.addLayer({
          id: 'kassel-route-core',
          type: 'line',
          source: 'kassel-route',
          minzoom: 11.2,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#2E5A44', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.8] }
        }, beforeBuildings);
      }

      if (wantBaiersbronn) {
        const bbCoreCoords = bbLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => l.lngLat);
        map.addSource('baiersbronn-route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: bbCoreCoords } }
        });
        map.addLayer({
          id: 'baiersbronn-route-core',
          type: 'line',
          source: 'baiersbronn-route',
          minzoom: 11.2,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#35634C', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.8] }
        }, beforeBuildings);
      }

      if (wantNeuhausen) {
        const nhCoreCoords = nhLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => l.lngLat);
        map.addSource('neuhausen-route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: nhCoreCoords } }
        });
        map.addLayer({
          id: 'neuhausen-route-core',
          type: 'line',
          source: 'neuhausen-route',
          minzoom: 11.2,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#254E42', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.8] }
        }, beforeBuildings);
      }

      if (wantDresden) {
        const drCoreCoords = drLandmarks.filter((l) => !l.distant && Array.isArray(l.lngLat)).map((l) => l.lngLat);
        const drDistant = drLandmarks.filter((l) => l.distant && Array.isArray(l.lngLat)).map((l) => l.lngLat);
        const drAnchor = drLandmarks.find((l) => l.id === 'dr-4');
        const drExtCoords = drAnchor && drDistant.length ? [drAnchor.lngLat, ...drDistant] : drDistant;
        map.addSource('dresden-route', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: [
              ...(drCoreCoords.length >= 2 ? [{ type: 'Feature', properties: { kind: 'core' }, geometry: { type: 'LineString', coordinates: drCoreCoords } }] : []),
              ...(drExtCoords.length >= 2 ? [{ type: 'Feature', properties: { kind: 'ext' }, geometry: { type: 'LineString', coordinates: drExtCoords } }] : [])
            ]
          }
        });
        map.addLayer({
          id: 'dresden-route-core',
          type: 'line',
          source: 'dresden-route',
          filter: ['==', ['get', 'kind'], 'core'],
          minzoom: 10.5,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#3B5B6D', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 10.5, 0, 12.2, 0.82] }
        }, beforeBuildings);
        map.addLayer({
          id: 'dresden-route-ext',
          type: 'line',
          source: 'dresden-route',
          filter: ['==', ['get', 'kind'], 'ext'],
          minzoom: 9.2,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#3B5B6D', 'line-width': 2, 'line-dasharray': [2, 4], 'line-opacity': 0.72 }
        }, beforeBuildings);
      }

      if (wantJena) {
        const jnCoords = jnLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => l.lngLat);
        if (jnCoords.length >= 2) {
          map.addSource('jena-route', {
            type: 'geojson',
            data: { type: 'Feature', geometry: { type: 'LineString', coordinates: jnCoords } }
          });
          map.addLayer({
            id: 'jena-route-core',
            type: 'line',
            source: 'jena-route',
            minzoom: 11.2,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': '#6B3A42', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.82] }
          }, beforeBuildings);
        }
      }

      if (wantWeimar) {
        const wmCoords = wmLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => l.lngLat);
        if (wmCoords.length >= 2) {
          map.addSource('weimar-route', {
            type: 'geojson',
            data: { type: 'Feature', geometry: { type: 'LineString', coordinates: wmCoords } }
          });
          map.addLayer({
            id: 'weimar-route-core',
            type: 'line',
            source: 'weimar-route',
            minzoom: 11.2,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': '#6B3A42', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11.2, 0, 12.6, 0.82] }
          }, beforeBuildings);
        }
      }

      if (wantFrankfurtOder) {
        const foCoreCoords = foLandmarks.filter((l) => !l.distant && Array.isArray(l.lngLat)).map((l) => l.lngLat);
        const foDistant = foLandmarks.filter((l) => l.distant && Array.isArray(l.lngLat)).map((l) => l.lngLat);
        const foAnchor = foLandmarks.find((l) => l.id === 'fo-3');
        const foExtCoords = foAnchor && foDistant.length ? [foAnchor.lngLat, ...foDistant] : foDistant;
        map.addSource('frankfurt-oder-route', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: [
              ...(foCoreCoords.length >= 2 ? [{ type: 'Feature', properties: { kind: 'core' }, geometry: { type: 'LineString', coordinates: foCoreCoords } }] : []),
              ...(foExtCoords.length >= 2 ? [{ type: 'Feature', properties: { kind: 'ext' }, geometry: { type: 'LineString', coordinates: foExtCoords } }] : [])
            ]
          }
        });
        map.addLayer({
          id: 'frankfurt-oder-route-core',
          type: 'line',
          source: 'frankfurt-oder-route',
          filter: ['==', ['get', 'kind'], 'core'],
          minzoom: 10.5,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#6B3A42', 'line-width': 2.4, 'line-dasharray': [3, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 10.5, 0, 12.2, 0.82] }
        }, beforeBuildings);
        map.addLayer({
          id: 'frankfurt-oder-route-ext',
          type: 'line',
          source: 'frankfurt-oder-route',
          filter: ['==', ['get', 'kind'], 'ext'],
          minzoom: 8.4,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#6B3A42', 'line-width': 2, 'line-dasharray': [2, 4], 'line-opacity': 0.72 }
        }, beforeBuildings);
      }

      // 6. GROUND HALO ANCHORS UNDER LANDMARKS
      const allGeoLandmarks = [
        ...stLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#7A2E3A' })),
        ...hhLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#C23B1A' })),
        ...blnLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#2C4A52' })),
        ...baLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#1D4D6B' })),
        ...bwLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#5E2B3B' })),
        ...frLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#6E2B35' })),
        ...dusLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#3C5A4B' })),
        ...vieLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#6E2B35' })),
        ...munLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#9A6B26' })),
        ...tueLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#6B2D3E' })),
        ...ksLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#2E5A44' })),
        ...bbLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#35634C' })),
        ...nhLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#254E42' })),
        ...drLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#3B5B6D' })),
        ...jnLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#6B3A42' })),
        ...wmLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#6B3A42' })),
        ...foLandmarks.filter((l) => Array.isArray(l.lngLat)).map((l) => ({ ...l, _accent: '#6B3A42' }))
      ];

      map.addSource('landmark-halos', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: allGeoLandmarks.map((l) => ({
            type: 'Feature',
            properties: { id: l.id, accent: l._accent },
            geometry: { type: 'Point', coordinates: l.lngLat }
          }))
        }
      });

      map.addLayer({
        id: 'landmark-halos-circle',
        type: 'circle',
        source: 'landmark-halos',
        minzoom: 9.2,
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 9.2, 7, 12, 9, 16, 22],
          'circle-color': ['get', 'accent'],
          'circle-opacity': 0.16,
          'circle-stroke-color': ['get', 'accent'],
          'circle-stroke-width': 1.2,
          'circle-stroke-opacity': 0.55
        }
      }, beforeBuildings);
    }

    buildLandmarkHTMLPins() {
      // Remove existing markers cleanly
      Object.values(this.landmarkMarkers).forEach((m) => m.marker.remove());
      this.landmarkMarkers = {};
      if (!this.map) return;

      const landmarks = this.getLandmarksData(this.active3DCityId);
      landmarks.forEach((lm) => {
        if (!Array.isArray(lm.lngLat)) return;

        const shortName = this.getShortLandmarkName(lm);
        const root = document.createElement('div');
        root.className = 'map-marker-root';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `map-medallion ${lm.id === this.activeLandmarkId ? 'is-active' : ''}`;
        btn.setAttribute('aria-label', `${lm.num} ${shortName}`);
        btn.innerHTML = `
          <span class="map-medallion__dot">${lm.num}</span>
          <span class="map-medallion__tip">${shortName}</span>
        `;

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.focusLandmark(lm.id);
          this.onSelectLandmark(lm.id, true);
        });

        root.appendChild(btn);

        const marker = new window.maplibregl.Marker({
          element: root,
          anchor: 'center'
        })
          .setLngLat(lm.lngLat)
          .addTo(this.map);

        this.landmarkMarkers[lm.id] = { marker, root, el: btn, data: lm };
      });

      this.syncMarkerVisibility();
    }

    getShortCountryName(city, groupCities, isCompactAll) {
      const lang = this.getLang();
      if (groupCities.length > 1) {
        if (city.mapGroup === 'stuttgart') {
          return { ru: 'Штутгарт', ua: 'Штутгарт', de: 'Stuttgart', en: 'Stuttgart' }[lang] || 'Stuttgart';
        }
        if (city.mapGroup === 'berlin') {
          return { ru: 'Берлин', ua: 'Берлін', de: 'Berlin', en: 'Berlin' }[lang] || 'Berlin';
        }
      }
      if (isCompactAll) {
        if (city.id === 'frankfurt') {
          return { ru: 'Франкфурт-М.', ua: 'Франкфурт-М.', de: 'Frankfurt/M.', en: 'Frankfurt/M.' }[lang] || 'Frankfurt/M.';
        }
        if (city.id === 'frankfurt-oder') {
          return { ru: 'Франкфурт-О.', ua: 'Франкфурт-О.', de: 'Frankfurt/O.', en: 'Frankfurt/O.' }[lang] || 'Frankfurt/O.';
        }
      }
      return this.loc(city, 'name');
    }

    buildCountryCityPins() {
      Object.values(this.countryMarkers).forEach((m) => m.marker.remove());
      this.countryMarkers = {};
      if (!this.map || this.lockedCityId) return;

      const f = this.trackFilter || 'all';
      const allCities = this.getCitiesData();
      const visible = f === 'all' ? allCities : allCities.filter((c) => c.trackId === f);
      const isCompactAll = f === 'all';

      // Group visible cities by mapGroup || id so 1 city = 1 pin
      const groupsMap = new Map();
      visible.forEach((city) => {
        const gKey = city.mapGroup || city.id;
        if (!groupsMap.has(gKey)) groupsMap.set(gKey, []);
        groupsMap.get(gKey).push(city);
      });

      const dotOffsetsAll = {
        vienna: { anchor: 'bottom-right', offset: [30, -2] },
        munich: { anchor: 'top', offset: [8, 12] },
        weimar: { anchor: 'right', offset: [-10, -4] },
        jena: { anchor: 'left', offset: [10, 4] },
        dresden: { anchor: 'bottom', offset: [10, -4] },
        neuhausen: { anchor: 'top', offset: [-4, 6] },
        stuttgart: { anchor: 'bottom-left', offset: [6, -6] },
        tuebingen: { anchor: 'top-left', offset: [-6, 0] },
        baiersbronn: { anchor: 'bottom-right', offset: [6, -8] },
        kassel: { anchor: 'bottom-left', offset: [8, -6] },
        frankfurt: { anchor: 'bottom', offset: [-8, -2] },
        dusseldorf: { anchor: 'bottom', offset: [6, -14] },
        berlin: { anchor: 'bottom-right', offset: [18, -4] },
        'frankfurt-oder': { anchor: 'top-left', offset: [-16, -2] },
        hamburg: { anchor: 'bottom', offset: [0, -2] }
      };

      const dotOffsetsSingle = {
        vienna: { anchor: 'bottom-right', offset: [30, 0] },
        munich: { anchor: 'bottom', offset: [-6, 0] },
        weimar: { anchor: 'right', offset: [-6, -2] },
        jena: { anchor: 'left', offset: [6, 2] },
        stuttgart: { anchor: 'bottom', offset: [0, -8] },
        tuebingen: { anchor: 'top', offset: [0, 10] },
        'berlin-writers': { anchor: 'bottom-right', offset: [14, -2] },
        'berlin-architects': { anchor: 'bottom-right', offset: [14, -2] },
        berlin: { anchor: 'bottom-right', offset: [14, -2] },
        'frankfurt-oder': { anchor: 'top-right', offset: [28, 10] }
      };

      const dotFeatures = [];

      groupsMap.forEach((groupCities, gKey) => {
        const activeInGroup = groupCities.find((c) => c.id === this.activeCityId) || groupCities[0];
        const coords = CITY_COORDS[activeInGroup.id];
        if (!coords) return;

        dotFeatures.push({
          type: 'Feature',
          properties: { groupKey: gKey },
          geometry: { type: 'Point', coordinates: coords }
        });

        const hasMulti = groupCities.length > 1;
        const has3D = !hasMulti && Boolean(CITY_3D_PRESETS[activeInGroup.id]);
        const tMeta = TRACK_META[activeInGroup.trackId] || TRACK_META.artists;
        const trackSym = tMeta.sym;
        const trackCls = tMeta.cls;

        const root = document.createElement('div');
        root.className = 'map-marker-root';
        root.dataset.trackId = activeInGroup.trackId || 'artists';
        root.dataset.groupKey = gKey;

        const displayName = this.getShortCountryName(activeInGroup, groupCities, isCompactAll);
        const btn = document.createElement('button');
        btn.type = 'button';
        const isGroupSelected = groupCities.some((c) => c.id === this.activeCityId);
        const multiBadge = hasMulti ? `<span class="country-pin-multi">×${groupCities.length}</span>` : '';

        if (isCompactAll) {
          const dotsHtml = groupCities
            .map((gc) => gc.trackId)
            .filter((t, i, arr) => arr.indexOf(t) === i)
            .map((t) => {
              const col = (TRACK_META[t] && TRACK_META[t].col) || '#C23B1A';
              return `<i class="compact-pin-dot" style="background:${col}"></i>`;
            })
            .join('');
          btn.className = `country-city-pin country-city-pin--compact ${trackCls} ${isGroupSelected ? 'is-selected' : ''}`;
          btn.innerHTML = `
            <span class="compact-pin-dots">${dotsHtml}</span>
            <span>${displayName}</span>
            ${multiBadge}
          `;
        } else {
          btn.className = `country-city-pin ${trackCls} ${has3D ? 'is-hamburg-hero' : ''} ${isGroupSelected ? 'is-selected' : ''}`;
          btn.innerHTML = `
            <span class="map3d-pin__num">${trackSym} ${fmtIssue(activeInGroup.issueNo)}</span>
            <span>${displayName}</span>
            ${hasMulti ? multiBadge : (has3D ? '<span class="country-pin-cta">3D →</span>' : '')}
          `;
        }

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const currentActive = groupCities.find((c) => c.id === this.activeCityId) || groupCities[0];
          const can3D = Boolean(CITY_3D_PRESETS[currentActive.id]);
          const want3D = Boolean(can3D && e.target && e.target.closest && e.target.closest('.country-pin-cta'));
          this.activeCityId = currentActive.id;
          this.onSelectCityFromCountry(currentActive.id, want3D);
        });

        btn.addEventListener('mouseenter', () => {
          this.setHoveredCity(activeInGroup.id);
          this.onHoverCity(activeInGroup.id);
        });
        btn.addEventListener('mouseleave', () => {
          this.setHoveredCity(null);
          this.onHoverCity(null);
        });

        root.appendChild(btn);

        const posSpec = (isCompactAll ? dotOffsetsAll[gKey] : dotOffsetsSingle[gKey]) || { anchor: 'bottom' };
        const markerOpts = posSpec.offset ? { element: root, anchor: posSpec.anchor, offset: posSpec.offset } : { element: root, anchor: posSpec.anchor };
        const marker = new window.maplibregl.Marker(markerOpts)
          .setLngLat(coords)
          .addTo(this.map);

        this.countryMarkers[gKey] = {
          marker,
          root,
          el: btn,
          trackId: activeInGroup.trackId || 'artists',
          cityIds: groupCities.map((c) => c.id)
        };
      });

      if (this.mapReady && this.map.getSource('country-city-dots')) {
        try {
          this.map.getSource('country-city-dots').setData({
            type: 'FeatureCollection',
            features: dotFeatures
          });
        } catch {}
      }

      this.syncMarkerVisibility();
      this.applyTrackFilterToMap();
    }

    setHoveredCity(cityId) {
      this.hoveredCityId = cityId || null;
      Object.values(this.countryMarkers).forEach((entry) => {
        const hit = this.hoveredCityId && entry.cityIds.includes(this.hoveredCityId);
        entry.el.classList.toggle('is-hovered', Boolean(hit));
      });
      if (!this.map || !this.mapReady || !this.stateFeatureIds) return;
      if (this.hoveredStateId !== null) {
        try {
          this.map.setFeatureState({ source: 'bundeslaender', id: this.hoveredStateId }, { hover: false });
        } catch {}
        this.hoveredStateId = null;
      }
      if (this.hoveredAustria) {
        this.hoveredAustria = false;
        try {
          this.map.setFeatureState({ source: 'austria-neighbor', id: 100 }, { hover: false });
        } catch {}
      }
      if (!cityId) return;
      const stateKey = CITY_TO_STATE[cityId];
      if (stateKey === 'austria') {
        this.hoveredAustria = true;
        try {
          this.map.setFeatureState({ source: 'austria-neighbor', id: 100 }, { hover: true });
        } catch {}
      } else if (stateKey && this.stateFeatureIds[stateKey]) {
        this.hoveredStateId = this.stateFeatureIds[stateKey];
        try {
          this.map.setFeatureState({ source: 'bundeslaender', id: this.hoveredStateId }, { hover: true });
        } catch {}
      }
    }

    setTrackFilter(trackId) {
      this.trackFilter = trackId || 'all';
      this.buildCountryCityPins();
      this.updateCountryPinSelection();
      if (this.map && this.mapReady && this.mode === 'country' && !this.lockedCityId) {
        const countryView = this.getCountryView();
        this.map.easeTo({
          center: countryView.center,
          zoom: countryView.zoom,
          duration: this.animDuration(480),
          essential: true
        });
      }
    }

    applyTrackFilterToMap() {
      const f = this.trackFilter || 'all';
      if (this.map && this.mapReady) {
        const showArtists = f === 'all' || f === 'artists';
        const showWriters = f === 'all' || f === 'writers';
        const showArchitects = f === 'all' || f === 'architects';
        const showKids = f === 'all' || f === 'kids';
        if (this.map.getLayer('country-route-artists-line')) {
          this.map.setLayoutProperty('country-route-artists-line', 'visibility', showArtists ? 'visible' : 'none');
        }
        ['country-route-writers-line', 'country-route-writers-halo'].forEach((lid) => {
          if (this.map.getLayer(lid)) {
            this.map.setLayoutProperty(lid, 'visibility', showWriters ? 'visible' : 'none');
          }
        });
        ['country-route-architects-line', 'country-route-architects-halo'].forEach((lid) => {
          if (this.map.getLayer(lid)) {
            this.map.setLayoutProperty(lid, 'visibility', showArchitects ? 'visible' : 'none');
          }
        });
        if (this.map.getLayer('country-route-kids-line')) {
          this.map.setLayoutProperty('country-route-kids-line', 'visibility', showKids ? 'visible' : 'none');
        }
      }
    }

    // Compatibility alias used by app.js when switching language
    renderLockedCountryMap() {
      this.buildCountryCityPins();
    }

    updateCountryPinSelection() {
      Object.values(this.countryMarkers).forEach((entry) => {
        const isSel = entry.cityIds.includes(this.activeCityId);
        entry.el.classList.toggle('is-selected', isSel);
      });

      if (this.map && this.mapReady && this.stateFeatureIds && !this.lockedCityId) {
        if (this.selectedStateId !== undefined && this.selectedStateId !== null) {
          try {
            this.map.setFeatureState({ source: 'bundeslaender', id: this.selectedStateId }, { selected: false });
          } catch {}
        }
        const stateKey = CITY_TO_STATE[this.activeCityId];
        const nextFid = stateKey ? this.stateFeatureIds[stateKey] : null;
        this.selectedStateId = nextFid || null;
        if (nextFid) {
          try {
            this.map.setFeatureState({ source: 'bundeslaender', id: nextFid }, { selected: true });
          } catch {}
        }
        try {
          this.map.setFeatureState({ source: 'austria-neighbor', id: 100 }, { selected: this.activeCityId === 'vienna' });
        } catch {}
      }
    }

    focusCountryCity(cityId) {
      if (!this.map || this.lockedCityId) return;
      this.activeCityId = cityId;
      this.updateCountryPinSelection();

      const countryView = this.getCountryView();
      const coords = CITY_COORDS[cityId] || countryView.center;
      const targetCenter = [
        countryView.center[0] * 0.85 + coords[0] * 0.15,
        countryView.center[1] * 0.85 + coords[1] * 0.15
      ];
      const targetZoom = countryView.zoom;

      if (this.mode !== 'country') {
        this.mode = 'country';
        this.setActiveLandmarkPin(null);
        this.onModeChange('country');
        this.map.setMaxBounds(null);
        this.map.setMinZoom(3.8);
        this.map.setMaxZoom(6.5);
        this.map.dragRotate.disable();
        this.map.touchPitch.disable();

        this.map.flyTo({
          center: targetCenter,
          zoom: targetZoom,
          pitch: 0,
          bearing: 0,
          padding: { top: 0, bottom: 0, left: 0, right: 0 },
          duration: this.animDuration(900),
          curve: 1.28,
          essential: true
        });

        this.map.once('moveend', () => {
          if (this.mode === 'country') {
            this.map.setMaxBounds(GERMANY_BOUNDS);
          }
        });
      } else {
        this.map.setMaxZoom(6.5);
        this.map.easeTo({
          center: targetCenter,
          zoom: targetZoom,
          duration: this.animDuration(480),
          essential: true
        });
      }
    }

    syncMarkerVisibility() {
      if (!this.map) return;
      const showCityPins = this.lockedCityId ? true : this.mode === 'city';
      const showCountryPins = !this.lockedCityId && this.mode === 'country';

      Object.values(this.landmarkMarkers).forEach(({ root }) => {
        root.style.display = showCityPins ? '' : 'none';
      });
      Object.values(this.countryMarkers).forEach(({ root }) => {
        root.style.display = showCountryPins ? '' : 'none';
      });
    }

    setActiveLandmarkPin(landmarkId) {
      this.activeLandmarkId = landmarkId;
      Object.keys(this.landmarkMarkers).forEach((id) => {
        this.landmarkMarkers[id].el.classList.toggle('is-active', id === landmarkId);
      });
    }

    resetOverlayPadding() {
      if (!this.map || this.mode !== 'city') return;
      this.map.easeTo({
        padding: { top: 0, bottom: 0, left: 0, right: 0 },
        duration: this.animDuration(350),
        essential: true
      });
    }

    toggleFireLayer() {
      if (!this.map || !this.mapReady) return this.fireLayerVisible;
      this.fireLayerVisible = !this.fireLayerVisible;
      const vis = this.fireLayerVisible ? 'visible' : 'none';
      const layers = [
        'great-fire-fill', 'great-fire-outline', 'great-fire-label',
        'stuttgart-zone-fill', 'stuttgart-zone-outline', 'stuttgart-zone-label',
        'tuebingen-zone-fill', 'tuebingen-zone-outline', 'tuebingen-zone-label',
        'berlin-zone-fill', 'berlin-zone-outline', 'berlin-zone-label',
        'berlin-architects-zone-fill', 'berlin-architects-zone-outline', 'berlin-architects-zone-label',
        'berlin-writers-zone-fill', 'berlin-writers-zone-outline', 'berlin-writers-zone-label',
        'frankfurt-zone-fill', 'frankfurt-zone-outline', 'frankfurt-zone-label',
        'dusseldorf-zone-fill', 'dusseldorf-zone-outline', 'dusseldorf-zone-label',
        'vienna-zone-fill', 'vienna-zone-outline', 'vienna-zone-label',
        'munich-zone-fill', 'munich-zone-outline', 'munich-zone-label',
        'kassel-zone-fill', 'kassel-zone-outline', 'kassel-zone-label',
        'baiersbronn-zone-fill', 'baiersbronn-zone-outline', 'baiersbronn-zone-label',
        'neuhausen-zone-fill', 'neuhausen-zone-outline', 'neuhausen-zone-label',
        'dresden-zone-fill', 'dresden-zone-outline', 'dresden-zone-label',
        'jena-zone-fill', 'jena-zone-outline', 'jena-zone-label',
        'weimar-zone-fill', 'weimar-zone-outline', 'weimar-zone-label',
        'frankfurt-oder-zone-fill', 'frankfurt-oder-zone-outline', 'frankfurt-oder-zone-label'
      ];
      layers.forEach((layerId) => {
        if (this.map.getLayer(layerId)) {
          this.map.setLayoutProperty(layerId, 'visibility', vis);
        }
      });
      return this.fireLayerVisible;
    }

    /* ========================================================================
       CAMERA FLIGHT CONTROLS (Seamless 60fps WebGL flyTo + Tight Bounds)
       ======================================================================== */
    whooshToCity(cityId) {
      if (!this.map) return;
      const targetId = this.lockedCityId || (cityId && CITY_3D_PRESETS[cityId] ? cityId : (this.active3DCityId || 'stuttgart'));
      const preset = this.getPreset(targetId);
      const changedCity = this.active3DCityId !== targetId;
      const wasCountry = this.mode === 'country';

      this.mode = 'city';
      this.activeCityId = targetId;
      this.active3DCityId = targetId;
      this.onModeChange('city', targetId);

      if (changedCity) {
        this.activeLandmarkId = null;
        this.buildLandmarkHTMLPins();
      }
      this.updateCountryPinSelection();

      const targetZoom = this.getTargetCityZoom(preset);

      const cityMinZoom = preset.minZoom || 12.6;
      this.map.dragRotate.enable();
      this.map.touchPitch.enable();
      this.map.setMaxBounds(null);
      this.map.setMinZoom(this.lockedCityId ? cityMinZoom : 4.5);
      this.map.setMaxZoom(17.8);

      this.map.flyTo({
        center: preset.view.center,
        zoom: targetZoom,
        pitch: preset.view.pitch,
        bearing: preset.view.bearing,
        padding: { top: 0, bottom: 0, left: 0, right: 0 },
        duration: this.animDuration(wasCountry || changedCity ? 1150 : 700),
        curve: 1.32,
        essential: true
      });

      this.map.once('moveend', () => {
        if (this.mode === 'city' && this.active3DCityId === targetId) {
          this.map.setMinZoom(cityMinZoom);
          this.map.setMaxBounds(preset.bounds);
        }
      });
    }

    whooshToCountry() {
      if (!this.map || this.lockedCityId) return;
      this.mode = 'country';
      this.setActiveLandmarkPin(null);
      this.onModeChange('country');

      const countryView = this.getCountryView();
      this.map.setMaxBounds(null);
      this.map.setMinZoom(3.8);
      this.map.setMaxZoom(6.5);
      this.map.dragRotate.disable();
      this.map.touchPitch.disable();

      this.map.flyTo({
        center: countryView.center,
        zoom: countryView.zoom,
        pitch: countryView.pitch,
        bearing: countryView.bearing,
        padding: { top: 0, bottom: 0, left: 0, right: 0 },
        duration: this.animDuration(950),
        curve: 1.3,
        essential: true
      });

      this.map.once('moveend', () => {
        if (this.mode === 'country') {
          this.map.setMaxBounds(GERMANY_BOUNDS);
        }
      });
    }

    rotateAngleStep() {
      if (!this.map || this.mode !== 'city') return;
      const nextBearing = this.map.getBearing() + 45;
      this.map.easeTo({
        bearing: nextBearing,
        duration: this.animDuration(560),
        essential: true
      });
    }

    focusLandmark(landmarkId) {
      if (!this.map) return;
      const landmarks = this.getLandmarksData(this.active3DCityId);
      const lm = landmarks.find((l) => l.id === landmarkId);
      if (!lm || !Array.isArray(lm.lngLat)) return;

      const targetCityId = this.active3DCityId || 'stuttgart';
      const preset = this.getPreset(targetIdOr(targetCityId));
      function targetIdOr(v) { return v; }
      const wasCountry = this.mode === 'country';
      this.mode = 'city';
      this.setActiveLandmarkPin(landmarkId);
      this.onModeChange('city', targetCityId);

      const cityMinZoom = preset.minZoom || 12.6;
      this.map.dragRotate.enable();
      this.map.touchPitch.enable();
      this.map.setMaxBounds(null);
      this.map.setMinZoom(this.lockedCityId ? cityMinZoom : 4.5);
      this.map.setMaxZoom(17.8);

      const targetZoom = lm.id === 'hm-7' ? 14.5 : (lm.zoom ? Math.min(lm.zoom, 15.8) : 15.5);
      const targetPitch = lm.pitch ? Math.min(lm.pitch, 56) : 52;
      const targetBearing = typeof lm.bearing === 'number' ? lm.bearing : -14;

      this.map.flyTo({
        center: lm.lngLat,
        zoom: targetZoom,
        pitch: targetPitch,
        bearing: targetBearing,
        padding: { top: 24, bottom: 24, left: 24, right: 24 },
        duration: this.animDuration(wasCountry ? 1150 : 780),
        curve: 1.3,
        essential: true
      });

      this.map.once('moveend', () => {
        if (this.mode === 'city' && this.active3DCityId === targetCityId) {
          this.map.setMinZoom(cityMinZoom);
          this.map.setMaxBounds(preset.bounds);
        }
      });
    }
  }

  window.HamburgDioramaStage = HamburgMapStage;
  window.HAMBURG_SHORT_LANDMARK_NAMES = SHORT_LANDMARK_NAMES;
})();
