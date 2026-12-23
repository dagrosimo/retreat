/**
 * APP CONTROLLER · V3 (Smart Hybrid Map + Editorial Trial Lectures + Fahrkarte)
 * -----------------------------------------------------------------------------
 * Powers both:
 *   - Home pages (data-page="home"): Lazy sticky 2-Track Germany & Austria Atlas,
 *     opt-in 3D City Preview, Departure Board hover sync, validated Fahrkarte
 *   - City pages (data-page="city"): Trial Lecture (Time-Loop / Spotlight / Veil),
 *     Compact 56/44 Split 3D Map & Stop Inspector, Dossier, Fahrkarte
 */
(function () {
  'use strict';

  const DATA = window.EXPEDITIONS_DATA;
  if (!DATA) return;

  const BODY = document.body;
  const PAGE_TYPE = BODY.dataset.page || 'home'; // 'home' | 'city'
  const ROOT = BODY.dataset.root || '';
  const PAGE_LANG = BODY.dataset.lang || 'en';
  const URL_LANG = BODY.dataset.urlLang || (PAGE_LANG === 'ua' ? 'uk' : PAGE_LANG);
  const INITIAL_CITY = BODY.dataset.city || DATA.cities[0].id;

  const state = {
    lang: PAGE_LANG,
    activeCityId: INITIAL_CITY,
    active3DCityId: DATA.cities.some((c) => c.id === INITIAL_CITY && c.has3DMap) ? INITIAL_CITY : 'hamburg',
    activeTrack: BODY.dataset.track || 'all', // 'all' | 'artists' | 'writers' | 'architects' | 'kids'
    routesExpanded: false,
    allCalScope: 'dated', // 'dated' | 'undated' when activeTrack === 'all'
    mapView: PAGE_TYPE === 'home' ? 'country' : 'city',
    activeLandmarkId: null,
    dossierTab: 'story',
    archiveFilter: 'all',
    // Stuttgart-Tübingen Idealism Trio
    stuttgartPhilThinkerId: 'hoelderlin',
    // Hamburg 1840 <-> 1843 Spotlight
    compareAutoPlay: false,
    compareTimer: null,
    compareInView: false,
    activePlate: 'plate1843a',
    activePersonId: 'p1',
    mobileCompareYear: '1840',
    // Stuttgart 1738 -> 1855 Time-Loop
    activeTimeNodeId: 'n1',
    timeLoopAuto: false,
    timeLoopTimer: null,
    // Berlin 1831 <-> 1900 Veil Curtain
    berlinVeilLayer: 'l1',
    berlinVeilPos: 52,
    // Frankfurt 1848 Totentanz & Rival Worlds
    frankfurtPlateId: 'tp1',
    frankfurtAutoPlay: false,
    frankfurtTimer: null,
    frankfurtDiptychId: 'poles',
    // Düsseldorf 4 Reality Shifts
    dusseldorfShiftId: 's1',
    // Vienna 4 Biedermeier Shifts
    viennaShiftId: 'v1',
    // Munich 4 Reality Shifts
    munichShiftId: 'm1',
    // Dresden 4 Optical Shifts (Museum -> Nature)
    dresdenShiftId: 'd1',
    // Jena 4 Phases of the Early Romantic Circle (1796-1803)
    jenaShiftId: 'j1',
    // Weimar 4 Classical Phases (1775-1832)
    weimarShiftId: 'w1',
    // Frankfurt (Oder) 4 Kleist Phases (1799-1811)
    frankfurtOderShiftId: 'fo1',
    // Berlin Architects 4 Sacred Axis Phases (1788-1873)
    berlinArchitectsShiftId: 'ba1',
    // Berlin Writers 4 Pivotal Shifts (1797-1848)
    berlinWritersShiftId: 'bw1',
    // City Hero mobile reel
    reelIndex: 0,
    reelTimer: null,
    // Lightbox & Lazy Map
    lightboxList: [],
    lightboxIndex: 0,
    mapLoaded: false,
    mapLoadingPromise: null,
    dioramaStage: null
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function asset(p) {
    if (!p) return '';
    if (/^(https?:|data:|\/)/i.test(p)) return p;
    return ROOT + p;
  }

  function fmtIssue(issueNo) {
    const s = String(issueNo || '').trim();
    return /^\d+$/.test(s) ? `№${s}` : s;
  }

  function fmtIssueSpaced(issueNo) {
    const s = String(issueNo || '').trim();
    return /^\d+$/.test(s) ? `№ ${s}` : s;
  }

  function cityPageUrl(cityId) {
    return `${ROOT}${URL_LANG}/${cityId}/`;
  }

  function loc(obj, baseKey) {
    if (!obj) return '';
    const map = { ru: 'Ru', ua: 'Ua', de: 'De', en: 'En' };
    const suffix = map[state.lang] || 'En';
    return obj[baseKey + suffix] ?? obj[baseKey + 'En'] ?? obj[baseKey + 'Ru'] ?? obj[baseKey] ?? '';
  }

  function hexToRgba(hex, alpha) {
    const clean = (hex || '#141311').replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function setAccentColor(hex) {
    document.documentElement.style.setProperty('--city-accent', hex);
    document.documentElement.style.setProperty('--city-accent-soft', hexToRgba(hex, 0.1));
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function getActiveCity() {
    return DATA.cities.find((c) => c.id === state.activeCityId) || DATA.cities[0];
  }

  function getActive3DCity(cityId) {
    const cid = cityId || state.active3DCityId;
    const found = DATA.cities.find((c) => c.id === cid && c.has3DMap);
    return found || DATA.cities.find((c) => c.has3DMap) || DATA.cities[0];
  }

  function getTrack(trackId) {
    return (DATA.tracks || []).find((t) => t.id === trackId) || DATA.tracks[0];
  }

  function getVisibleCities() {
    if (state.activeTrack === 'all') return DATA.cities;
    return DATA.cities.filter((c) => c.trackId === state.activeTrack);
  }

  function getCalendarCities() {
    if (state.activeTrack !== 'all') return getVisibleCities();
    if (state.allCalScope === 'undated') {
      return DATA.cities.filter((c) => c.hasFixedDates === false);
    }
    return DATA.cities.filter((c) => c.hasFixedDates !== false);
  }

  function getAllArtifacts() {
    const out = [];
    DATA.cities.forEach((c) => {
      if (Array.isArray(c.artifacts)) out.push(...c.artifacts);
    });
    return out;
  }

  function getCityShortMonth(cityId) {
    const city = DATA.cities.find((c) => c.id === cityId);
    const cm = city && loc(city, 'calMonth');
    if (cm) return cm;
    const months = {
      stuttgart: { en: 'Jan', de: 'Jan', ru: 'Янв', ua: 'Січ' },
      hamburg: { en: 'Feb', de: 'Feb', ru: 'Фев', ua: 'Лют' },
      dresden: { en: 'Mar', de: 'Mär', ru: 'Мар', ua: 'Бер' },
      berlin: { en: 'Apr', de: 'Apr', ru: 'Апр', ua: 'Кві' },
      frankfurt: { en: 'May', de: 'Mai', ru: 'Май', ua: 'Тра' },
      munich: { en: 'Jun', de: 'Jun', ru: 'Июн', ua: 'Чер' },
      vienna: { en: 'Waitlist', de: 'Warteliste', ru: 'Ожидание', ua: 'Очікування' },
      dusseldorf: { en: 'Aug', de: 'Aug', ru: 'Авг', ua: 'Сер' }
    };
    return (months[cityId] && months[cityId][state.lang]) || '';
  }

  function formatDaysCount(days) {
    const n = Number(days) || 4;
    if (state.lang === 'ru') return n === 1 ? '1 день' : n >= 2 && n <= 4 ? `${n} дня` : `${n} дней`;
    if (state.lang === 'ua') return n === 1 ? '1 день' : n >= 2 && n <= 4 ? `${n} дні` : `${n} днів`;
    if (state.lang === 'de') return n === 1 ? '1 Tag' : `${n} Tage`;
    return n === 1 ? '1 day' : `${n} days`;
  }

  function formatInspectorShortDate(city) {
    const facts = DATA.i18n[state.lang].hub.inspectorFacts || {};
    if (city.status === 'waitlist') return facts.waitDates || '';
    return loc(city, 'dates')
      .split('(')[0]
      .replace(/,?\s*2027\b/g, '')
      .replace(/,\s*$/, '')
      .trim();
  }

  /* ------------------------------------------------------------------------
     Traffic Source / Referrer / UTM Capture (in-memory only, zero storage)
     ------------------------------------------------------------------------ */
  let inMemoryTrafficSource = 'direct';

  function captureTrafficSource() {
    try {
      const params = new URLSearchParams(window.location.search);
      const utmSrc = params.get('utm_source');
      const utmMed = params.get('utm_medium');
      const utmCamp = params.get('utm_campaign');
      if (utmSrc) {
        inMemoryTrafficSource = [utmSrc, utmMed, utmCamp].filter(Boolean).join(' / ');
        return;
      }
      if (document.referrer) {
        try {
          const refHost = new URL(document.referrer).hostname.replace(/^www\./, '');
          if (refHost && refHost !== window.location.hostname) {
            inMemoryTrafficSource = refHost;
            return;
          }
        } catch {
          inMemoryTrafficSource = document.referrer.slice(0, 60);
          return;
        }
      }
    } catch {}
  }

  function getTrafficSource() {
    return inMemoryTrafficSource || 'direct';
  }

  /* ------------------------------------------------------------------------
     Lazy MapLibre Loader + Option 1 Smart Hybrid / City Split Controller
     ------------------------------------------------------------------------ */
  function loadStylesheetOnce(href) {
    if (document.querySelector('link[data-lazy-maplibre]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.setAttribute('data-lazy-maplibre', '1');
    document.head.appendChild(link);
  }

  function loadScriptSequential(urls) {
    return urls.reduce(
      (chain, url) =>
        chain.then(
          () =>
            new Promise((resolve, reject) => {
              const s = document.createElement('script');
              s.src = url;
              s.async = false;
              s.onload = () => resolve();
              s.onerror = () => reject(new Error(`Failed to load ${url}`));
              document.head.appendChild(s);
            })
        ),
      Promise.resolve()
    );
  }

  function ensureMapEngineLoaded() {
    if (state.mapLoaded && state.dioramaStage) {
      return Promise.resolve();
    }
    const canvas = document.getElementById('maplibre-canvas');
    if (!canvas) return Promise.resolve();

    if (window.HamburgDioramaStage && window.maplibregl) {
      init3DMap();
      return Promise.resolve();
    }

    if (state.mapLoadingPromise) {
      return state.mapLoadingPromise;
    }

    const frame = document.getElementById('map-frame');
    const ver = (frame && frame.dataset && frame.dataset.assetVer) || (DATA.siteConfig && DATA.siteConfig.assetVersion) || '18';

    loadStylesheetOnce(`${ROOT}vendor/maplibre-gl.css`);

    const scripts = [`${ROOT}vendor/maplibre-gl.js`];
    if (PAGE_TYPE === 'home') {
      scripts.push(`${ROOT}vendor/bundeslaender.js`);
    }
    scripts.push(`${ROOT}vendor/map-tiles/manifest.js?v=${ver}`);
    scripts.push(`${ROOT}vendor/hamburg_map_3d.js?v=${ver}`);

    state.mapLoadingPromise = loadScriptSequential(scripts)
      .then(() => {
        init3DMap();
      })
      .catch((err) => {
        state.mapLoadingPromise = null;
        throw err;
      });

    return state.mapLoadingPromise;
  }

  function initLazyMapObserver() {
    const target = document.getElementById(PAGE_TYPE === 'home' ? 'hub' : 'city-map');
    const canvas = document.getElementById('maplibre-canvas');
    if (!target || !canvas) return;

    if (!('IntersectionObserver' in window)) {
      ensureMapEngineLoaded();
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          obs.disconnect();
          ensureMapEngineLoaded();
        }
      },
      { rootMargin: '60px 0px' }
    );
    obs.observe(target);
  }

  function updateMap3DButtonsText() {
    const city3d = getActive3DCity();
    const cid = city3d ? city3d.id : 'stuttgart';
    const hub = DATA.i18n[state.lang].hub;

    const toggleBtn = document.getElementById('btn-home-3d-toggle');
    if (toggleBtn && PAGE_TYPE === 'home') {
      const activeCity = getActiveCity();
      if (state.mapView === 'city') {
        toggleBtn.hidden = false;
        toggleBtn.textContent = hub.backToMapShort || hub.backToCountry;
        toggleBtn.classList.remove('is-accent');
        toggleBtn.setAttribute('data-home-3d-action', 'country');
      } else if (activeCity && activeCity.has3DMap) {
        toggleBtn.hidden = false;
        toggleBtn.textContent = `${loc(activeCity, 'name')} · ${hub.open3DShort || '3D'} →`;
        toggleBtn.classList.add('is-accent');
        toggleBtn.setAttribute('data-home-3d-action', 'city');
      } else {
        toggleBtn.hidden = true;
      }
    }

    const orbitBtn = document.getElementById('btn-orbit-3d');
    if (orbitBtn) {
      orbitBtn.textContent = { ru: '↻ Ракурс', ua: '↻ Ракурс', de: '↻ Winkel', en: '↻ Orbit' }[state.lang];
    }

    const zoneLabels =
      cid === 'stuttgart'
        ? { ru: 'Резиденция 1738', ua: 'Резиденція 1738', de: 'Residenz 1738', en: 'Altstadt 1738' }
        : cid === 'tuebingen'
        ? { ru: 'Штифт и Неккар', ua: 'Штифт і Неккар', de: 'Stift & Neckar', en: 'Stift & Neckar' }
        : cid === 'kassel'
        ? { ru: 'Квартал Гримм', ua: 'Квартал Грімм', de: 'Grimm-Quartier', en: 'Grimm Quarter' }
        : cid === 'baiersbronn'
        ? { ru: 'Тропа Мургталь', ua: 'Стежка Мургталь', de: 'Murgtal-Pfad', en: 'Murg Valley Path' }
        : cid === 'neuhausen'
        ? { ru: 'Замок и музей', ua: 'Замок і музей', de: 'Schloss & Museum', en: 'Castle & Museum' }
        : cid === 'berlin'
        ? { ru: 'Ось Шинкеля', ua: 'Вісь Шинкеля', de: 'Schinkel-Achse', en: 'Schinkel Axis' }
        : cid === 'berlin-architects'
        ? { ru: 'Сакральная ось', ua: 'Сакральна вісь', de: 'Sakrale Achse', en: 'Sacred Axis' }
        : cid === 'berlin-writers'
        ? { ru: 'Салоны · 1848', ua: 'Салони · 1848', de: 'Salons · 1848', en: 'Salons · 1848' }
        : cid === 'frankfurt'
        ? { ru: 'Ось 1848 · Штедель', ua: 'Вісь 1848 · Штедель', de: 'Altstadt & Städel 1848', en: '1848 & Städel Axis' }
        : cid === 'dusseldorf'
        ? { ru: 'Академия и Альтштадт', ua: 'Академія й Альтштадт', de: 'Akademie & Altstadt', en: 'Academy & Altstadt' }
        : cid === 'vienna'
        ? { ru: 'Бельведер и Хофбург', ua: 'Бельведер і Гофбург', de: 'Belvedere & Hofburg', en: 'Belvedere & Hofburg' }
        : cid === 'munich'
        ? { ru: 'Кунстареал и Резиденция', ua: 'Кунстареал і Резиденція', de: 'Kunstareal & Residenz', en: 'Kunstareal & Residence' }
        : cid === 'dresden'
        ? { ru: 'Терраса и Эльба', ua: 'Тераса і Ельба', de: 'Elbterrasse & Altstadt', en: 'Elbe & Terrace' }
        : cid === 'jena'
        ? { ru: 'Лойтрагассе · 1799', ua: 'Лойтрагассе · 1799', de: 'Leutragasse · 1799', en: 'Leutragasse · 1799' }
        : cid === 'weimar'
        ? { ru: 'Классический Веймар', ua: 'Класичний Веймар', de: 'Klassisches Weimar', en: 'Classical Weimar' }
        : cid === 'frankfurt-oder'
        ? { ru: 'Виадрина и Одер', ua: 'Віадріна й Одер', de: 'Viadrina & Oder', en: 'Viadrina & Oder' }
        : { ru: 'Пожар 1842', ua: 'Пожежа 1842', de: 'Brand 1842', en: '1842 Fire' };
    const fireBtn = document.getElementById('btn-toggle-fire');
    if (fireBtn) fireBtn.textContent = zoneLabels[state.lang];

    const la = document.getElementById('legend-active');
    const lf = document.getElementById('legend-forming');
    const larchWrap = document.getElementById('legend-architects-wrap');
    const larch = document.getElementById('legend-architects');
    const lkWrap = document.getElementById('legend-kids-wrap');
    const lk = document.getElementById('legend-kids');
    const lw = document.getElementById('legend-wait');
    if (state.mapView === 'country' && PAGE_TYPE === 'home') {
      const tA = getTrack('artists');
      const tW = getTrack('writers');
      const tArch = getTrack('architects');
      const tK = getTrack('kids');
      if (larchWrap) larchWrap.hidden = false;
      if (lkWrap) lkWrap.hidden = false;
      if (la) la.textContent = loc(tA, 'short') || loc(tA, 'name');
      if (lf) lf.textContent = loc(tW, 'short') || loc(tW, 'name');
      if (larch) larch.textContent = loc(tArch, 'short') || loc(tArch, 'name');
      if (lk) lk.textContent = loc(tK, 'short') || loc(tK, 'name');
      if (lw) lw.textContent = DATA.i18n[state.lang].hub.legend[2];
    } else {
      if (larchWrap) larchWrap.hidden = true;
      if (lkWrap) lkWrap.hidden = true;
      const legendLabels =
        cid === 'stuttgart'
          ? {
              ru: ['Точки Штутгарта (01–08)', 'Резиденция 1738–1848 и маршрут', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Штутгарта (01–08)', 'Резиденція 1738–1848 і маршрут', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Stuttgart (01–08)', 'Residenzstadt 1738–1848 & Route', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Stuttgart Stops (01–08)', 'Residenzstadt 1738–1848 & Route', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'tuebingen'
          ? {
              ru: ['Точки Тюбингена (01–06)', 'Штифт · Неккар · Леонберг · Штутгарт', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Тюбінгена (01–06)', 'Штифт · Неккар · Леонберг · Штутгарт', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Tübingen (01–06)', 'Stift · Neckar · Leonberg · Stuttgart', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Tübingen Stops (01–06)', 'Stift · Neckar · Leonberg · Stuttgart', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'kassel'
          ? {
              ru: ['Точки Касселя (01–04)', 'Квартал братьев Гримм и Карлсауэ', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Касселя (01–04)', 'Квартал братів Грімм і Карлсауе', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Kassel (01–04)', 'Grimm-Quartier & Karlsaue', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Kassel Stops (01–04)', 'Grimm Quarter & Karlsaue', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'baiersbronn'
          ? {
              ru: ['Тропа Гауфа (01–04)', 'Шварцвальд и музей сказок', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Стежка Гауфа (01–04)', 'Шварцвальд і музей казок', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Hauff-Route (01–04)', 'Schwarzwald & Märchenmuseum', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Hauff Trail (01–04)', 'Black Forest & Fairy Tale Museum', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'neuhausen'
          ? {
              ru: ['Точки Гофмана (01–04)', 'Музей Щелкунчика и замок', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Гофмана (01–04)', 'Музей Лускунчика і замок', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Hoffmann-Route (01–04)', 'Nussknackermuseum & Schloss', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Hoffmann Stops (01–04)', 'Nutcracker Museum & Castle', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'berlin'
          ? {
              ru: ['Точки Берлина (01–07)', 'Музейный остров и Ось Шинкеля', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Берліна (01–07)', 'Музейний острів і Вісь Шинкеля', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Berlin (01–07)', 'Museumsinsel & Schinkel-Achse', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Berlin Stops (01–07)', 'Museum Island & Schinkel Axis', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'berlin-architects'
          ? {
              ru: ['Точки Берлина (01–07)', 'Ворота · Люстгартен · Тиргартен', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Берліна (01–07)', 'Ворота · Люстгартен · Тіргартен', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Berlin (01–07)', 'Tor · Lustgarten · Tiergarten', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Berlin Stops (01–07)', 'Gate · Lustgarten · Tiergarten', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'berlin-writers'
          ? {
              ru: ['Точки Берлина (01–07)', 'Салоны · Университет · 1848', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Берліна (01–07)', 'Салони · Університет · 1848', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Berlin (01–07)', 'Salons · Universität · 1848', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Berlin Stops (01–07)', 'Salons · University · 1848', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'frankfurt'
          ? {
              ru: ['Точки Франкфурта-на-Майне (01–07)', 'Ось 1848: Старый город и Штедель', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Франкфурта-на-Майні (01–07)', 'Вісь 1848: Старе місто і Штедель', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Frankfurt am Main (01–07)', 'Altstadt, Rothschild-Ufer & Städel 1848', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Frankfurt am Main Stops (01–07)', 'Altstadt, Rothschild Shore & Städel 1848', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'dusseldorf'
          ? {
              ru: ['Точки Дюссельдорфа (01–06)', 'Кунстакадемия · Альтштадт · Малькастен', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Дюссельдорфа (01–06)', 'Кунстакадемія · Альтштадт · Малькастен', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Düsseldorf (01–06)', 'Kunstakademie · Altstadt · Malkasten', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Düsseldorf Stops (01–06)', 'Kunstakademie · Altstadt · Malkasten', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'vienna'
          ? {
              ru: ['Точки Вены (01–06)', 'Бельведер · Хофбург · Альбертина', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Відня (01–06)', 'Бельведер · Гофбург · Альбертіна', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Wien (01–06)', 'Belvedere · Hofburg · Albertina', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Vienna Stops (01–06)', 'Belvedere · Hofburg · Albertina', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'munich'
          ? {
              ru: ['Точки Мюнхена (01–06)', 'Кёнигсплац · Кунстареал · Резиденция', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Мюнхена (01–06)', 'Кенігсплац · Кунстареал · Резиденція', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen München (01–06)', 'Königsplatz · Kunstareal · Residenz', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Munich Stops (01–06)', 'Königsplatz · Kunstareal · Residence', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'dresden'
          ? {
              ru: ['Точки Дрездена и Эльбы (01–06)', 'Альбертинум · Бастай · Кайзеркроне', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Дрездена й Ельби (01–06)', 'Альбертинум · Бастай · Кайзеркроне', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Dresden (01–06)', 'Albertinum · Bastei · Kaiserkrone', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Dresden & Elbe Stops (01–06)', 'Albertinum · Bastei · Kaiserkrone', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'jena'
          ? {
              ru: ['Точки Йены (01–06)', 'Лойтрагассе · Университет · Фюрстенграбен', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Єни (01–06)', 'Лойтрагассе · Університет · Фюрстенграбен', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Jena (01–06)', 'Leutragasse · Universität · Fürstengraben', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Jena Stops (01–06)', 'Leutragasse · Old University · Fürstengraben', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'weimar'
          ? {
              ru: ['Точки Веймара (01–07)', 'Дворец · Библиотека · Фрауэнплан', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Веймара (01–07)', 'Палац · Бібліотека · Фрауенплан', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Weimar (01–07)', 'Stadtschloss · Bibliothek · Frauenplan', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Weimar Stops (01–07)', 'City Palace · Library · Frauenplan', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : cid === 'frankfurt-oder'
          ? {
              ru: ['Одер · Берлин · Ванзее (01–06)', 'Франкфурт-на-Одере · Ванзее', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Одер · Берлін · Ванзее (01–06)', 'Франкфурт-на-Одері · Ванзее', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Oder · Berlin · Wannsee (01–06)', 'Kleist-Stadt · Friedrichstadt · Wannsee', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Oder · Berlin · Wannsee (01–06)', 'Kleist Quarter · Berlin · Wannsee', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang]
          : {
              ru: ['Точки Гамбурга (01–07)', 'Зона пожара 1842 и маршрут', 'ПКМ / Ctrl + мышь — вращение 3D'],
              ua: ['Точки Гамбурга (01–07)', 'Зона пожежі 1842 і маршрут', 'ПКМ / Ctrl + миша — обертання 3D'],
              de: ['Stationen Hamburg (01–07)', 'Brandgebiet 1842 & Route', 'Rechtsklick / Strg — 3D drehen'],
              en: ['Hamburg Stops (01–07)', '1842 Fire Zone & Route', 'Right-drag / Ctrl — Orbit 3D']
            }[state.lang];
      if (la) la.textContent = legendLabels[0];
      if (lf) lf.textContent = legendLabels[1];
      if (lw) lw.textContent = legendLabels[2];
    }
  }

  function syncMapToolbarUI(mode, cityId) {
    state.mapView = mode;
    if (cityId && DATA.cities.some((c) => c.id === cityId && c.has3DMap)) {
      state.active3DCityId = cityId;
    }
    const isCity = mode === 'city';
    const metaLbl = document.getElementById('map-meta-label');
    if (metaLbl && PAGE_TYPE === 'home') {
      const hub = DATA.i18n[state.lang].hub;
      const city3d = getActive3DCity();
      const lmsCount = (city3d && city3d.cityMap && city3d.cityMap.landmarks && city3d.cityMap.landmarks.length) || 0;
      metaLbl.textContent = isCity && city3d
        ? `${loc(city3d, 'name').toUpperCase()} · ${hub.open3DShort || '3D'}${lmsCount ? ` (${lmsCount})` : ''}`
        : (hub.mapBarCountry || hub.mapMetaCountry);
    }

    updateMap3DButtonsText();

    if (PAGE_TYPE === 'city') {
      const fireBtn = document.getElementById('btn-toggle-fire');
      const orbitBtn = document.getElementById('btn-orbit-3d');
      if (fireBtn) fireBtn.hidden = false;
      if (orbitBtn) orbitBtn.hidden = false;
    } else {
      renderHubInspector();
    }
  }

  function setBoardCardHover(cityId) {
    document.querySelectorAll('#calendar-ribbon .cal-tile').forEach((tile) => {
      tile.classList.toggle('is-hovered', Boolean(cityId && tile.getAttribute('data-select-city') === cityId));
    });
  }

  function init3DMap() {
    if (state.mapLoaded && state.dioramaStage) return;
    const container = document.getElementById('maplibre-canvas');
    if (!container || !window.HamburgDioramaStage || !window.maplibregl) return;

    const initialMode = PAGE_TYPE === 'home' ? 'country' : 'city';
    const lockedCityId = PAGE_TYPE === 'city' ? state.activeCityId : null;
    state.mapView = initialMode;

    state.dioramaStage = new window.HamburgDioramaStage({
      container,
      initialMode,
      initialCityId: state.activeCityId,
      initialTrack: state.activeTrack,
      lockedCityId,
      isHomePreview: PAGE_TYPE === 'home',
      getLandmarksData: (cityId) => {
        const c = getActive3DCity(cityId);
        return (c && c.cityMap && c.cityMap.landmarks) || [];
      },
      getCitiesData: () => DATA.cities || [],
      getLang: () => state.lang,
      loc: (obj, key) => loc(obj, key),
      onModeChange: (mode, cityId) => {
        syncMapToolbarUI(mode, cityId);
      },
      onHoverCity: (cityId) => {
        setBoardCardHover(cityId);
      },
      onSelectLandmark: (landmarkId) => {
        const c3d = getActive3DCity();
        state.activeCityId = c3d.id;
        state.activeLandmarkId = landmarkId;
        syncMapToolbarUI('city', c3d.id);
        renderLandmarksDock();
        if (PAGE_TYPE === 'city') {
          renderLandmarkInspector(landmarkId);
        }
      },
      onSelectCityFromCountry: (cityId, want3D = false) => {
        selectCity(cityId, { syncForm: true, flyToCity: Boolean(want3D), scrollTab: true });
      },
      onReady: () => {
        if (PAGE_TYPE === 'city') {
          const lms = (getActive3DCity() && getActive3DCity().cityMap && getActive3DCity().cityMap.landmarks) || [];
          const firstId = state.activeLandmarkId || (lms[0] && lms[0].id);
          if (firstId) {
            state.activeLandmarkId = firstId;
            if (state.dioramaStage && state.dioramaStage.setActiveLandmarkPin) {
              state.dioramaStage.setActiveLandmarkPin(firstId);
            }
            renderLandmarksDock();
            renderLandmarkInspector(firstId);
          }
        }
      }
    });
    state.mapLoaded = true;
    if (PAGE_TYPE === 'home' && state.dioramaStage && state.dioramaStage.setTrackFilter) {
      state.dioramaStage.setTrackFilter(state.activeTrack);
    }
    syncMapToolbarUI(initialMode, state.active3DCityId);
    renderLandmarksDock();
  }

  function flyToGermanyMacro() {
    if (PAGE_TYPE !== 'home') return;
    state.activeLandmarkId = null;
    syncMapToolbarUI('country');
    if (state.dioramaStage) {
      state.dioramaStage.whooshToCountry();
    }
  }

  function flyToCity3D(cityId) {
    const target = getActive3DCity(cityId);
    if (!target) return Promise.resolve();
    return ensureMapEngineLoaded().then(() => {
      const lms = (target.cityMap && target.cityMap.landmarks) || [];
      const firstId = (lms[0] && lms[0].id) || null;
      state.activeCityId = target.id;
      state.active3DCityId = target.id;
      state.activeLandmarkId = firstId;
      if (state.dioramaStage) {
        state.dioramaStage.whooshToCity(target.id);
        if (firstId && state.dioramaStage.setActiveLandmarkPin) {
          state.dioramaStage.setActiveLandmarkPin(firstId);
        }
      }
      syncMapToolbarUI('city', target.id);
      renderLandmarksDock();
    });
  }

  function focusLandmark3D(landmarkId) {
    const city3d = getActive3DCity();
    const landmarks = (city3d && city3d.cityMap && city3d.cityMap.landmarks) || [];
    const lm = landmarks.find((l) => l.id === landmarkId) || landmarks[0];
    if (!lm) return Promise.resolve();

    return ensureMapEngineLoaded().then(() => {
      state.activeCityId = city3d.id;
      state.activeLandmarkId = lm.id;
      syncMapToolbarUI('city', city3d.id);
      renderLandmarksDock();
      if (state.dioramaStage) {
        state.dioramaStage.focusLandmark(lm.id);
      }
      if (PAGE_TYPE === 'city') {
        renderLandmarkInspector(lm.id);
      }
    });
  }

  function renderLandmarksDock() {
    const dock = document.getElementById('hamburg-landmarks-dock');
    if (!dock) return;
    const city3d = getActive3DCity();
    const landmarks = (city3d && city3d.cityMap && city3d.cityMap.landmarks) || [];
    const shortMap = window.HAMBURG_SHORT_LANDMARK_NAMES || {};

    dock.innerHTML = landmarks
      .map((lm) => {
        const isActive = lm.id === state.activeLandmarkId;
        const shortName =
          (shortMap[lm.id] && shortMap[lm.id][state.lang]) ||
          loc(lm, 'name').split('(')[0].trim();
        return `
        <button type="button" role="tab" aria-selected="${isActive ? 'true' : 'false'}" class="dock-chip ${isActive ? 'is-active' : ''}" data-dock-landmark="${lm.id}">
          <span>${lm.num}</span> ${shortName}
        </button>`;
      })
      .join('');
  }

  function renderLandmarkInspector(landmarkId) {
    if (PAGE_TYPE !== 'city') return;
    const city3d = getActive3DCity();
    const landmarks = (city3d && city3d.cityMap && city3d.cityMap.landmarks) || [];
    const lm = landmarks.find((l) => l.id === landmarkId) || landmarks[0];
    const bodyEl = document.getElementById('map-overlay-body');
    const dayEl = document.getElementById('ins-day');
    if (!lm || !bodyEl) return;

    const secTitles = {
      ru: ['Архитектура и история места', 'Философская практика на месте', 'Ключевые артефакты локации'],
      ua: ['Архітектура та історія місця', 'Філософська практика на місці', 'Ключові артефакти локації'],
      de: ['Architektur & Ortsgeschichte', 'Philosophische Praxis vor Ort', 'Zentrale Artefakte'],
      en: ['Architecture & Site History', 'On-Site Philosophical Practice', 'Key Site Artifacts']
    }[state.lang];

    if (dayEl) dayEl.textContent = `${lm.num} · ${loc(lm, 'day').toUpperCase()}`;
    bodyEl.innerHTML = `
      <div class="map-overlay__hero">
        <img src="${asset(lm.img)}" alt="${loc(lm, 'name')}" data-lightbox-src="${lm.img}" />
        <div>
          <h4 class="map-overlay__title">${loc(lm, 'name')}</h4>
          <span class="map-overlay__addr">${lm.address || ''}</span>
        </div>
      </div>
      <div class="map-overlay__section">
        <h5>${secTitles[0]}</h5>
        <p>${loc(lm, 'history') || loc(lm, 'concept')}</p>
      </div>
      <div class="map-overlay__section">
        <h5>${secTitles[1]}</h5>
        <p>${loc(lm, 'practice') || loc(lm, 'concept')}</p>
      </div>
      <div class="map-overlay__artifacts">
        <strong>${secTitles[2]}:</strong><br/>
        ${loc(lm, 'artifacts') || ''}
      </div>`;
  }

  function stepLandmarkInspector(delta) {
    const city3d = getActive3DCity();
    const landmarks = (city3d && city3d.cityMap && city3d.cityMap.landmarks) || [];
    if (!landmarks.length) return;
    const curIdx = landmarks.findIndex((l) => l.id === state.activeLandmarkId);
    const nextIdx = ((curIdx === -1 ? 0 : curIdx) + delta + landmarks.length) % landmarks.length;
    focusLandmark3D(landmarks[nextIdx].id);
  }

  /* ------------------------------------------------------------------------
     Home Hub: 2-Track Lens Switcher, Departure Board & Mobile Tabs
     ------------------------------------------------------------------------ */
  function centerTabInBar(btn) {
    const bar = btn && btn.parentElement;
    if (!bar || bar.scrollWidth <= bar.clientWidth + 1) return;
    const btnLeft = btn.offsetLeft;
    const btnRight = btnLeft + btn.offsetWidth;
    if (btnLeft < bar.scrollLeft) {
      bar.scrollTo({ left: Math.max(0, btnLeft - 8), behavior: 'smooth' });
    } else if (btnRight > bar.scrollLeft + bar.clientWidth) {
      bar.scrollTo({ left: btnRight - bar.clientWidth + 8, behavior: 'smooth' });
    }
  }

  let allActiveRouteCards = [];

  function initRoutesCatalogueOrder() {
    const routesSection = document.getElementById('routes');
    if (!routesSection) return;
    const featured = Array.from(routesSection.querySelectorAll('#routes-grid-active .route-card[data-city-tier="active"]'));
    const extra = Array.from(routesSection.querySelectorAll('#routes-grid-extra .route-card[data-city-tier="active"]'));
    allActiveRouteCards = [...featured, ...extra];

    const extraWrap = document.getElementById('routes-extra-wrap');
    if (extraWrap) {
      extraWrap.addEventListener('beforematch', () => {
        if (state.activeTrack === 'all' && !state.routesExpanded) {
          state.routesExpanded = true;
          syncRoutesCatalogue();
        }
      });
    }
  }

  function syncRoutesCatalogue() {
    const routesSection = document.getElementById('routes');
    if (!routesSection) return;
    if (!allActiveRouteCards.length) initRoutesCatalogueOrder();

    const v3 = DATA.i18n[state.lang].v3 || {};
    const activeGrid = document.getElementById('routes-grid-active');
    const extraGrid = document.getElementById('routes-grid-extra');
    const extraWrap = document.getElementById('routes-extra-wrap');
    const expandWrap = document.getElementById('routes-expand-wrap');
    const expandBtn = document.getElementById('btn-routes-expand');
    const activeHeadEl = document.getElementById('routes-active-heading');
    const upcomingTier = document.getElementById('routes-tier-upcoming');
    const upcomingGrid = document.getElementById('routes-grid-upcoming');
    const activeCountEl = routesSection.querySelector('[data-tier-count="active"]');
    const upcomingCountEl = routesSection.querySelector('[data-tier-count="upcoming"]');

    const upcomingCards = Array.from(routesSection.querySelectorAll('.route-card[data-city-tier="upcoming"]'));
    const hasExtraPool = allActiveRouteCards.some((c) => c.getAttribute('data-featured') === '0') || upcomingCards.length > 0;

    if (state.activeTrack === 'all' && hasExtraPool) {
      if (!state.routesExpanded) {
        let featCount = 0;
        let extraActCount = 0;
        allActiveRouteCards.forEach((card) => {
          card.hidden = false;
          if (card.getAttribute('data-featured') === '1') {
            if (activeGrid) activeGrid.appendChild(card);
            featCount += 1;
          } else {
            if (extraGrid) extraGrid.appendChild(card);
            extraActCount += 1;
          }
        });
        upcomingCards.forEach((c) => { c.hidden = false; });
        if (activeGrid) {
          activeGrid.classList.toggle('is-single', featCount === 1);
          activeGrid.classList.toggle('is-two', featCount === 2);
        }
        if (extraGrid) extraGrid.hidden = extraActCount === 0;
        if (upcomingTier) upcomingTier.hidden = upcomingCards.length === 0;
        if (upcomingCountEl) upcomingCountEl.textContent = String(upcomingCards.length);
        if (extraWrap) extraWrap.setAttribute('hidden', 'until-found');
        if (expandWrap) expandWrap.hidden = false;
        if (expandBtn) {
          const tpl = v3.routesExpandBtn || 'Show all (+{n}) ↓';
          expandBtn.textContent = tpl.replace('{n}', String(extraActCount + upcomingCards.length));
          expandBtn.setAttribute('aria-expanded', 'false');
          expandBtn.classList.remove('is-expanded');
        }
        if (activeHeadEl) activeHeadEl.textContent = v3.routesShowcaseHeading || v3.routesActiveHeading || '';
        if (activeCountEl) activeCountEl.textContent = `${featCount} / ${DATA.cities.length}`;
      } else {
        allActiveRouteCards.forEach((card) => {
          card.hidden = false;
          if (activeGrid) activeGrid.appendChild(card);
        });
        upcomingCards.forEach((c) => { c.hidden = false; });
        if (activeGrid) {
          activeGrid.classList.toggle('is-single', allActiveRouteCards.length === 1);
          activeGrid.classList.toggle('is-two', allActiveRouteCards.length === 2);
        }
        if (extraGrid) extraGrid.hidden = true;
        if (upcomingTier) upcomingTier.hidden = upcomingCards.length === 0;
        if (upcomingCountEl) upcomingCountEl.textContent = String(upcomingCards.length);
        if (extraWrap) {
          if (upcomingCards.length) extraWrap.removeAttribute('hidden');
          else extraWrap.hidden = true;
        }
        if (expandWrap) expandWrap.hidden = false;
        if (expandBtn) {
          expandBtn.textContent = v3.routesCollapseBtn || 'Collapse ↑';
          expandBtn.setAttribute('aria-expanded', 'true');
          expandBtn.classList.add('is-expanded');
        }
        if (activeHeadEl) activeHeadEl.textContent = v3.routesAllExpandedHeading || v3.routesActiveHeading || '';
        if (activeCountEl) activeCountEl.textContent = String(allActiveRouteCards.length);
      }
      return;
    }

    // Track-specific filter: show all cards for the selected series immediately
    let visActive = 0;
    allActiveRouteCards.forEach((card) => {
      if (activeGrid) activeGrid.appendChild(card);
      const matches = state.activeTrack === 'all' || card.getAttribute('data-city-track') === state.activeTrack;
      card.hidden = !matches;
      if (matches) visActive += 1;
    });
    let visUpcoming = 0;
    upcomingCards.forEach((card) => {
      const matches = state.activeTrack === 'all' || card.getAttribute('data-city-track') === state.activeTrack;
      card.hidden = !matches;
      if (matches) visUpcoming += 1;
    });

    if (activeGrid) {
      activeGrid.classList.toggle('is-single', visActive === 1);
      activeGrid.classList.toggle('is-two', visActive === 2);
    }
    if (extraGrid) extraGrid.hidden = true;
    if (upcomingTier) upcomingTier.hidden = visUpcoming === 0;
    if (upcomingGrid) {
      upcomingGrid.classList.toggle('is-two', visUpcoming === 2);
      upcomingGrid.classList.toggle('is-three', visUpcoming === 3);
    }
    if (extraWrap) {
      if (visUpcoming > 0) extraWrap.removeAttribute('hidden');
      else extraWrap.hidden = true;
    }
    if (expandWrap) expandWrap.hidden = true;
    if (activeHeadEl) activeHeadEl.textContent = v3.routesActiveHeading || '';
    if (activeCountEl) activeCountEl.textContent = String(visActive);
    if (upcomingCountEl) upcomingCountEl.textContent = String(visUpcoming);
  }

  function setTrackLens(trackId, anchorSource = null) {
    const hubEl = document.getElementById('hub');
    const hubBeforeTop = anchorSource === 'hub' && hubEl ? hubEl.getBoundingClientRect().top : null;

    state.activeTrack = trackId || 'all';
    document.querySelectorAll('[data-track-lens].track-lens-btn').forEach((btn) => {
      const isActive = btn.getAttribute('data-track-lens') === state.activeTrack;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      btn.setAttribute('tabindex', isActive ? '0' : '-1');
      if (isActive) {
        centerTabInBar(btn);
      }
    });

    const v3 = DATA.i18n[state.lang].v3 || {};
    const routesTitle = document.getElementById('routes-title');
    if (routesTitle && v3.routesTitleByTrack && v3.routesTitleByTrack[state.activeTrack]) {
      routesTitle.textContent = v3.routesTitleByTrack[state.activeTrack];
    }

    const banners = [
      {
        box: document.getElementById('routes-manifesto-banner'),
        text: document.getElementById('routes-manifesto-text'),
        note: document.getElementById('routes-future-note'),
      },
      {
        box: document.getElementById('track-manifesto-banner'),
        text: document.getElementById('track-manifesto-text'),
        note: document.getElementById('track-future-note'),
      },
    ];
    banners.forEach(({ box, text, note }) => {
      if (!box) return;
      if (state.activeTrack === 'all') {
        box.hidden = true;
      } else {
        const trk = getTrack(state.activeTrack);
        box.hidden = false;
        box.style.setProperty('--banner-accent', trk.accentColor);
        if (text) text.textContent = loc(trk, 'manifesto');
        if (note) note.textContent = loc(trk, 'futureNote');
      }
    });

    // Filter Exhibition Catalogue (#routes) with Variant A showcase/expand support
    const routesSection = document.getElementById('routes');
    syncRoutesCatalogue();

    const scopeBar = document.getElementById('all-cal-scope-bar');
    const boardThresh = document.getElementById('board-threshold');
    if (scopeBar) scopeBar.hidden = state.activeTrack !== 'all';
    if (boardThresh) boardThresh.hidden = state.activeTrack === 'all';

    if (state.dioramaStage && state.dioramaStage.setTrackFilter) {
      if (state.mapView === 'city') {
        flyToGermanyMacro();
      }
      state.dioramaStage.setTrackFilter(state.activeTrack);
    }

    const visible = getVisibleCities();
    if (visible.length && !visible.some((c) => c.id === state.activeCityId)) {
      selectCity(visible[0].id, { syncForm: true, flyToCity: false, scrollTab: false });
    } else {
      const curCity = getActiveCity();
      if (state.activeTrack === 'all' && curCity) {
        state.allCalScope = curCity.hasFixedDates === false ? 'undated' : 'dated';
      }
      renderCalendarRibbon(false);
      renderHubInspector();
    }

    // Keep viewport anchored to the section where the user clicked
    if (anchorSource === 'hub' && hubEl && hubBeforeTop !== null) {
      const delta = hubEl.getBoundingClientRect().top - hubBeforeTop;
      if (Math.abs(delta) > 1) {
        window.scrollBy(0, delta);
      }
    } else if (anchorSource === 'routes' && routesSection) {
      const header = document.getElementById('site-header');
      const headerH = header ? header.getBoundingClientRect().height : 69;
      const anchorEl = document.getElementById('routes-eyebrow') || routesSection;
      const targetY = Math.max(0, window.scrollY + anchorEl.getBoundingClientRect().top - headerH - 18);
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }

  function scrollCalendarTileIntoView(tile) {
    if (!tile) return;
    centerTabInBar(tile);
  }

  function renderCalendarRibbon(scrollIntoView = false) {
    const ribbon = document.getElementById('calendar-ribbon');
    if (!ribbon) return;

    const datedBtn = document.getElementById('cal-scope-dated');
    const undatedBtn = document.getElementById('cal-scope-undated');
    if (datedBtn) {
      const dActive = state.allCalScope === 'dated';
      datedBtn.classList.toggle('is-active', dActive);
      datedBtn.setAttribute('aria-selected', dActive ? 'true' : 'false');
    }
    if (undatedBtn) {
      const uActive = state.allCalScope === 'undated';
      undatedBtn.classList.toggle('is-active', uActive);
      undatedBtn.setAttribute('aria-selected', uActive ? 'true' : 'false');
    }

    const calCities = getCalendarCities();
    ribbon.innerHTML = calCities
      .map((city) => {
        const isActive = city.id === state.activeCityId;
        const isWait = city.status === 'waitlist';
        return `
        <button type="button"
          id="cal-tab-${city.id}"
          role="tab"
          aria-selected="${isActive ? 'true' : 'false'}"
          tabindex="${isActive ? '0' : '-1'}"
          class="cal-tile ${isActive ? 'is-active' : ''} ${isWait ? 'is-waitlist' : ''}"
          style="--tile-accent: ${city.accentColor}"
          data-select-city="${city.id}"
          data-city-track="${city.trackId}">
          <span class="cal-tile__top">
            <span class="cal-tile__mon">${loc(city, 'calMonth') || getCityShortMonth(city.id)}</span>
            <span class="cal-tile__issue">${fmtIssue(city.issueNo)}</span>
          </span>
          <span class="cal-tile__city">${loc(city, 'name')}</span>
          <span class="cal-tile__dates">${loc(city, 'calDates') || ''}</span>
        </button>`;
      })
      .join('');

    if (scrollIntoView) {
      const activeTile = ribbon.querySelector('.cal-tile[aria-selected="true"]');
      scrollCalendarTileIntoView(activeTile);
    }
  }

  function renderHubInspector() {
    const panel = document.getElementById('hub-inspector');
    if (!panel) return;
    const v3 = DATA.i18n[state.lang].v3;
    const hub = DATA.i18n[state.lang].hub;

    if (PAGE_TYPE === 'home' && state.mapView === 'city') {
      const city3d = getActive3DCity();
      const landmarks = (city3d && city3d.cityMap && city3d.cityMap.landmarks) || [];
      const lm = landmarks.find((l) => l.id === state.activeLandmarkId) || landmarks[0];
      if (city3d && lm) {
        const trk3d = getTrack(city3d.trackId);
        const shortMap = window.HAMBURG_SHORT_LANDMARK_NAMES || {};
        const secTitles = {
          ru: ['Архитектура и история места', 'Философская практика на месте', 'Ключевые артефакты локации'],
          ua: ['Архітектура та історія місця', 'Філософська практика на місці', 'Ключові артефакти локації'],
          de: ['Architektur & Ortsgeschichte', 'Philosophische Praxis vor Ort', 'Zentrale Artefakte'],
          en: ['Architecture & Site History', 'On-Site Philosophical Practice', 'Key Site Artifacts']
        }[state.lang];
        const prevLbl = { ru: 'Предыдущая точка', ua: 'Попередня точка', de: 'Vorherige Station', en: 'Previous stop' }[state.lang];
        const nextLbl = { ru: 'Следующая точка', ua: 'Наступна точка', de: 'Nächste Station', en: 'Next stop' }[state.lang];

        panel.classList.add('is-3d-mode');
        panel.setAttribute('aria-labelledby', `cal-tab-${city3d.id}`);
        panel.style.setProperty('--card-accent', city3d.accentColor);
        panel.style.setProperty('--trk-accent', trk3d.accentColor);

        const chipsHtml = landmarks
          .map((s) => {
            const isActive = s.id === lm.id;
            const sName =
              (shortMap[s.id] && shortMap[s.id][state.lang]) ||
              loc(s, 'name').split('(')[0].split('—')[0].trim();
            return `
              <button type="button" role="tab" aria-selected="${isActive ? 'true' : 'false'}" class="dock-chip ${isActive ? 'is-active' : ''}" data-dock-landmark="${s.id}">
                <span>${s.num}</span> ${sName}
              </button>`;
          })
          .join('');

        const historyTxt = loc(lm, 'history') || loc(lm, 'concept');
        const practiceTxt = loc(lm, 'practice') || '';
        const artifactsTxt = loc(lm, 'artifacts') || '';

        panel.innerHTML = `
          <div class="hub-ins3d">
            <div class="hub-ins3d__top">
              <span class="mono-label">${lm.num} · ${(loc(lm, 'day') || loc(city3d, 'name')).toUpperCase()}</span>
              <div class="inspector-nav">
                <button type="button" class="dialog-icon-btn" data-home-step-lm="-1" aria-label="${prevLbl}">←</button>
                <button type="button" class="dialog-icon-btn" data-home-step-lm="1" aria-label="${nextLbl}">→</button>
              </div>
            </div>
            <div class="hub-ins3d__stops" role="tablist" aria-label="${loc(city3d, 'name')} 3D">${chipsHtml}</div>
            <div class="hub-ins3d__body">
              <div class="map-overlay__hero">
                ${lm.img ? `<img src="${asset(lm.img)}" alt="${loc(lm, 'name')}" data-lightbox-src="${lm.img}" />` : ''}
                <div>
                  <h4 class="map-overlay__title">${loc(lm, 'name')}</h4>
                  <span class="map-overlay__addr">${lm.address || ''}</span>
                </div>
              </div>
              <div class="map-overlay__section">
                <h5>${secTitles[0]}</h5>
                <p>${historyTxt}</p>
              </div>
              ${practiceTxt ? `<div class="map-overlay__section"><h5>${secTitles[1]}</h5><p>${practiceTxt}</p></div>` : ''}
              ${artifactsTxt ? `<div class="map-overlay__artifacts"><strong>${secTitles[2]}:</strong><br/>${artifactsTxt}</div>` : ''}
            </div>
            <div class="hub-ins3d__foot">
              <a href="${cityPageUrl(city3d.id)}" class="btn btn--primary hub-inspector__primary" data-city-link>${v3.enterCityBtn}</a>
              <button type="button" class="btn btn--outline hub-inspector__secondary" data-home-back-country>${hub.backToMapShort || hub.backToCountry}</button>
            </div>
          </div>`;
        return;
      }
    }

    panel.classList.remove('is-3d-mode');
    const city = getActiveCity();
    if (!city) return;
    const trk = getTrack(city.trackId);
    const facts = hub.inspectorFacts || {};
    const statusClass =
      city.status === 'active' ? 'is-active-status' : city.status === 'forming' ? 'is-forming-status' : '';
    const issueBadge =
      city.status === 'waitlist'
        ? `${fmtIssue(city.issueNo)} · ${facts.waitBadge || 'WAITLIST'}`
        : `${fmtIssue(city.issueNo)} · ${loc(city, 'calMonth') || getCityShortMonth(city.id)} ${facts.yearSuffix || '2027'}`;

    const groupKey = city.mapGroup || city.id;
    const siblings = getVisibleCities().filter((c) => (c.mapGroup || c.id) === groupKey);
    const groupSwitchHtml =
      siblings.length > 1
        ? `
        <div class="hub-inspector__group-tabs" role="tablist" aria-label="${hub.groupSwitchLabel || 'City routes'}">
          ${siblings
            .map((sib) => {
              const sibActive = sib.id === city.id;
              const sibLbl = loc(sib, 'mapTab') || loc(sib, 'name');
              return `<button type="button" class="hub-group-tab ${sibActive ? 'is-active' : ''}" role="tab" aria-selected="${sibActive ? 'true' : 'false'}" tabindex="${sibActive ? '0' : '-1'}" data-select-city="${sib.id}" data-city-track="${sib.trackId}">${sibLbl}</button>`;
            })
            .join('')}
        </div>`
        : '';

    const fmtVal = city.isFamilyRoute
      ? (hub.familyMeta && hub.familyMeta.format) || formatDaysCount(city.durationDays)
      : formatDaysCount(city.durationDays);
    const groupDt = city.isFamilyRoute ? (hub.familyMeta && hub.familyMeta.ageLabel) || facts.group : facts.group;
    const groupDd = city.isFamilyRoute ? loc(city, 'ageRange') : facts.groupVal;

    panel.setAttribute('aria-labelledby', `cal-tab-${city.id}`);
    panel.style.setProperty('--card-accent', city.accentColor);
    panel.style.setProperty('--trk-accent', trk.accentColor);

    panel.innerHTML = `
      <div class="hub-inspector__body">
        ${groupSwitchHtml}
        <div class="hub-inspector__meta">
          <span class="hub-inspector__issue mono-label">${issueBadge}</span>
          <span class="city-card__status ${statusClass}">${loc(city, 'statusLabel')}</span>
        </div>
        <span class="track-pill track-pill--sm" style="--pill-accent: ${trk.accentColor}">${trk.symbol} ${loc(trk, 'name')}</span>
        <h3 class="hub-inspector__city">${loc(city, 'name')}</h3>
        <p class="hub-inspector__theme">${loc(city, 'title')}</p>
        <p class="hub-inspector__sub">${loc(city, 'subtitle')}</p>
        <dl class="hub-inspector__facts">
          <div class="hub-fact">
            <dt class="mono-label">${facts.dates || 'Dates'}</dt>
            <dd>${formatInspectorShortDate(city)}</dd>
          </div>
          <div class="hub-fact">
            <dt class="mono-label">${facts.format || 'Format'}</dt>
            <dd>${fmtVal}</dd>
          </div>
          <div class="hub-fact">
            <dt class="mono-label">${groupDt || 'Group'}</dt>
            <dd>${groupDd || '6–12'}</dd>
          </div>
        </dl>
        <div class="hub-inspector__actions">
          <a href="${cityPageUrl(city.id)}" class="btn btn--primary hub-inspector__primary" data-city-link>${v3.enterCityBtn}</a>
          <button type="button" class="btn btn--outline hub-inspector__secondary" data-prefill-city="${city.id}">${facts.preReg || hub.reserveBtn}</button>
        </div>
      </div>`;
  }

  function renderHomeHub() {
    renderCalendarRibbon(false);
    renderHubInspector();
    updateMobileStickyCta();
  }

  function updateMobileStickyCta() {
    const city = getActiveCity();
    const stickyCityEl = document.getElementById('sticky-city-label');
    const stickyBtnEl = document.getElementById('sticky-cta-btn');
    if (!city) return;
    if (stickyCityEl) {
      const shortDate = loc(city, 'dates').split('(')[0].replace(/2027/g, '').replace(/,\s*$/, '').trim();
      stickyCityEl.textContent = `${loc(city, 'name').toUpperCase()} · ${shortDate.toUpperCase()}`;
    }
    if (stickyBtnEl) {
      stickyBtnEl.setAttribute('data-prefill-city', city.id);
    }
  }

  /* ------------------------------------------------------------------------
     City Page Dossier Tabs (Story / Schedule / Archive)
     ------------------------------------------------------------------------ */
  function renderDossier() {
    const shell = document.getElementById('dossier-shell');
    if (!shell) return;
    const city = getActiveCity();
    const tr = DATA.i18n[state.lang].dossier;
    if (city.isLabStub) return;

    const storyTabLabel = (city.dossierTabs && loc(city.dossierTabs, 'story')) || tr.tabs.story;
    const scheduleTabLabel = (city.dossierTabs && loc(city.dossierTabs, 'schedule')) || tr.tabs.schedule;
    let archiveTabLabel = (city.dossierTabs && loc(city.dossierTabs, 'archive')) || tr.tabs.archive;
    const artLen = (city.artifacts && city.artifacts.length) || 0;
    if (artLen && !archiveTabLabel.includes('(')) {
      archiveTabLabel = `${archiveTabLabel} (${artLen})`;
    }

    const tabsHtml = `
      <div class="dossier-tabs" role="tablist">
        <button type="button" class="dossier-tab ${state.dossierTab === 'story' ? 'is-active' : ''}" data-dossier-tab="story">
          📖 ${storyTabLabel}
        </button>
        <button type="button" class="dossier-tab ${state.dossierTab === 'schedule' ? 'is-active' : ''}" data-dossier-tab="schedule">
          🗓 ${scheduleTabLabel}
        </button>
        <button type="button" class="dossier-tab ${state.dossierTab === 'archive' ? 'is-active' : ''}" data-dossier-tab="archive">
          🖼 ${archiveTabLabel}
        </button>
      </div>`;

    let bodyHtml = '';
    if (state.dossierTab === 'story') {
      bodyHtml = `
        <div class="acts-container">
          ${city.acts
            .map((act, idx) => {
              const paras = loc(act, 'paragraphs') || act.paragraphsRu;
              return `
              <article class="act-block act-block--${act.tone} ${idx === 0 ? 'is-expanded' : ''}" data-mobile-accordion>
                <div class="act-text">
                  <button type="button" class="mobile-acc-head" data-toggle-acc aria-expanded="${idx === 0 ? 'true' : 'false'}">
                    <span class="act-num">${loc(act, 'num') || act.num}</span>
                    <span class="act-title">${loc(act, 'title')}</span>
                    <span class="mobile-acc-chevron" aria-hidden="true"></span>
                  </button>
                  <div class="mobile-acc-body">
                    ${paras.map((p) => `<p>${p}</p>`).join('')}
                    <div class="act-museum-plate">${loc(act, 'museumPlate')}</div>
                  </div>
                </div>
                <figure class="act-figure mobile-acc-body" data-lightbox-src="${act.image}">
                  <img src="${asset(act.image)}" alt="${loc(act, 'imageCaption')}" loading="lazy" />
                  <figcaption>${loc(act, 'imageCaption')}</figcaption>
                </figure>
              </article>`;
            })
            .join('')}
        </div>`;
    } else if (state.dossierTab === 'schedule') {
      const famBadge = `${city.timing || '10:30–16:30'} · ${(loc(city, 'ageRange') || '').toUpperCase()}`;
      const dayMetaBadge = city.isFamilyRoute
        ? famBadge
        : {
            en: '6–12 PARTICIPANTS · SEMINAR HALL & MUSEUMS',
            de: '6–12 TEILNEHMENDE · KONFERENZRAUM & MUSEEN',
            ru: '6–12 УЧАСТНИКОВ · ЗАЛ И МУЗЕИ',
            ua: '6–12 УЧАСНИКІВ · ЗАЛ І МУЗЕЇ'
          }[state.lang];

      const schedNotice = city.isFamilyRoute && city.familyProgram
        ? loc(city.familyProgram, 'pace')
        : city.durationDays && city.durationDays !== 4
        ? tr.scheduleNotice.replace(/\b4(?=-|\s)/g, String(city.durationDays))
        : tr.scheduleNotice;

      bodyHtml = `
        <div class="schedule-panel">
          <div class="weekend-callout">${schedNotice}</div>
          <div class="days-grid">
            ${city.days
              .map((day, idx) => {
                if (Array.isArray(day.slots) && day.slots.length) {
                  const customSlotsHtml = day.slots
                    .map(
                      (s) =>
                        `<div class="day-slot"><h4>${s.time ? `${s.time} · ` : ''}${loc(s, 'head')}</h4><p>${loc(s, 'body')}</p></div>`
                    )
                    .join('');
                  return `
              <article class="day-card is-expanded" data-mobile-accordion>
                <button type="button" class="day-card__trigger" data-toggle-acc aria-expanded="true">
                  <div class="day-card__top">
                    <span class="mono-label">${loc(day, 'weekday')}</span>
                    <span class="mono-label day-card__meta">${dayMetaBadge}</span>
                  </div>
                  <div class="day-card__title-row">
                    <h3 class="day-card__title">${loc(day, 'title')}</h3>
                    <span class="mobile-acc-chevron" aria-hidden="true"></span>
                  </div>
                </button>
                <div class="mobile-acc-body">
                  <p class="day-card__lead">${loc(day, 'lead')}</p>
                  <div class="day-slots day-slots--timeline">${customSlotsHtml}</div>
                </div>
              </article>`;
                }

                const isFinalDay3 = day.dayNum === 3 && city.days.length === 3;
                const isFinalDay4 = day.dayNum === 4 && city.days.length === 4;
                const slotLabels =
                  day.dayNum === 1
                    ? {
                        ru: ['УТРО · ПРИБЫТИЕ', 'ДЕНЬ · СТАРТ ПРОГРАММЫ', 'ВЕЧЕР · ЗНАКОМСТВО И ЛЕКЦИЯ'],
                        ua: ['РАНОК · ПРИБУТТЯ', 'ДЕНЬ · СТАРТ ПРОГРАМИ', 'ВЕЧІР · ЗНАЙОМСТВО І ЛЕКЦІЯ'],
                        de: ['MORGEN · ANREISE', 'TAG · AUFTAKT & PROGRAMM', 'ABEND · EINFÜHRUNG & GESPRÄCH'],
                        en: ['MORNING · ARRIVAL', 'AFTERNOON · OPENING WALK', 'EVENING · INTRODUCTION & TALK']
                      }[state.lang]
                    : day.dayNum === 5 && (city.id === 'berlin' || city.id === 'vienna')
                    ? {
                        ru: ['УТРО · ЗАКРЫТОЕ СОБРАНИЕ', 'АКТ · МОМЕНТ УЗНАВАНИЯ', 'ФИНАЛ · ПАМЯТНЫЙ ЗНАК И ОТЪЕЗД'],
                        ua: ['РАНОК · ЗАКРИТІ ЗБОРИ', 'АКТ · МОМЕНТ УПІЗНАННЯ', 'ФІНАЛ · ПАМ’ЯТНИЙ ЗНАК І ВІД’ЇЗД'],
                        de: ['MORGEN · GESCHLOSSENE RUNDE', 'AKT · MOMENT DES ERKENNENS', 'ABSCHLUSS · ERINNERUNG & ABREISE'],
                        en: ['MORNING · CLOSED ROOM', 'ACT · MOMENT OF RECOGNITION', 'CLOSING · KEEPSAKE & DEPARTURE']
                      }[state.lang]
                    : day.dayNum === 5 || isFinalDay3
                    ? {
                        ru: ['УТРО · НАТУРНОЕ ЧТЕНИЕ', 'ДЕНЬ · ФИНАЛЬНАЯ СЕССИЯ В ЗАЛЕ', 'ВЕЧЕР · ЭПИЛОГ И ОТЪЕЗД'],
                        ua: ['РАНОК · НАТУРНЕ ЧИТАННЯ', 'ДЕНЬ · ФІНАЛЬНА СЕСІЯ В ЗАЛІ', 'ВЕЧІР · ЕПІЛОГ І ВІД’ЇЗД'],
                        de: ['MORGEN · ORTSLEKTÜRE', 'TAG · SCHLUSSSEMINAR IM SAAL', 'ABEND · EPILOG & ABREISE'],
                        en: ['MORNING · SITE READING', 'AFTERNOON · FINAL HALL SEMINAR', 'EVENING · EPILOGUE & DEPARTURE']
                      }[state.lang]
                    : isFinalDay4
                    ? {
                        ru: ['УТРО · ФИНАЛЬНАЯ ЛЕКЦИЯ В ЗАЛЕ', 'ДЕНЬ · ПРОЩАЛЬНЫЙ МАРШРУТ И ОТЪЕЗД', 'ПОСЛЕ · АРХИВ И ИСТОЧНИКИ'],
                        ua: ['РАНОК · ФІНАЛЬНА ЛЕКЦІЯ В ЗАЛІ', 'ДЕНЬ · ПРОЩАЛЬНА ПРОГУЛЯНКА І ВІД’ЇЗД', 'ПІСЛЯ · АРХІВ І ДЖЕРЕЛА'],
                        de: ['MORGEN · ABSCHLUSSVORLESUNG', 'TAG · AUSKLANG & ABREISE', 'DANACH · LITERATUR & NOTIZEN'],
                        en: ['MORNING · CLOSING LECTURE', 'AFTERNOON · CLOSING & DEPARTURE', 'FOLLOW-UP · ARCHIVE & READING LIST']
                      }[state.lang]
                    : [tr.blocks.morning, tr.blocks.afternoon, tr.blocks.evening];

                return `
              <article class="day-card ${idx === 0 ? 'is-expanded' : ''}" data-mobile-accordion>
                <button type="button" class="day-card__trigger" data-toggle-acc aria-expanded="${idx === 0 ? 'true' : 'false'}">
                  <div class="day-card__top">
                    <span class="mono-label">${loc(day, 'weekday')}</span>
                    <span class="mono-label day-card__meta">${dayMetaBadge}</span>
                  </div>
                  <div class="day-card__title-row">
                    <h3 class="day-card__title">${loc(day, 'title')}</h3>
                    <span class="mobile-acc-chevron" aria-hidden="true"></span>
                  </div>
                </button>
                <div class="mobile-acc-body">
                  <p class="day-card__lead">${loc(day, 'lead')}</p>
                  <div class="day-slots">
                    <div class="day-slot"><h4>${slotLabels[0]}</h4><p>${loc(day, 'morning')}</p></div>
                    <div class="day-slot"><h4>${slotLabels[1]}</h4><p>${loc(day, 'afternoon')}</p></div>
                    <div class="day-slot"><h4>${slotLabels[2]}</h4><p>${loc(day, 'evening')}</p></div>
                  </div>
                </div>
              </article>`;
              })
              .join('')}
          </div>
        </div>`;
    } else {
      const items = city.artifacts.filter((a) => (state.archiveFilter === 'all' ? true : a.category === state.archiveFilter));
      const filterDefs = city.archiveFilters
        ? Object.keys(city.archiveFilters).map((k) => ({ key: k, label: city.archiveFilters[k][state.lang] || city.archiveFilters[k].en }))
        : [
            { key: 'all', label: tr.archiveFilters.all },
            { key: 'pre', label: tr.archiveFilters.pre },
            { key: 'fire', label: tr.archiveFilters.fire },
            { key: 'daguerre', label: tr.archiveFilters.daguerre }
          ];
      bodyHtml = `
        <div class="archive-panel">
          <div class="archive-filters">
            ${filterDefs
              .map(
                (f) => `<button type="button" class="pill-btn ${state.archiveFilter === f.key ? 'is-active' : ''}" data-archive-filter="${f.key}">${f.label}</button>`
              )
              .join('')}
          </div>
          <div class="artifacts-grid">
            ${items
              .map(
                (art) => `
              <figure class="artifact-card" data-lightbox-id="${art.id}">
                <img src="${asset(art.src)}" alt="${loc(art, 'title')}" loading="lazy" />
                <div class="artifact-card__body">
                  <span class="mono-label">${art.dayRef} · ${art.year}</span>
                  <figcaption class="artifact-card__title">${loc(art, 'title')}</figcaption>
                  <span class="mono-label">${loc(art, 'author')}</span>
                  <p class="artifact-card__note">${loc(art, 'note')}</p>
                </div>
              </figure>`
              )
              .join('')}
          </div>
        </div>`;
    }

    shell.innerHTML = `${tabsHtml}${bodyHtml}`;
  }

  function renderStuttgartPhilThinker(thinkerId) {
    const sp = DATA.stuttgartPhilInteractive;
    const card = document.getElementById('sp-thinker-card');
    if (!sp || !card) return;
    const thinkers = sp.thinkers || [];
    const t = thinkers.find((x) => x.id === thinkerId) || thinkers[0];
    if (!t) return;
    state.stuttgartPhilThinkerId = t.id;

    document.querySelectorAll('[data-sp-thinker]').forEach((btn) => {
      const isActive = btn.getAttribute('data-sp-thinker') === t.id;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      btn.setAttribute('tabindex', isActive ? '0' : '-1');
    });

    const jumpLbl = {
      ru: 'Показать на 3D-карте ↓',
      ua: 'Показати на 3D-мапі ↓',
      de: 'Auf der 3D-Karte zeigen ↓',
      en: 'Jump to 3D Map Stop ↓'
    }[state.lang];

    card.setAttribute('aria-labelledby', `sp-tab-${t.id}`);
    card.innerHTML = `
      <figure class="sp-thinker-card__media" data-lightbox-src="${t.image}">
        <img src="${asset(t.image)}" alt="${loc(t, 'tab')}" loading="lazy" />
      </figure>
      <div class="sp-thinker-card__body">
        <div class="sp-thinker-card__top">
          <span class="mono-label">${loc(t, 'badge')} · ${t.years}</span>
        </div>
        <h3>${loc(t, 'title')}</h3>
        <p class="sp-thinker-card__thesis">${loc(t, 'thesis')}</p>
        <div class="sp-thinker-card__foot">
          <span class="mono-label sp-thinker-card__site">${loc(t, 'site')}</span>
          <button type="button" class="btn btn--outline" data-sp-landmark="${t.landmarkId}">${jumpLbl}</button>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------------------
     City Hero Mobile Reel (Hamburg 3-frame OR Stuttgart/Berlin 4-frame)
     ------------------------------------------------------------------------ */
  function renderHeroReelSlide(index) {
    const reel = document.getElementById('hero-mobile-reel');
    if (!reel) return;
    const mode = reel.dataset.reelMode || 'hamburg';
    const slides = reel.querySelectorAll('.hero-reel__slide');
    const bars = reel.querySelectorAll('.hero-reel__bar');
    if (!slides.length) return;

    const idx = ((index % slides.length) + slides.length) % slides.length;
    state.reelIndex = idx;

    const years =
      mode === 'stuttgart'
        ? ['1869', '1738', '1782', '1855']
        : mode === 'tuebingen'
        ? ['1835', '1790', '1792', '1831']
        : mode === 'kassel'
        ? ['1852', '1812', '1814', '1805']
        : mode === 'baiersbronn'
        ? ['1826', '1827', '1878', '1820']
        : mode === 'neuhausen'
        ? ['1840', '1816', '1840', '1856']
        : mode === 'berlin'
        ? ['1813', '1831', '1834', '1846']
        : mode === 'berlin-architects'
        ? ['1791', '1830', '1797', '1873']
        : mode === 'berlin-writers'
        ? ['1820-е', '1831', '1831', '1848']
        : mode === 'frankfurt'
        ? ['1815', '1859', '1836', '1848']
        : mode === 'dusseldorf'
        ? ['1844', '1844', '1842', '1853']
        : mode === 'vienna'
        ? ['1840', '1832', '1839', '1838']
        : mode === 'munich'
        ? ['1839', '1826', '1840', '1849']
        : mode === 'dresden'
        ? ['1835', '1839', '1818', '1812']
        : mode === 'jena'
        ? ['1800', '1798', '1798', '1799']
        : mode === 'weimar'
        ? ['1860', '1857', '1794', '1828']
        : mode === 'frankfurt-oder'
        ? ['1862', '1810', '1801', '1806']
        : ['1840', '1842', '1843'];
    const caps =
      mode === 'stuttgart'
        ? {
            en: ['1869 · Schillerplatz', 'Enlightenment · Tyranny', 'Schiller · Romanticism', 'Hegel · Autumn Loop'],
            de: ['1869 · Schillerplatz', 'Aufklärung · Willkür', 'Schiller · Romantik', 'Hegel · Herbstbogen'],
            ru: ['1869 · Шиллерплац', 'Просвещение · Тирания', 'Шиллер · Романтизм', 'Гегель · Петля времени'],
            ua: ['1869 · Шиллерплац', 'Просвітництво · Тиранія', 'Шиллер · Романтизм', 'Гегель · Петля часу']
          }[state.lang]
        : mode === 'tuebingen'
        ? {
            en: ['Neckar Bridge', 'Tübinger Stift', 'Hölderlin', 'Hegel'],
            de: ['Neckarbrücke', 'Tübinger Stift', 'Hölderlin', 'Hegel'],
            ru: ['Неккарский мост', 'Тюбингенский штифт', 'Гёльдерлин', 'Гегель'],
            ua: ['Неккарський міст', 'Тюбінгенський штифт', 'Гельдерлін', 'Гегель']
          }[state.lang]
        : mode === 'kassel'
        ? {
            en: ['Snow White', 'Brothers Grimm', 'Kassel Square', 'Karlsaue Park'],
            de: ['Schneewittchen', 'Brüder Grimm', 'Friedrichsplatz', 'Karlsaue Park'],
            ru: ['Белоснежка', 'Братья Гримм', 'Фридрихсплац', 'Парк Карлсауэ'],
            ua: ['Білосніжка', 'Брати Грімм', 'Фрідріхсплац', 'Парк Карлсауе']
          }[state.lang]
        : mode === 'baiersbronn'
        ? {
            en: ['Caliph Stork', 'Cold Heart', 'Black Forest', 'Murg Valley'],
            de: ['Kalif Storch', 'Das kalte Herz', 'Schwarzwald', 'Murgtal'],
            ru: ['Калиф-аист', 'Холодное сердце', 'Шварцвальд Тома', 'Долина Мург'],
            ua: ['Каліф-лелека', 'Холодне серце', 'Шварцвальд Тома', 'Долина Мург']
          }[state.lang]
        : mode === 'neuhausen'
        ? {
            en: ['Nutcracker Battle', 'E. T. A. Hoffmann', 'Toy & Clock Craft', 'Purschenstein'],
            de: ['Nussknacker-Schlacht', 'E. T. A. Hoffmann', 'Spielzeug & Uhr', 'Purschenstein'],
            ru: ['Битва Щелкунчика', 'Э. Т. А. Гофман', 'Рождество', 'Замок Пуршенштайн'],
            ua: ['Битва Лускунчика', 'Е. Т. А. Гофман', 'Різдвяна майстерня', 'Замок Пуршенштайн']
          }[state.lang]
        : mode === 'berlin'
        ? {
            en: ['Schinkel · Acropolis', 'Hummel · Granite Bowl', 'Gaertner · Panorama', 'Camera Survey'],
            de: ['Schinkel · Akropolis', 'Hummel · Granitschale', 'Gaertner · Panorama', 'Foto-Inventur'],
            ru: ['Шинкель · Собор', 'Хуммель · Гранитная чаша', 'Гертнер · Панорама', 'Срыв покрова'],
            ua: ['Шинкель · Собор', 'Хуммель · Гранітна чаша', 'Гертнер · Панорама', 'Десакралізація']
          }[state.lang]
        : mode === 'berlin-architects'
        ? {
            en: ['Brandenburg Gate', 'Lustgarten & Museum', 'Schadow Princesses', 'Victory Column'],
            de: ['Brandenburger Tor', 'Lustgarten & Museum', 'Prinzessinnengruppe', 'Siegessäule'],
            ru: ['Бранденбургские ворота', 'Люстгартен и музей', 'Группа принцесс', 'Колонна победы'],
            ua: ['Бранденбурзькі ворота', 'Люстгартен і музей', 'Група принцес', 'Колона перемоги']
          }[state.lang]
        : mode === 'berlin-writers'
        ? {
            en: ['Unter den Linden', 'Heine · 1831', 'Hegel · 1831', 'Barricades · 1848'],
            de: ['Unter den Linden', 'Heine · 1831', 'Hegel · 1831', 'Barrikaden · 1848'],
            ru: ['Унтер-ден-Линден', 'Гейне · 1831', 'Гегель · 1831', 'Баррикады · 1848'],
            ua: ['Унтер-ден-Лінден', 'Гейне · 1831', 'Гегель · 1831', 'Барикади · 1848']
          }[state.lang]
        : mode === 'frankfurt'
        ? {
            en: ['Main · Gates', 'Rothschilds · Dignity', 'Städel · Germania', '1848 · Totentanz'],
            de: ['Main · Tore', 'Rothschilds · Würde', 'Städel · Germania', '1848 · Totentanz'],
            ru: ['Майн и ворота', 'Ротшильды · Оппенгейм', 'Назарейцы · Фейт', '1848 · Пляска Ретеля'],
            ua: ['Майн і брами', 'Ротшильди · Оппенгейм', 'Назарейці · Фейт', '1848 · Танець Ретеля']
          }[state.lang]
        : mode === 'dusseldorf'
        ? {
            en: ['Boser · Gallery', 'Hübner · Weavers', 'Lessing · Jan Hus', 'Achenbach · Storm'],
            de: ['Boser · Bilderschau', 'Hübner · Weber', 'Lessing · Jan Hus', 'Achenbach · Sturm'],
            ru: ['Бозер · Осмотр картин', 'Хюбнер · «Ткачи»', 'Лессинг · «Ян Гус»', 'Ахенбах · Шторм'],
            ua: ['Бозер · Огляд картин', 'Хюбнер · «Ткачі»', 'Лессінг · «Ян Гус»', 'Ахенбах · Шторм']
          }[state.lang]
        : mode === 'vienna'
        ? {
            en: ['Liszt at the Piano', 'Amerling · Glory', 'Danhauser · Revolt', 'Schindler · Draft'],
            de: ['Liszt am Flügel', 'Amerling · Glanz', 'Danhauser · Revolte', 'Schindler · Rekruten'],
            ru: ['Лист за роялем', 'Амерлинг · Лоск', 'Данхаузер · Бунт', 'Шиндлер · Рекруты'],
            ua: ['Ліст за роялем', 'Амерлінг · Блиск', 'Данхаузер · Бунт', 'Шиндлер · Рекрути']
          }[state.lang]
        : mode === 'munich'
        ? {
            en: ['Spitzweg · Poet', 'Ludwig I · Polis', 'Cornelius · Fresco', 'Rottmann · Epic'],
            de: ['Spitzweg · Poet', 'Ludwig I. · Polis', 'Cornelius · Fresko', 'Rottmann · Epos'],
            ru: ['Шпицвег · Поэт', 'Людвиг I · Полис', 'Корнелиус · Фреска', 'Ротман · Марафон'],
            ua: ['Шпіцвег · Поет', 'Людвіг I · Поліс', 'Корнеліус · Фреска', 'Ротман · Марафон']
          }[state.lang]
        : mode === 'dresden'
        ? {
            en: ['Stages of Life', 'Dahl · Elbe Dusk', 'Friedrich · Fog', 'Kersting · Window'],
            de: ['Die Lebensstufen', 'Dahl · Elbe Dusk', 'Friedrich · Nebel', 'Kersting · Fenster'],
            ru: ['Фридрих · Ступени', 'Даль · Эльба', 'Фридрих · Туман', 'Керстинг · Окно'],
            ua: ['Фрідріх · Ступені', 'Даль · Ельба', 'Фрідріх · Туман', 'Керстінг · Вікно']
          }[state.lang]
        : mode === 'jena'
        ? {
            en: ['Jena · Marktplatz', 'Athenäum · 1798', 'Caroline · 1798', 'Novalis · 1799'],
            de: ['Jena · Marktplatz', 'Athenäum · 1798', 'Caroline · 1798', 'Novalis · 1799'],
            ru: ['Йена · Рынок', 'Athenäum · 1798', 'Каролина · 1798', 'Новалис · 1799'],
            ua: ['Єна · Ринок', 'Athenäum · 1798', 'Кароліна · 1798', 'Новаліс · 1799']
          }[state.lang]
        : mode === 'weimar'
        ? {
            en: ['Musenhof · 1860', 'Goethe & Schiller', 'Schiller · 1794', 'Goethe · 1828'],
            de: ['Musenhof · 1860', 'Goethe & Schiller', 'Schiller · 1794', 'Goethe · 1828'],
            ru: ['Двор муз · 1860', 'Гёте и Шиллер', 'Шиллер · 1794', 'Гёте · 1828'],
            ua: ['Двір муз · 1860', 'Ґете і Шиллер', 'Шиллер · 1794', 'Ґете · 1828']
          }[state.lang]
        : mode === 'frankfurt-oder'
        ? {
            en: ['Oder Panorama', 'Monk by the Sea', 'Kleist · 1801', 'Wunderhorn'],
            de: ['Oder-Panorama', 'Mönch am Meer', 'Kleist · 1801', 'Wunderhorn'],
            ru: ['Панорама Одера', 'Монах у моря', 'Клейст · 1801', 'Рог изобилия'],
            ua: ['Панорама Одеру', 'Монах біля моря', 'Клейст · 1801', 'Ріг достатку']
          }[state.lang]
        : DATA.i18n[state.lang].hero.triptych;

    slides.forEach((s, i) => s.classList.toggle('is-active', i === idx));
    bars.forEach((b, i) => {
      b.classList.remove('is-active', 'is-done');
      if (i < idx) b.classList.add('is-done');
      else if (i === idx) {
        void b.offsetWidth;
        b.classList.add('is-active');
      }
    });

    const yEl = document.getElementById('reel-year');
    const cEl = document.getElementById('reel-cap');
    if (yEl) yEl.textContent = years[idx] || '';
    if (cEl) cEl.textContent = caps[idx] || '';
  }

  function startHeroReelLoop() {
    if (state.reelTimer) {
      clearInterval(state.reelTimer);
      state.reelTimer = null;
    }
    const reel = document.getElementById('hero-mobile-reel');
    if (!reel) return;
    renderHeroReelSlide(state.reelIndex);
    if (prefersReducedMotion()) return;
    state.reelTimer = setInterval(() => {
      renderHeroReelSlide(state.reelIndex + 1);
    }, 4200);
  }

  /* ------------------------------------------------------------------------
     Stuttgart Signature Interactive: 1738 -> 1855 Time-Loop & Bronze Duel
     ------------------------------------------------------------------------ */
  function renderStuttgartTimeNode(nodeId) {
    const stage = document.getElementById('timeloop-stage');
    if (!stage || !DATA.stuttgartInteractive) return;
    const nodes = DATA.stuttgartInteractive.nodes;
    const node = nodes.find((n) => n.id === nodeId) || nodes[0];
    state.activeTimeNodeId = node.id;

    document.querySelectorAll('[data-tl-node].timeloop-node').forEach((btn) => {
      const id = btn.getAttribute('data-tl-node');
      btn.classList.toggle('is-active', id === node.id);
      btn.classList.toggle('is-echo-target', id === node.echoTargetId);
    });

    const img = document.getElementById('tl-img');
    const yr = document.getElementById('tl-year-badge');
    const echo = document.getElementById('tl-echo');
    const title = document.getElementById('tl-title');
    const excerpt = document.getElementById('tl-excerpt');
    const duelWrap = document.getElementById('tl-duel');
    const mapBtn = document.getElementById('tl-jump-map');
    const echoBtn = document.getElementById('tl-follow-echo');

    if (img) {
      img.src = asset(node.image);
      img.alt = loc(node, 'title');
    }
    if (yr) yr.textContent = node.year;
    if (echo) echo.textContent = loc(node, 'echo');
    if (title) title.textContent = loc(node, 'title');
    if (excerpt) excerpt.textContent = loc(node, 'excerpt');
    if (mapBtn) mapBtn.setAttribute('data-tl-landmark', node.landmarkId);

    const targetNode = nodes.find((n) => n.id === node.echoTargetId);
    if (echoBtn && targetNode) {
      echoBtn.setAttribute('data-tl-node', targetNode.id);
      const jumpWord = { en: 'Jump to Echo:', de: 'Zum Echo:', ru: 'К отклику:', ua: 'До відгуку:' }[state.lang];
      echoBtn.textContent = `${jumpWord} ${targetNode.year} · ${loc(targetNode, 'short')} →`;
    }

    if (duelWrap) {
      if (node.duel) {
        const d = node.duel;
        duelWrap.hidden = false;
        duelWrap.innerHTML = `
          <div class="duel-card">
            <span class="mono-label duel-card__tag">${loc(d, 'leftTag')}</span>
            <h4>${loc(d, 'leftTitle')}</h4>
            <p>${loc(d, 'leftText')}</p>
          </div>
          <div class="duel-card duel-card--alt">
            <span class="mono-label duel-card__tag">${loc(d, 'rightTag')}</span>
            <h4>${loc(d, 'rightTitle')}</h4>
            <p>${loc(d, 'rightText')}</p>
          </div>`;
      } else {
        duelWrap.hidden = true;
        duelWrap.innerHTML = '';
      }
    }
  }

  function toggleTimeLoopAuto() {
    const btn = document.getElementById('btn-timeloop-auto');
    if (!state.timeLoopAuto && prefersReducedMotion()) {
      const nodes = (DATA.stuttgartInteractive && DATA.stuttgartInteractive.nodes) || [];
      if (nodes.length) {
        const cur = nodes.findIndex((n) => n.id === state.activeTimeNodeId);
        renderStuttgartTimeNode(nodes[(cur + 1) % nodes.length].id);
      }
      return;
    }
    state.timeLoopAuto = !state.timeLoopAuto;
    if (state.timeLoopTimer) {
      clearInterval(state.timeLoopTimer);
      state.timeLoopTimer = null;
    }
    if (btn) {
      const lbls = {
        en: state.timeLoopAuto ? '⏸ Pause Walk' : '▶ Auto-Walk (7 Turning Points)',
        de: state.timeLoopAuto ? '⏸ Pause' : '▶ Rundgang starten (7 Stationen)',
        ru: state.timeLoopAuto ? '⏸ Пауза' : '▶ Авто-прогулка по петле (7 узлов)',
        ua: state.timeLoopAuto ? '⏸ Пауза' : '▶ Авто-прогулянка петлею (7 вузлів)'
      }[state.lang];
      btn.textContent = lbls;
      btn.classList.toggle('is-active', state.timeLoopAuto);
      btn.setAttribute('aria-pressed', String(state.timeLoopAuto));
    }
    if (state.timeLoopAuto && DATA.stuttgartInteractive) {
      const nodes = DATA.stuttgartInteractive.nodes;
      state.timeLoopTimer = setInterval(() => {
        const cur = nodes.findIndex((n) => n.id === state.activeTimeNodeId);
        const nxt = nodes[(cur + 1) % nodes.length];
        renderStuttgartTimeNode(nxt.id);
      }, 4200);
    }
  }

  /* ------------------------------------------------------------------------
     Berlin Signature Interactive: Tearing the Sacred Veil (5-Step Radiogroup)
     ------------------------------------------------------------------------ */
  function setBerlinVeilPos(rawVal, hideHint = false) {
    const stage = document.getElementById('veil-stage');
    if (!stage) return;
    const clamped = Math.max(0, Math.min(100, Math.round(Number(rawVal) || 0)));
    state.berlinVeilPos = clamped;
    stage.style.setProperty('--veil-pos', `${clamped}%`);

    const rangeEl = document.getElementById('veil-range');
    if (rangeEl && Number(rangeEl.value) !== clamped) {
      rangeEl.value = String(clamped);
    }

    if (hideHint) {
      const hintEl = document.getElementById('veil-drag-hint');
      if (hintEl) hintEl.classList.add('is-dismissed');
    }

    const leftBadge = document.getElementById('veil-left-badge');
    const rightBadge = document.getElementById('veil-right-badge');
    if (leftBadge) leftBadge.classList.toggle('is-faded', clamped < 18);
    if (rightBadge) rightBadge.classList.toggle('is-faded', clamped > 82);

    const readoutEl = document.getElementById('veil-readout');
    if (readoutEl) {
      const lbl = {
        en: 'Painting Veil',
        de: 'Gemälde-Schleier',
        ru: 'Покров живописи',
        ua: 'Покров живопису'
      }[state.lang];
      readoutEl.textContent = `${lbl}: ${clamped}%`;
    }
  }

  function renderBerlinVeilLayer(layerId) {
    const bi = DATA.berlinInteractive;
    if (!bi || !document.getElementById('berlin-veil')) return;
    const isMenzel = layerId === 'menzel';
    state.berlinVeilLayer = isMenzel
      ? 'menzel'
      : bi.layers.some((l) => l.id === layerId)
      ? layerId
      : bi.layers[0].id;

    document.querySelectorAll('[data-veil-layer]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-veil-layer') === state.berlinVeilLayer;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-checked', isMatch ? 'true' : 'false');
    });

    const curtainPanel = document.getElementById('berlin-curtain-panel');
    const menzelPanel = document.getElementById('berlin-menzel-panel');
    if (curtainPanel) curtainPanel.hidden = isMenzel;
    if (menzelPanel) menzelPanel.hidden = !isMenzel;
    if (isMenzel) return;

    const layer = bi.layers.find((l) => l.id === state.berlinVeilLayer) || bi.layers[0];
    const stageEl = document.getElementById('veil-stage');
    if (stageEl) stageEl.classList.toggle('is-wide', Boolean(layer.wide));
    const leftImg = document.getElementById('veil-left-img');
    const rightImg = document.getElementById('veil-right-img');
    const leftBadge = document.getElementById('veil-left-badge');
    const rightBadge = document.getElementById('veil-right-badge');
    const tagEl = document.getElementById('veil-tag');
    const titleEl = document.getElementById('veil-title');
    const lossEl = document.getElementById('veil-loss');
    const thesisEl = document.getElementById('veil-thesis');
    const jumpBtn = document.getElementById('veil-jump-map');

    if (leftImg) {
      leftImg.src = asset(layer.leftImg);
      leftImg.alt = loc(layer, 'leftBadge');
    }
    if (rightImg) {
      rightImg.src = asset(layer.rightImg);
      rightImg.alt = loc(layer, 'rightBadge');
      rightImg.className = `veil-img veil-img--right is-filter-${layer.rightFilter || 'daguerre'}`;
    }
    if (leftBadge) leftBadge.textContent = loc(layer, 'leftBadge');
    if (rightBadge) rightBadge.textContent = loc(layer, 'rightBadge');
    if (tagEl) tagEl.textContent = loc(layer, 'tag');
    if (titleEl) titleEl.textContent = loc(layer, 'title');
    if (lossEl) lossEl.textContent = loc(layer, 'loss');
    if (thesisEl) thesisEl.textContent = loc(layer, 'thesis');
    if (jumpBtn) jumpBtn.setAttribute('data-veil-landmark', layer.landmarkId);
  }

  /* ------------------------------------------------------------------------
     Frankfurt Signature Interactive: 1848 Totentanz (6 Plates) & Diptychs
     ------------------------------------------------------------------------ */
  function renderFrankfurtPlate(plateId) {
    const fi = DATA.frankfurtInteractive;
    if (!fi || !document.getElementById('frankfurt-trial')) return;
    const plates = fi.plates || [];
    const plate = plates.find((p) => p.id === plateId) || plates[0];
    if (!plate) return;
    state.frankfurtPlateId = plate.id;

    document.querySelectorAll('[data-fr-plate]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-fr-plate') === plate.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-checked', isMatch ? 'true' : 'false');
    });

    const mediaWrap = document.querySelector('#fr-plate-stage .fr-plate-media');
    const imgEl = document.getElementById('fr-plate-img');
    const badgeEl = document.getElementById('fr-plate-badge');
    const motifEl = document.getElementById('fr-plate-motif');
    const titleEl = document.getElementById('fr-plate-title');
    const excerptEl = document.getElementById('fr-plate-excerpt');
    const jumpBtn = document.getElementById('fr-jump-map');

    if (mediaWrap) mediaWrap.setAttribute('data-lightbox-src', plate.image);
    if (imgEl) {
      imgEl.src = asset(plate.image);
      imgEl.alt = loc(plate, 'title');
    }
    if (badgeEl) badgeEl.textContent = `№${plate.num} · ${plate.year}`;
    if (motifEl) motifEl.textContent = loc(plate, 'motif');
    if (titleEl) titleEl.textContent = loc(plate, 'title');
    if (excerptEl) excerptEl.textContent = loc(plate, 'excerpt');
    if (jumpBtn) jumpBtn.setAttribute('data-fr-landmark', plate.landmarkId);
  }

  function stepFrankfurtPlate(delta) {
    const fi = DATA.frankfurtInteractive;
    if (!fi || !fi.plates || !fi.plates.length) return;
    const idx = fi.plates.findIndex((p) => p.id === state.frankfurtPlateId);
    const nextIdx = ((idx === -1 ? 0 : idx) + delta + fi.plates.length) % fi.plates.length;
    renderFrankfurtPlate(fi.plates[nextIdx].id);
  }

  function toggleFrankfurtAutoPlay() {
    const fi = DATA.frankfurtInteractive;
    const btn = document.getElementById('btn-fr-auto');
    if (!fi || !fi.plates) return;
    if (!state.frankfurtAutoPlay && prefersReducedMotion()) {
      stepFrankfurtPlate(1);
      return;
    }
    state.frankfurtAutoPlay = !state.frankfurtAutoPlay;
    if (state.frankfurtTimer) {
      clearInterval(state.frankfurtTimer);
      state.frankfurtTimer = null;
    }
    if (btn) {
      btn.textContent = {
        en: state.frankfurtAutoPlay ? '⏸ Pause Tour' : '▶ Step-by-Step Tour (6 Plates)',
        de: state.frankfurtAutoPlay ? '⏸ Pause' : '▶ Bildfolge abspielen (6 Blätter)',
        ru: state.frankfurtAutoPlay ? '⏸ Пауза' : '▶ Авто-показ цикла (6 листов)',
        ua: state.frankfurtAutoPlay ? '⏸ Пауза' : '▶ Авто-показ циклу (6 аркушів)'
      }[state.lang];
      btn.classList.toggle('is-active', state.frankfurtAutoPlay);
      btn.setAttribute('aria-pressed', String(state.frankfurtAutoPlay));
    }
    if (state.frankfurtAutoPlay) {
      state.frankfurtTimer = setInterval(() => {
        stepFrankfurtPlate(1);
      }, 4200);
    }
  }

  function renderFrankfurtDiptych(dipId) {
    const fi = DATA.frankfurtInteractive;
    if (!fi || !fi.diptychs || !document.getElementById('fr-diptych')) return;
    const dip = fi.diptychs.find((d) => d.id === dipId) || fi.diptychs[0];
    state.frankfurtDiptychId = dip.id;

    document.querySelectorAll('[data-fr-diptych]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-fr-diptych') === dip.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const headlineEl = document.getElementById('fr-dip-headline');
    if (headlineEl) headlineEl.textContent = loc(dip, 'headline');

    [
      ['left', dip.left],
      ['right', dip.right]
    ].forEach(([side, item]) => {
      const media = document.querySelector(`#fr-dip-${side}-img`)?.closest('.fr-diptych-card__media');
      const img = document.getElementById(`fr-dip-${side}-img`);
      const tag = document.getElementById(`fr-dip-${side}-tag`);
      const title = document.getElementById(`fr-dip-${side}-title`);
      const thesis = document.getElementById(`fr-dip-${side}-thesis`);
      if (media) media.setAttribute('data-lightbox-src', item.image);
      if (img) {
        img.src = asset(item.image);
        img.alt = loc(item, 'title');
      }
      if (tag) tag.textContent = loc(item, 'tag');
      if (title) title.textContent = loc(item, 'title');
      if (thesis) thesis.textContent = loc(item, 'thesis');
    });
  }

  /* ------------------------------------------------------------------------
     Düsseldorf Signature Interactive: Four Reality Shifts (Empty Space)
     ------------------------------------------------------------------------ */
  function renderDusseldorfShift(shiftId) {
    const di = DATA.dusseldorfInteractive;
    if (!di || !di.shifts || !document.getElementById('dusseldorf-trial')) return;
    const shift = di.shifts.find((s) => s.id === shiftId) || di.shifts[0];
    state.dusseldorfShiftId = shift.id;

    document.querySelectorAll('[data-dus-shift]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-dus-shift') === shift.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const headlineEl = document.getElementById('dus-shift-headline');
    if (headlineEl) headlineEl.textContent = loc(shift, 'headline');

    const mapBtn = document.getElementById('dus-jump-map');
    if (mapBtn) mapBtn.setAttribute('data-dus-landmark', shift.landmarkId);

    [
      ['left', shift.left],
      ['right', shift.right]
    ].forEach(([side, item]) => {
      const img = document.getElementById(`dus-${side}-img`);
      const media = img?.closest('.fr-diptych-card__media');
      const tag = document.getElementById(`dus-${side}-tag`);
      const title = document.getElementById(`dus-${side}-title`);
      const thesis = document.getElementById(`dus-${side}-thesis`);
      if (media) media.setAttribute('data-lightbox-src', item.image);
      if (img) {
        img.src = asset(item.image);
        img.alt = loc(item, 'title');
      }
      if (tag) tag.textContent = loc(item, 'tag');
      if (title) title.textContent = loc(item, 'title');
      if (thesis) thesis.textContent = loc(item, 'thesis');
    });
  }

  function stepDusseldorfShift(delta) {
    const di = DATA.dusseldorfInteractive;
    if (!di || !di.shifts || !di.shifts.length) return;
    const idx = di.shifts.findIndex((s) => s.id === state.dusseldorfShiftId);
    const nextIdx = (idx + delta + di.shifts.length) % di.shifts.length;
    renderDusseldorfShift(di.shifts[nextIdx].id);
  }

  /* ------------------------------------------------------------------------
     Vienna Signature Interactive: Four Biedermeier Shifts (Hypnosis vs Sun)
     ------------------------------------------------------------------------ */
  function renderViennaShift(shiftId) {
    const vi = DATA.viennaInteractive;
    if (!vi || !vi.shifts || !document.getElementById('vienna-trial')) return;
    const shift = vi.shifts.find((s) => s.id === shiftId) || vi.shifts[0];
    state.viennaShiftId = shift.id;

    document.querySelectorAll('[data-vie-shift]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-vie-shift') === shift.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const headlineEl = document.getElementById('vie-shift-headline');
    if (headlineEl) headlineEl.textContent = loc(shift, 'headline');

    const mapBtn = document.getElementById('vie-jump-map');
    if (mapBtn) mapBtn.setAttribute('data-vie-landmark', shift.landmarkId);

    [
      ['left', shift.left],
      ['right', shift.right]
    ].forEach(([side, item]) => {
      const img = document.getElementById(`vie-${side}-img`);
      const media = img?.closest('.fr-diptych-card__media');
      const tag = document.getElementById(`vie-${side}-tag`);
      const title = document.getElementById(`vie-${side}-title`);
      const thesis = document.getElementById(`vie-${side}-thesis`);
      if (media) media.setAttribute('data-lightbox-src', item.image);
      if (img) {
        img.src = asset(item.image);
        img.alt = loc(item, 'title');
      }
      if (tag) tag.textContent = loc(item, 'tag');
      if (title) title.textContent = loc(item, 'title');
      if (thesis) thesis.textContent = loc(item, 'thesis');
    });
  }

  function stepViennaShift(delta) {
    const vi = DATA.viennaInteractive;
    if (!vi || !vi.shifts || !vi.shifts.length) return;
    const idx = vi.shifts.findIndex((s) => s.id === state.viennaShiftId);
    const nextIdx = (idx + delta + vi.shifts.length) % vi.shifts.length;
    renderViennaShift(vi.shifts[nextIdx].id);
  }

  /* ------------------------------------------------------------------------
     Munich Signature Interactive: Four Reality Shifts (Athens vs. Spitzweg)
     ------------------------------------------------------------------------ */
  function renderMunichShift(shiftId) {
    const mu = DATA.munichInteractive;
    if (!mu || !mu.shifts || !document.getElementById('munich-trial')) return;
    const shift = mu.shifts.find((s) => s.id === shiftId) || mu.shifts[0];
    state.munichShiftId = shift.id;

    document.querySelectorAll('[data-mun-shift]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-mun-shift') === shift.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const headlineEl = document.getElementById('mun-shift-headline');
    if (headlineEl) headlineEl.textContent = loc(shift, 'headline');

    const mapBtn = document.getElementById('mun-jump-map');
    if (mapBtn) mapBtn.setAttribute('data-mun-landmark', shift.landmarkId);

    [
      ['left', shift.left],
      ['right', shift.right]
    ].forEach(([side, item]) => {
      const img = document.getElementById(`mun-${side}-img`);
      const media = img?.closest('.fr-diptych-card__media');
      const tag = document.getElementById(`mun-${side}-tag`);
      const title = document.getElementById(`mun-${side}-title`);
      const thesis = document.getElementById(`mun-${side}-thesis`);
      if (media) media.setAttribute('data-lightbox-src', item.image);
      if (img) {
        img.src = asset(item.image);
        img.alt = loc(item, 'title');
      }
      if (tag) tag.textContent = loc(item, 'tag');
      if (title) title.textContent = loc(item, 'title');
      if (thesis) thesis.textContent = loc(item, 'thesis');
    });
  }

  function stepMunichShift(delta) {
    const mu = DATA.munichInteractive;
    if (!mu || !mu.shifts || !mu.shifts.length) return;
    const idx = mu.shifts.findIndex((s) => s.id === state.munichShiftId);
    const nextIdx = (idx + delta + mu.shifts.length) % mu.shifts.length;
    renderMunichShift(mu.shifts[nextIdx].id);
  }

  /* ------------------------------------------------------------------------
     Dresden Signature Interactive: Four Optical Shifts (Museum -> Nature)
     ------------------------------------------------------------------------ */
  function renderDresdenShift(shiftId) {
    const dr = DATA.dresdenInteractive;
    if (!dr || !dr.shifts || !document.getElementById('dresden-trial')) return;
    const shift = dr.shifts.find((s) => s.id === shiftId) || dr.shifts[0];
    state.dresdenShiftId = shift.id;

    document.querySelectorAll('[data-dr-shift]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-dr-shift') === shift.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const headlineEl = document.getElementById('dr-shift-headline');
    if (headlineEl) headlineEl.textContent = loc(shift, 'headline');

    const mapBtn = document.getElementById('dr-jump-map');
    if (mapBtn) mapBtn.setAttribute('data-dr-landmark', shift.landmarkId);

    [
      ['left', shift.left],
      ['right', shift.right]
    ].forEach(([side, item]) => {
      const img = document.getElementById(`dr-${side}-img`);
      const media = img?.closest('.fr-diptych-card__media');
      const tag = document.getElementById(`dr-${side}-tag`);
      const title = document.getElementById(`dr-${side}-title`);
      const thesis = document.getElementById(`dr-${side}-thesis`);
      if (media) media.setAttribute('data-lightbox-src', item.image);
      if (img) {
        img.src = asset(item.image);
        img.alt = loc(item, 'title');
      }
      if (tag) tag.textContent = loc(item, 'tag');
      if (title) title.textContent = loc(item, 'title');
      if (thesis) thesis.textContent = loc(item, 'thesis');
    });
  }

  function stepDresdenShift(delta) {
    const dr = DATA.dresdenInteractive;
    if (!dr || !dr.shifts || !dr.shifts.length) return;
    const idx = dr.shifts.findIndex((s) => s.id === state.dresdenShiftId);
    const nextIdx = (idx + delta + dr.shifts.length) % dr.shifts.length;
    renderDresdenShift(dr.shifts[nextIdx].id);
  }

  function renderJenaShift(shiftId) {
    const jn = DATA.jenaInteractive;
    if (!jn || !jn.shifts || !document.getElementById('jena-trial')) return;
    const shift = jn.shifts.find((s) => s.id === shiftId) || jn.shifts[0];
    state.jenaShiftId = shift.id;

    document.querySelectorAll('[data-jn-shift]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-jn-shift') === shift.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const headlineEl = document.getElementById('jn-shift-headline');
    if (headlineEl) headlineEl.textContent = loc(shift, 'headline');

    const mapBtn = document.getElementById('jn-jump-map');
    if (mapBtn) mapBtn.setAttribute('data-jn-landmark', shift.landmarkId);

    [
      ['left', shift.left],
      ['right', shift.right]
    ].forEach(([side, item]) => {
      const img = document.getElementById(`jn-${side}-img`);
      const media = img?.closest('.fr-diptych-card__media');
      const tag = document.getElementById(`jn-${side}-tag`);
      const title = document.getElementById(`jn-${side}-title`);
      const thesis = document.getElementById(`jn-${side}-thesis`);
      if (media) media.setAttribute('data-lightbox-src', item.image);
      if (img) {
        img.src = asset(item.image);
        img.alt = loc(item, 'title');
      }
      if (tag) tag.textContent = loc(item, 'tag');
      if (title) title.textContent = loc(item, 'title');
      if (thesis) thesis.textContent = loc(item, 'thesis');
    });
  }

  function stepJenaShift(delta) {
    const jn = DATA.jenaInteractive;
    if (!jn || !jn.shifts || !jn.shifts.length) return;
    const idx = jn.shifts.findIndex((s) => s.id === state.jenaShiftId);
    const nextIdx = (idx + delta + jn.shifts.length) % jn.shifts.length;
    renderJenaShift(jn.shifts[nextIdx].id);
  }

  function renderWeimarShift(shiftId) {
    const wm = DATA.weimarInteractive;
    if (!wm || !wm.shifts || !document.getElementById('weimar-trial')) return;
    const shift = wm.shifts.find((s) => s.id === shiftId) || wm.shifts[0];
    state.weimarShiftId = shift.id;

    document.querySelectorAll('[data-wm-shift]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-wm-shift') === shift.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const headlineEl = document.getElementById('wm-shift-headline');
    if (headlineEl) headlineEl.textContent = loc(shift, 'headline');

    const mapBtn = document.getElementById('wm-jump-map');
    if (mapBtn) mapBtn.setAttribute('data-wm-landmark', shift.landmarkId);

    [
      ['left', shift.left],
      ['right', shift.right]
    ].forEach(([side, item]) => {
      const img = document.getElementById(`wm-${side}-img`);
      const media = img?.closest('.fr-diptych-card__media');
      const tag = document.getElementById(`wm-${side}-tag`);
      const title = document.getElementById(`wm-${side}-title`);
      const thesis = document.getElementById(`wm-${side}-thesis`);
      if (media) media.setAttribute('data-lightbox-src', item.image);
      if (img) {
        img.src = asset(item.image);
        img.alt = loc(item, 'title');
      }
      if (tag) tag.textContent = loc(item, 'tag');
      if (title) title.textContent = loc(item, 'title');
      if (thesis) thesis.textContent = loc(item, 'thesis');
    });
  }

  function stepWeimarShift(delta) {
    const wm = DATA.weimarInteractive;
    if (!wm || !wm.shifts || !wm.shifts.length) return;
    const idx = wm.shifts.findIndex((s) => s.id === state.weimarShiftId);
    const nextIdx = (idx + delta + wm.shifts.length) % wm.shifts.length;
    renderWeimarShift(wm.shifts[nextIdx].id);
  }

  function renderFrankfurtOderShift(shiftId) {
    const fo = DATA.frankfurtOderInteractive;
    if (!fo || !fo.shifts || !document.getElementById('frankfurt-oder-trial')) return;
    const shift = fo.shifts.find((s) => s.id === shiftId) || fo.shifts[0];
    state.frankfurtOderShiftId = shift.id;

    document.querySelectorAll('[data-fo-shift]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-fo-shift') === shift.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const headlineEl = document.getElementById('fo-shift-headline');
    if (headlineEl) headlineEl.textContent = loc(shift, 'headline');

    const mapBtn = document.getElementById('fo-jump-map');
    if (mapBtn) mapBtn.setAttribute('data-fo-landmark', shift.landmarkId);

    [
      ['left', shift.left],
      ['right', shift.right]
    ].forEach(([side, item]) => {
      const img = document.getElementById(`fo-${side}-img`);
      const media = img?.closest('.fr-diptych-card__media');
      const tag = document.getElementById(`fo-${side}-tag`);
      const title = document.getElementById(`fo-${side}-title`);
      const thesis = document.getElementById(`fo-${side}-thesis`);
      if (media) media.setAttribute('data-lightbox-src', item.image);
      if (img) {
        img.src = asset(item.image);
        img.alt = loc(item, 'title');
      }
      if (tag) tag.textContent = loc(item, 'tag');
      if (title) title.textContent = loc(item, 'title');
      if (thesis) thesis.textContent = loc(item, 'thesis');
    });
  }

  function stepFrankfurtOderShift(delta) {
    const fo = DATA.frankfurtOderInteractive;
    if (!fo || !fo.shifts || !fo.shifts.length) return;
    const idx = fo.shifts.findIndex((s) => s.id === state.frankfurtOderShiftId);
    const nextIdx = (idx + delta + fo.shifts.length) % fo.shifts.length;
    renderFrankfurtOderShift(fo.shifts[nextIdx].id);
  }

  function renderBerlinArchitectsShift(shiftId) {
    const ba = DATA.berlinArchitectsInteractive;
    if (!ba || !ba.shifts || !document.getElementById('berlin-architects-trial')) return;
    const shift = ba.shifts.find((s) => s.id === shiftId) || ba.shifts[0];
    state.berlinArchitectsShiftId = shift.id;

    document.querySelectorAll('[data-ba-shift]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-ba-shift') === shift.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const headlineEl = document.getElementById('ba-shift-headline');
    if (headlineEl) headlineEl.textContent = loc(shift, 'headline');

    const mapBtn = document.getElementById('ba-jump-map');
    if (mapBtn) mapBtn.setAttribute('data-ba-landmark', shift.landmarkId);

    [
      ['left', shift.left],
      ['right', shift.right]
    ].forEach(([side, item]) => {
      const img = document.getElementById(`ba-${side}-img`);
      const media = img?.closest('.fr-diptych-card__media');
      const tag = document.getElementById(`ba-${side}-tag`);
      const title = document.getElementById(`ba-${side}-title`);
      const thesis = document.getElementById(`ba-${side}-thesis`);
      if (media) media.setAttribute('data-lightbox-src', item.image);
      if (img) {
        img.src = asset(item.image);
        img.alt = loc(item, 'title');
      }
      if (tag) tag.textContent = loc(item, 'tag');
      if (title) title.textContent = loc(item, 'title');
      if (thesis) thesis.textContent = loc(item, 'thesis');
    });
  }

  function stepBerlinArchitectsShift(delta) {
    const ba = DATA.berlinArchitectsInteractive;
    if (!ba || !ba.shifts || !ba.shifts.length) return;
    const idx = ba.shifts.findIndex((s) => s.id === state.berlinArchitectsShiftId);
    const nextIdx = (idx + delta + ba.shifts.length) % ba.shifts.length;
    renderBerlinArchitectsShift(ba.shifts[nextIdx].id);
  }

  function renderBerlinWritersShift(shiftId) {
    const bw = DATA.berlinWritersInteractive;
    if (!bw || !bw.shifts || !document.getElementById('berlin-writers-trial')) return;
    const shift = bw.shifts.find((s) => s.id === shiftId) || bw.shifts[0];
    state.berlinWritersShiftId = shift.id;

    document.querySelectorAll('[data-bw-shift]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-bw-shift') === shift.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    const headlineEl = document.getElementById('bw-shift-headline');
    if (headlineEl) headlineEl.textContent = loc(shift, 'headline');

    const mapBtn = document.getElementById('bw-jump-map');
    if (mapBtn) mapBtn.setAttribute('data-bw-landmark', shift.landmarkId);

    [
      ['left', shift.left],
      ['right', shift.right]
    ].forEach(([side, item]) => {
      const img = document.getElementById(`bw-${side}-img`);
      const media = img?.closest('.fr-diptych-card__media');
      const tag = document.getElementById(`bw-${side}-tag`);
      const title = document.getElementById(`bw-${side}-title`);
      const thesis = document.getElementById(`bw-${side}-thesis`);
      if (media) media.setAttribute('data-lightbox-src', item.image);
      if (img) {
        img.src = asset(item.image);
        img.alt = loc(item, 'title');
      }
      if (tag) tag.textContent = loc(item, 'tag');
      if (title) title.textContent = loc(item, 'title');
      if (thesis) thesis.textContent = loc(item, 'thesis');
    });
  }

  function stepBerlinWritersShift(delta) {
    const bw = DATA.berlinWritersInteractive;
    if (!bw || !bw.shifts || !bw.shifts.length) return;
    const idx = bw.shifts.findIndex((s) => s.id === state.berlinWritersShiftId);
    const nextIdx = (idx + delta + bw.shifts.length) % bw.shifts.length;
    renderBerlinWritersShift(bw.shifts[nextIdx].id);
  }

  /* ------------------------------------------------------------------------
     Hamburg Signature Interactive: Dual-Frame Spotlight 1840 <-> 1843
     ------------------------------------------------------------------------ */
  function updateAutoPlayButtonLabel() {
    const btn = document.getElementById('btn-compare-autoplay');
    if (!btn) return;
    const labels = {
      en: state.compareAutoPlay ? '⏸ Pause Tour' : '▶ Play Spotlight Tour',
      de: state.compareAutoPlay ? '⏸ Tour pausieren' : '▶ Spotlight-Tour starten',
      ru: state.compareAutoPlay ? '⏸ Пауза' : '▶ Кино-обход прожектором',
      ua: state.compareAutoPlay ? '⏸ Пауза' : '▶ Огляд прожектором'
    }[state.lang];
    btn.textContent = labels;
    btn.classList.toggle('is-active', state.compareAutoPlay);
    btn.setAttribute('aria-pressed', String(state.compareAutoPlay));
  }

  function renderSpotlightOverlays() {
    const svg1840 = document.getElementById('spotlight-1840');
    const svg1843 = document.getElementById('spotlight-1843');
    const zoom1840 = document.getElementById('zoom-1840');
    const zoom1843 = document.getElementById('zoom-1843');
    const hs1840 = document.getElementById('hotspots-1840');
    const hs1843 = document.getElementById('hotspots-1843');
    const note1843 = document.getElementById('plate-1843-note');
    if (!svg1840 || !svg1843) return;

    const fc = DATA.faceComparison;
    const onCanvasPersons = fc.persons.filter((p) => p.onCanvas);
    const person = fc.persons.find((p) => p.id === state.activePersonId) || fc.persons[1];
    const hasSpotlight = Boolean(person && person.onCanvas);
    const reduce = prefersReducedMotion();
    const isMain1843 = state.activePlate === 'plate1843a';

    const drawSvg = (svgEl, activePlateOk, faceKey, badgeKey, filterId, maskId) => {
      if (!activePlateOk) {
        svgEl.innerHTML = '';
        return;
      }
      const linesHtml = onCanvasPersons
        .map((p) => {
          const f = p[faceKey];
          const b = p[badgeKey];
          const isAct = p.id === state.activePersonId;
          return `<line x1="${(f.x * 12.15).toFixed(1)}" y1="${(f.y * 10).toFixed(1)}" x2="${(b.x * 12.15).toFixed(1)}" y2="${(b.y * 10).toFixed(1)}" class="spot-leader ${isAct ? 'is-active' : ''}" />`;
        })
        .join('');

      const targetFace = hasSpotlight ? person[faceKey] : null;
      const cx = targetFace ? (targetFace.x * 12.15).toFixed(1) : '600';
      const cy = targetFace ? (targetFace.y * 10).toFixed(1) : '500';
      const maskRectColor = hasSpotlight ? 'rgba(16, 15, 13, 0.70)' : 'rgba(16, 15, 13, 0.25)';

      svgEl.innerHTML = `
        <defs>
          <filter id="${filterId}"><feGaussianBlur stdDeviation="11" /></filter>
          <mask id="${maskId}">
            <rect width="1215" height="1000" fill="white" />
            ${hasSpotlight ? `<circle cx="${cx}" cy="${cy}" r="78" fill="black" filter="url(#${filterId})" />` : ''}
          </mask>
        </defs>
        <rect width="1215" height="1000" fill="${maskRectColor}" ${hasSpotlight ? `mask="url(#${maskId})"` : ''} />
        ${hasSpotlight ? `<circle cx="${cx}" cy="${cy}" r="74" class="spot-halo" />` : ''}
        ${linesHtml}`;
    };

    drawSvg(svg1840, true, 'face1840', 'badge1840', 'spot-blur-40', 'spot-mask-40');
    drawSvg(svg1843, isMain1843, 'face1843', 'badge1843', 'spot-blur-43', 'spot-mask-43');

    // Sync active badge state & pin opacity
    if (hs1840) {
      hs1840.querySelectorAll('[data-person-id]').forEach((el) => {
        el.classList.toggle('is-active', el.getAttribute('data-person-id') === state.activePersonId);
      });
    }
    if (hs1843) {
      hs1843.querySelectorAll('[data-person-id]').forEach((el) => {
        el.classList.toggle('is-active', el.getAttribute('data-person-id') === state.activePersonId);
      });
    }

    if (note1843) {
      if (isMain1843) {
        note1843.hidden = true;
      } else {
        note1843.textContent = {
          en: 'No identified portrait markers on this archival plate',
          de: 'Keine nummerierten Porträt-Marker auf dieser Platte',
          ru: 'На этой архивной пластине нет индивидуальной разметки лиц',
          ua: 'На цій архівній пластині немає індивідуальної розмітки облич'
        }[state.lang];
        note1843.hidden = false;
      }
    }

    // Gentle synchronized spotlight zoom on both frames
    const applyGentleZoom = (wrapEl, enabled, pt) => {
      if (!wrapEl) return;
      if (!enabled || !hasSpotlight || reduce || !pt) {
        wrapEl.style.transformOrigin = '50% 50%';
        wrapEl.style.transform = 'scale(1)';
      } else {
        wrapEl.style.transformOrigin = `${pt.x}% ${pt.y}%`;
        wrapEl.style.transform = 'scale(1.14)';
      }
    };
    applyGentleZoom(zoom1840, true, person && person.face1840);
    applyGentleZoom(zoom1843, isMain1843, person && person.face1843);
  }

  function renderCompareModule() {
    if (!document.getElementById('compare-pins-view')) return;
    const fc = DATA.faceComparison;
    const tr = DATA.i18n[state.lang].compare;

    const plateMap = {
      plate1843a: fc.daguerreotype1843a || fc.plate1843a,
      plate1843b: fc.daguerreotype1843b || fc.plate1843b,
      plate1842ruins: fc.daguerreotype1842ruins || fc.plate1842ruins
    };
    const img1843 = document.getElementById('compare-1843-img');
    img1843.src = asset(plateMap[state.activePlate] || fc.daguerreotype1843a);

    const switcher = document.getElementById('plate-switcher');
    switcher.innerHTML = ['plate1843a', 'plate1843b', 'plate1842ruins']
      .map(
        (key) => `
      <button type="button" class="plate-switch-btn ${state.activePlate === key ? 'is-active' : ''}" data-plate="${key}">
        ${tr.plateButtons[key]}
      </button>`
      )
      .join('');

    const onCanvasPersons = fc.persons.filter((p) => p.onCanvas);
    document.getElementById('hotspots-1840').innerHTML = onCanvasPersons
      .map(
        (p) => `
      <button type="button" class="hotspot-pin ${p.id === state.activePersonId ? 'is-active' : ''}" style="left:${p.badge1840.x}%; top:${p.badge1840.y}%;" data-person-id="${p.id}" title="${loc(p, 'name')}">${p.num}</button>`
      )
      .join('');

    document.getElementById('hotspots-1843').innerHTML =
      state.activePlate === 'plate1843a'
        ? onCanvasPersons
            .map(
              (p) => `
      <button type="button" class="hotspot-pin ${p.id === state.activePersonId ? 'is-active' : ''}" style="left:${p.badge1843.x}%; top:${p.badge1843.y}%;" data-person-id="${p.id}" title="${loc(p, 'name')}">${p.num}</button>`
            )
            .join('')
        : '';

    document.getElementById('person-selector').innerHTML = fc.persons
      .map(
        (p) => `
      <button type="button" class="hero-chip ${p.id === state.activePersonId ? 'is-active' : ''}" data-person-id="${p.id}">
        <span>${p.num}</span> ${loc(p, 'name')}
      </button>`
      )
      .join('');

    updateActivePersonUI();
  }

  function updateActivePersonUI() {
    const dossierEl = document.getElementById('person-dossier');
    if (!dossierEl) return;
    const fc = DATA.faceComparison;

    document.querySelectorAll('[data-person-id]').forEach((el) => {
      el.classList.toggle('is-active', el.getAttribute('data-person-id') === state.activePersonId);
    });

    const person = fc.persons.find((p) => p.id === state.activePersonId) || fc.persons[1];
    const lbl1840 = { ru: '1840 · КИСТЬ ГЮНТЕРА ГЕНСЛЕРА', ua: '1840 · ПЕНЗЕЛЬ ГЕНСЛЕРА', de: '1840 · GEMÄLDE GENSLER', en: '1840 · GENSLER PAINTING' }[state.lang];
    const lbl1843 = { ru: '6 МАЯ 1843 · СЕРЕБРО ДАГЕРОТИПА', ua: '6 ТРАВНЯ 1843 · СРІБЛО', de: '6. MAI 1843 · DAGUERREOTYPIE', en: 'MAY 6, 1843 · DAGUERREOTYPE' }[state.lang];
    const lblWorks = { ru: 'Основные работы и артефакты маршрута', ua: 'Основні роботи та артефакти', de: 'Hauptwerke & Exponate', en: 'Major Works & Artifacts' }[state.lang];

    dossierEl.innerHTML = `
      <div class="person-dossier__head">
        <h3>${person.num}. ${loc(person, 'name')} <small class="mono-label">(${person.years})</small></h3>
        <span class="mono-label">${loc(person, 'role')}</span>
      </div>
      <p class="person-bio-text">${loc(person, 'bio')}</p>
      <blockquote class="trial-excerpt">${loc(person, 'trialExcerpt')}</blockquote>
      <div class="person-dossier__cols">
        <div class="person-dossier__col"><h4>${lbl1840}</h4><p>${loc(person, 'desc1840')}</p></div>
        <div class="person-dossier__col"><h4>${lbl1843}</h4><p>${loc(person, 'desc1843')}</p></div>
      </div>
      <div class="person-works-wrap">
        <h4>${lblWorks}</h4>
        <div class="person-works-grid">
          ${person.works
            .map(
              (w) => `
            <div class="work-chip">
              <img src="${asset(w.thumb)}" alt="${w.title}" loading="lazy" />
              <div><strong>${w.title}</strong><small>${w.museum}</small></div>
            </div>`
            )
            .join('')}
        </div>
      </div>`;

    renderSpotlightOverlays();
  }

  function setMobileCompareYear(yr) {
    state.mobileCompareYear = yr === '1843' ? '1843' : '1840';
    const wrap = document.getElementById('compare-pins-view');
    if (wrap) {
      wrap.classList.toggle('is-show-1840', state.mobileCompareYear === '1840');
      wrap.classList.toggle('is-show-1843', state.mobileCompareYear === '1843');
    }
    document.querySelectorAll('[data-compare-year]').forEach((btn) => {
      const match = btn.getAttribute('data-compare-year') === state.mobileCompareYear;
      btn.classList.toggle('is-active', match);
      btn.setAttribute('aria-selected', match ? 'true' : 'false');
    });
  }

  function restartCompareTourBar() {
    const bar = document.getElementById('compare-tour-bar');
    if (!bar) return;
    bar.style.transition = 'none';
    bar.style.width = '0%';
    if (!state.compareAutoPlay) return;
    void bar.offsetWidth;
    bar.style.transition = 'width 3.6s linear';
    bar.style.width = '100%';
  }

  function startCompareAutoTour() {
    stopCompareAutoTour();
    if (!state.compareAutoPlay || prefersReducedMotion()) return;
    const canvasIds = DATA.faceComparison.persons.filter((p) => p.onCanvas).map((p) => p.id);
    if (!canvasIds.length) return;
    restartCompareTourBar();
    state.compareTimer = setInterval(() => {
      if (!state.compareAutoPlay) return;
      const cur = canvasIds.indexOf(state.activePersonId);
      state.activePersonId = canvasIds[(cur + 1) % canvasIds.length];
      if (state.activePlate !== 'plate1843a') {
        state.activePlate = 'plate1843a';
        renderCompareModule();
      } else {
        updateActivePersonUI();
      }
      restartCompareTourBar();
    }, 3600);
  }

  function stopCompareAutoTour() {
    if (state.compareTimer) {
      clearInterval(state.compareTimer);
      state.compareTimer = null;
    }
    const bar = document.getElementById('compare-tour-bar');
    if (bar) {
      bar.style.transition = 'none';
      bar.style.width = '0%';
    }
  }

  /* ------------------------------------------------------------------------
     Mobile Sticky CTA Bar (Silky fade after Hero, hides at Ticket Form)
     ------------------------------------------------------------------------ */
  function initMobileStickyCta() {
    const bar = document.getElementById('mobile-sticky-cta');
    const hero = document.getElementById('hero-section');
    const ticket = document.getElementById('ticket-section');
    if (!bar || !hero || !ticket || !('IntersectionObserver' in window)) return;

    let heroVisible = true;
    let ticketVisible = false;

    const syncBar = () => {
      const show = !heroVisible && !ticketVisible;
      bar.classList.toggle('is-visible', show);
      bar.setAttribute('aria-hidden', String(!show));
    };

    const heroObs = new IntersectionObserver(
      (entries) => {
        heroVisible = entries[0].isIntersecting;
        syncBar();
      },
      { threshold: 0 }
    );
    const ticketObs = new IntersectionObserver(
      (entries) => {
        ticketVisible = entries[0].isIntersecting;
        syncBar();
      },
      { threshold: 0.05 }
    );
    heroObs.observe(hero);
    ticketObs.observe(ticket);
  }

  /* ------------------------------------------------------------------------
     Fahrkarte Pre-Registration Form: Validation, Ticket Stub & Stamp
     ------------------------------------------------------------------------ */
  function buildTicketMessage() {
    const citySel = document.getElementById('f-city');
    const cityId = (citySel && citySel.value) || state.activeCityId;
    const city = DATA.cities.find((c) => c.id === cityId) || DATA.cities[0];
    const seats = (document.getElementById('f-seats') && document.getElementById('f-seats').value) || '1';
    const groupLang = (document.getElementById('f-lang') && document.getElementById('f-lang').value) || 'EN';
    const guestFallback = { ru: 'Гость', ua: 'Гість', de: 'Gast', en: 'Guest' }[state.lang];
    const nameEl = document.getElementById('f-name');
    const contactEl = document.getElementById('f-contact');
    const commentEl = document.getElementById('f-comment');
    const name = (nameEl && nameEl.value.trim()) || guestFallback;
    const contact = (contactEl && contactEl.value.trim()) || '—';
    const comment = (commentEl && commentEl.value.trim()) || '';
    const cityDur = loc(city, 'duration') || DATA.i18n[state.lang].tariffs.ticketLabels.formatValue;

    const msgDict = {
      en: { head: 'EXPEDITION PRE-REGISTRATION · 2027', city: 'City', dates: 'Dates', format: 'Format', seats: 'Seats', lang: 'Group language', name: 'Name', contact: 'Contact', comment: 'Comment', src: 'Source' },
      de: { head: 'VORANMELDUNG EXPEDITION · 2027', city: 'Stadt', dates: 'Termine', format: 'Format', seats: 'Plätze', lang: 'Gruppensprache', name: 'Name', contact: 'Kontakt', comment: 'Kommentar', src: 'Quelle' },
      ru: { head: 'ПРЕДЗАПИСЬ НА ЭКСПЕДИЦИЮ · 2027', city: 'Город', dates: 'Даты', format: 'Формат', seats: 'Количество мест', lang: 'Язык группы', name: 'Имя', contact: 'Контакт', comment: 'Комментарий', src: 'Источник' },
      ua: { head: 'ПЕРЕДЗАПИС НА ЕКСПЕДИЦІЮ · 2027', city: 'Місто', dates: 'Дати', format: 'Формат', seats: 'Кількість місць', lang: 'Мова групи', name: 'Ім’я', contact: 'Контакт', comment: 'Коментар', src: 'Джерело' }
    }[state.lang];

    const lines = [
      msgDict.head,
      `${msgDict.city}: ${loc(city, 'name')} (${fmtIssue(city.issueNo)})`,
      `${msgDict.dates}: ${loc(city, 'dates')}`,
      `${msgDict.format}: ${cityDur}`,
      `${msgDict.seats}: ${seats}`,
      `${msgDict.lang}: ${groupLang}`,
      `${msgDict.name}: ${name}`,
      `${msgDict.contact}: ${contact}`
    ];
    if (comment) lines.push(`${msgDict.comment}: ${comment}`);
    lines.push(`${msgDict.src}: ${getTrafficSource()} · ${window.location.pathname || '/'}`);

    return { text: lines.join('\n'), city, seats, groupLang, name, cityDur };
  }

  function updateTicketPreview() {
    if (!document.getElementById('tp-city')) return;
    const { city, seats, groupLang, name, cityDur } = buildTicketMessage();
    const issueEl = document.getElementById('tp-issue');
    const cityEl = document.getElementById('tp-city');
    const datesEl = document.getElementById('tp-dates');
    const fmtEl = document.getElementById('tp-format');
    const lblGroupEl = document.getElementById('tp-label-group');
    const groupEl = document.getElementById('tp-group');
    const personEl = document.getElementById('tp-person');
    const serialEl = document.getElementById('tp-serial');
    const stubSeatsEl = document.getElementById('tp-stub-seats');

    const tr = DATA.i18n[state.lang];
    const hub = tr.hub || {};
    const tLabels = (tr.tariffs && tr.tariffs.ticketLabels) || {};
    if (issueEl) issueEl.textContent = fmtIssueSpaced(city.issueNo);
    if (cityEl) cityEl.textContent = loc(city, 'name');
    if (datesEl) datesEl.textContent = loc(city, 'dates');
    if (fmtEl) fmtEl.textContent = cityDur;
    if (lblGroupEl) {
      lblGroupEl.textContent = city.isFamilyRoute
        ? (hub.familyMeta && hub.familyMeta.ageLabel) || tLabels.group || ''
        : tLabels.group || '';
    }
    if (groupEl) {
      groupEl.textContent = city.isFamilyRoute
        ? loc(city, 'ageRange') || tLabels.groupValue || ''
        : tLabels.groupValue || '';
    }
    if (personEl) personEl.textContent = `${name} · ${seats} · ${groupLang}`;
    if (serialEl) serialEl.textContent = `SER. 2027-${city.id.slice(0, 3).toUpperCase()}-${city.issueNo}`;
    if (stubSeatsEl) stubSeatsEl.textContent = `${seats} · ${groupLang}`;
  }

  function clearFieldError(inputId, errId) {
    const inp = document.getElementById(inputId);
    const err = document.getElementById(errId);
    if (inp) inp.setAttribute('aria-invalid', 'false');
    if (err) err.textContent = '';
  }

  function validateFahrkarteForm() {
    const nameEl = document.getElementById('f-name');
    const contactEl = document.getElementById('f-contact');
    const errNameEl = document.getElementById('err-name');
    const errContactEl = document.getElementById('err-contact');
    const msgs = {
      en: {
        name: 'Please enter your name (at least 2 characters).',
        contactReq: 'Please enter a Telegram @username, e-mail, or phone.',
        contactFmt: 'Use @username, email@domain.com, or a phone number.'
      },
      de: {
        name: 'Bitte geben Sie Ihren Namen ein (mind. 2 Zeichen).',
        contactReq: 'Bitte Telegram-@username, E-Mail oder Telefon angeben.',
        contactFmt: 'Format: @username, E-Mail-Adresse oder Telefonnummer.'
      },
      ru: {
        name: 'Пожалуйста, укажите имя (минимум 2 символа).',
        contactReq: 'Укажите Telegram @username, E-mail или телефон.',
        contactFmt: 'Формат: @username, name@email.com или телефон.'
      },
      ua: {
        name: 'Будь ласка, вкажіть ім’я (щонайменше 2 символи).',
        contactReq: 'Вкажіть Telegram @username, E-mail або телефон.',
        contactFmt: 'Формат: @username, name@email.com або телефон.'
      }
    }[state.lang];

    let firstInvalid = null;
    const nameVal = (nameEl && nameEl.value.trim()) || '';
    if (nameVal.length < 2) {
      if (nameEl) {
        nameEl.setAttribute('aria-invalid', 'true');
        firstInvalid = firstInvalid || nameEl;
      }
      if (errNameEl) errNameEl.textContent = msgs.name;
    } else {
      clearFieldError('f-name', 'err-name');
    }

    const contactVal = (contactEl && contactEl.value.trim()) || '';
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contactVal);
    const isTg = /^@?[a-zA-Z0-9_]{4,32}$/.test(contactVal);
    const digitsCount = contactVal.replace(/\D/g, '').length;
    const isPhone = digitsCount >= 6 && /^[+\d()\s-]{6,}$/.test(contactVal);

    if (!contactVal) {
      if (contactEl) {
        contactEl.setAttribute('aria-invalid', 'true');
        firstInvalid = firstInvalid || contactEl;
      }
      if (errContactEl) errContactEl.textContent = msgs.contactReq;
    } else if (!isEmail && !isTg && !isPhone) {
      if (contactEl) {
        contactEl.setAttribute('aria-invalid', 'true');
        firstInvalid = firstInvalid || contactEl;
      }
      if (errContactEl) errContactEl.textContent = msgs.contactFmt;
    } else {
      clearFieldError('f-contact', 'err-contact');
    }

    if (firstInvalid) {
      firstInvalid.focus({ preventScroll: false });
      return false;
    }
    return true;
  }

  function stampTicket(label) {
    const stampEl = document.getElementById('ticket-stamp');
    if (!stampEl) return;
    stampEl.textContent = label;
    stampEl.classList.remove('is-stamped');
    stampEl.hidden = false;
    void stampEl.offsetWidth;
    stampEl.classList.add('is-stamped');
  }

  function renderDirectFallbackActions(payloadText, city) {
    const wrap = document.getElementById('ticket-direct-actions');
    if (!wrap) return;
    const tr = DATA.i18n[state.lang].tariffs.form;
    const handle = (DATA.meta && DATA.meta.telegramBot && DATA.meta.telegramBot.fallbackHandle) || 'Grygoryshyn';
    const rawEmail = (DATA.legal && DATA.legal.email && !String(DATA.legal.email).includes('['))
      ? DATA.legal.email
      : 'grigorishinsv@gmail.com';
    const subject = `${loc(city, 'name')} 2027 · ${DATA.i18n[state.lang].tariffs.ticketTitle}`;
    const emailLbl = { en: 'Send via E-mail', de: 'Per E-Mail senden', ru: 'Отправить на E-mail', ua: 'Надіслати на E-mail' }[state.lang];

    wrap.innerHTML = `
      <a href="https://t.me/${encodeURIComponent(handle)}?text=${encodeURIComponent(payloadText)}" target="_blank" rel="noopener noreferrer" class="btn btn--primary">${tr.openDirectBtn}</a>
      <a href="mailto:${encodeURIComponent(rawEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(payloadText)}" class="btn btn--outline">${emailLbl}</a>
      <button type="button" class="pill-btn" id="btn-copy-generated">${tr.copyBtn}</button>`;
    wrap.hidden = false;

    const copyBtn = document.getElementById('btn-copy-generated');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const statusEl = document.getElementById('bot-status');
        try {
          await navigator.clipboard.writeText(payloadText);
          if (statusEl) statusEl.textContent = tr.copied;
        } catch {
          if (statusEl) statusEl.textContent = tr.sentWarn;
        }
      });
    }
  }

  let registrationScrollId = 0;

  function scrollIntoViewAsync(element, options) {
    const result = element.scrollIntoView(options);
    if (result instanceof Promise) return result;
    return new Promise((resolve) => {
      let timerId;
      const finish = () => {
        clearTimeout(timerId);
        window.removeEventListener('scrollend', finish);
        window.removeEventListener('scroll', onScroll);
        resolve();
      };
      const onScroll = () => {
        clearTimeout(timerId);
        timerId = setTimeout(finish, 120);
      };
      window.addEventListener('scrollend', finish, { once: true });
      window.addEventListener('scroll', onScroll, { passive: true });
      timerId = setTimeout(finish, 140);
    });
  }

  async function scrollToRegistrationForm(flashPrefill = false) {
    const target = document.getElementById('ticket-section');
    if (!target) return;
    const scrollId = ++registrationScrollId;
    await scrollIntoViewAsync(target, { behavior: 'smooth', block: 'start' });
    if (scrollId !== registrationScrollId) return;
    if (flashPrefill) {
      const fCity = document.getElementById('f-city');
      const aside = document.getElementById('ticket-preview-aside');
      [fCity, aside].forEach((el) => {
        if (!el) return;
        el.classList.remove('is-prefill-flash');
        void el.offsetWidth;
        el.classList.add('is-prefill-flash');
      });
    }
    const nameInput = document.getElementById('f-name');
    if (nameInput) nameInput.focus({ preventScroll: true });
  }

  async function submitFahrkarte() {
    if (!validateFahrkarteForm()) return;

    const statusEl = document.getElementById('bot-status');
    const directEl = document.getElementById('ticket-direct-actions');
    const tr = DATA.i18n[state.lang].tariffs.form;
    const { text: payloadText, city } = buildTicketMessage();

    if (statusEl) statusEl.textContent = tr.sending;
    if (directEl) directEl.hidden = true;

    const endpoint = DATA.siteConfig && DATA.siteConfig.formEndpoint;
    if (endpoint) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: payloadText })
        });
        if (res.ok) {
          if (statusEl) statusEl.textContent = tr.sentOk;
          stampTicket({ en: 'PRE-REGISTERED', de: 'VORGEMERKT', ru: 'ПРЕДЗАПИСЬ', ua: 'ПЕРЕДЗАПИС' }[state.lang]);
          return;
        }
      } catch {}
    }

    if (statusEl) statusEl.textContent = tr.sentWarn;
    stampTicket({ en: 'TICKET READY', de: 'BEREIT', ru: 'БИЛЕТ ГОТОВ', ua: 'КВИТОК ГОТОВИЙ' }[state.lang]);
    renderDirectFallbackActions(payloadText, city);
  }

  /* ------------------------------------------------------------------------
     Native <dialog> Lightbox (no empty src="" in DOM)
     ------------------------------------------------------------------------ */
  const dialog = document.getElementById('artifact-dialog');

  function openLightboxById(artifactId) {
    if (!dialog) return;
    const list = getAllArtifacts();
    const idx = list.findIndex((a) => a.id === artifactId);
    if (idx === -1) return;
    state.lightboxList = list;
    state.lightboxIndex = idx;
    renderLightboxContent();
    if (!dialog.open) dialog.showModal();
  }

  function openLightboxBySrc(src) {
    const list = getAllArtifacts();
    const idx = list.findIndex((a) => a.src === src || asset(a.src) === src);
    if (idx !== -1) openLightboxById(list[idx].id);
  }

  function renderLightboxContent() {
    const item = state.lightboxList[state.lightboxIndex];
    if (!item) return;
    const imgEl = document.getElementById('dialog-img');
    document.getElementById('dialog-meta').textContent = `${item.dayRef} · ${item.year} · (${state.lightboxIndex + 1}/${state.lightboxList.length})`;
    if (imgEl) {
      imgEl.src = asset(item.src);
      imgEl.alt = loc(item, 'title');
      imgEl.hidden = false;
    }
    document.getElementById('dialog-title').textContent = loc(item, 'title');
    document.getElementById('dialog-author').textContent = loc(item, 'author');
    document.getElementById('dialog-note').textContent = loc(item, 'note');
  }

  function stepLightbox(delta) {
    if (!state.lightboxList.length) return;
    state.lightboxIndex = (state.lightboxIndex + delta + state.lightboxList.length) % state.lightboxList.length;
    renderLightboxContent();
  }

  /* ------------------------------------------------------------------------
     City Selection Synchronization
     ------------------------------------------------------------------------ */
  function selectCity(cityId, { syncForm = true, flyToCity = false, scrollTab = false } = {}) {
    const city = DATA.cities.find((c) => c.id === cityId);
    if (!city) return;

    state.activeCityId = cityId;
    if (state.activeTrack === 'all') {
      state.allCalScope = city.hasFixedDates === false ? 'undated' : 'dated';
    }
    setAccentColor(city.accentColor);

    const coordsEl = document.getElementById('map-active-coords');
    if (coordsEl) coordsEl.textContent = city.coords;

    renderHomeHub();
    if (scrollTab) renderCalendarRibbon(true);

    if (city.has3DMap) {
      state.active3DCityId = cityId;
      renderLandmarksDock();
    }

    if (flyToCity && city.has3DMap) {
      flyToCity3D(cityId);
    } else if (state.mapLoaded && state.dioramaStage) {
      updateMap3DButtonsText();
      if (PAGE_TYPE === 'home') {
        state.dioramaStage.focusCountryCity(cityId);
      }
    } else {
      updateMap3DButtonsText();
    }

    if (syncForm) {
      const fCity = document.getElementById('f-city');
      if (fCity) fCity.value = cityId;
      updateTicketPreview();
    }
  }

  /* ------------------------------------------------------------------------
     Event Delegation & Bindings
     ------------------------------------------------------------------------ */
  function bindEvents() {
    const menuBtn = document.getElementById('mobile-menu-btn');
    const drawer = document.getElementById('mobile-drawer');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', () => {
        const expanded = menuBtn.getAttribute('aria-expanded') === 'true';
        menuBtn.setAttribute('aria-expanded', String(!expanded));
        drawer.hidden = expanded;
      });
      drawer.addEventListener('click', (e) => {
        if (e.target.tagName === 'A') {
          drawer.hidden = true;
          menuBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    const home3dToggle = document.getElementById('btn-home-3d-toggle');
    if (home3dToggle) {
      home3dToggle.addEventListener('click', () => {
        if (state.mapView === 'city') {
          flyToGermanyMacro();
        } else {
          const cur = getActiveCity();
          const targetId = cur && cur.has3DMap ? cur.id : state.active3DCityId || 'stuttgart';
          selectCity(targetId, { syncForm: true, flyToCity: true, scrollTab: true });
        }
      });
    }

    const fireBtn = document.getElementById('btn-toggle-fire');
    if (fireBtn) {
      fireBtn.addEventListener('click', () => {
        if (state.dioramaStage && state.dioramaStage.toggleFireLayer) {
          const isOn = state.dioramaStage.toggleFireLayer();
          fireBtn.classList.toggle('is-active', isOn);
          fireBtn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
        }
      });
    }

    const orbitBtn = document.getElementById('btn-orbit-3d');
    if (orbitBtn) {
      orbitBtn.addEventListener('click', () => {
        if (state.dioramaStage) state.dioramaStage.rotateAngleStep();
      });
    }

    const ovPrev = document.getElementById('ov-prev');
    const ovNext = document.getElementById('ov-next');
    if (ovPrev) ovPrev.addEventListener('click', () => stepLandmarkInspector(-1));
    if (ovNext) ovNext.addEventListener('click', () => stepLandmarkInspector(1));

    const tlAuto = document.getElementById('btn-timeloop-auto');
    if (tlAuto) tlAuto.addEventListener('click', () => toggleTimeLoopAuto());

    // Bidirectional hover sync + roving-tabindex ArrowLeft/ArrowRight/Home/End keyboard navigation on Calendar Ribbon
    const calRibbon = document.getElementById('calendar-ribbon');
    if (calRibbon) {
      calRibbon.addEventListener('mouseover', (e) => {
        const tile = e.target.closest('.cal-tile');
        if (tile && state.dioramaStage && state.dioramaStage.setHoveredCity) {
          state.dioramaStage.setHoveredCity(tile.getAttribute('data-select-city'));
        }
      });
      calRibbon.addEventListener('mouseout', (e) => {
        const tile = e.target.closest('.cal-tile');
        if (!tile) return;
        const related = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('.cal-tile') : null;
        if (related !== tile && state.dioramaStage && state.dioramaStage.setHoveredCity) {
          state.dioramaStage.setHoveredCity(related ? related.getAttribute('data-select-city') : null);
        }
      });
      calRibbon.addEventListener('keydown', (e) => {
        const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
        if (!keys.includes(e.key)) return;
        const tiles = Array.from(calRibbon.querySelectorAll('.cal-tile[data-select-city]'));
        const curIdx = tiles.indexOf(e.target.closest('.cal-tile'));
        if (curIdx === -1 || !tiles.length) return;
        e.preventDefault();
        let nextIdx = curIdx;
        if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % tiles.length;
        else if (e.key === 'ArrowLeft') nextIdx = (curIdx - 1 + tiles.length) % tiles.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tiles.length - 1;
        const nextTile = tiles[nextIdx];
        const nextCityId = nextTile.getAttribute('data-select-city');
        if (state.activeTrack !== 'all' && nextTile.getAttribute('data-city-track') !== state.activeTrack) {
          setTrackLens('all', 'hub');
        }
        selectCity(nextCityId, { syncForm: true, flyToCity: false, scrollTab: true });
        nextTile.focus();
      });
    }

    // Delegated clicks
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-city-link]')) return;

      const lensBtn = e.target.closest('[data-track-lens]');
      if (lensBtn) {
        let anchorSource = null;
        if (lensBtn.closest('#hub')) {
          anchorSource = 'hub';
          ensureMapEngineLoaded();
        } else if (lensBtn.closest('#routes')) {
          anchorSource = 'routes';
        } else if (lensBtn.closest('#hero-section')) {
          e.preventDefault();
          anchorSource = 'routes';
        }
        setTrackLens(lensBtn.getAttribute('data-track-lens'), anchorSource);
        return;
      }

      if (e.target.closest('#btn-routes-expand')) {
        state.routesExpanded = !state.routesExpanded;
        syncRoutesCatalogue();
        return;
      }

      const calScopeBtn = e.target.closest('[data-cal-scope]');
      if (calScopeBtn) {
        const nextScope = calScopeBtn.getAttribute('data-cal-scope') === 'undated' ? 'undated' : 'dated';
        if (state.allCalScope !== nextScope) {
          state.allCalScope = nextScope;
          const scopeCities = getCalendarCities();
          if (scopeCities.length && !scopeCities.some((c) => c.id === state.activeCityId)) {
            selectCity(scopeCities[0].id, { syncForm: true, flyToCity: false, scrollTab: false });
          } else {
            renderCalendarRibbon(false);
          }
        }
        return;
      }

      const spThinkerBtn = e.target.closest('[data-sp-thinker]');
      if (spThinkerBtn) {
        renderStuttgartPhilThinker(spThinkerBtn.getAttribute('data-sp-thinker'));
        return;
      }

      const spMapBtn = e.target.closest('[data-sp-landmark]');
      if (spMapBtn) {
        const lmId = spMapBtn.getAttribute('data-sp-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const previewBtn = e.target.closest('[data-preview-3d]');
      if (previewBtn) {
        e.stopPropagation();
        const cid = previewBtn.getAttribute('data-preview-3d');
        selectCity(cid, { syncForm: true, flyToCity: true, scrollTab: false });
        return;
      }

      const dockBtn = e.target.closest('[data-dock-landmark]');
      if (dockBtn) {
        focusLandmark3D(dockBtn.getAttribute('data-dock-landmark'));
        return;
      }

      const homeStepBtn = e.target.closest('[data-home-step-lm]');
      if (homeStepBtn) {
        const delta = parseInt(homeStepBtn.getAttribute('data-home-step-lm'), 10) || 1;
        stepLandmarkInspector(delta);
        return;
      }

      if (e.target.closest('[data-home-back-country]')) {
        flyToGermanyMacro();
        return;
      }

      const selectOnly = e.target.closest('[data-select-city]');
      if (selectOnly) {
        const cid = selectOnly.getAttribute('data-select-city');
        const trkId = selectOnly.getAttribute('data-city-track');
        if (state.activeTrack !== 'all' && trkId && trkId !== state.activeTrack) {
          setTrackLens('all', 'hub');
        }
        const fromTile = selectOnly.classList.contains('cal-tile');
        selectCity(cid, { syncForm: true, flyToCity: false, scrollTab: fromTile });
        return;
      }

      const prefillBtn = e.target.closest('[data-prefill-city]');
      if (prefillBtn) {
        selectCity(prefillBtn.getAttribute('data-prefill-city'), { syncForm: true, flyToCity: false });
        scrollToRegistrationForm(true);
        return;
      }

      const tabBtn = e.target.closest('[data-dossier-tab]');
      if (tabBtn) {
        state.dossierTab = tabBtn.getAttribute('data-dossier-tab');
        renderDossier();
        return;
      }

      const archBtn = e.target.closest('[data-archive-filter]');
      if (archBtn) {
        state.archiveFilter = archBtn.getAttribute('data-archive-filter');
        renderDossier();
        return;
      }

      const tlNode = e.target.closest('[data-tl-node]');
      if (tlNode) {
        if (state.timeLoopAuto) toggleTimeLoopAuto();
        renderStuttgartTimeNode(tlNode.getAttribute('data-tl-node'));
        return;
      }

      const tlMapBtn = e.target.closest('[data-tl-landmark]');
      if (tlMapBtn) {
        const lmId = tlMapBtn.getAttribute('data-tl-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const veilLayerBtn = e.target.closest('[data-veil-layer]');
      if (veilLayerBtn) {
        renderBerlinVeilLayer(veilLayerBtn.getAttribute('data-veil-layer'));
        return;
      }

      if (e.target.closest('#veil-next-menzel')) {
        renderBerlinVeilLayer('menzel');
        return;
      }

      if (e.target.closest('#btn-veil-back')) {
        renderBerlinVeilLayer('l1');
        setBerlinVeilPos(state.berlinVeilPos || 52);
        return;
      }

      const veilMapBtn = e.target.closest('[data-veil-landmark]');
      if (veilMapBtn) {
        const lmId = veilMapBtn.getAttribute('data-veil-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const frPlateBtn = e.target.closest('[data-fr-plate]');
      if (frPlateBtn) {
        if (state.frankfurtAutoPlay) toggleFrankfurtAutoPlay();
        renderFrankfurtPlate(frPlateBtn.getAttribute('data-fr-plate'));
        return;
      }

      if (e.target.closest('#fr-prev')) {
        if (state.frankfurtAutoPlay) toggleFrankfurtAutoPlay();
        stepFrankfurtPlate(-1);
        return;
      }

      if (e.target.closest('#fr-next')) {
        if (state.frankfurtAutoPlay) toggleFrankfurtAutoPlay();
        stepFrankfurtPlate(1);
        return;
      }

      if (e.target.closest('#btn-fr-auto')) {
        toggleFrankfurtAutoPlay();
        return;
      }

      const frMapBtn = e.target.closest('[data-fr-landmark]');
      if (frMapBtn) {
        const lmId = frMapBtn.getAttribute('data-fr-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const frDipBtn = e.target.closest('[data-fr-diptych]');
      if (frDipBtn) {
        renderFrankfurtDiptych(frDipBtn.getAttribute('data-fr-diptych'));
        return;
      }

      const dusShiftBtn = e.target.closest('[data-dus-shift]');
      if (dusShiftBtn) {
        renderDusseldorfShift(dusShiftBtn.getAttribute('data-dus-shift'));
        return;
      }

      if (e.target.closest('#dus-prev')) {
        stepDusseldorfShift(-1);
        return;
      }

      if (e.target.closest('#dus-next')) {
        stepDusseldorfShift(1);
        return;
      }

      const dusMapBtn = e.target.closest('[data-dus-landmark]');
      if (dusMapBtn) {
        const lmId = dusMapBtn.getAttribute('data-dus-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const vieShiftBtn = e.target.closest('[data-vie-shift]');
      if (vieShiftBtn) {
        renderViennaShift(vieShiftBtn.getAttribute('data-vie-shift'));
        return;
      }

      if (e.target.closest('#vie-prev')) {
        stepViennaShift(-1);
        return;
      }

      if (e.target.closest('#vie-next')) {
        stepViennaShift(1);
        return;
      }

      const vieMapBtn = e.target.closest('[data-vie-landmark]');
      if (vieMapBtn) {
        const lmId = vieMapBtn.getAttribute('data-vie-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const munShiftBtn = e.target.closest('[data-mun-shift]');
      if (munShiftBtn) {
        renderMunichShift(munShiftBtn.getAttribute('data-mun-shift'));
        return;
      }

      if (e.target.closest('#mun-prev')) {
        stepMunichShift(-1);
        return;
      }

      if (e.target.closest('#mun-next')) {
        stepMunichShift(1);
        return;
      }

      const munMapBtn = e.target.closest('[data-mun-landmark]');
      if (munMapBtn) {
        const lmId = munMapBtn.getAttribute('data-mun-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const drShiftBtn = e.target.closest('[data-dr-shift]');
      if (drShiftBtn) {
        renderDresdenShift(drShiftBtn.getAttribute('data-dr-shift'));
        return;
      }

      if (e.target.closest('#dr-prev')) {
        stepDresdenShift(-1);
        return;
      }

      if (e.target.closest('#dr-next')) {
        stepDresdenShift(1);
        return;
      }

      const drMapBtn = e.target.closest('[data-dr-landmark]');
      if (drMapBtn) {
        const lmId = drMapBtn.getAttribute('data-dr-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const jnShiftBtn = e.target.closest('[data-jn-shift]');
      if (jnShiftBtn) {
        renderJenaShift(jnShiftBtn.getAttribute('data-jn-shift'));
        return;
      }

      if (e.target.closest('#jn-prev')) {
        stepJenaShift(-1);
        return;
      }

      if (e.target.closest('#jn-next')) {
        stepJenaShift(1);
        return;
      }

      const jnMapBtn = e.target.closest('[data-jn-landmark]');
      if (jnMapBtn) {
        const lmId = jnMapBtn.getAttribute('data-jn-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const wmShiftBtn = e.target.closest('[data-wm-shift]');
      if (wmShiftBtn) {
        renderWeimarShift(wmShiftBtn.getAttribute('data-wm-shift'));
        return;
      }

      if (e.target.closest('#wm-prev')) {
        stepWeimarShift(-1);
        return;
      }

      if (e.target.closest('#wm-next')) {
        stepWeimarShift(1);
        return;
      }

      const wmMapBtn = e.target.closest('[data-wm-landmark]');
      if (wmMapBtn) {
        const lmId = wmMapBtn.getAttribute('data-wm-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const foShiftBtn = e.target.closest('[data-fo-shift]');
      if (foShiftBtn) {
        renderFrankfurtOderShift(foShiftBtn.getAttribute('data-fo-shift'));
        return;
      }

      if (e.target.closest('#fo-prev')) {
        stepFrankfurtOderShift(-1);
        return;
      }

      if (e.target.closest('#fo-next')) {
        stepFrankfurtOderShift(1);
        return;
      }

      const foMapBtn = e.target.closest('[data-fo-landmark]');
      if (foMapBtn) {
        const lmId = foMapBtn.getAttribute('data-fo-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const baShiftBtn = e.target.closest('[data-ba-shift]');
      if (baShiftBtn) {
        renderBerlinArchitectsShift(baShiftBtn.getAttribute('data-ba-shift'));
        return;
      }

      if (e.target.closest('#ba-prev')) {
        stepBerlinArchitectsShift(-1);
        return;
      }

      if (e.target.closest('#ba-next')) {
        stepBerlinArchitectsShift(1);
        return;
      }

      const baMapBtn = e.target.closest('[data-ba-landmark]');
      if (baMapBtn) {
        const lmId = baMapBtn.getAttribute('data-ba-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const bwShiftBtn = e.target.closest('[data-bw-shift]');
      if (bwShiftBtn) {
        renderBerlinWritersShift(bwShiftBtn.getAttribute('data-bw-shift'));
        return;
      }

      if (e.target.closest('#bw-prev')) {
        stepBerlinWritersShift(-1);
        return;
      }

      if (e.target.closest('#bw-next')) {
        stepBerlinWritersShift(1);
        return;
      }

      const bwMapBtn = e.target.closest('[data-bw-landmark]');
      if (bwMapBtn) {
        const lmId = bwMapBtn.getAttribute('data-bw-landmark');
        const mapSec = document.getElementById('city-map');
        if (mapSec) mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => focusLandmark3D(lmId), 260);
        return;
      }

      const lbById = e.target.closest('[data-lightbox-id]');
      if (lbById) {
        openLightboxById(lbById.getAttribute('data-lightbox-id'));
        return;
      }

      const lbBySrc = e.target.closest('[data-lightbox-src]');
      if (lbBySrc) {
        openLightboxBySrc(lbBySrc.getAttribute('data-lightbox-src'));
        return;
      }

      const reelPick = e.target.closest('[data-reel-pick]');
      if (reelPick) {
        const idx = parseInt(reelPick.getAttribute('data-reel-pick'), 10);
        if (!Number.isNaN(idx)) {
          state.reelIndex = idx;
          startHeroReelLoop();
        }
        return;
      }

      const accBtn = e.target.closest('[data-toggle-acc]');
      if (accBtn) {
        const card = accBtn.closest('[data-mobile-accordion]');
        if (card) {
          const isOpen = card.classList.toggle('is-expanded');
          accBtn.setAttribute('aria-expanded', String(isOpen));
        }
        return;
      }

      const cmpYrBtn = e.target.closest('[data-compare-year]');
      if (cmpYrBtn) {
        setMobileCompareYear(cmpYrBtn.getAttribute('data-compare-year'));
        return;
      }

      const personBtn = e.target.closest('[data-person-id]');
      if (personBtn) {
        state.activePersonId = personBtn.getAttribute('data-person-id');
        state.compareAutoPlay = false;
        stopCompareAutoTour();
        updateAutoPlayButtonLabel();
        updateActivePersonUI();
        return;
      }

      const plateBtn = e.target.closest('[data-plate]');
      if (plateBtn) {
        state.activePlate = plateBtn.getAttribute('data-plate');
        state.compareAutoPlay = false;
        stopCompareAutoTour();
        updateAutoPlayButtonLabel();
        renderCompareModule();
        return;
      }

      const autoBtn = e.target.closest('#btn-compare-autoplay');
      if (autoBtn) {
        if (!state.compareAutoPlay && prefersReducedMotion()) {
          const ids = DATA.faceComparison.persons.filter((p) => p.onCanvas).map((p) => p.id);
          const cur = ids.indexOf(state.activePersonId);
          state.activePersonId = ids[(cur + 1) % ids.length];
          updateActivePersonUI();
          return;
        }
        state.compareAutoPlay = !state.compareAutoPlay;
        updateAutoPlayButtonLabel();
        if (state.compareAutoPlay) {
          state.activePlate = 'plate1843a';
          renderCompareModule();
          startCompareAutoTour();
        } else {
          stopCompareAutoTour();
        }
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      const tablist = e.target.closest('.track-lens-bar[role="tablist"], .cal-scope-pills[role="tablist"], .hub-inspector__group-tabs[role="tablist"], #sp-thinker-tabs[role="tablist"]');
      if (!tablist) return;
      const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
      const curIdx = tabs.indexOf(e.target.closest('[role="tab"]'));
      if (curIdx === -1 || !tabs.length) return;
      e.preventDefault();
      let nextIdx = curIdx;
      if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (curIdx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      tabs[nextIdx].click();
      tabs[nextIdx].focus();
    });

    const veilRange = document.getElementById('veil-range');
    if (veilRange) {
      veilRange.addEventListener('input', (e) => {
        if (state.berlinVeilLayer === 'menzel') renderBerlinVeilLayer('l1');
        setBerlinVeilPos(e.target.value, true);
      });
    }

    // Form bindings & instant inline error clear
    ['f-city', 'f-seats', 'f-lang', 'f-name', 'f-contact', 'f-comment'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', () => {
        if (id === 'f-name') clearFieldError('f-name', 'err-name');
        if (id === 'f-contact') clearFieldError('f-contact', 'err-contact');
        updateTicketPreview();
      });
      el.addEventListener('change', () => {
        if (id === 'f-city' && PAGE_TYPE === 'home') {
          selectCity(el.value, { syncForm: false, flyToCity: false });
        }
        updateTicketPreview();
      });
    });

    const form = document.getElementById('fahrkarte-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        submitFahrkarte();
      });
    }

    if (dialog) {
      document.getElementById('dialog-close').addEventListener('click', () => dialog.close());
      document.getElementById('dialog-prev').addEventListener('click', () => stepLightbox(-1));
      document.getElementById('dialog-next').addEventListener('click', () => stepLightbox(1));
      dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
      dialog.addEventListener('close', () => {
        const dImg = document.getElementById('dialog-img');
        if (dImg) {
          dImg.hidden = true;
          dImg.removeAttribute('src');
        }
      });
      document.addEventListener('keydown', (e) => {
        if (!dialog.open) return;
        if (e.key === 'ArrowLeft') stepLightbox(-1);
        if (e.key === 'ArrowRight') stepLightbox(1);
      });
    }
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  function init() {
    captureTrafficSource();
    setAccentColor(getActiveCity().accentColor);
    initLazyMapObserver();
    if (PAGE_TYPE === 'home') {
      initRoutesCatalogueOrder();
      syncRoutesCatalogue();
      renderHomeHub();
      updateMap3DButtonsText();
    } else {
      renderStuttgartTimeNode('n1');
      if (document.getElementById('berlin-veil')) {
        renderBerlinVeilLayer('l1');
        setBerlinVeilPos(52, false);
      }
      if (document.getElementById('frankfurt-trial')) {
        renderFrankfurtPlate('tp1');
        renderFrankfurtDiptych('poles');
      }
      if (document.getElementById('dusseldorf-trial')) {
        renderDusseldorfShift('s1');
      }
      if (document.getElementById('vienna-trial')) {
        renderViennaShift('v1');
      }
      if (document.getElementById('munich-trial')) {
        renderMunichShift('m1');
      }
      if (document.getElementById('dresden-trial')) {
        renderDresdenShift('d1');
      }
      if (document.getElementById('jena-trial')) {
        renderJenaShift('j1');
      }
      if (document.getElementById('weimar-trial')) {
        renderWeimarShift('w1');
      }
      if (document.getElementById('frankfurt-oder-trial')) {
        renderFrankfurtOderShift('fo1');
      }
      if (document.getElementById('berlin-architects-trial')) {
        renderBerlinArchitectsShift('ba1');
      }
      if (document.getElementById('berlin-writers-trial')) {
        renderBerlinWritersShift('bw1');
      }
      if (document.getElementById('stuttgart-phil-trial')) {
        renderStuttgartPhilThinker('hoelderlin');
      }
      renderCompareModule();
      updateAutoPlayButtonLabel();
      startHeroReelLoop();
      updateMobileStickyCta();
    }
    updateTicketPreview();
    bindEvents();
    initMobileStickyCta();
  }

  init();
})();
