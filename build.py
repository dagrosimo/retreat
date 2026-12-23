#!/usr/bin/env python3
"""
Static Multi-Page Editorial & SEO Generator (v3)
------------------------------------------------
Single source of truth: content.json
Outputs:
  - data.js (synced mirror for client-side interactive scripts)
  - index.html (EN default home) + {en,de,ru,uk}/index.html (4 localized homes)
  - {en,de,ru,uk}/{city}/index.html (24 dedicated SEO city pages)
  - sitemap.xml, robots.txt, llms.txt

Zero external dependencies — Python 3 stdlib only.
Run: python build.py   (or double-click rebuild.bat on Windows)
"""

from __future__ import annotations

import copy
import html
import json
from datetime import date
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
CONTENT_PATH = ROOT / "content.json"

# (internal data.js/content.json key, URL folder & ISO hreflang code, switcher label)
LANGS = [
    ("en", "en", "EN"),
    ("de", "de", "DE"),
    ("ru", "ru", "RU"),
    ("ua", "uk", "UA"),
]


def esc(val: Any) -> str:
    return html.escape(str(val or ""), quote=True)


def fmt_issue(issue_no: Any, spaced: bool = False) -> str:
    s = str(issue_no or "").strip()
    if s.isdigit():
        return f"№ {s}" if spaced else f"№{s}"
    return s


def loc(obj: dict[str, Any] | None, base_key: str, lang: str) -> Any:
    if not obj:
        return ""
    suffix = {"ru": "Ru", "ua": "Ua", "de": "De", "en": "En"}.get(lang, "En")
    for k in (base_key + suffix, base_key + "En", base_key + "Ru", base_key):
        if k in obj and obj[k] is not None:
            return obj[k]
    return ""


def _asset_version(data: dict[str, Any]) -> str:
    m_ver = str((data.get("meta") or {}).get("assetVersion") or "").strip()
    s_ver = str((data.get("siteConfig") or {}).get("assetVersion") or "").strip()
    nums = [int(v) for v in (m_ver, s_ver) if v.isdigit()]
    if nums:
        return str(max(nums))
    return s_ver or m_ver or "1"


def get_track(data: dict[str, Any], track_id: str) -> dict[str, Any]:
    for t in data.get("tracks", []):
        if t["id"] == track_id:
            return t
    return data["tracks"][0]


def render_track_lens_buttons(
    data: dict[str, Any],
    lang: str,
    active_track: str = "all",
    btn_prefix: str = "routes",
) -> str:
    tr = data["i18n"][lang]
    v3 = tr["v3"]
    cities = data["cities"]
    tracks = data["tracks"]
    btns: list[str] = []
    all_sel = active_track == "all"
    all_cls = " is-active" if all_sel else ""
    btns.append(
        f'<button type="button" id="{esc(btn_prefix)}-tab-all" '
        f'class="track-lens-btn{all_cls}" role="tab" '
        f'aria-selected="{"true" if all_sel else "false"}" '
        f'tabindex="{"0" if all_sel else "-1"}" '
        f'data-track-lens="all">{esc(v3["allTracksBtn"])} <span class="cnt">({len(cities)})</span></button>'
    )
    label_key = "short" if btn_prefix == "hub" else "name"
    for t in tracks:
        tid = t["id"]
        cnt = sum(1 for c in cities if c["trackId"] == tid)
        is_sel = tid == active_track
        cls = " is-active" if is_sel else ""
        sel = "true" if is_sel else "false"
        tidx = "0" if is_sel else "-1"
        sym = esc(t.get("symbol") or "●")
        btns.append(
            f'<button type="button" id="{esc(btn_prefix)}-tab-{esc(tid)}" '
            f'class="track-lens-btn{cls}" role="tab" aria-selected="{sel}" tabindex="{tidx}" '
            f'data-track-lens="{esc(tid)}" style="--lens-accent: {esc(t["accentColor"])}">'
            f'<span class="track-lens-sym" aria-hidden="true">{sym}</span> '
            f'{esc(loc(t, label_key, lang))} <span class="cnt">({cnt})</span></button>'
        )
    return "".join(btns)


def analytics_snippet(cfg: dict[str, Any]) -> str:
    an = cfg.get("analytics") or {}
    parts = []
    if an.get("umamiWebsiteId"):
        src = esc(an.get("umamiSrc") or "https://cloud.umami.is/script.js")
        wid = esc(an["umamiWebsiteId"])
        parts.append(f'  <script defer src="{src}" data-website-id="{wid}"></script>')
    if an.get("cloudflareToken"):
        tok = esc(an["cloudflareToken"])
        parts.append(
            f'  <script defer src="https://static.cloudflareinsights.com/beacon.min.js" '
            f'data-cf-beacon=\'{{"token": "{tok}"}}\'></script>'
        )
    return "\n".join(parts)


def hreflang_links(base_url: str, page_subpath: str) -> str:
    """page_subpath is '' for home, or 'stuttgart/' for a city page."""
    base = base_url.rstrip("/")
    lines = []
    for _, url_lang, _ in LANGS:
        href = f"{base}/{url_lang}/{page_subpath}"
        lines.append(f'  <link rel="alternate" hreflang="{url_lang}" href="{esc(href)}" />')
    default_href = f"{base}/" if not page_subpath else f"{base}/en/{page_subpath}"
    lines.append(f'  <link rel="alternate" hreflang="x-default" href="{esc(default_href)}" />')
    return "\n".join(lines)


def render_head(
    *,
    data: dict[str, Any],
    lang: str,
    url_lang: str,
    root_prefix: str,
    title: str,
    description: str,
    canonical_url: str,
    page_subpath: str,
    og_image: str,
    json_ld_objects: list[dict[str, Any]],
    include_maplibre: bool = True,
    noindex: bool = False,
) -> str:
    cfg = data["siteConfig"]
    ver = esc(_asset_version(data))
    base_url = cfg.get("baseUrl", "https://dagrosimo.github.io").rstrip("/")
    abs_og_img = f"{base_url}/{og_image.lstrip('/')}" if og_image else ""
    ld_scripts = "\n".join(
        f'  <script type="application/ld+json">\n{json.dumps(obj, ensure_ascii=False, indent=2)}\n  </script>'
        for obj in json_ld_objects
    )
    map_css = f'  <link rel="stylesheet" href="{root_prefix}vendor/maplibre-gl.css" />\n' if include_maplibre else ""
    an_code = analytics_snippet(cfg)
    an_block = f"\n{an_code}" if an_code else ""
    robots_meta = '  <meta name="robots" content="noindex, follow" />\n' if noindex else ""
    alt_links = "" if noindex else f"{hreflang_links(base_url, page_subpath)}\n"

    return f"""<!DOCTYPE html>
<html lang="{esc(url_lang)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{esc(title)}</title>
  <meta name="description" content="{esc(description)}" />
{robots_meta}  <link rel="canonical" href="{esc(canonical_url)}" />
{alt_links}  <meta property="og:type" content="website" />
  <meta property="og:title" content="{esc(title)}" />
  <meta property="og:description" content="{esc(description)}" />
  <meta property="og:url" content="{esc(canonical_url)}" />
  {f'<meta property="og:image" content="{esc(abs_og_img)}" />' if abs_og_img else ''}
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' fill='%23141311'/><text x='16' y='21' font-family='Georgia,serif' font-size='14' font-weight='bold' fill='%23F3EFE6' text-anchor='middle'>SG</text></svg>" />
  <link rel="stylesheet" href="{root_prefix}vendor/fonts/fonts.css?v={ver}" />
{map_css}  <link rel="stylesheet" href="{root_prefix}styles.css?v={ver}" />
{ld_scripts}{an_block}
</head>"""


def render_lang_switch(root_prefix: str, active_url_lang: str, page_subpath: str) -> str:
    links = []
    for _, u_lang, label in LANGS:
        href = f"{root_prefix}{u_lang}/{page_subpath}"
        active_cls = " is-active" if u_lang == active_url_lang else ""
        links.append(
            f'<a class="lang-btn{active_cls}" href="{esc(href)}" hreflang="{esc(u_lang)}">{esc(label)}</a>'
        )
    return f'<div class="lang-switch" role="group" aria-label="Language">{"".join(links)}</div>'


def render_ticket_section(
    data: dict[str, Any],
    lang: str,
    url_lang: str,
    root_prefix: str = "",
    locked_city_id: str | None = None,
) -> str:
    tr = data["i18n"][lang]["tariffs"]
    cities = data["cities"]
    default_city = next((c for c in cities if c["id"] == locked_city_id), cities[0])

    seat_labels = {
        "ru": ["1 место", "2 места", "3–4 места"],
        "ua": ["1 місце", "2 місця", "3–4 місця"],
        "de": ["1 Platz", "2 Plätze", "3–4 Plätze"],
        "en": ["1 seat", "2 seats", "3–4 seats"],
    }[lang]

    optgroups: list[str] = []
    for trk in data.get("tracks", []):
        trk_cities = [c for c in cities if c.get("trackId") == trk["id"]]
        if not trk_cities:
            continue
        opts = "".join(
            f'<option value="{esc(c["id"])}"{" selected" if c["id"] == default_city["id"] else ""}>'
            f'{esc(loc(c, "name", lang))} · {esc(loc(c, "dates", lang))}</option>'
            for c in trk_cities
        )
        optgroups.append(f'<optgroup label="{esc(loc(trk, "short", lang))}">{opts}</optgroup>')
    city_options = "".join(optgroups)
    default_lang_val = {"en": "EN", "de": "DE", "ru": "RU", "ua": "UA"}[lang]
    initial_dur = loc(default_city, "duration", lang) or tr["ticketLabels"]["formatValue"]
    serial_code = f"SER. 2027-{default_city['id'][:3].upper()}-{default_city['issueNo']}"

    return f"""
    <section class="ticket-section" id="ticket-section">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow" id="tariffs-eyebrow">{esc(tr['eyebrow'])}</p>
          <h2 class="section-title" id="tariffs-title">{esc(tr['title'])}</h2>
        </div>
        <div class="fahrkarte-wrap">
          <div class="fahrkarte-header">
            <div>
              <h3 class="fahrkarte-title" id="ticket-title">{esc(tr['ticketTitle'])}</h3>
              <p class="fahrkarte-subtitle" id="ticket-subtitle">{esc(tr['ticketSubtitle'])}</p>
            </div>
            <span class="mono-label stamp-pill" id="tp-reserve-badge">{esc(tr['badgeText'])}</span>
          </div>

          <div class="fahrkarte-grid">
            <form class="fahrkarte-form" id="fahrkarte-form" novalidate>
              <div class="form-row">
                <label for="f-city" id="lbl-city">{esc(tr['form']['cityLabel'])}</label>
                <select id="f-city" name="city">{city_options}</select>
              </div>
              <div class="form-row form-row--two">
                <div>
                  <label for="f-seats" id="lbl-seats">{esc(tr['form']['seatsLabel'])}</label>
                  <select id="f-seats" name="seats">
                    <option value="1">{esc(seat_labels[0])}</option>
                    <option value="2">{esc(seat_labels[1])}</option>
                    <option value="3-4">{esc(seat_labels[2])}</option>
                  </select>
                </div>
                <div>
                  <label for="f-lang" id="lbl-lang">{esc(tr['form']['langLabel'])}</label>
                  <select id="f-lang" name="lang">
                    <option value="EN"{' selected' if default_lang_val == 'EN' else ''}>English</option>
                    <option value="DE"{' selected' if default_lang_val == 'DE' else ''}>Deutsch</option>
                    <option value="RU"{' selected' if default_lang_val == 'RU' else ''}>Русский</option>
                    <option value="UA"{' selected' if default_lang_val == 'UA' else ''}>Українська</option>
                  </select>
                </div>
              </div>
              <div class="form-row form-row--two">
                <div>
                  <label for="f-name" id="lbl-name">{esc(tr['form']['nameLabel'])}</label>
                  <input type="text" id="f-name" name="name" placeholder="{esc(tr['form']['namePlaceholder'])}" autocomplete="name" required aria-describedby="err-name" />
                  <span class="field-error" id="err-name" role="alert"></span>
                </div>
                <div>
                  <label for="f-contact" id="lbl-contact">{esc(tr['form']['contactLabel'])}</label>
                  <input type="text" id="f-contact" name="contact" placeholder="{esc(tr['form']['contactPlaceholder'])}" required aria-describedby="err-contact" />
                  <span class="field-error" id="err-contact" role="alert"></span>
                </div>
              </div>
              <div class="form-row">
                <label for="f-comment" id="lbl-comment">{esc(tr['form']['commentLabel'])}</label>
                <textarea id="f-comment" name="comment" rows="2" placeholder="{esc(tr['form']['commentPlaceholder'])}"></textarea>
              </div>
              <div class="form-actions form-actions--streamlined">
                <button type="submit" class="btn btn--primary btn--submit-main" id="btn-send-bot">{esc(tr['form']['sendBotBtn'])}</button>
                <p class="form-privacy-note">
                  {
                      {
                          "en": f'Non-binding pre-registration without payment. By submitting, you agree to data processing for contact purposes per our <a href="{esc(root_prefix)}{esc(url_lang)}/datenschutz/">Privacy Policy</a>.',
                          "de": f'Unverbindliche Vormerkung ohne Zahlungspflicht. Mit dem Absenden stimmen Sie der Verarbeitung Ihrer Angaben zur Kontaktaufnahme gemäß unserer <a href="{esc(root_prefix)}{esc(url_lang)}/datenschutz/">Datenschutzerklärung</a> zu.',
                          "ru": f'Предварительная заявка ни к чему не обязывает (без оплаты). Отправляя форму, вы соглашаетесь на обработку данных для обратной связи согласно <a href="{esc(root_prefix)}{esc(url_lang)}/datenschutz/">Политике конфиденциальности</a>.',
                          "ua": f'Попередня заявка ні до чого не зобов’язує (без оплати). Надсилаючи форму, ви погоджуєтесь на обробку даних для зворотного зв’язку згідно з <a href="{esc(root_prefix)}{esc(url_lang)}/datenschutz/">Політикою конфіденційності</a>.',
                      }[lang]
                  }
                </p>
              </div>
              <p class="copy-feedback mono-label" id="bot-status" aria-live="polite"></p>
              <div class="ticket-direct-actions" id="ticket-direct-actions" hidden></div>
            </form>

            <aside class="ticket-preview" id="ticket-preview-aside" aria-label="Ticket preview">
              <div class="ticket-stamp" id="ticket-stamp" hidden aria-live="polite"></div>
              <div class="ticket-preview__body">
                <div class="ticket-top">
                  <span class="mono-label">FAHRKARTE · SERGII GRYGORYSHYN</span>
                  <span class="mono-label" id="tp-issue">{esc(fmt_issue(default_city['issueNo'], spaced=True))}</span>
                </div>
                <div class="ticket-route">
                  <span class="mono-label" id="tp-label-route">{esc(tr['ticketLabels']['route'])}</span>
                  <strong id="tp-city">{esc(loc(default_city, 'name', lang))}</strong>
                  <span class="mono-label" id="tp-dates">{esc(loc(default_city, 'dates', lang))}</span>
                </div>
                <dl class="ticket-specs">
                  <div>
                    <dt id="tp-label-format">{esc(tr['ticketLabels']['format'])}</dt>
                    <dd id="tp-format">{esc(initial_dur)}</dd>
                  </div>
                  <div>
                    <dt id="tp-label-status">{esc(tr['ticketLabels']['status'])}</dt>
                    <dd id="tp-status">{esc(tr['ticketLabels']['statusValue'])}</dd>
                  </div>
                  <div>
                    <dt id="tp-label-group">{esc(data['i18n'][lang]['hub']['familyMeta']['ageLabel'] if default_city.get('isFamilyRoute') else tr['ticketLabels']['group'])}</dt>
                    <dd id="tp-group">{esc(loc(default_city, 'ageRange', lang) if default_city.get('isFamilyRoute') else tr['ticketLabels']['groupValue'])}</dd>
                  </div>
                  <div>
                    <dt id="tp-label-person">{esc(tr['ticketLabels']['person'])}</dt>
                    <dd id="tp-person">—</dd>
                  </div>
                </dl>
              </div>
              <div class="ticket-stub">
                <span class="mono-label" id="tp-serial">{esc(serial_code)}</span>
                <span class="mono-label" id="tp-stub-seats">1 · {esc(default_lang_val)}</span>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </section>"""


def render_footer_and_chrome(
    data: dict[str, Any],
    lang: str,
    url_lang: str,
    root_prefix: str,
    sticky_city: dict[str, Any] | None = None,
    include_maplibre: bool = False,
    include_bundeslaender: bool = True,
    is_root_legal: bool = False,
) -> str:
    ver = esc(_asset_version(data))
    legal_prefix = "../" if is_root_legal else f"{root_prefix}{url_lang}/"
    legal_links_labels = {
        "de": ("Impressum", "Datenschutzerklärung"),
        "en": ("Impressum / Legal Notice", "Privacy Policy"),
        "ru": ("Impressum (Реквизиты)", "Политика конфиденциальности"),
        "ua": ("Impressum (Реквізити)", "Політика конфіденційності"),
    }[lang]

    footer_html = f"""
  <footer class="site-footer{' site-footer--legal' if sticky_city is None else ''}">
    <div class="container footer-grid footer-grid--minimal">
      <div class="footer-brand">SERGII GRYGORYSHYN · {esc(data['meta']['brand'][lang].upper())}</div>
      <nav class="footer-legal-nav" aria-label="Legal">
        <a href="{esc(legal_prefix)}impressum/">{esc(legal_links_labels[0])}</a>
        <a href="{esc(legal_prefix)}datenschutz/">{esc(legal_links_labels[1])}</a>
      </nav>
    </div>
  </footer>"""

    if sticky_city is None:
        return f"""{footer_html}

  <script>
    (function () {{
      var b = document.getElementById('mobile-menu-btn');
      var d = document.getElementById('mobile-drawer');
      if (!b || !d) return;
      b.addEventListener('click', function () {{
        var ex = b.getAttribute('aria-expanded') === 'true';
        b.setAttribute('aria-expanded', String(!ex));
        d.hidden = ex;
      }});
    }})();
  </script>
</body>
</html>"""

    short_date = loc(sticky_city, "dates", lang).split("(")[0].replace("2027", "").rstrip(", ").strip()
    sticky_sub = {
        "en": "6–12 guests · No payment now",
        "de": "6–12 Pers. · Unverbindlich",
        "ru": "6–12 чел. · Без оплаты сейчас",
        "ua": "6–12 осіб · Без оплати зараз",
    }[lang]
    sticky_btn = {
        "en": "Pre-Register →",
        "de": "Vormerken →",
        "ru": "Предзапись →",
        "ua": "Передзапис →",
    }[lang]

    map_scripts = ""
    if include_maplibre:
        bl_script = f'  <script src="{root_prefix}vendor/bundeslaender.js"></script>\n' if include_bundeslaender else ""
        map_scripts = (
            f'  <script src="{root_prefix}vendor/maplibre-gl.js"></script>\n'
            f'{bl_script}'
            f'  <script src="{root_prefix}vendor/map-tiles/manifest.js?v={ver}"></script>\n'
            f'  <script src="{root_prefix}vendor/hamburg_map_3d.js?v={ver}"></script>\n'
        )

    return f"""{footer_html}

  <div class="mobile-sticky-cta" id="mobile-sticky-cta" aria-hidden="true">
    <div class="mobile-sticky-cta__info">
      <span class="mono-label mobile-sticky-cta__city" id="sticky-city-label">{esc(loc(sticky_city, 'name', lang).upper())} · {esc(short_date.upper())}</span>
      <span class="mobile-sticky-cta__sub" id="sticky-sub-label">{esc(sticky_sub)}</span>
    </div>
    <button type="button" class="btn btn--primary mobile-sticky-cta__btn" id="sticky-cta-btn" data-prefill-city="{esc(sticky_city['id'])}">
      {esc(sticky_btn)}
    </button>
  </div>

  <dialog class="artifact-dialog" id="artifact-dialog" aria-labelledby="dialog-title">
    <div class="dialog-shell">
      <div class="dialog-top">
        <span class="mono-label" id="dialog-meta">ARTIFACT</span>
        <div class="dialog-nav">
          <button type="button" class="dialog-icon-btn" id="dialog-prev" aria-label="Previous">←</button>
          <button type="button" class="dialog-icon-btn" id="dialog-next" aria-label="Next">→</button>
          <button type="button" class="dialog-icon-btn dialog-close" id="dialog-close" aria-label="Close">✕</button>
        </div>
      </div>
      <div class="dialog-img-wrap">
        <img id="dialog-img" alt="" hidden />
      </div>
      <div class="dialog-caption">
        <h3 id="dialog-title"></h3>
        <p class="mono-label" id="dialog-author"></p>
        <p id="dialog-note"></p>
      </div>
    </div>
  </dialog>

{map_scripts}  <script src="{root_prefix}data.js?v={ver}"></script>
  <script src="{root_prefix}app.js?v={ver}"></script>
</body>
</html>"""


def _format_days(days: int, lang: str) -> str:
    if lang == "de":
        return f"{days} Tage"
    if lang == "ru":
        if days % 10 == 1 and days % 100 != 11:
            return f"{days} день"
        if 2 <= (days % 10) <= 4 and not (12 <= (days % 100) <= 14):
            return f"{days} дня"
        return f"{days} дней"
    if lang == "ua":
        if days % 10 == 1 and days % 100 != 11:
            return f"{days} день"
        if 2 <= (days % 10) <= 4 and not (12 <= (days % 100) <= 14):
            return f"{days} дні"
        return f"{days} днів"
    return f"{days} days"


def _short_date(raw_date: str) -> str:
    base = raw_date.split(" (")[0].strip()
    return base.replace(", 2027", "").replace(" 2027", "").strip()


def _format_card_dates(short_dt: str, days_lbl: str, dev_badge: str = "") -> str:
    """Combine short date/status with duration without duplicating day counts."""
    days_head = days_lbl.split(" · ")[0].strip().lower()
    if days_lbl.lower() in short_dt.lower():
        base = short_dt
    elif days_head and short_dt.lower().endswith(days_head) and " · " in short_dt:
        base = f"{short_dt.rsplit(' · ', 1)[0]} · {days_lbl}"
    else:
        base = f"{short_dt} · {days_lbl}"
    return f"{base} · {dev_badge}" if dev_badge else base


def build_home_page(data: dict[str, Any], lang: str, url_lang: str, root_prefix: str, is_root_alias: bool = False) -> str:
    tr = data["i18n"][lang]
    v3 = tr["v3"]
    cfg = data["siteConfig"]
    base_url = cfg["baseUrl"].rstrip("/")
    canonical = f"{base_url}/" if is_root_alias else f"{base_url}/{url_lang}/"
    cities = data["cities"]
    tracks = data["tracks"]

    # Featured 2 upcoming full active cities in Hero (Stuttgart #01 + Hamburg #02)
    featured = [c for c in cities if c.get("status") == "active" and c.get("hasFixedDates", True)][:2]
    featured_cards_html = ""
    for c in featured:
        trk = get_track(data, c["trackId"])
        c_href = f"{root_prefix}{url_lang}/{c['id']}/"
        featured_cards_html += f"""
            <a href="{esc(c_href)}" class="featured-dep-card" style="--dep-accent: {esc(c['accentColor'])}" data-city-link>
              <div class="featured-dep-card__img">
                <img src="{esc(root_prefix + c['heroImage'])}" alt="{esc(loc(c, 'name', lang))}" loading="eager" />
                <span class="mono-label featured-dep-card__num">{esc(fmt_issue(c['issueNo']))}</span>
              </div>
              <div class="featured-dep-card__body">
                <span class="track-pill" style="--pill-accent: {esc(trk['accentColor'])}">{esc(trk['symbol'])} {esc(loc(trk, 'name', lang))}</span>
                <strong class="featured-dep-card__city">{esc(loc(c, 'name', lang))}</strong>
                <span class="mono-label featured-dep-card__dates">{esc(loc(c, 'dates', lang))}</span>
                <p class="featured-dep-card__theme">{esc(loc(c, 'title', lang))}</p>
                <span class="mono-label featured-dep-card__cta">{esc(v3['enterCityBtn'])}</span>
              </div>
            </a>"""

    # Exhibition Catalogue (#routes): All full photo-card routes (Vienna placed last with In-Development note) + Stubs
    default_track = "all"
    track_cities = (
        [c for c in cities if c.get("hasFixedDates", True)]
        if default_track == "all"
        else [c for c in cities if c["trackId"] == default_track]
    )
    active_cities = sorted(
        [c for c in cities if not c.get("isLabStub")],
        key=lambda c: (1 if c.get("status") == "waitlist" else 0),
    )
    upcoming_cities = [c for c in cities if c.get("isLabStub")]
    vis_active = len(active_cities) if default_track == "all" else sum(1 for c in active_cities if c["trackId"] == default_track)
    vis_upcoming = len(upcoming_cities) if default_track == "all" else sum(1 for c in upcoming_cities if c["trackId"] == default_track)

    def _render_active_card(idx: int, c: dict[str, Any], is_eager: bool) -> str:
        trk = get_track(data, c["trackId"])
        c_href = f"{root_prefix}{url_lang}/{c['id']}/"
        days_lbl = tr["hub"]["familyMeta"]["format"] if c.get("isFamilyRoute") else _format_days(int(c.get("durationDays", 4)), lang)
        short_dt = _short_date(loc(c, "dates", lang))
        is_dev = bool(c.get("isInDevelopment"))
        dev_badge = loc(c, "devBadge", lang) if is_dev else ""
        dev_cls = " route-card--dev" if is_dev else ""
        is_feat = "1" if c.get("featuredOnAll") else "0"
        img_loading = "eager" if (is_eager and idx < 6) else "lazy"
        badge_3d = (
            f'<span class="mono-label route-card__badge-3d">{esc(v3["routesBadge3D"])}</span>'
            if c.get("has3DMap")
            else ""
        )
        dev_pill = f'<span class="mono-label route-card__dev-pill">{esc(dev_badge)}</span>' if dev_badge else ""
        dates_line = _format_card_dates(short_dt, days_lbl, dev_badge)
        return f"""
            <a href="{esc(c_href)}" class="route-card route-card--active{dev_cls}" style="--route-accent: {esc(c['accentColor'])}" data-city-track="{esc(c['trackId'])}" data-city-tier="active" data-featured="{is_feat}" data-city-link>
              <div class="route-card__media">
                <img src="{esc(root_prefix + c['heroImage'])}" alt="{esc(loc(c, 'name', lang))}" loading="{img_loading}" />
                <span class="mono-label route-card__num">{esc(fmt_issue(c['issueNo']))}</span>
                {badge_3d}
              </div>
              <div class="route-card__body">
                <div class="route-card__pills">
                  <span class="track-pill track-pill--sm" style="--pill-accent: {esc(trk['accentColor'])}">{esc(trk['symbol'])} {esc(loc(trk, 'name', lang))}</span>
                  {dev_pill}
                </div>
                <h3 class="route-card__city">{esc(loc(c, 'name', lang))}</h3>
                <span class="mono-label route-card__dates">{esc(dates_line)}</span>
                <p class="route-card__theme">{esc(loc(c, 'title', lang))}</p>
                <div class="route-card__foot">
                  <span class="mono-label route-card__cta">{esc(v3['enterCityBtn'])}</span>
                </div>
              </div>
            </a>"""

    featured_active = [c for c in active_cities if c.get("featuredOnAll")]
    extra_active = [c for c in active_cities if not c.get("featuredOnAll")]
    active_route_cards_html = "".join(_render_active_card(i, c, True) for i, c in enumerate(featured_active))
    extra_route_cards_html = "".join(_render_active_card(i, c, False) for i, c in enumerate(extra_active))
    extra_total = len(extra_active) + len(upcoming_cities)
    showcase_heading = v3.get("routesShowcaseHeading") or v3["routesActiveHeading"]
    expand_btn_lbl = (v3.get("routesExpandBtn") or "Show all (+{n}) ↓").replace("{n}", str(extra_total))
    vis_count_badge = f"{len(featured_active)} / {len(cities)}" if extra_total else str(vis_active)

    upcoming_route_cards_html = ""
    for c in upcoming_cities:
        trk = get_track(data, c["trackId"])
        c_href = f"{root_prefix}{url_lang}/{c['id']}/"
        days_lbl = _format_days(int(c.get("durationDays", 5)), lang)
        short_dt = _short_date(loc(c, "dates", lang))
        is_full_route = not c.get("isLabStub")
        is_hidden = "" if (default_track == "all" or c["trackId"] == default_track) else " hidden"
        num_label = f"{fmt_issue(c['issueNo'])} · 3D" if (is_full_route and c.get("has3DMap")) else fmt_issue(c["issueNo"])
        cta_label = v3["enterCityBtn"] if is_full_route else v3["routesPreviewCta"]
        upcoming_route_cards_html += f"""
            <a href="{esc(c_href)}" class="route-card route-card--upcoming" style="--route-accent: {esc(c['accentColor'])}" data-city-track="{esc(c['trackId'])}" data-city-tier="upcoming" data-city-link{is_hidden}>
              <div class="route-card__body">
                <div class="route-card__stub-top">
                  <span class="mono-label route-card__stub-num">{esc(num_label)}</span>
                  <span class="mono-label route-card__days">{esc(_format_card_dates(short_dt, days_lbl))}</span>
                </div>
                <span class="track-pill track-pill--sm" style="--pill-accent: {esc(trk['accentColor'])}">{esc(trk['symbol'])} {esc(loc(trk, 'name', lang))}</span>
                <h3 class="route-card__city">{esc(loc(c, 'name', lang))}</h3>
                <p class="route-card__theme">{esc(loc(c, 'title', lang))}</p>
                <div class="route-card__foot">
                  <span class="mono-label route-card__cta">{esc(cta_label)}</span>
                </div>
              </div>
            </a>"""

    # Principles (pre-rendered for SEO!)
    principles_html = "".join(
        f"""
          <article class="principle-card">
            <span class="principle-card__num">{esc(item['num'])}</span>
            <h3>{esc(item['head'])}</h3>
            <p>{esc(item['body'])}</p>
          </article>"""
        for item in tr["principles"]["items"]
    )

    # Track switcher buttons (artists default -> writers -> kids -> all)
    routes_track_btns = render_track_lens_buttons(data, lang, default_track, "routes")
    hub_track_btns = render_track_lens_buttons(data, lang, default_track, "hub")

    # Track-scoped Calendar Ribbon + Initial Style A Inspector Card (pre-rendered SSR!)
    cal_tiles_html = ""
    for idx, c in enumerate(track_cities):
        is_first = idx == 0
        is_wait = c["status"] == "waitlist"
        cal_mon = loc(c, "calMonth", lang)
        cal_dt = loc(c, "calDates", lang)
        cal_tiles_html += f"""
          <button type="button"
            id="cal-tab-{esc(c['id'])}"
            role="tab"
            aria-selected="{'true' if is_first else 'false'}"
            tabindex="{'0' if is_first else '-1'}"
            class="cal-tile{' is-active' if is_first else ''}{' is-waitlist' if is_wait else ''}"
            style="--tile-accent: {esc(c['accentColor'])}"
            data-select-city="{esc(c['id'])}"
            data-city-track="{esc(c['trackId'])}">
            <span class="cal-tile__top">
              <span class="cal-tile__mon">{esc(cal_mon)}</span>
              <span class="cal-tile__issue">{esc(fmt_issue(c['issueNo']))}</span>
            </span>
            <span class="cal-tile__city">{esc(loc(c, 'name', lang))}</span>
            <span class="cal-tile__dates">{esc(cal_dt)}</span>
          </button>"""

    c0 = track_cities[0] if track_cities else cities[0]
    trk0 = get_track(data, c0["trackId"])
    c0_href = f"{root_prefix}{url_lang}/{c0['id']}/"
    c0_status_cls = "is-active-status" if c0["status"] == "active" else ("is-forming-status" if c0["status"] == "forming" else "")
    facts = tr["hub"]["inspectorFacts"]
    c0_short_dt = facts["waitDates"] if c0["status"] == "waitlist" else _short_date(loc(c0, "dates", lang))
    c0_days_lbl = tr["hub"]["familyMeta"]["format"] if c0.get("isFamilyRoute") else _format_days(int(c0.get("durationDays", 4)), lang)
    c0_group_dt = tr["hub"]["familyMeta"]["ageLabel"] if c0.get("isFamilyRoute") else facts["group"]
    c0_group_val = loc(c0, "ageRange", lang) if c0.get("isFamilyRoute") else facts["groupVal"]
    c0_issue_badge = (
        f"{fmt_issue(c0['issueNo'])} · {facts['waitBadge']}"
        if c0["status"] == "waitlist"
        else f"{fmt_issue(c0['issueNo'])} · {loc(c0, 'calMonth', lang)} {facts['yearSuffix']}"
    )
    initial_inspector_html = f"""
          <div class="hub-inspector__body">
            <div class="hub-inspector__meta">
              <span class="hub-inspector__issue mono-label">{esc(c0_issue_badge)}</span>
              <span class="city-card__status {c0_status_cls}">{esc(loc(c0, 'statusLabel', lang))}</span>
            </div>
            <span class="track-pill track-pill--sm" style="--pill-accent: {esc(trk0['accentColor'])}">{esc(trk0['symbol'])} {esc(loc(trk0, 'name', lang))}</span>
            <h3 class="hub-inspector__city">{esc(loc(c0, 'name', lang))}</h3>
            <p class="hub-inspector__theme">{esc(loc(c0, 'title', lang))}</p>
            <p class="hub-inspector__sub">{esc(loc(c0, 'subtitle', lang))}</p>
            <dl class="hub-inspector__facts">
              <div class="hub-fact">
                <dt class="mono-label">{esc(facts['dates'])}</dt>
                <dd>{esc(c0_short_dt)}</dd>
              </div>
              <div class="hub-fact">
                <dt class="mono-label">{esc(facts['format'])}</dt>
                <dd>{esc(c0_days_lbl)}</dd>
              </div>
              <div class="hub-fact">
                <dt class="mono-label">{esc(c0_group_dt)}</dt>
                <dd>{esc(c0_group_val)}</dd>
              </div>
            </dl>
            <div class="hub-inspector__actions">
              <a href="{esc(c0_href)}" class="btn btn--primary hub-inspector__primary" data-city-link>{esc(v3['enterCityBtn'])}</a>
              <button type="button" class="btn btn--outline hub-inspector__secondary" data-prefill-city="{esc(c0['id'])}">{esc(facts['preReg'])}</button>
            </div>
          </div>"""

    # Speaker block (pre-rendered!)
    speaker_bio_html = "".join(f"<p>{esc(p)}</p>" for p in tr["speaker"]["bio"])
    speaker_facts_html = "".join(
        f"<div><dt>{esc(f['label'])}</dt><dd>{esc(f['val'])}</dd></div>"
        for f in tr["speaker"]["facts"]
    )

    # FAQ (pre-rendered!)
    faq_html = "".join(
        f"""
          <details class="faq-item" {'open' if idx == 0 else ''}>
            <summary>{esc(item['q'])}</summary>
            <p>{esc(item['a'])}</p>
          </details>"""
        for idx, item in enumerate(tr["faq"]["items"])
    )

    # JSON-LD structured data for Google & AI engines
    json_ld = [
        {
            "@context": "https://schema.org",
            "@type": "Person",
            "name": data["meta"]["author"]["en"],
            "alternateName": data["meta"]["author"]["ru"],
            "jobTitle": tr["speaker"]["role"],
            "url": base_url + "/",
            "sameAs": [data["meta"]["publicationsUrl"]],
        },
        {
            "@context": "https://schema.org",
            "@type": "ItemList",
            "name": v3["seoTitle"],
            "itemListElement": [
                {
                    "@type": "ListItem",
                    "position": idx + 1,
                    "name": f"{loc(c, 'name', lang)} — {loc(c, 'title', lang)}",
                    "url": f"{base_url}/{url_lang}/{c['id']}/",
                }
                for idx, c in enumerate(cities)
            ],
        },
        {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
                {
                    "@type": "Question",
                    "name": item["q"],
                    "acceptedAnswer": {"@type": "Answer", "text": item["a"]},
                }
                for item in tr["faq"]["items"]
            ],
        },
    ]

    ver = esc(_asset_version(data))
    head = render_head(
        data=data,
        lang=lang,
        url_lang=url_lang,
        root_prefix=root_prefix,
        title=v3["seoTitle"],
        description=v3["seoDescription"],
        canonical_url=canonical,
        page_subpath="",
        og_image=cities[0]["heroImage"],
        json_ld_objects=json_ld,
        include_maplibre=False,
    )

    body = f"""
<body data-page="home" data-lang="{esc(lang)}" data-url-lang="{esc(url_lang)}" data-root="{esc(root_prefix)}" data-city="{esc(c0['id'])}" data-track="{esc(default_track)}">
  <div class="archival-strip">
    <div class="container archival-strip__inner">
      <span class="mono-label" id="top-strip-text">{esc(tr['topStrip'])}</span>
      <span class="mono-label archival-strip__right" id="top-strip-right">{esc(tr['topStripRight'])}</span>
    </div>
  </div>

  <header class="site-header" id="site-header">
    <div class="container header-inner">
      <a href="#top" class="brand" aria-label="Back to top">
        <span class="brand__mark">SG</span>
        <span class="brand__text">
          <strong id="brand-author">{esc(data['meta']['author'][lang])}</strong>
          <small id="brand-sub">{esc(data['meta']['brand'][lang])}</small>
        </span>
      </a>

      <nav class="main-nav" aria-label="Section navigation">
        <a href="#routes">{esc(tr['nav']['routes'])}</a>
        <a href="#hub">{esc(tr['nav']['map'])}</a>
        <a href="#principles">{esc(tr['nav']['how'])}</a>
        <a href="#speaker">{esc(tr['nav']['speaker'])}</a>
        <a href="#ticket-section" class="nav-cta">{esc(tr['nav']['ticket'])}</a>
      </nav>

      <div class="header-controls">
        {render_lang_switch(root_prefix, url_lang, "")}
        <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Menu" aria-expanded="false">
          <span></span><span></span>
        </button>
      </div>
    </div>
    <div class="mobile-drawer" id="mobile-drawer" hidden>
      <a href="#routes">{esc(tr['nav']['routes'])}</a>
      <a href="#hub">{esc(tr['nav']['map'])}</a>
      <a href="#principles">{esc(tr['nav']['how'])}</a>
      <a href="#speaker">{esc(tr['nav']['speaker'])}</a>
      <a href="#ticket-section">{esc(tr['nav']['ticket'])}</a>
    </div>
  </header>

  <main id="top">
    <!-- 1. UNIVERSAL EDITORIAL HERO + 2027 SEASON INDEX -->
    <section class="hero hero--hub" id="hero-section">
      <div class="container hero-grid hero-grid--hub">
        <div class="hero-copy">
          <p class="eyebrow">{esc(v3['homeHeroEyebrow'])}</p>
          <h1 class="hero-title">{esc(tr['hero']['title'])}</h1>
          <p class="hero-subtitle hero-subtitle--home">{esc(v3['homeHeroLead'])}</p>
          <div class="hero-track-pills">
            {''.join(f'<a href="#routes" class="track-pill track-pill--link" data-track-lens="{esc(t["id"])}" style="--pill-accent:{esc(t["accentColor"])}">{esc(t["symbol"])} {esc(loc(t, "name", lang))}</a>' for t in tracks)}
          </div>
          <div class="hero-actions">
            <a href="#routes" class="btn btn--primary" id="hero-cta-primary">{esc(v3['homeCtaPrimary'])}</a>
            <a href="#ticket-section" class="btn btn--outline">{esc(v3['homeCtaSecondary'])}</a>
          </div>
        </div>

        <aside class="hero-departures" aria-label="{esc(v3['nextDeparturesLabel'])}">
          <div class="hero-departures__head">
            <span class="mono-label">{esc(v3['nextDeparturesLabel'])}</span>
            <a href="#routes" class="hero-departures__all mono-label">{esc(v3['heroAllRoutesLink'])}</a>
          </div>
          <div class="hero-departures__grid">
{featured_cards_html}
          </div>
        </aside>
      </div>
    </section>

    <!-- 2. EXHIBITION CATALOGUE OF ALL 8 CITIES -->
    <section class="routes-section" id="routes">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow" id="routes-eyebrow">{esc(v3['routesEyebrow'])}</p>
          <h2 class="section-title" id="routes-title">{esc(v3['routesTitleByTrack'].get(default_track, v3['routesTitle']))}</h2>
          <p class="section-lead" id="routes-lead">{esc(v3['routesLead'])}</p>
        </div>

        <div class="track-lens-bar" id="routes-lens-bar" role="tablist" aria-label="Curatorial tracks">
          {routes_track_btns}
        </div>
        <div class="track-manifesto-banner" id="routes-manifesto-banner"{' hidden' if default_track == 'all' else ''}>
          <p id="routes-manifesto-text">{esc(loc(get_track(data, 'artists' if default_track == 'all' else default_track), 'manifesto', lang))}</p>
          <span class="mono-label" id="routes-future-note">{esc(loc(get_track(data, 'artists' if default_track == 'all' else default_track), 'futureNote', lang))}</span>
        </div>

        <div class="routes-tier routes-tier--active" id="routes-tier-active">
          <div class="routes-tier__head">
            <span class="mono-label" id="routes-active-heading">{esc(showcase_heading)}</span>
            <span class="mono-label routes-tier__count" data-tier-count="active">{esc(vis_count_badge)}</span>
          </div>
          <div class="routes-grid routes-grid--active{' is-two' if len(featured_active) == 2 else ''}" id="routes-grid-active">
{active_route_cards_html}
          </div>
        </div>
        <div id="routes-extra-wrap"{' hidden="until-found"' if extra_total else ''}>
          <div class="routes-extra-inner">
            <div class="routes-grid routes-grid--active routes-grid--extra" id="routes-grid-extra">
{extra_route_cards_html}
            </div>
            {f'''
            <div class="routes-tier routes-tier--upcoming" id="routes-tier-upcoming"{' hidden' if vis_upcoming == 0 else ''}>
              <div class="routes-tier__head">
                <span class="mono-label">{esc(v3['routesUpcomingHeading'])}</span>
                <span class="mono-label routes-tier__count" data-tier-count="upcoming">{vis_upcoming}</span>
              </div>
              <div class="routes-grid routes-grid--upcoming{' is-three' if vis_upcoming == 3 else ''}" id="routes-grid-upcoming">
{upcoming_route_cards_html}
              </div>
            </div>''' if upcoming_cities else ''}
          </div>
        </div>
        {f'''
        <div class="routes-expand-wrap" id="routes-expand-wrap">
          <button type="button" class="routes-expand-btn mono-label" id="btn-routes-expand" aria-expanded="false">{esc(expand_btn_lbl)}</button>
        </div>''' if extra_total else ''}
      </div>
    </section>

    <!-- 3. INTERACTIVE GERMANY ATLAS + 3-TRACK LENS SWITCHER + 2027 BOARD -->
    <section class="hub-section" id="hub">
      <div class="container">
        <div class="section-head section-head--split">
          <div>
            <p class="eyebrow" id="hub-eyebrow">{esc(tr['hub']['eyebrow'])}</p>
            <h2 class="section-title" id="hub-title">{esc(tr['hub']['title'])}</h2>
          </div>
          <div class="track-lens-bar track-lens-bar--compact" id="hub-lens-bar" role="tablist" aria-label="Series on map">
            {hub_track_btns}
          </div>
        </div>

        <div class="hub-grid hub-grid--atlas">
          <div class="map-frame map-frame--atlas" id="map-frame" data-lazy-map="1" data-asset-ver="{ver}">
            <div class="map-frame__bar">
              <div class="map-frame__bar-info">
                <span class="mono-label map-frame__bar-title" id="map-meta-label">{esc(tr['hub']['mapBarCountry'])}</span>
                <span class="mono-label map-frame__bar-coords" id="map-active-coords">{esc(c0['coords'])}</span>
              </div>
              <div class="map-frame__bar-actions">
                <button type="button" class="map-bar-btn is-accent" id="btn-home-3d-toggle">{esc(loc(c0, 'name', lang))} · {esc(tr['hub']['open3DShort'])} →</button>
              </div>
            </div>

            <div class="map3d-stage map3d-stage--home" id="map3d-stage">
              <div class="maplibre-canvas" id="maplibre-canvas" role="region" aria-label="Interactive Germany and 3D City Map"></div>
            </div>

            <div class="map-zoom-bar">
              <span class="map-legend">
                <span class="legend-item"><i class="dot" style="background:#C23B1A"></i> <span id="legend-active">{esc(loc(get_track(data, 'artists'), 'short', lang))}</span></span>
                <span class="legend-item"><i class="dot" style="background:#7A2E3A"></i> <span id="legend-forming">{esc(loc(get_track(data, 'writers'), 'short', lang))}</span></span>
                <span class="legend-item" id="legend-architects-wrap"><i class="dot" style="background:#1D4D6B"></i> <span id="legend-architects">{esc(loc(get_track(data, 'architects'), 'short', lang))}</span></span>
                <span class="legend-item" id="legend-kids-wrap"><i class="dot" style="background:#2E5A44"></i> <span id="legend-kids">{esc(loc(get_track(data, 'kids'), 'short', lang))}</span></span>
                <span class="legend-item"><i class="dot dot--wait"></i> <span id="legend-wait">{esc(tr['hub']['legend'][2])}</span></span>
              </span>
            </div>
          </div>

          <!-- Right Column: Compact 2x4 Calendar Grid + Style A Dossier / Live 3D Landmarks Inspector -->
          <div class="hub-right-stack">
            <div class="cal-ribbon-wrap">
              <div class="right-cal-head">
                <span class="mono-label" id="cal-ribbon-title">{esc(tr['hub']['calendarTitle'])}</span>
                <div class="cal-scope-pills" id="all-cal-scope-bar" role="tablist" aria-label="Schedule scope"{' hidden' if default_track != 'all' else ''}>
                  <button type="button" class="cal-scope-btn is-active" id="cal-scope-dated" role="tab" aria-selected="true" data-cal-scope="dated">{esc(tr['hub']['allCalTabs']['dated'])} ({sum(1 for c in cities if c.get('hasFixedDates', True))})</button>
                  <button type="button" class="cal-scope-btn" id="cal-scope-undated" role="tab" aria-selected="false" data-cal-scope="undated">{esc(tr['hub']['allCalTabs']['undated'])} ({sum(1 for c in cities if not c.get('hasFixedDates', True))})</button>
                </div>
                <span class="mono-label" id="board-threshold"{' hidden' if default_track == 'all' else ''}>{esc(tr['hub']['boardThreshold'])}</span>
              </div>
              <div class="cal-ribbon" id="calendar-ribbon" role="tablist" aria-label="{esc(tr['hub']['calendarAria'])}">
{cal_tiles_html}
              </div>
            </div>

            <aside class="hub-inspector" id="hub-inspector" role="tabpanel" aria-labelledby="cal-tab-{esc(c0['id'])}" aria-live="polite" style="--card-accent: {esc(c0['accentColor'])}; --trk-accent: {esc(trk0['accentColor'])}">
{initial_inspector_html}
            </aside>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. FOUR PILLARS OF THE FORMAT -->
    <section class="principles-section" id="principles">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow" id="principles-eyebrow">{esc(tr['principles']['eyebrow'])}</p>
          <h2 class="section-title" id="principles-title">{esc(tr['principles']['title'])}</h2>
        </div>
        <div class="principles-grid" id="principles-grid">{principles_html}</div>
      </div>
    </section>

    <!-- 4. ABOUT SERGII GRYGORYSHYN (Lives cleanly on Home only!) -->
    <section class="speaker-section" id="speaker">
      <div class="container speaker-grid">
        <div class="speaker-portrait-col">
          <figure class="speaker-frame">
            <img src="{esc(root_prefix)}media/sergii/sergii-portrait.jpg" alt="{esc(tr['speaker']['name'])}" loading="lazy" />
            <figcaption class="mono-label" id="speaker-portrait-cap">{esc(tr['speaker']['portraitCap'])}</figcaption>
          </figure>
        </div>

        <div class="speaker-copy-col">
          <p class="eyebrow" id="speaker-eyebrow">{esc(tr['speaker']['eyebrow'])}</p>
          <h2 class="section-title" id="speaker-name">{esc(tr['speaker']['name'])}</h2>
          <p class="speaker-role" id="speaker-role">{esc(tr['speaker']['role'])}</p>
          <div class="speaker-bio" id="speaker-bio">{speaker_bio_html}</div>
          <dl class="speaker-facts" id="speaker-facts">{speaker_facts_html}</dl>
          <div class="speaker-actions">
            <a href="{esc(data['meta']['publicationsUrl'])}" target="_blank" rel="noopener noreferrer" class="btn btn--outline" id="speaker-pub-btn">
              {esc(tr['speaker']['pubBtn'])}
            </a>
          </div>
          <div class="lecture-chronicle">
            <div class="lecture-chronicle__grid">
              <img src="{esc(root_prefix)}media/sergii/sergii-studio-1.jpg?v={ver}" alt="{esc(tr['speaker']['name'])}" loading="lazy" />
              <img src="{esc(root_prefix)}media/sergii/sergii-studio-2.jpg?v={ver}" alt="{esc(tr['speaker']['name'])}" loading="lazy" />
            </div>
            <span class="mono-label" id="lecture-caption">{esc(tr['speaker']['lectureCaption'])}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 5. UNIVERSAL FAHRKARTE PRE-REGISTRATION -->
{render_ticket_section(data, lang, url_lang=url_lang, root_prefix=root_prefix, locked_city_id=c0['id'])}

    <!-- 6. FAQ -->
    <section class="faq-section" id="faq">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow" id="faq-eyebrow">{esc(tr['faq']['eyebrow'])}</p>
          <h2 class="section-title" id="faq-title">{esc(tr['faq']['title'])}</h2>
        </div>
        <div class="faq-list" id="faq-list">{faq_html}</div>
      </div>
    </section>
  </main>
{render_footer_and_chrome(data, lang, url_lang, root_prefix, c0, include_maplibre=False, include_bundeslaender=True)}"""

    return head + body


def _render_quad_hero(city: dict[str, Any], lang: str, root_prefix: str, caps: list[str], imgs: list[tuple[str, str, str]]) -> str:
    slides = "".join(
        f'<img class="hero-reel__slide{" is-active" if i == 0 else ""}" data-reel-idx="{i}" data-lightbox-id="{aid}" src="{esc(root_prefix + path)}" alt="{esc(caps[i])}" loading="eager" />'
        for i, (aid, path, _) in enumerate(imgs)
    )
    bars = "".join(
        f'<button type="button" class="hero-reel__bar{" is-active" if i == 0 else ""}" data-reel-pick="{i}" aria-label="{yr}"><span></span></button>'
        for i, (_, _, yr) in enumerate(imgs)
    )
    quad = "".join(
        f'<figure class="triptych__item" data-lightbox-id="{aid}"><img src="{esc(root_prefix + path)}" alt="{esc(caps[i])}" loading="eager" /><figcaption><span>{yr}</span> <em>{esc(caps[i].split("·")[-1].strip())}</em></figcaption></figure>'
        for i, (aid, path, yr) in enumerate(imgs)
    )
    first_year = imgs[0][2]
    first_cap = caps[0].split("·")[-1].strip()
    return f"""
        <div class="city-hero-visual">
          <div class="hero-mobile-reel hero-mobile-reel--city" id="hero-mobile-reel" data-reel-mode="{esc(city['id'])}" aria-label="{esc(loc(city, 'name', lang))} 4-act visual sequence">
            <div class="hero-reel__stage">
              {slides}
              <div class="hero-reel__scrim"></div>
              <div class="hero-reel__top">
                <span class="mono-label hero-reel__badge">{esc(loc(city, 'name', lang).upper())} · {esc(loc(city, 'dates', lang).upper())}</span>
              </div>
              <div class="hero-reel__bottom">
                <div class="hero-reel__meta">
                  <span class="mono-label hero-reel__year" id="reel-year">{esc(first_year)}</span>
                  <strong class="hero-reel__cap" id="reel-cap">{esc(first_cap)}</strong>
                </div>
                <div class="hero-reel__bars" role="tablist">{bars}</div>
              </div>
            </div>
          </div>

          <aside class="hero-showcase hero-showcase--city">
            <div class="showcase-header">
              <span class="mono-label">{esc(fmt_issue(city['issueNo']))} · {esc(loc(city, 'name', lang).upper())}</span>
              <span class="mono-label stamp-pill">{esc(loc(city, 'dates', lang).upper())}</span>
            </div>
            <div class="triptych triptych--quad">{quad}</div>
            <div class="showcase-footer">
              <span class="status-pulse" aria-hidden="true"></span>
              <p class="mono-label showcase-status">{esc(loc(city, 'statusLabel', lang))}</p>
            </div>
          </aside>
        </div>"""


def render_city_hero_visual(data: dict[str, Any], city: dict[str, Any], lang: str, root_prefix: str) -> str:
    tr = data["i18n"][lang]
    if city["id"] == "hamburg":
        # Hamburg keeps its iconic 1840 -> 1842 -> 1843 triptych & live mobile montage!
        caps = tr["hero"]["triptych"]
        return f"""
        <div class="city-hero-visual">
          <div class="hero-mobile-reel hero-mobile-reel--city" id="hero-mobile-reel" aria-label="1840–1843 visual sequence">
            <div class="hero-reel__stage">
              <img class="hero-reel__slide is-active" data-reel-idx="0" data-lightbox-id="art-6" src="{esc(root_prefix)}media/hamburg/photo_6_2026-11-18_13-34-16.jpg" alt="1840 Painting" loading="eager" />
              <img class="hero-reel__slide hero-reel__slide--fire" data-reel-idx="1" data-lightbox-id="art-10" src="{esc(root_prefix)}media/hamburg/photo_10_2026-11-18_13-34-16.jpg" alt="1842 Great Fire" loading="eager" />
              <img class="hero-reel__slide hero-reel__slide--silver" data-reel-idx="2" data-lightbox-id="art-7" src="{esc(root_prefix)}media/hamburg/photo_7_2026-11-18_13-34-16.jpg" alt="1843 Daguerreotype" loading="eager" />
              <div class="hero-reel__scrim"></div>
              <div class="hero-reel__top">
                <span class="mono-label hero-reel__badge" id="reel-badge-dates">{esc(loc(city, 'name', lang).upper())} · {esc(loc(city, 'dates', lang).upper())}</span>
              </div>
              <div class="hero-reel__bottom">
                <div class="hero-reel__meta">
                  <span class="mono-label hero-reel__year" id="reel-year">1840</span>
                  <strong class="hero-reel__cap" id="reel-cap">{esc(caps[0])}</strong>
                </div>
                <div class="hero-reel__bars" role="tablist">
                  <button type="button" class="hero-reel__bar is-active" data-reel-pick="0" aria-label="1840"><span></span></button>
                  <button type="button" class="hero-reel__bar" data-reel-pick="1" aria-label="1842"><span></span></button>
                  <button type="button" class="hero-reel__bar" data-reel-pick="2" aria-label="1843"><span></span></button>
                </div>
              </div>
            </div>
          </div>

          <aside class="hero-showcase hero-showcase--city">
            <div class="showcase-header">
              <span class="mono-label">{esc(fmt_issue(city['issueNo']))} · {esc(loc(city, 'name', lang).upper())}</span>
              <span class="mono-label stamp-pill">{esc(loc(city, 'dates', lang).upper())}</span>
            </div>
            <div class="triptych">
              <figure class="triptych__item" data-lightbox-id="art-6">
                <img src="{esc(root_prefix)}media/hamburg/photo_6_2026-11-18_13-34-16.jpg" alt="1840 Painting" loading="eager" />
                <figcaption><span>1840</span> <em>{esc(caps[0])}</em></figcaption>
              </figure>
              <figure class="triptych__item triptych__item--fire" data-lightbox-id="art-10">
                <img src="{esc(root_prefix)}media/hamburg/photo_10_2026-11-18_13-34-16.jpg" alt="1842 Fire" loading="eager" />
                <figcaption><span>1842</span> <em>{esc(caps[1])}</em></figcaption>
              </figure>
              <figure class="triptych__item triptych__item--silver" data-lightbox-id="art-7">
                <img src="{esc(root_prefix)}media/hamburg/photo_7_2026-11-18_13-34-16.jpg" alt="1843 Daguerreotype" loading="eager" />
                <figcaption><span>1843</span> <em>{esc(caps[2])}</em></figcaption>
              </figure>
            </div>
            <div class="showcase-footer">
              <span class="status-pulse" aria-hidden="true"></span>
              <p class="mono-label showcase-status">{esc(loc(city, 'statusLabel', lang))}</p>
            </div>
          </aside>
        </div>"""

    if city["id"] == "stuttgart":
        caps_st = {
            "en": ["1869 · Schillerplatz", "1738–1787 · Tyranny", "1782–1827 · Romanticism", "1770–1855 · Hegel & Loop"],
            "de": ["1869 · Schillerplatz", "1738–1787 · Willkür", "1782–1827 · Romantik", "1770–1855 · Hegel & Bogen"],
            "ru": ["1869 · Шиллерплац", "1738–1787 · Тирания", "1782–1827 · Романтизм", "1770–1855 · Гегель и петля"],
            "ua": ["1869 · Шиллерплац", "1738–1787 · Тиранія", "1782–1827 · Романтизм", "1770–1855 · Гегель і петля"],
        }[lang]
        imgs_st = [
            ("st-art-16", "media/stuttgart/st-16-stuttgart-view.jpg", "1869"),
            ("st-art-1", "media/stuttgart/st-01-oppenheimer-triptych.jpg", "1738"),
            ("st-art-7", "media/stuttgart/st-07-schiller-flight.jpg", "1782"),
            ("st-art-14", "media/stuttgart/st-14-moerike-portrait.jpg", "1855"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_st, imgs_st)

    if city["id"] == "berlin":
        caps_bln = {
            "en": ["1813 · Schinkel Vision", "1831 · Granite Bowl", "1834 · Panorama Horizon", "1846–1900 · Camera Survey"],
            "de": ["1813 · Schinkel-Vision", "1831 · Granitschale", "1834 · Panorama-Blick", "1846–1900 · Foto-Inventur"],
            "ru": ["1813 · Шинкель", "1831 · Гранитная чаша", "1834 · Панорама Гертнера", "1846–1900 · Срыв покрова"],
            "ua": ["1813 · Шинкель", "1831 · Гранітна чаша", "1834 · Панорама Гертнера", "1846–1900 · Десакралізація"],
        }[lang]
        imgs_bln = [
            ("bln-art-1", "media/berlin/bln-01-schinkel-dom.jpg", "1813"),
            ("bln-art-8", "media/berlin/bln-08-hummel-bowl.jpg", "1831"),
            ("bln-art-10", "media/berlin/bln-10-gaertner-panorama.jpg", "1834"),
            ("bln-art-13", "media/berlin/bln-13-lustgarten-photo.jpg", "1846"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_bln, imgs_bln)

    if city["id"] == "frankfurt":
        caps_fr = {
            "en": ["1815 · Main & Gates", "1859 · Rothschilds", "1836 · Städel Germania", "1848 · Rethel Totentanz"],
            "de": ["1815 · Main & Tore", "1859 · Rothschilds", "1836 · Städel-Germania", "1848 · Rethel Totentanz"],
            "ru": ["1815 · Майн и ворота", "1859 · Ротшильды", "1836 · «Германия»", "1848 · Пляска Ретеля"],
            "ua": ["1815 · Майн і брами", "1859 · Ротшильди", "1836 · «Германія»", "1848 · Танець Ретеля"],
        }[lang]
        imgs_fr = [
            ("fr-art-1", "media/frankfurt/fr-01-morgenstern-gate.jpg", "1815"),
            ("fr-art-6", "media/frankfurt/fr-06-oppenheim-rothschild-entrust.jpg", "1859"),
            ("fr-art-11", "media/frankfurt/fr-11-veit-germania.jpg", "1836"),
            ("fr-art-18", "media/frankfurt/fr-18-rethel-totentanz-3.jpg", "1848"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_fr, imgs_fr)

    if city["id"] == "dusseldorf":
        caps_dus = {
            "en": ["1844 · Boser Gallery", "1844 · Hübner Weavers", "1842 · Lessing Jan Hus", "1853 · Achenbach Storm"],
            "de": ["1844 · Bilderschau", "1844 · Hübners Weber", "1842 · Lessing Jan Hus", "1853 · Achenbach Sturm"],
            "ru": ["1844 · Галерея Бозера", "1844 · «Ткачи» Хюбнера", "1842 · «Ян Гус» Лессинга", "1853 · Шторм Ахенбаха"],
            "ua": ["1844 · Галерея Бозера", "1844 · «Ткачі» Хюбнера", "1842 · «Ян Гус» Лессінга", "1853 · Шторм Ахенбаха"],
        }[lang]
        imgs_dus = [
            ("dus-art-5", "media/dusseldorf/dus-05-boser-bilderschau.jpg", "1844"),
            ("dus-art-10", "media/dusseldorf/dus-10-huebner-weavers.jpg", "1844"),
            ("dus-art-12", "media/dusseldorf/dus-12-lessing-jan-hus.jpg", "1842"),
            ("dus-art-19", "media/dusseldorf/dus-19-andreas-achenbach-sicily.jpg", "1853"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_dus, imgs_dus)

    if city["id"] == "vienna":
        caps_vie = {
            "en": ["1840 · Liszt at the Piano", "1832 · Amerling Glory", "1839 · Danhauser Revolt", "1838 · Schindler Draft"],
            "de": ["1840 · Liszt am Flügel", "1832 · Amerlings Glanz", "1839 · Danhausers Revolte", "1838 · Rekrutierung"],
            "ru": ["1840 · Лист за роялем", "1832 · Лоск Амерлинга", "1839 · Бунт Данхаузера", "1838 · Рекруты Шиндлера"],
            "ua": ["1840 · Ліст за роялем", "1832 · Блиск Амерлінга", "1839 · Бунт Данхаузера", "1838 · Рекрути Шиндлера"],
        }[lang]
        imgs_vie = [
            ("vie-art-21", "media/vienna/vie-21-danhauser-liszt-1840.jpg", "1840"),
            ("vie-art-3", "media/vienna/vie-03-amerling-franz-1832.jpg", "1832"),
            ("vie-art-14", "media/vienna/vie-14-danhauser-testament-1839.jpg", "1839"),
            ("vie-art-9", "media/vienna/vie-09-schindler-rekrutierung.jpg", "1838"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_vie, imgs_vie)

    if city["id"] == "munich":
        caps_mun = {
            "en": ["1839 · Spitzweg Poet", "1826 · Ludwig I Polis", "1840 · Last Judgment", "1849 · Rottmann Epic"],
            "de": ["1839 · Armer Poet", "1826 · Ludwig I. Polis", "1840 · Jüngstes Gericht", "1849 · Rottmann Epos"],
            "ru": ["1839 · Поэт Шпицвега", "1826 · Полис Людвига I", "1840 · Корнелиус", "1849 · Ротман Марафон"],
            "ua": ["1839 · Поет Шпіцвега", "1826 · Поліс Людвіга I", "1840 · Корнеліус", "1849 · Ротман Марафон"],
        }[lang]
        imgs_mun = [
            ("mun-art-18", "media/munich/mun-18-spitzweg-poor-poet.jpg", "1839"),
            ("mun-art-1", "media/munich/mun-01-stieler-ludwig1.jpg", "1826"),
            ("mun-art-6", "media/munich/mun-06-cornelius-last-judgment.jpg", "1840"),
            ("mun-art-15", "media/munich/mun-15-rottmann-marathon.jpg", "1849"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_mun, imgs_mun)

    if city["id"] == "tuebingen":
        caps_sp = {
            "en": ["1835 · Neckar Bridge", "1790 · Tübinger Stift", "1792 · Hölderlin", "1831 · Hegel"],
            "de": ["1835 · Neckarbrücke", "1790 · Tübinger Stift", "1792 · Hölderlin", "1831 · Hegel"],
            "ru": ["1835 · Неккарский мост", "1790 · Тюбингенский штифт", "1792 · Гёльдерлин", "1831 · Гегель"],
            "ua": ["1835 · Неккарський міст", "1790 · Тюбінгенський штифт", "1792 · Гельдерлін", "1831 · Гегель"],
        }[lang]
        imgs_sp = [
            ("sp-art-10", "media/stuttgart-philosophy/sp-10-neckarbruecke-baumann.jpg", "1835"),
            ("sp-art-8", "media/stuttgart-philosophy/sp-07-tuebinger-stift.jpg", "1790"),
            ("sp-art-7", "media/stuttgart-philosophy/sp-03-hoelderlin-hiemer.jpg", "1792"),
            ("sp-art-1", "media/stuttgart-philosophy/sp-01-hegel-schlesinger.jpg", "1831"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_sp, imgs_sp)

    if city["id"] == "kassel":
        caps_ks = {
            "en": ["1852 · Snow White", "1812 · Brothers Grimm", "1814 · Kassel Square", "1805 · Karlsaue Park"],
            "de": ["1852 · Schneewittchen", "1812 · Brüder Grimm", "1814 · Friedrichsplatz", "1805 · Karlsaue Park"],
            "ru": ["1852 · Белоснежка", "1812 · Братья Гримм", "1814 · Фридрихсплац", "1805 · Парк Карлсауэ"],
            "ua": ["1852 · Білосніжка", "1812 · Брати Грімм", "1814 · Фрідріхсплац", "1805 · Парк Карлсауе"],
        }[lang]
        imgs_ks = [
            ("ks-art-9", "media/kassel/ks-09-grimm-snow-white.jpg", "1852"),
            ("ks-art-1", "media/kassel/ks-01-grimm-brothers.jpg", "1812"),
            ("ks-art-7", "media/kassel/ks-03-friedrichsplatz.jpg", "1814"),
            ("ks-art-8", "media/kassel/ks-04-orangerie-karlsaue.jpg", "1805"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_ks, imgs_ks)

    if city["id"] == "baiersbronn":
        caps_bb = {
            "en": ["1826 · Caliph Stork", "1827 · Cold Heart", "1878 · Black Forest", "1820 · Murg Valley"],
            "de": ["1826 · Kalif Storch", "1827 · Das kalte Herz", "1878 · Schwarzwald", "1820 · Murgtal"],
            "ru": ["1826 · Калиф-аист", "1827 · Холодное сердце", "1878 · Шварцвальд Тома", "1820 · Долина Мург"],
            "ua": ["1826 · Каліф-лелека", "1827 · Холодне серце", "1878 · Шварцвальд Тома", "1820 · Долина Мург"],
        }[lang]
        imgs_bb = [
            ("bb-art-9", "media/baiersbronn/bb-09-kalif-storch.jpg", "1826"),
            ("bb-art-1", "media/baiersbronn/bb-01-kalte-herz.jpg", "1827"),
            ("bb-art-6", "media/baiersbronn/bb-05-schwarzwald-thoma.jpg", "1878"),
            ("bb-art-7", "media/baiersbronn/bb-06-murgtal-fohr.jpg", "1820"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_bb, imgs_bb)

    if city["id"] == "neuhausen":
        caps_nh = {
            "en": ["1840 · Nutcracker Battle", "1816 · E. T. A. Hoffmann", "1840 · Toy & Clock Craft", "1856 · Purschenstein"],
            "de": ["1840 · Nussknacker-Schlacht", "1816 · E. T. A. Hoffmann", "1840 · Spielzeug & Uhr", "1856 · Purschenstein"],
            "ru": ["1840 · Битва Щелкунчика", "1816 · Э. Т. А. Гофман", "1840 · Рождество", "1856 · Замок Пуршенштайн"],
            "ua": ["1840 · Битва Лускунчика", "1816 · Е. Т. А. Гофман", "1840 · Різдвяна майстерня", "1856 · Замок Пуршенштайн"],
        }[lang]
        imgs_nh = [
            ("nh-art-9", "media/neuhausen/nh-09-nutcracker-battle.jpg", "1840"),
            ("nh-art-1", "media/neuhausen/nh-01-hoffmann-self.jpg", "1816"),
            ("nh-art-3", "media/neuhausen/nh-03-geissler-weihnacht.jpg", "1840"),
            ("nh-art-8", "media/neuhausen/nh-08-purschenstein-photo.jpg", "1856"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_nh, imgs_nh)

    if city["id"] == "dresden":
        caps_dr = {
            "en": ["1835 · Stages of Life", "1839 · Dahl Elbe Dusk", "1818 · Friedrich Mist", "1812 · Kersting Atelier"],
            "de": ["1835 · Die Lebensstufen", "1839 · Dahl Elbdämmerung", "1818 · Friedrich Nebel", "1812 · Kersting Atelier"],
            "ru": ["1835 · Фридрих · Ступени", "1839 · Даль Эльба", "1818 · Фридрих Туман", "1812 · Керстинг Окно"],
            "ua": ["1835 · Фрідріх · Ступені", "1839 · Даль Ельба", "1818 · Фрідріх Туман", "1812 · Керстінг Вікно"],
        }[lang]
        imgs_dr = [
            ("dr-art-20", "media/dresden/dr-20-friedrich-stages-of-life.jpg", "1835"),
            ("dr-art-1", "media/dresden/dr-01-dahl-dresden-moonlight.jpg", "1839"),
            ("dr-art-6", "media/dresden/dr-06-friedrich-wanderer.jpg", "1818"),
            ("dr-art-12", "media/dresden/dr-12-kersting-friedrich-atelier.jpg", "1812"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_dr, imgs_dr)

    if city["id"] == "jena":
        caps_jn = {
            "en": ["1800 · Jena Marktplatz", "1798 · Athenäum", "1798 · Caroline", "1799 · Novalis"],
            "de": ["1800 · Jena Marktplatz", "1798 · Athenäum", "1798 · Caroline", "1799 · Novalis"],
            "ru": ["1800 · Йена · Рынок", "1798 · Журнал Athenäum", "1798 · Каролина", "1799 · Новалис"],
            "ua": ["1800 · Єна · Ринок", "1798 · Журнал Athenäum", "1798 · Кароліна", "1799 · Новаліс"],
        }[lang]
        imgs_jn = [
            ("jn-art-1", "media/jena/jn-01-jena-view.jpg", "1800"),
            ("jn-art-11", "media/jena/jn-11-athenaeum-1798.jpg", "1798"),
            ("jn-art-5", "media/jena/jn-05-caroline.jpg", "1798"),
            ("jn-art-7", "media/jena/jn-07-novalis.jpg", "1799"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_jn, imgs_jn)

    if city["id"] == "weimar":
        caps_wm = {
            "en": ["1860 · Musenhof", "1857 · Goethe & Schiller", "1794 · Schiller", "1828 · Goethe"],
            "de": ["1860 · Musenhof", "1857 · Goethe & Schiller", "1794 · Schiller", "1828 · Goethe"],
            "ru": ["1860 · Двор муз", "1857 · Гёте и Шиллер", "1794 · Шиллер", "1828 · Гёте"],
            "ua": ["1860 · Двір муз", "1857 · Ґете і Шиллер", "1794 · Шиллер", "1828 · Ґете"],
        }[lang]
        imgs_wm = [
            ("wm-art-1", "media/weimar/wm-01-weimar-cover.jpg", "1860"),
            ("wm-art-7", "media/weimar/wm-07-goethe-schiller-monument.jpg", "1857"),
            ("wm-art-3", "media/weimar/wm-03-schiller-simanowiz.jpg", "1794"),
            ("wm-art-2", "media/weimar/wm-02-goethe-stieler.jpg", "1828"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_wm, imgs_wm)

    if city["id"] == "frankfurt-oder":
        caps_fo = {
            "en": ["1862 · Oder Panorama", "1810 · Monk by the Sea", "1801 · Kleist", "1806 · Wunderhorn"],
            "de": ["1862 · Oder-Panorama", "1810 · Mönch am Meer", "1801 · Kleist", "1806 · Wunderhorn"],
            "ru": ["1862 · Панорама Одера", "1810 · Монах у моря", "1801 · Клейст", "1806 · Рог изобилия"],
            "ua": ["1862 · Панорама Одеру", "1810 · Монах біля моря", "1801 · Клейст", "1806 · Ріг достатку"],
        }[lang]
        imgs_fo = [
            ("fo-art-1", "media/frankfurt-oder/fo-01-frankfurt-oder-1862.jpg", "1862"),
            ("fo-art-2", "media/frankfurt-oder/fo-02-monk-by-the-sea.jpg", "1810"),
            ("fo-art-3", "media/frankfurt-oder/fo-03-kleist-friedel-1801.jpg", "1801"),
            ("fo-art-6", "media/frankfurt-oder/fo-06-wunderhorn.jpg", "1806"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_fo, imgs_fo)

    if city["id"] == "berlin-architects":
        caps_ba = {
            "en": ["1791 · Brandenburg Gate", "1830 · Lustgarten & Museum", "1797 · Schadow Princesses", "1873 · Victory Column"],
            "de": ["1791 · Brandenburger Tor", "1830 · Lustgarten & Museum", "1797 · Prinzessinnengruppe", "1873 · Siegessäule"],
            "ru": ["1791 · Бранденбургские ворота", "1830 · Люстгартен и музей", "1797 · Группа принцесс", "1873 · Колонна победы"],
            "ua": ["1791 · Бранденбурзькі ворота", "1830 · Люстгартен і музей", "1797 · Група принцес", "1873 · Колона перемоги"],
        }[lang]
        imgs_ba = [
            ("ba-art-1", "media/berlin-architects/ba-01-brandenburg-gate-cover.jpg", "1791"),
            ("ba-art-3", "media/berlin-architects/ba-03-lustgarten-altes-museum.jpg", "1830"),
            ("ba-art-9", "media/berlin-architects/ba-09-schadow-prinzessinnengruppe.jpg", "1797"),
            ("ba-art-12", "media/berlin-architects/ba-12-siegessaeule-tiergarten.jpg", "1873"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_ba, imgs_ba)

    if city["id"] == "berlin-writers":
        caps_bw = {
            "en": ["1820s · Unter den Linden", "1831 · Heine", "1831 · Hegel", "1848 · Barricades"],
            "de": ["1820er · Unter den Linden", "1831 · Heine", "1831 · Hegel", "1848 · Barrikaden"],
            "ru": ["1820-е · Унтер-ден-Линден", "1831 · Гейне", "1831 · Гегель", "1848 · Баррикады"],
            "ua": ["1820-ті · Унтер-ден-Лінден", "1831 · Гейне", "1831 · Гегель", "1848 · Барикади"],
        }[lang]
        imgs_bw = [
            ("bw-art-1", "media/berlin-writers/bw-01-berlin-university-cover.jpg", "1820-е"),
            ("bw-art-9", "media/berlin-writers/bw-09-heine-oppenheim.jpg", "1831"),
            ("bw-art-11", "media/berlin-writers/bw-11-hegel-lecture-1828.jpg", "1831"),
            ("bw-art-16", "media/berlin-writers/bw-16-barricades-1848.jpg", "1848"),
        ]
        return _render_quad_hero(city, lang, root_prefix, caps_bw, imgs_bw)

    # Upcoming city clean concept showcase
    return f"""
        <aside class="hero-showcase hero-showcase--city hero-showcase--stub">
          <div class="showcase-header">
            <span class="mono-label">{esc(fmt_issue(city['issueNo']))} · {esc(loc(city, 'region', lang).upper())}</span>
            <span class="mono-label stamp-pill">{esc(loc(city, 'dates', lang).upper())}</span>
          </div>
          <div class="stub-hero-img">
            <img src="{esc(root_prefix + city['heroImage'])}" alt="{esc(loc(city, 'name', lang))}" loading="eager" />
          </div>
          <div class="showcase-footer">
            <span class="status-pulse" aria-hidden="true"></span>
            <p class="mono-label showcase-status">{esc(loc(city, 'labStage', lang))}</p>
          </div>
        </aside>"""


def render_stuttgart_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    v3 = data["i18n"][lang]["v3"]
    nodes = data["stuttgartInteractive"]["nodes"]
    first = nodes[0]
    btn_auto = {
        "en": "▶ Auto-Walk (7 Turning Points)",
        "de": "▶ Rundgang starten (7 Stationen)",
        "ru": "▶ Авто-прогулка по петле (7 узлов)",
        "ua": "▶ Авто-прогулянка петлею (7 вузлів)",
    }[lang]
    btn_map = {
        "en": "Show on 3D Map ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "ru": "Показать точку на 3D-карте ↓",
        "ua": "Показати на 3D-карті ↓",
    }[lang]

    rail = "".join(
        f"""
          <button type="button" class="timeloop-node{' is-active' if i == 0 else ''}" data-tl-node="{esc(n['id'])}">
            <span class="timeloop-node__year">{esc(n['year'])}</span>
            <strong class="timeloop-node__name">{esc(loc(n, 'short', lang))}</strong>
          </button>"""
        for i, n in enumerate(nodes)
    )

    return f"""
    <section class="compare-section timeloop-section" id="city-trial">
      <div class="container">
        <div class="section-head section-head--split">
          <div>
            <p class="eyebrow">{esc(v3['cityInteractiveEyebrow'])}</p>
            <h2 class="section-title">{esc(v3['cityInteractiveTitle'])}</h2>
            <p class="section-lead">{esc(v3['cityInteractiveLead'])}</p>
          </div>
          <div class="compare-mode-switch">
            <button type="button" class="pill-btn" id="btn-timeloop-auto" aria-pressed="false">{esc(btn_auto)}</button>
          </div>
        </div>

        <div class="timeloop-rail" id="timeloop-rail" role="tablist" aria-label="Stuttgart timeline">{rail}</div>

        <article class="timeloop-stage" id="timeloop-stage" aria-live="polite">
          <div class="timeloop-stage__media">
            <img id="tl-img" src="{esc(root_prefix + first['image'])}" alt="{esc(loc(first, 'title', lang))}" />
            <span class="plate-year-badge" id="tl-year-badge">{esc(first['year'])}</span>
          </div>
          <div class="timeloop-stage__body">
            <span class="mono-label timeloop-echo" id="tl-echo">{esc(loc(first, 'echo', lang))}</span>
            <h3 id="tl-title">{esc(loc(first, 'title', lang))}</h3>
            <p class="timeloop-excerpt" id="tl-excerpt">{esc(loc(first, 'excerpt', lang))}</p>
            <div class="timeloop-duel" id="tl-duel" hidden></div>
            <div class="timeloop-stage__actions">
              <button type="button" class="btn btn--outline" id="tl-jump-map" data-tl-landmark="{esc(first['landmarkId'])}">{esc(btn_map)}</button>
              <button type="button" class="pill-btn" id="tl-follow-echo" data-tl-node="{esc(first['echoTargetId'])}">→</button>
            </div>
          </div>
        </article>
      </div>
    </section>"""


def render_frankfurt_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    fi = data["frankfurtInteractive"]
    plates = fi["plates"]
    diptychs = fi["diptychs"]
    first_p = plates[0]
    first_d = diptychs[0]

    btn_auto = {
        "en": "▶ Step-by-Step Tour (6 Plates)",
        "de": "▶ Bildfolge abspielen (6 Blätter)",
        "ru": "▶ Авто-показ цикла (6 листов)",
        "ua": "▶ Авто-показ циклу (6 аркушів)",
    }[lang]
    btn_map = {
        "en": "Show on 3D Map ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "ru": "Показать точку на 3D-карте ↓",
        "ua": "Показати на 3D-карті ↓",
    }[lang]
    prev_lbl = {"en": "← Prev Plate", "de": "← Vorheriges", "ru": "← Пред. лист", "ua": "← Попер. аркуш"}[lang]
    next_lbl = {"en": "Next Plate →", "de": "Nächstes →", "ru": "След. лист →", "ua": "Наст. аркуш →"}[lang]

    rail = "".join(
        f"""
          <button type="button" role="radio" aria-checked="{'true' if i == 0 else 'false'}" class="timeloop-node{' is-active' if i == 0 else ''}" data-fr-plate="{esc(p['id'])}">
            <span class="timeloop-node__year">{esc(p['num'])} · {esc(p['year'])}</span>
            <strong class="timeloop-node__name">{esc(loc(p, 'short', lang))}</strong>
          </button>"""
        for i, p in enumerate(plates)
    )

    dip_tabs = "".join(
        f'<button type="button" role="tab" aria-selected="{"true" if i == 0 else "false"}" class="pill-btn{" is-active" if i == 0 else ""}" data-fr-diptych="{esc(d["id"])}">{esc(loc(d, "tab", lang))}</button>'
        for i, d in enumerate(diptychs)
    )

    return f"""
    <section class="compare-section frankfurt-trial-section" id="frankfurt-trial">
      <div class="container">
        <div class="section-head section-head--split">
          <div>
            <p class="eyebrow">{esc(loc(fi, 'eyebrow', lang))}</p>
            <h2 class="section-title">{esc(loc(fi, 'title', lang))}</h2>
            <p class="section-lead">{esc(loc(fi, 'lead', lang))}</p>
          </div>
          <div class="compare-mode-switch">
            <button type="button" class="pill-btn" id="btn-fr-auto" aria-pressed="false">{esc(btn_auto)}</button>
          </div>
        </div>

        <div class="fr-totentanz-rail" id="fr-totentanz-rail" role="radiogroup" aria-label="Alfred Rethel Auch ein Totentanz six plates">{rail}
        </div>

        <article class="timeloop-stage fr-plate-stage" id="fr-plate-stage" aria-live="polite">
          <div class="timeloop-stage__media fr-plate-media" data-lightbox-src="{esc(first_p['image'])}">
            <img id="fr-plate-img" src="{esc(root_prefix + first_p['image'])}" alt="{esc(loc(first_p, 'title', lang))}" />
            <span class="plate-year-badge" id="fr-plate-badge">№{esc(first_p['num'])} · {esc(first_p['year'])}</span>
          </div>
          <div class="timeloop-stage__body">
            <span class="mono-label timeloop-echo fr-motif-box" id="fr-plate-motif">{esc(loc(first_p, 'motif', lang))}</span>
            <h3 id="fr-plate-title">{esc(loc(first_p, 'title', lang))}</h3>
            <p class="timeloop-excerpt" id="fr-plate-excerpt">{esc(loc(first_p, 'excerpt', lang))}</p>
            <div class="timeloop-stage__actions">
              <button type="button" class="pill-btn" id="fr-prev">{esc(prev_lbl)}</button>
              <button type="button" class="pill-btn" id="fr-next">{esc(next_lbl)}</button>
              <button type="button" class="btn btn--outline" id="fr-jump-map" data-fr-landmark="{esc(first_p['landmarkId'])}">{esc(btn_map)}</button>
            </div>
          </div>
        </article>

        <div class="fr-diptych-wrap" id="fr-diptych">
          <div class="fr-diptych-head">
            <div class="fr-diptych-tabs" role="tablist" aria-label="Frankfurt visual diptych comparisons">{dip_tabs}</div>
            <h3 class="fr-diptych__headline" id="fr-dip-headline">{esc(loc(first_d, 'headline', lang))}</h3>
          </div>
          <div class="fr-diptych-grid">
            <article class="fr-diptych-card">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_d['left']['image'])}">
                <img id="fr-dip-left-img" src="{esc(root_prefix + first_d['left']['image'])}" alt="{esc(loc(first_d['left'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="fr-dip-left-tag">{esc(loc(first_d['left'], 'tag', lang))}</span>
                <h4 id="fr-dip-left-title">{esc(loc(first_d['left'], 'title', lang))}</h4>
                <p id="fr-dip-left-thesis">{esc(loc(first_d['left'], 'thesis', lang))}</p>
              </div>
            </article>
            <article class="fr-diptych-card fr-diptych-card--alt">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_d['right']['image'])}">
                <img id="fr-dip-right-img" src="{esc(root_prefix + first_d['right']['image'])}" alt="{esc(loc(first_d['right'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="fr-dip-right-tag">{esc(loc(first_d['right'], 'tag', lang))}</span>
                <h4 id="fr-dip-right-title">{esc(loc(first_d['right'], 'title', lang))}</h4>
                <p id="fr-dip-right-thesis">{esc(loc(first_d['right'], 'thesis', lang))}</p>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>"""


def render_dusseldorf_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    di = data["dusseldorfInteractive"]
    shifts = di["shifts"]
    first_s = shifts[0]

    prev_lbl = {"en": "← Prev Shift", "de": "← Vorheriger", "ru": "← Пред. сдвиг", "ua": "← Попер. зсув"}[lang]
    next_lbl = {"en": "Next Shift →", "de": "Nächster →", "ru": "След. сдвиг →", "ua": "Наст. зсув →"}[lang]
    btn_map = {
        "en": "Show on 3D Map ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "ru": "Показать точку на 3D-карте ↓",
        "ua": "Показати на 3D-карті ↓",
    }[lang]

    shift_tabs = "".join(
        f'<button type="button" role="tab" aria-selected="{"true" if i == 0 else "false"}" class="pill-btn{" is-active" if i == 0 else ""}" data-dus-shift="{esc(s["id"])}">{esc(loc(s, "tab", lang))}</button>'
        for i, s in enumerate(shifts)
    )

    return f"""
    <section class="compare-section dusseldorf-trial-section" id="dusseldorf-trial">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(loc(di, 'eyebrow', lang))}</p>
          <h2 class="section-title">{esc(loc(di, 'title', lang))}</h2>
          <p class="section-lead">{esc(loc(di, 'lead', lang))}</p>
        </div>

        <div class="fr-diptych-wrap fr-diptych-wrap--dus" id="dus-diptych" aria-live="polite">
          <div class="fr-diptych-head">
            <div class="fr-diptych-tabs dus-shift-tabs" role="tablist" aria-label="Four Düsseldorf School shifts">{shift_tabs}</div>
            <h3 class="fr-diptych__headline" id="dus-shift-headline">{esc(loc(first_s, 'headline', lang))}</h3>
          </div>
          <div class="fr-diptych-grid">
            <article class="fr-diptych-card">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['left']['image'])}">
                <img id="dus-left-img" src="{esc(root_prefix + first_s['left']['image'])}" alt="{esc(loc(first_s['left'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="dus-left-tag">{esc(loc(first_s['left'], 'tag', lang))}</span>
                <h4 id="dus-left-title">{esc(loc(first_s['left'], 'title', lang))}</h4>
                <p id="dus-left-thesis">{esc(loc(first_s['left'], 'thesis', lang))}</p>
              </div>
            </article>
            <article class="fr-diptych-card fr-diptych-card--alt">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['right']['image'])}">
                <img id="dus-right-img" src="{esc(root_prefix + first_s['right']['image'])}" alt="{esc(loc(first_s['right'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="dus-right-tag">{esc(loc(first_s['right'], 'tag', lang))}</span>
                <h4 id="dus-right-title">{esc(loc(first_s['right'], 'title', lang))}</h4>
                <p id="dus-right-thesis">{esc(loc(first_s['right'], 'thesis', lang))}</p>
              </div>
            </article>
          </div>
          <div class="dus-diptych-foot">
            <div class="dus-diptych-nav">
              <button type="button" class="pill-btn" id="dus-prev">{esc(prev_lbl)}</button>
              <button type="button" class="pill-btn" id="dus-next">{esc(next_lbl)}</button>
            </div>
            <button type="button" class="btn btn--outline" id="dus-jump-map" data-dus-landmark="{esc(first_s['landmarkId'])}">{esc(btn_map)}</button>
          </div>
        </div>
      </div>
    </section>"""


def render_vienna_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    vi = data["viennaInteractive"]
    shifts = vi["shifts"]
    first_s = shifts[0]

    prev_lbl = {"en": "← Prev Shift", "de": "← Vorheriger", "ru": "← Пред. сдвиг", "ua": "← Попер. зсув"}[lang]
    next_lbl = {"en": "Next Shift →", "de": "Nächster →", "ru": "След. сдвиг →", "ua": "Наст. зсув →"}[lang]
    btn_map = {
        "en": "Show on 3D Map ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "ru": "Показать точку на 3D-карте ↓",
        "ua": "Показати на 3D-карті ↓",
    }[lang]

    shift_tabs = "".join(
        f'<button type="button" role="tab" aria-selected="{"true" if i == 0 else "false"}" class="pill-btn{" is-active" if i == 0 else ""}" data-vie-shift="{esc(s["id"])}">{esc(loc(s, "tab", lang))}</button>'
        for i, s in enumerate(shifts)
    )

    return f"""
    <section class="compare-section dusseldorf-trial-section vienna-trial-section" id="vienna-trial">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(loc(vi, 'eyebrow', lang))}</p>
          <h2 class="section-title">{esc(loc(vi, 'title', lang))}</h2>
          <p class="section-lead">{esc(loc(vi, 'lead', lang))}</p>
        </div>

        <div class="fr-diptych-wrap fr-diptych-wrap--dus" id="vie-diptych" aria-live="polite">
          <div class="fr-diptych-head">
            <div class="fr-diptych-tabs dus-shift-tabs" role="tablist" aria-label="Four Viennese Biedermeier shifts">{shift_tabs}</div>
            <h3 class="fr-diptych__headline" id="vie-shift-headline">{esc(loc(first_s, 'headline', lang))}</h3>
          </div>
          <div class="fr-diptych-grid">
            <article class="fr-diptych-card">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['left']['image'])}">
                <img id="vie-left-img" src="{esc(root_prefix + first_s['left']['image'])}" alt="{esc(loc(first_s['left'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="vie-left-tag">{esc(loc(first_s['left'], 'tag', lang))}</span>
                <h4 id="vie-left-title">{esc(loc(first_s['left'], 'title', lang))}</h4>
                <p id="vie-left-thesis">{esc(loc(first_s['left'], 'thesis', lang))}</p>
              </div>
            </article>
            <article class="fr-diptych-card fr-diptych-card--alt">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['right']['image'])}">
                <img id="vie-right-img" src="{esc(root_prefix + first_s['right']['image'])}" alt="{esc(loc(first_s['right'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="vie-right-tag">{esc(loc(first_s['right'], 'tag', lang))}</span>
                <h4 id="vie-right-title">{esc(loc(first_s['right'], 'title', lang))}</h4>
                <p id="vie-right-thesis">{esc(loc(first_s['right'], 'thesis', lang))}</p>
              </div>
            </article>
          </div>
          <div class="dus-diptych-foot">
            <div class="dus-diptych-nav">
              <button type="button" class="pill-btn" id="vie-prev">{esc(prev_lbl)}</button>
              <button type="button" class="pill-btn" id="vie-next">{esc(next_lbl)}</button>
            </div>
            <button type="button" class="btn btn--outline" id="vie-jump-map" data-vie-landmark="{esc(first_s['landmarkId'])}">{esc(btn_map)}</button>
          </div>
        </div>
      </div>
    </section>"""


def render_munich_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    mu = data["munichInteractive"]
    shifts = mu["shifts"]
    first_s = shifts[0]

    prev_lbl = {"en": "← Prev Shift", "de": "← Vorheriger", "ru": "← Пред. сдвиг", "ua": "← Попер. зсув"}[lang]
    next_lbl = {"en": "Next Shift →", "de": "Nächster →", "ru": "След. сдвиг →", "ua": "Наст. зсув →"}[lang]
    btn_map = {
        "en": "Show on 3D Map ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "ru": "Показать точку на 3D-карте ↓",
        "ua": "Показати на 3D-карті ↓",
    }[lang]

    shift_tabs = "".join(
        f'<button type="button" role="tab" aria-selected="{"true" if i == 0 else "false"}" class="pill-btn{" is-active" if i == 0 else ""}" data-mun-shift="{esc(s["id"])}">{esc(loc(s, "tab", lang))}</button>'
        for i, s in enumerate(shifts)
    )

    return f"""
    <section class="compare-section dusseldorf-trial-section munich-trial-section" id="munich-trial">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(loc(mu, 'eyebrow', lang))}</p>
          <h2 class="section-title">{esc(loc(mu, 'title', lang))}</h2>
          <p class="section-lead">{esc(loc(mu, 'lead', lang))}</p>
        </div>

        <div class="fr-diptych-wrap fr-diptych-wrap--dus" id="mun-diptych" aria-live="polite">
          <div class="fr-diptych-head">
            <div class="fr-diptych-tabs dus-shift-tabs" role="tablist" aria-label="Four Munich shifts">{shift_tabs}</div>
            <h3 class="fr-diptych__headline" id="mun-shift-headline">{esc(loc(first_s, 'headline', lang))}</h3>
          </div>
          <div class="fr-diptych-grid">
            <article class="fr-diptych-card">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['left']['image'])}">
                <img id="mun-left-img" src="{esc(root_prefix + first_s['left']['image'])}" alt="{esc(loc(first_s['left'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="mun-left-tag">{esc(loc(first_s['left'], 'tag', lang))}</span>
                <h4 id="mun-left-title">{esc(loc(first_s['left'], 'title', lang))}</h4>
                <p id="mun-left-thesis">{esc(loc(first_s['left'], 'thesis', lang))}</p>
              </div>
            </article>
            <article class="fr-diptych-card fr-diptych-card--alt">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['right']['image'])}">
                <img id="mun-right-img" src="{esc(root_prefix + first_s['right']['image'])}" alt="{esc(loc(first_s['right'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="mun-right-tag">{esc(loc(first_s['right'], 'tag', lang))}</span>
                <h4 id="mun-right-title">{esc(loc(first_s['right'], 'title', lang))}</h4>
                <p id="mun-right-thesis">{esc(loc(first_s['right'], 'thesis', lang))}</p>
              </div>
            </article>
          </div>
          <div class="dus-diptych-foot">
            <div class="dus-diptych-nav">
              <button type="button" class="pill-btn" id="mun-prev">{esc(prev_lbl)}</button>
              <button type="button" class="pill-btn" id="mun-next">{esc(next_lbl)}</button>
            </div>
            <button type="button" class="btn btn--outline" id="mun-jump-map" data-mun-landmark="{esc(first_s['landmarkId'])}">{esc(btn_map)}</button>
          </div>
        </div>
      </div>
    </section>"""


def render_dresden_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    dr = data.get("dresdenInteractive") or {}
    shifts = dr.get("shifts") or []
    if not shifts:
        return ""
    first_s = shifts[0]

    prev_lbl = {"en": "← Prev Shift", "de": "← Vorheriger", "ru": "← Пред. сдвиг", "ua": "← Попер. зсув"}[lang]
    next_lbl = {"en": "Next Shift →", "de": "Nächster →", "ru": "След. сдвиг →", "ua": "Наст. зсув →"}[lang]
    btn_map = {
        "en": "Show on 3D Map ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "ru": "Показать точку на 3D-карте ↓",
        "ua": "Показати на 3D-карті ↓",
    }[lang]

    shift_tabs = "".join(
        f'<button type="button" role="tab" aria-selected="{"true" if i == 0 else "false"}" class="pill-btn{" is-active" if i == 0 else ""}" data-dr-shift="{esc(s["id"])}">{esc(loc(s, "tab", lang))}</button>'
        for i, s in enumerate(shifts)
    )

    return f"""
    <section class="compare-section dusseldorf-trial-section dresden-trial-section" id="dresden-trial">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(loc(dr, 'eyebrow', lang))}</p>
          <h2 class="section-title">{esc(loc(dr, 'title', lang))}</h2>
          <p class="section-lead">{esc(loc(dr, 'lead', lang))}</p>
        </div>

        <div class="fr-diptych-wrap fr-diptych-wrap--dus" id="dr-diptych" aria-live="polite">
          <div class="fr-diptych-head">
            <div class="fr-diptych-tabs dus-shift-tabs" role="tablist" aria-label="Four Dresden optical shifts">{shift_tabs}</div>
            <h3 class="fr-diptych__headline" id="dr-shift-headline">{esc(loc(first_s, 'headline', lang))}</h3>
          </div>
          <div class="fr-diptych-grid">
            <article class="fr-diptych-card">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['left']['image'])}">
                <img id="dr-left-img" src="{esc(root_prefix + first_s['left']['image'])}" alt="{esc(loc(first_s['left'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="dr-left-tag">{esc(loc(first_s['left'], 'tag', lang))}</span>
                <h4 id="dr-left-title">{esc(loc(first_s['left'], 'title', lang))}</h4>
                <p id="dr-left-thesis">{esc(loc(first_s['left'], 'thesis', lang))}</p>
              </div>
            </article>
            <article class="fr-diptych-card fr-diptych-card--alt">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['right']['image'])}">
                <img id="dr-right-img" src="{esc(root_prefix + first_s['right']['image'])}" alt="{esc(loc(first_s['right'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="dr-right-tag">{esc(loc(first_s['right'], 'tag', lang))}</span>
                <h4 id="dr-right-title">{esc(loc(first_s['right'], 'title', lang))}</h4>
                <p id="dr-right-thesis">{esc(loc(first_s['right'], 'thesis', lang))}</p>
              </div>
            </article>
          </div>
          <div class="dus-diptych-foot">
            <div class="dus-diptych-nav">
              <button type="button" class="pill-btn" id="dr-prev">{esc(prev_lbl)}</button>
              <button type="button" class="pill-btn" id="dr-next">{esc(next_lbl)}</button>
            </div>
            <button type="button" class="btn btn--outline" id="dr-jump-map" data-dr-landmark="{esc(first_s['landmarkId'])}">{esc(btn_map)}</button>
          </div>
        </div>
      </div>
    </section>"""


def render_jena_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    jn = data.get("jenaInteractive") or {}
    shifts = jn.get("shifts") or []
    if not shifts:
        return ""
    first_s = shifts[0]

    prev_lbl = {"en": "← Prev Phase", "de": "← Vorherige Phase", "ru": "← Пред. фаза", "ua": "← Попер. фаза"}[lang]
    next_lbl = {"en": "Next Phase →", "de": "Nächste Phase →", "ru": "След. фаза →", "ua": "Наст. фаза →"}[lang]
    btn_map = {
        "en": "Show on 3D Map ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "ru": "Показать точку на 3D-карте ↓",
        "ua": "Показати на 3D-карті ↓",
    }[lang]

    shift_tabs = "".join(
        f'<button type="button" role="tab" aria-selected="{"true" if i == 0 else "false"}" class="pill-btn{" is-active" if i == 0 else ""}" data-jn-shift="{esc(s["id"])}">{esc(loc(s, "tab", lang))}</button>'
        for i, s in enumerate(shifts)
    )

    return f"""
    <section class="compare-section dusseldorf-trial-section jena-trial-section" id="jena-trial">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(loc(jn, 'eyebrow', lang))}</p>
          <h2 class="section-title">{esc(loc(jn, 'title', lang))}</h2>
          <p class="section-lead">{esc(loc(jn, 'lead', lang))}</p>
        </div>

        <div class="fr-diptych-wrap fr-diptych-wrap--dus" id="jn-diptych" aria-live="polite">
          <div class="fr-diptych-head">
            <div class="fr-diptych-tabs dus-shift-tabs" role="tablist" aria-label="Four phases of Jena Circle">{shift_tabs}</div>
            <h3 class="fr-diptych__headline" id="jn-shift-headline">{esc(loc(first_s, 'headline', lang))}</h3>
          </div>
          <div class="fr-diptych-grid">
            <article class="fr-diptych-card">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['left']['image'])}">
                <img id="jn-left-img" src="{esc(root_prefix + first_s['left']['image'])}" alt="{esc(loc(first_s['left'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="jn-left-tag">{esc(loc(first_s['left'], 'tag', lang))}</span>
                <h4 id="jn-left-title">{esc(loc(first_s['left'], 'title', lang))}</h4>
                <p id="jn-left-thesis">{esc(loc(first_s['left'], 'thesis', lang))}</p>
              </div>
            </article>
            <article class="fr-diptych-card fr-diptych-card--alt">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['right']['image'])}">
                <img id="jn-right-img" src="{esc(root_prefix + first_s['right']['image'])}" alt="{esc(loc(first_s['right'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="jn-right-tag">{esc(loc(first_s['right'], 'tag', lang))}</span>
                <h4 id="jn-right-title">{esc(loc(first_s['right'], 'title', lang))}</h4>
                <p id="jn-right-thesis">{esc(loc(first_s['right'], 'thesis', lang))}</p>
              </div>
            </article>
          </div>
          <div class="dus-diptych-foot">
            <div class="dus-diptych-nav">
              <button type="button" class="pill-btn" id="jn-prev">{esc(prev_lbl)}</button>
              <button type="button" class="pill-btn" id="jn-next">{esc(next_lbl)}</button>
            </div>
            <button type="button" class="btn btn--outline" id="jn-jump-map" data-jn-landmark="{esc(first_s['landmarkId'])}">{esc(btn_map)}</button>
          </div>
        </div>
      </div>
    </section>"""


def render_weimar_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    wm = data.get("weimarInteractive") or {}
    shifts = wm.get("shifts") or []
    if not shifts:
        return ""
    first_s = shifts[0]

    prev_lbl = {"en": "← Prev Phase", "de": "← Vorherige Phase", "ru": "← Пред. фаза", "ua": "← Попер. фаза"}[lang]
    next_lbl = {"en": "Next Phase →", "de": "Nächste Phase →", "ru": "След. фаза →", "ua": "Наст. фаза →"}[lang]
    btn_map = {
        "en": "Show on 3D Map ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "ru": "Показать точку на 3D-карте ↓",
        "ua": "Показати на 3D-карті ↓",
    }[lang]

    shift_tabs = "".join(
        f'<button type="button" role="tab" aria-selected="{"true" if i == 0 else "false"}" class="pill-btn{" is-active" if i == 0 else ""}" data-wm-shift="{esc(s["id"])}">{esc(loc(s, "tab", lang))}</button>'
        for i, s in enumerate(shifts)
    )

    return f"""
    <section class="compare-section dusseldorf-trial-section weimar-trial-section" id="weimar-trial">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(loc(wm, 'eyebrow', lang))}</p>
          <h2 class="section-title">{esc(loc(wm, 'title', lang))}</h2>
          <p class="section-lead">{esc(loc(wm, 'lead', lang))}</p>
        </div>

        <div class="fr-diptych-wrap fr-diptych-wrap--dus" id="wm-diptych" aria-live="polite">
          <div class="fr-diptych-head">
            <div class="fr-diptych-tabs dus-shift-tabs" role="tablist" aria-label="Four Weimar Phases">{shift_tabs}</div>
            <h3 class="fr-diptych__headline" id="wm-shift-headline">{esc(loc(first_s, 'headline', lang))}</h3>
          </div>
          <div class="fr-diptych-grid">
            <article class="fr-diptych-card">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['left']['image'])}">
                <img id="wm-left-img" src="{esc(root_prefix + first_s['left']['image'])}" alt="{esc(loc(first_s['left'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="wm-left-tag">{esc(loc(first_s['left'], 'tag', lang))}</span>
                <h4 id="wm-left-title">{esc(loc(first_s['left'], 'title', lang))}</h4>
                <p id="wm-left-thesis">{esc(loc(first_s['left'], 'thesis', lang))}</p>
              </div>
            </article>
            <article class="fr-diptych-card fr-diptych-card--alt">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['right']['image'])}">
                <img id="wm-right-img" src="{esc(root_prefix + first_s['right']['image'])}" alt="{esc(loc(first_s['right'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="wm-right-tag">{esc(loc(first_s['right'], 'tag', lang))}</span>
                <h4 id="wm-right-title">{esc(loc(first_s['right'], 'title', lang))}</h4>
                <p id="wm-right-thesis">{esc(loc(first_s['right'], 'thesis', lang))}</p>
              </div>
            </article>
          </div>
          <div class="dus-diptych-foot">
            <div class="dus-diptych-nav">
              <button type="button" class="pill-btn" id="wm-prev">{esc(prev_lbl)}</button>
              <button type="button" class="pill-btn" id="wm-next">{esc(next_lbl)}</button>
            </div>
            <button type="button" class="btn btn--outline" id="wm-jump-map" data-wm-landmark="{esc(first_s['landmarkId'])}">{esc(btn_map)}</button>
          </div>
        </div>
      </div>
    </section>"""


def render_frankfurt_oder_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    fo = data.get("frankfurtOderInteractive") or {}
    shifts = fo.get("shifts") or []
    if not shifts:
        return ""
    first_s = shifts[0]

    prev_lbl = {"en": "← Prev Phase", "de": "← Vorherige Phase", "ru": "← Пред. фаза", "ua": "← Попер. фаза"}[lang]
    next_lbl = {"en": "Next Phase →", "de": "Nächste Phase →", "ru": "След. фаза →", "ua": "Наст. фаза →"}[lang]
    btn_map = {
        "en": "Show on 3D Map ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "ru": "Показать точку на 3D-карте ↓",
        "ua": "Показати на 3D-карті ↓",
    }[lang]

    shift_tabs = "".join(
        f'<button type="button" role="tab" aria-selected="{"true" if i == 0 else "false"}" class="pill-btn{" is-active" if i == 0 else ""}" data-fo-shift="{esc(s["id"])}">{esc(loc(s, "tab", lang))}</button>'
        for i, s in enumerate(shifts)
    )

    return f"""
    <section class="compare-section dusseldorf-trial-section frankfurt-oder-trial-section" id="frankfurt-oder-trial">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(loc(fo, 'eyebrow', lang))}</p>
          <h2 class="section-title">{esc(loc(fo, 'title', lang))}</h2>
          <p class="section-lead">{esc(loc(fo, 'lead', lang))}</p>
        </div>

        <div class="fr-diptych-wrap fr-diptych-wrap--dus" id="fo-diptych" aria-live="polite">
          <div class="fr-diptych-head">
            <div class="fr-diptych-tabs dus-shift-tabs" role="tablist" aria-label="Four Kleist Phases">{shift_tabs}</div>
            <h3 class="fr-diptych__headline" id="fo-shift-headline">{esc(loc(first_s, 'headline', lang))}</h3>
          </div>
          <div class="fr-diptych-grid">
            <article class="fr-diptych-card">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['left']['image'])}">
                <img id="fo-left-img" src="{esc(root_prefix + first_s['left']['image'])}" alt="{esc(loc(first_s['left'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="fo-left-tag">{esc(loc(first_s['left'], 'tag', lang))}</span>
                <h4 id="fo-left-title">{esc(loc(first_s['left'], 'title', lang))}</h4>
                <p id="fo-left-thesis">{esc(loc(first_s['left'], 'thesis', lang))}</p>
              </div>
            </article>
            <article class="fr-diptych-card fr-diptych-card--alt">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['right']['image'])}">
                <img id="fo-right-img" src="{esc(root_prefix + first_s['right']['image'])}" alt="{esc(loc(first_s['right'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="fo-right-tag">{esc(loc(first_s['right'], 'tag', lang))}</span>
                <h4 id="fo-right-title">{esc(loc(first_s['right'], 'title', lang))}</h4>
                <p id="fo-right-thesis">{esc(loc(first_s['right'], 'thesis', lang))}</p>
              </div>
            </article>
          </div>
          <div class="dus-diptych-foot">
            <div class="dus-diptych-nav">
              <button type="button" class="pill-btn" id="fo-prev">{esc(prev_lbl)}</button>
              <button type="button" class="pill-btn" id="fo-next">{esc(next_lbl)}</button>
            </div>
            <button type="button" class="btn btn--outline" id="fo-jump-map" data-fo-landmark="{esc(first_s['landmarkId'])}">{esc(btn_map)}</button>
          </div>
        </div>
      </div>
    </section>"""


def render_berlin_architects_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    ba = data.get("berlinArchitectsInteractive") or {}
    shifts = ba.get("shifts") or []
    if not shifts:
        return ""
    first_s = shifts[0]

    prev_lbl = {"en": "← Prev Phase", "de": "← Vorherige Phase", "ru": "← Пред. ступень", "ua": "← Попер. щабель"}[lang]
    next_lbl = {"en": "Next Phase →", "de": "Nächste Phase →", "ru": "След. ступень →", "ua": "Наст. щабель →"}[lang]
    btn_map = {
        "en": "Show on 3D Map ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "ru": "Показать точку на 3D-карте ↓",
        "ua": "Показати на 3D-карті ↓",
    }[lang]

    shift_tabs = "".join(
        f'<button type="button" role="tab" aria-selected="{"true" if i == 0 else "false"}" class="pill-btn{" is-active" if i == 0 else ""}" data-ba-shift="{esc(s["id"])}">{esc(loc(s, "tab", lang))}</button>'
        for i, s in enumerate(shifts)
    )

    return f"""
    <section class="compare-section dusseldorf-trial-section berlin-architects-trial-section" id="berlin-architects-trial">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(loc(ba, 'eyebrow', lang))}</p>
          <h2 class="section-title">{esc(loc(ba, 'title', lang))}</h2>
          <p class="section-lead">{esc(loc(ba, 'lead', lang))}</p>
        </div>

        <div class="fr-diptych-wrap fr-diptych-wrap--dus" id="ba-diptych" aria-live="polite">
          <div class="fr-diptych-head">
            <div class="fr-diptych-tabs dus-shift-tabs" role="tablist" aria-label="Four Sacred Axis Phases">{shift_tabs}</div>
            <h3 class="fr-diptych__headline" id="ba-shift-headline">{esc(loc(first_s, 'headline', lang))}</h3>
          </div>
          <div class="fr-diptych-grid">
            <article class="fr-diptych-card">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['left']['image'])}">
                <img id="ba-left-img" src="{esc(root_prefix + first_s['left']['image'])}" alt="{esc(loc(first_s['left'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="ba-left-tag">{esc(loc(first_s['left'], 'tag', lang))}</span>
                <h4 id="ba-left-title">{esc(loc(first_s['left'], 'title', lang))}</h4>
                <p id="ba-left-thesis">{esc(loc(first_s['left'], 'thesis', lang))}</p>
              </div>
            </article>
            <article class="fr-diptych-card fr-diptych-card--alt">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['right']['image'])}">
                <img id="ba-right-img" src="{esc(root_prefix + first_s['right']['image'])}" alt="{esc(loc(first_s['right'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="ba-right-tag">{esc(loc(first_s['right'], 'tag', lang))}</span>
                <h4 id="ba-right-title">{esc(loc(first_s['right'], 'title', lang))}</h4>
                <p id="ba-right-thesis">{esc(loc(first_s['right'], 'thesis', lang))}</p>
              </div>
            </article>
          </div>
          <div class="dus-diptych-foot">
            <div class="dus-diptych-nav">
              <button type="button" class="pill-btn" id="ba-prev">{esc(prev_lbl)}</button>
              <button type="button" class="pill-btn" id="ba-next">{esc(next_lbl)}</button>
            </div>
            <button type="button" class="btn btn--outline" id="ba-jump-map" data-ba-landmark="{esc(first_s['landmarkId'])}">{esc(btn_map)}</button>
          </div>
        </div>
      </div>
    </section>"""


def render_berlin_writers_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    bw = data.get("berlinWritersInteractive") or {}
    shifts = bw.get("shifts") or []
    if not shifts:
        return ""
    first_s = shifts[0]

    prev_lbl = {"en": "← Prev Phase", "de": "← Vorherige Phase", "ru": "← Пред. фаза", "ua": "← Попер. фаза"}[lang]
    next_lbl = {"en": "Next Phase →", "de": "Nächste Phase →", "ru": "След. фаза →", "ua": "Наст. фаза →"}[lang]
    btn_map = {
        "en": "Show on 3D Map ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "ru": "Показать точку на 3D-карте ↓",
        "ua": "Показати на 3D-карті ↓",
    }[lang]

    shift_tabs = "".join(
        f'<button type="button" role="tab" aria-selected="{"true" if i == 0 else "false"}" class="pill-btn{" is-active" if i == 0 else ""}" data-bw-shift="{esc(s["id"])}">{esc(loc(s, "tab", lang))}</button>'
        for i, s in enumerate(shifts)
    )

    return f"""
    <section class="compare-section dusseldorf-trial-section berlin-writers-trial-section" id="berlin-writers-trial">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(loc(bw, 'eyebrow', lang))}</p>
          <h2 class="section-title">{esc(loc(bw, 'title', lang))}</h2>
          <p class="section-lead">{esc(loc(bw, 'lead', lang))}</p>
        </div>

        <div class="fr-diptych-wrap fr-diptych-wrap--dus" id="bw-diptych" aria-live="polite">
          <div class="fr-diptych-head">
            <div class="fr-diptych-tabs dus-shift-tabs" role="tablist" aria-label="Four Berlin Writers Phases">{shift_tabs}</div>
            <h3 class="fr-diptych__headline" id="bw-shift-headline">{esc(loc(first_s, 'headline', lang))}</h3>
          </div>
          <div class="fr-diptych-grid">
            <article class="fr-diptych-card">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['left']['image'])}">
                <img id="bw-left-img" src="{esc(root_prefix + first_s['left']['image'])}" alt="{esc(loc(first_s['left'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="bw-left-tag">{esc(loc(first_s['left'], 'tag', lang))}</span>
                <h4 id="bw-left-title">{esc(loc(first_s['left'], 'title', lang))}</h4>
                <p id="bw-left-thesis">{esc(loc(first_s['left'], 'thesis', lang))}</p>
              </div>
            </article>
            <article class="fr-diptych-card fr-diptych-card--alt">
              <figure class="fr-diptych-card__media" data-lightbox-src="{esc(first_s['right']['image'])}">
                <img id="bw-right-img" src="{esc(root_prefix + first_s['right']['image'])}" alt="{esc(loc(first_s['right'], 'title', lang))}" loading="lazy" />
              </figure>
              <div class="fr-diptych-card__body">
                <span class="mono-label fr-diptych-card__tag" id="bw-right-tag">{esc(loc(first_s['right'], 'tag', lang))}</span>
                <h4 id="bw-right-title">{esc(loc(first_s['right'], 'title', lang))}</h4>
                <p id="bw-right-thesis">{esc(loc(first_s['right'], 'thesis', lang))}</p>
              </div>
            </article>
          </div>
          <div class="dus-diptych-foot">
            <div class="dus-diptych-nav">
              <button type="button" class="pill-btn" id="bw-prev">{esc(prev_lbl)}</button>
              <button type="button" class="pill-btn" id="bw-next">{esc(next_lbl)}</button>
            </div>
            <button type="button" class="btn btn--outline" id="bw-jump-map" data-bw-landmark="{esc(first_s['landmarkId'])}">{esc(btn_map)}</button>
          </div>
        </div>
      </div>
    </section>"""


def render_berlin_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    bi = data["berlinInteractive"]
    layers = bi["layers"]
    menzel = bi["menzel"]
    first = layers[0]

    ui = {
        "en": {
            "btnBack": "← Back to Curtain",
            "jumpMap": "Show Stop on 3D Map ↓",
            "nextMenzel": "Enter Photography’s Vortex (Menzel) →",
            "readoutPrefix": "Painting Veil",
            "rangeAria": "Reveal painting vs. photograph comparison",
            "lossPrefix": "WHAT WAS LOST:",
            "dragHint": "Drag slider ↔",
        },
        "de": {
            "btnBack": "← Zurück zum Vorhang",
            "jumpMap": "Station auf 3D-Karte ↓",
            "nextMenzel": "In den Sog der Fotografie (Menzel) →",
            "readoutPrefix": "Gemälde-Schleier",
            "rangeAria": "Vergleichsregler Gemälde gegen Fotografie",
            "lossPrefix": "VERLORENE DIMENSION:",
            "dragHint": "Regler ziehen ↔",
        },
        "ru": {
            "btnBack": "← Вернуться к шторке",
            "jumpMap": "Показать точку на 3D-карте ↓",
            "nextMenzel": "Войти в воронку фотографии (Менцель) →",
            "readoutPrefix": "Покров живописи",
            "rangeAria": "Сравнение живописи и архивной фотографии",
            "lossPrefix": "ЧТО БЫЛО УТРАЧЕНО:",
            "dragHint": "Тяните шторку ↔",
        },
        "ua": {
            "btnBack": "← Повернутися до шторки",
            "jumpMap": "Показати на 3D-карті ↓",
            "nextMenzel": "Увійти у воронку фотографії (Менцель) →",
            "readoutPrefix": "Покров живопису",
            "rangeAria": "Порівняння живопису й архівної фотографії",
            "lossPrefix": "ЩО БУЛО ВТРАЧЕНО:",
            "dragHint": "Тягніть шторку ↔",
        },
    }[lang]

    rail_buttons = "".join(
        f"""
          <button type="button" class="timeloop-node{' is-active' if i == 0 else ''}" data-veil-layer="{esc(l['id'])}" role="radio" aria-checked="{'true' if i == 0 else 'false'}">
            <span class="timeloop-node__year">{esc(l['num'])} · {esc(l['year'])}</span>
            <strong class="timeloop-node__name">{esc(loc(l, 'short', lang))}</strong>
          </button>"""
        for i, l in enumerate(layers)
    ) + f"""
          <button type="button" class="timeloop-node veil-node--menzel" data-veil-layer="menzel" role="radio" aria-checked="false">
            <span class="timeloop-node__year">{esc(menzel['num'])} · {esc(menzel['year'])}</span>
            <strong class="timeloop-node__name">{esc(loc(menzel, 'short', lang))}</strong>
          </button>"""

    left_pts_html = "".join(f"<li>{esc(p)}</li>" for p in loc(menzel["leftCard"], "points", lang))
    right_pts_html = "".join(f"<li>{esc(p)}</li>" for p in loc(menzel["rightCard"], "points", lang))

    return f"""
    <section class="compare-section veil-section" id="berlin-veil">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(loc(bi, 'eyebrow', lang))}</p>
          <h2 class="section-title">{esc(loc(bi, 'title', lang))}</h2>
          <p class="section-lead">{esc(loc(bi, 'lead', lang))}</p>
        </div>

        <div class="veil-rail" id="berlin-veil-rail" role="radiogroup" aria-label="Berlin optical desacralization stages">{rail_buttons}
        </div>

        <div class="veil-layout" id="berlin-curtain-panel">
          <div class="veil-stage{' is-wide' if first.get('wide') else ''}" id="veil-stage" style="--veil-pos: 52%">
            <img class="veil-img veil-img--right is-filter-{esc(first['rightFilter'])}" id="veil-right-img" src="{esc(root_prefix + first['rightImg'])}" alt="{esc(loc(first, 'rightBadge', lang))}" />
            <img class="veil-img veil-img--left" id="veil-left-img" src="{esc(root_prefix + first['leftImg'])}" alt="{esc(loc(first, 'leftBadge', lang))}" />
            <span class="plate-year-badge veil-badge veil-badge--left" id="veil-left-badge">{esc(loc(first, 'leftBadge', lang))}</span>
            <span class="plate-year-badge plate-year-badge--silver veil-badge veil-badge--right" id="veil-right-badge">{esc(loc(first, 'rightBadge', lang))}</span>
            <span class="mono-label veil-readout" id="veil-readout">{esc(ui['readoutPrefix'])}: 52%</span>
            <span class="mono-label veil-drag-hint" id="veil-drag-hint">{esc(ui['dragHint'])}</span>
            <div class="veil-divider" aria-hidden="true">
              <span class="veil-handle">↔</span>
            </div>
            <input type="range" class="veil-range" id="veil-range" min="0" max="100" value="52" aria-label="{esc(ui['rangeAria'])}" />
          </div>

          <aside class="veil-dossier" aria-live="polite">
            <span class="mono-label timeloop-echo" id="veil-tag">{esc(loc(first, 'tag', lang))}</span>
            <h3 id="veil-title">{esc(loc(first, 'title', lang))}</h3>
            <div class="veil-loss-box">
              <span class="mono-label">{esc(ui['lossPrefix'])}</span>
              <strong id="veil-loss">{esc(loc(first, 'loss', lang))}</strong>
            </div>
            <p class="veil-thesis" id="veil-thesis">{esc(loc(first, 'thesis', lang))}</p>
            <div class="veil-dossier__actions">
              <button type="button" class="btn btn--outline" id="veil-jump-map" data-veil-landmark="{esc(first['landmarkId'])}">{esc(ui['jumpMap'])}</button>
              <button type="button" class="pill-btn" id="veil-next-menzel">{esc(ui['nextMenzel'])}</button>
            </div>
          </aside>
        </div>

        <article class="veil-menzel" id="berlin-menzel-panel" hidden aria-live="polite">
          <div class="veil-menzel__head">
            <span class="mono-label veil-menzel__tag">{esc(loc(menzel, 'tag', lang))}</span>
            <h3>{esc(loc(menzel, 'title', lang))}</h3>
            <p>{esc(loc(menzel, 'thesis', lang))}</p>
          </div>
          <div class="veil-menzel-grid">
            <div class="veil-menzel-card">
              <div class="veil-menzel-card__media">
                <img src="{esc(root_prefix + menzel['leftCard']['image'])}" alt="{esc(loc(menzel['leftCard'], 'title', lang))}" loading="lazy" />
                <span class="plate-year-badge">{esc(loc(menzel['leftCard'], 'badge', lang))}</span>
              </div>
              <h4>{esc(loc(menzel['leftCard'], 'title', lang))}</h4>
              <ul>{left_pts_html}</ul>
            </div>
            <div class="veil-menzel-card veil-menzel-card--ember">
              <div class="veil-menzel-card__media">
                <img src="{esc(root_prefix + menzel['rightCard']['image'])}" alt="{esc(loc(menzel['rightCard'], 'title', lang))}" loading="lazy" />
                <span class="plate-year-badge plate-year-badge--fire">{esc(loc(menzel['rightCard'], 'badge', lang))}</span>
              </div>
              <h4>{esc(loc(menzel['rightCard'], 'title', lang))}</h4>
              <ul>{right_pts_html}</ul>
            </div>
          </div>
          <div class="veil-menzel__foot">
            <button type="button" class="btn btn--primary" data-veil-landmark="{esc(menzel['landmarkId'])}">{esc(ui['jumpMap'])}</button>
            <button type="button" class="btn btn--outline" id="btn-veil-back">{esc(ui['btnBack'])}</button>
          </div>
        </article>
      </div>
    </section>"""


def render_hamburg_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    tr = data["i18n"][lang]["compare"]
    cmp_labels = {
        "en": ("▶ Play Spotlight Tour", "1840 · PAINTING", "1843 · DAGUERREOTYPE", "1840 Painting", "1843 Daguerreotype"),
        "de": ("▶ Spotlight-Tour starten", "1840 · GEMÄLDE", "1843 · DAGUERREOTYPIE", "1840 Gemälde", "1843 Daguerreotypie"),
        "ru": ("▶ Кино-обход прожектором", "1840 · ХОЛСТ", "1843 · ДАГЕРОТИП", "1840 Холст", "1843 Дагеротип"),
        "ua": ("▶ Огляд прожектором", "1840 · ПОЛОТНО", "1843 · ДАГЕРОТИП", "1840 Полотно", "1843 Дагеротип"),
    }[lang]

    return f"""
    <section class="compare-section" id="compare">
      <div class="container">
        <div class="section-head section-head--split">
          <div>
            <p class="eyebrow" id="compare-eyebrow">{esc(tr['eyebrow'])}</p>
            <h2 class="section-title" id="compare-title">{esc(tr['title'])}</h2>
            <p class="section-lead" id="compare-lead">{esc(tr['lead'])}</p>
          </div>
          <div class="compare-mode-switch" role="group" aria-label="Spotlight tour control">
            <button type="button" class="pill-btn" id="btn-compare-autoplay" aria-pressed="false">{esc(cmp_labels[0])}</button>
            <div class="tour-progress" aria-hidden="true"><span id="compare-tour-bar"></span></div>
          </div>
        </div>

        <div id="compare-pins-view" class="compare-pins-view is-show-1840">
          <div class="compare-mobile-toggle" id="compare-mobile-toggle" role="tablist" aria-label="Switch 1840 painting vs 1843 plate">
            <button type="button" class="pill-btn is-active" data-compare-year="1840" role="tab" aria-selected="true">{esc(cmp_labels[3])}</button>
            <button type="button" class="pill-btn" data-compare-year="1843" role="tab" aria-selected="false">{esc(cmp_labels[4])}</button>
          </div>

          <div class="compare-dual-grid">
            <figure class="compare-plate" data-year="1840">
              <div class="plate-stage" id="plate-1840-stage">
                <div class="plate-zoom-wrap" id="zoom-1840">
                  <img id="compare-1840-img" src="{esc(root_prefix)}media/hamburg/photo_6_2026-11-18_13-34-16.jpg" alt="1840 Painting" loading="lazy" />
                  <svg class="spotlight-svg" id="spotlight-1840" viewBox="0 0 1215 1000" preserveAspectRatio="none" aria-hidden="true"></svg>
                  <div class="hotspot-layer" id="hotspots-1840"></div>
                </div>
                <span class="plate-year-badge" id="badge-1840">{esc(cmp_labels[1])}</span>
              </div>
              <figcaption class="museum-caption" id="cap-1840">{esc(tr['caption1840'])}</figcaption>
            </figure>

            <figure class="compare-plate" data-year="1843">
              <div class="plate-stage" id="plate-1843-stage">
                <div class="plate-zoom-wrap" id="zoom-1843">
                  <img id="compare-1843-img" src="{esc(root_prefix)}media/hamburg/photo_7_2026-11-18_13-34-16.jpg" alt="1843 Daguerreotype" loading="lazy" />
                  <svg class="spotlight-svg" id="spotlight-1843" viewBox="0 0 1215 1000" preserveAspectRatio="none" aria-hidden="true"></svg>
                  <div class="hotspot-layer" id="hotspots-1843"></div>
                </div>
                <span class="plate-year-badge plate-year-badge--silver" id="badge-1843">{esc(cmp_labels[2])}</span>
                <span class="plate-unannotated-note" id="plate-1843-note" hidden></span>
              </div>
              <figcaption class="museum-caption" id="cap-1843">{esc(tr['caption1843'])}</figcaption>
            </figure>
          </div>

          <div class="plate-switcher" id="plate-switcher" role="group" aria-label="Select archival plate"></div>
          <div class="hero-selector" id="person-selector" role="tablist" aria-label="Select artist"></div>
          <article class="person-dossier" id="person-dossier" aria-live="polite"></article>
          <p class="marginalia-note" id="compare-disclaimer">{esc(tr['disclaimer'])}</p>
        </div>
      </div>
    </section>"""


def render_stuttgart_phil_interactive(data: dict[str, Any], lang: str, root_prefix: str) -> str:
    sp = data.get("stuttgartPhilInteractive") or {}
    thinkers = sp.get("thinkers") or []
    if not thinkers:
        return ""
    eyebrow = loc(sp, "eyebrow", lang)
    title = loc(sp, "title", lang)
    lead = loc(sp, "lead", lang)
    jump_lbl = {
        "ru": "Показать на 3D-карте ↓",
        "ua": "Показати на 3D-мапі ↓",
        "de": "Auf der 3D-Karte zeigen ↓",
        "en": "Jump to 3D Map Stop ↓",
    }[lang]
    t0 = thinkers[0]
    tabs_html = "".join(
        f'<button type="button" id="sp-tab-{esc(t["id"])}" role="tab" '
        f'aria-selected="{"true" if i == 0 else "false"}" tabindex="{"0" if i == 0 else "-1"}" '
        f'class="sp-thinker-tab{" is-active" if i == 0 else ""}" data-sp-thinker="{esc(t["id"])}">'
        f'<span class="sp-thinker-tab__day">{esc(loc(t, "badge", lang))}</span>'
        f'<strong>{esc(loc(t, "tab", lang))}</strong>'
        f'<span class="sp-thinker-tab__yr mono-label">{esc(t["years"])}</span>'
        f'</button>'
        for i, t in enumerate(thinkers)
    )
    return f"""
    <section class="sp-trial-section" id="stuttgart-phil-trial">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(eyebrow)}</p>
          <h2 class="section-title">{esc(title)}</h2>
          <p class="section-lead">{esc(lead)}</p>
        </div>
        <div class="sp-thinker-tabs" id="sp-thinker-tabs" role="tablist" aria-label="German Idealism Trio">
          {tabs_html}
        </div>
        <article class="sp-thinker-card" id="sp-thinker-card" role="tabpanel" aria-labelledby="sp-tab-{esc(t0['id'])}" aria-live="polite">
          <figure class="sp-thinker-card__media" data-lightbox-src="{esc(t0['image'])}">
            <img src="{esc(root_prefix + t0['image'])}" alt="{esc(loc(t0, 'tab', lang))}" loading="lazy" />
          </figure>
          <div class="sp-thinker-card__body">
            <div class="sp-thinker-card__top">
              <span class="mono-label">{esc(loc(t0, 'badge', lang))} · {esc(t0['years'])}</span>
            </div>
            <h3>{esc(loc(t0, 'title', lang))}</h3>
            <p class="sp-thinker-card__thesis">{esc(loc(t0, 'thesis', lang))}</p>
            <div class="sp-thinker-card__foot">
              <span class="mono-label sp-thinker-card__site">{esc(loc(t0, 'site', lang))}</span>
              <button type="button" class="btn btn--outline" data-sp-landmark="{esc(t0['landmarkId'])}">{esc(jump_lbl)}</button>
            </div>
          </div>
        </article>
      </div>
    </section>"""


def render_family_overview_section(data: dict[str, Any], city: dict[str, Any], lang: str) -> str:
    fp = city.get("familyProgram") or {}
    if not fp:
        return ""
    eyebrow = {
        "ru": "СЕМЕЙНЫЙ ФОРМАТ · 1 ДЕНЬ НА СВЕЖЕМ ВОЗДУХЕ",
        "ua": "СІМЕЙНИЙ ФОРМАТ · 1 ДЕНЬ НА СВІЖОМУ ПОВІТРІ",
        "de": "FAMILIENFORMAT · 1 TAG DRAUSSEN & IM MUSEUM",
        "en": "FAMILY FORMAT · 1-DAY STORYTELLING WALK",
    }[lang]
    strip_labels = {
        "ru": ["ВРЕМЯ", "ВОЗРАСТ", "РИТМ ПРОГУЛКИ", "ТЕТРАДЬ РЕБЁНКА"],
        "ua": ["ЧАС", "ВІК", "РИТМ ПРОГУЛЯНКИ", "ЗОШИТ ДИТИНИ"],
        "de": ["ZEIT", "ALTER", "TEMPO", "ENTDECKERHEFT"],
        "en": ["TIMING", "AGES", "PACE", "FIELD NOTEBOOK"],
    }[lang]
    sec_title = {
        "ru": "Как устроен этот семейный день",
        "ua": "Як влаштований цей сімейний день",
        "de": "So verläuft dieser Familientag",
        "en": "How This Family Day Works",
    }[lang]
    timing = city.get("timing") or "10:30–16:30"
    ages = loc(city, "ageRange", lang) or loc(fp, "audience", lang)
    pace = loc(fp, "pace", lang)
    notebook = loc(fp, "notebook", lang)
    exit_note = loc(fp, "exit", lang)

    pts_html = "".join(
        f"""
              <article class="family-point-card">
                <span class="mono-label family-point-card__num">{esc(pt['num'])}</span>
                <h4>{esc(loc(pt, 'title', lang))}</h4>
                <p>{esc(loc(pt, 'desc', lang))}</p>
              </article>"""
        for pt in fp.get("museumPoints", [])
    )
    num_suffix = {"ru": "", "ua": "Ua", "de": "De", "en": "En"}[lang]
    games_html = "".join(
        f"""
              <article class="family-game-card">
                <div class="family-game-card__head">
                  <span class="mono-label">{esc((g.get('num' + num_suffix) if num_suffix else None) or g.get('num', ''))}</span>
                  <span class="mono-label">{esc(loc(g, 'place', lang))}</span>
                </div>
                <h4>{esc(loc(g, 'title', lang))}</h4>
                <p>{esc(loc(g, 'desc', lang))}</p>
              </article>"""
        for g in fp.get("games", [])
    )
    return f"""
    <section class="family-overview-section" id="family-games">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">{esc(eyebrow)}</p>
          <h2 class="section-title">{esc(sec_title)}</h2>
        </div>

        <dl class="family-facts-strip">
          <div class="family-fact-cell">
            <dt class="mono-label">{esc(strip_labels[0])}</dt>
            <dd>{esc(timing)}</dd>
          </div>
          <div class="family-fact-cell">
            <dt class="mono-label">{esc(strip_labels[1])}</dt>
            <dd>{esc(ages)}</dd>
          </div>
          <div class="family-fact-cell">
            <dt class="mono-label">{esc(strip_labels[2])}</dt>
            <dd>{esc(pace)}</dd>
          </div>
          <div class="family-fact-cell">
            <dt class="mono-label">{esc(strip_labels[3])}</dt>
            <dd>{esc(notebook)}</dd>
          </div>
        </dl>

        <div class="family-block">
          <h3 class="family-block__title">{esc(loc(fp, 'museumTitle', lang))}</h3>
          <div class="family-cards-grid family-cards-grid--3">{pts_html}</div>
        </div>

        <div class="family-block">
          <h3 class="family-block__title">{esc(loc(fp, 'gamesTitle', lang))}</h3>
          <div class="family-cards-grid family-cards-grid--3">{games_html}</div>
        </div>

        <p class="family-exit-note">{esc(exit_note)}</p>
      </div>
    </section>"""


def render_static_dossier(data: dict[str, Any], city: dict[str, Any], lang: str, root_prefix: str) -> str:
    tr = data["i18n"][lang]["dossier"]
    if city.get("isLabStub"):
        clues_html = "".join(
            f"""
            <article class="lab-clue-card">
              <span class="mono-label">{esc(loc(clue, 'code', lang))}</span>
              <h4>{esc(loc(clue, 'title', lang))}</h4>
              <p>{esc(loc(clue, 'desc', lang))}</p>
            </article>"""
            for clue in city.get("labClues", [])
        )
        return f"""
        <div class="dossier-shell" id="dossier-shell">
          <div class="lab-panel">
            <div class="lab-stage-banner">
              <div>
                <span class="mono-label">{esc(tr['labLabel'])}</span>
                <p style="margin:6px 0 0; font-weight:600;">{esc(loc(city, 'labStage', lang))}</p>
              </div>
              <span class="mono-label">{esc(loc(city, 'region', lang))}</span>
            </div>
            <h3 style="margin:0 0 16px; font-family:var(--font-display); font-size:1.7rem;">{esc(tr['labCluesTitle'])}</h3>
            <div class="lab-clues-grid">{clues_html}</div>
          </div>
        </div>"""

    # Full city: pre-render all Acts right in HTML for SEO & AI crawlers!
    story_lbl = (city.get("dossierTabs") and loc(city["dossierTabs"], "story", lang)) or tr["tabs"]["story"]
    sched_lbl = (city.get("dossierTabs") and loc(city["dossierTabs"], "schedule", lang)) or tr["tabs"]["schedule"]
    arch_lbl = (city.get("dossierTabs") and loc(city["dossierTabs"], "archive", lang)) or tr["tabs"]["archive"]
    art_count = len(city.get("artifacts") or [])
    if "(" not in arch_lbl and art_count:
        arch_lbl = f"{arch_lbl} ({art_count})"

    acts_html = ""
    for idx, act in enumerate(city.get("acts", [])):
        paras = loc(act, "paragraphs", lang) or act.get("paragraphsRu", [])
        p_html = "".join(f"<p>{esc(p)}</p>" for p in paras)
        acts_html += f"""
              <article class="act-block act-block--{esc(act['tone'])}{' is-expanded' if idx == 0 else ''}" data-mobile-accordion>
                <div class="act-text">
                  <button type="button" class="mobile-acc-head" data-toggle-acc aria-expanded="{'true' if idx == 0 else 'false'}">
                    <span class="act-num">{esc(loc(act, 'num', lang) or act.get('num', ''))}</span>
                    <span class="act-title">{esc(loc(act, 'title', lang))}</span>
                    <span class="mobile-acc-chevron" aria-hidden="true"></span>
                  </button>
                  <div class="mobile-acc-body">
                    {p_html}
                    <div class="act-museum-plate">{esc(loc(act, 'museumPlate', lang))}</div>
                  </div>
                </div>
                <figure class="act-figure mobile-acc-body" data-lightbox-src="{esc(act['image'])}">
                  <img src="{esc(root_prefix + act['image'])}" alt="{esc(loc(act, 'imageCaption', lang))}" loading="lazy" />
                  <figcaption>{esc(loc(act, 'imageCaption', lang))}</figcaption>
                </figure>
              </article>"""

    return f"""
        <div class="dossier-shell" id="dossier-shell">
          <div class="dossier-tabs" role="tablist">
            <button type="button" class="dossier-tab is-active" data-dossier-tab="story">📖 {esc(story_lbl)}</button>
            <button type="button" class="dossier-tab" data-dossier-tab="schedule">🗓 {esc(sched_lbl)}</button>
            <button type="button" class="dossier-tab" data-dossier-tab="archive">🖼 {esc(arch_lbl)}</button>
          </div>
          <div class="acts-container">{acts_html}</div>
        </div>"""


def build_city_page(data: dict[str, Any], city: dict[str, Any], lang: str, url_lang: str, root_prefix: str) -> str:
    tr = data["i18n"][lang]
    v3 = tr["v3"]
    cfg = data["siteConfig"]
    ver = esc(_asset_version(data))
    base_url = cfg["baseUrl"].rstrip("/")
    page_subpath = f"{city['id']}/"
    canonical = f"{base_url}/{url_lang}/{page_subpath}"
    trk = get_track(data, city["trackId"])
    home_href = f"{root_prefix}{url_lang}/"
    seo = (city.get("seo") or {}).get(lang) or {
        "title": f"{loc(city, 'name', lang)} — {loc(city, 'title', lang)}",
        "description": loc(city, "subtitle", lang),
    }

    # Find next city in same track (prefer full routes when available)
    same_track = [c for c in data["cities"] if c["trackId"] == city["trackId"]]
    same_track_full = [c for c in same_track if not c.get("isLabStub")]
    pool = same_track_full if len(same_track_full) > 1 and not city.get("isLabStub") else same_track
    if len(pool) > 1:
        idx_in_t = next((i for i, c in enumerate(pool) if c["id"] == city["id"]), 0)
        next_city = pool[(idx_in_t + 1) % len(pool)]
    elif city["id"] == "berlin-architects":
        next_city = next((c for c in data["cities"] if c["id"] == "berlin"), data["cities"][0])
    else:
        all_c = data["cities"]
        idx_all = next((i for i, c in enumerate(all_c) if c["id"] == city["id"]), 0)
        next_city = all_c[(idx_all + 1) % len(all_c)]
    next_href = f"{root_prefix}{url_lang}/{next_city['id']}/"
    next_trk = get_track(data, next_city["trackId"])
    next_heading_lbl = v3["nextInTrack"] if next_city["trackId"] == city["trackId"] else (v3.get("otherRoutesInCity") or v3["nextInTrack"])

    siblings_section_html = ""
    if city.get("mapGroup"):
        sibs = [c for c in data["cities"] if c.get("mapGroup") == city["mapGroup"]]
        if len(sibs) > 1:
            sib_links_list = []
            for sc in sibs:
                sc_trk = get_track(data, sc["trackId"])
                is_cur = sc["id"] == city["id"]
                cur_cls = " is-current" if is_cur else ""
                cur_attr = ' aria-current="page"' if is_cur else ""
                sib_links_list.append(
                    f'<a href="{esc(root_prefix + url_lang + "/" + sc["id"] + "/")}" '
                    f'class="city-sibling-chip{cur_cls}" '
                    f'style="--pill-accent: {esc(sc_trk["accentColor"])}"{cur_attr}>'
                    f'<span aria-hidden="true">{esc(sc_trk["symbol"])}</span> '
                    f'<strong>{esc(fmt_issue(sc["issueNo"]))}</strong> · {esc(loc(sc_trk, "short", lang))}'
                    f'</a>'
                )
            sib_links = "".join(sib_links_list)
            sib_lbl = v3.get("otherRoutesInCity") or "Other series in this city"
            siblings_section_html = f"""
    <section class="city-siblings-section">
      <div class="container">
        <div class="city-siblings-bar">
          <span class="mono-label">{esc(sib_lbl)} ({esc(loc(city, 'name', lang))}):</span>
          <div class="city-siblings-list">{sib_links}</div>
        </div>
      </div>
    </section>"""

    # Structured data for Google & AI engines (TouristTrip + BreadcrumbList + Person)
    landmarks = (city.get("cityMap") or {}).get("landmarks") or []
    json_ld = [
        {
            "@context": "https://schema.org",
            "@type": "TouristTrip",
            "name": f"{loc(city, 'name', lang)}: {loc(city, 'title', lang)}",
            "description": seo["description"],
            "touristType": [loc(trk, "name", lang), "Cultural & Philosophical Travelers"],
            "url": canonical,
            "provider": {
                "@type": "Person",
                "name": data["meta"]["author"]["en"],
                "sameAs": [data["meta"]["publicationsUrl"]],
            },
            "itinerary": {
                "@type": "ItemList",
                "itemListElement": [
                    {
                        "@type": "ListItem",
                        "position": i + 1,
                        "name": loc(lm, "name", lang),
                    }
                    for i, lm in enumerate(landmarks)
                ],
            },
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": data["meta"]["brand"][lang], "item": f"{base_url}/{url_lang}/"},
                {"@type": "ListItem", "position": 2, "name": loc(city, "name", lang), "item": canonical},
            ],
        },
    ]

    has_3d = bool(city.get("has3DMap"))
    head = render_head(
        data=data,
        lang=lang,
        url_lang=url_lang,
        root_prefix=root_prefix,
        title=seo["title"],
        description=seo["description"],
        canonical_url=canonical,
        page_subpath=page_subpath,
        og_image=city.get("heroImage", ""),
        json_ld_objects=json_ld,
        include_maplibre=False,
    )

    hook_text = loc(city, "heroHook", lang)
    hook_html = f'<blockquote class="hero-hook">{esc(hook_text)}</blockquote>' if hook_text else ""

    map_section_html = ""
    if has_3d:
        zone_labels_map = {
            "stuttgart": {"ru": "Резиденция 1738", "ua": "Резиденція 1738", "de": "Residenz 1738", "en": "Altstadt 1738"},
            "tuebingen": {"ru": "Штифт и Неккар", "ua": "Штифт і Неккар", "de": "Stift & Neckar", "en": "Stift & Neckar"},
            "kassel": {"ru": "Квартал Гримм", "ua": "Квартал Грімм", "de": "Grimm-Quartier", "en": "Grimm Quarter"},
            "baiersbronn": {"ru": "Тропа Мургталь", "ua": "Стежка Мургталь", "de": "Murgtal-Pfad", "en": "Murg Valley Path"},
            "neuhausen": {"ru": "Замок и музей", "ua": "Замок і музей", "de": "Schloss & Museum", "en": "Castle & Museum"},
            "berlin": {"ru": "Ось Шинкеля", "ua": "Вісь Шинкеля", "de": "Schinkel-Achse", "en": "Schinkel Axis"},
            "berlin-architects": {"ru": "Сакральная ось", "ua": "Сакральна вісь", "de": "Sakrale Achse", "en": "Sacred Axis"},
            "berlin-writers": {"ru": "Салоны · 1848", "ua": "Салони · 1848", "de": "Salons · 1848", "en": "Salons · 1848"},
            "frankfurt": {"ru": "Ось 1848 · Штедель", "ua": "Вісь 1848 · Штедель", "de": "Altstadt & Städel 1848", "en": "1848 & Städel Axis"},
            "dusseldorf": {"ru": "Академия и Альтштадт", "ua": "Академія й Альтштадт", "de": "Akademie & Altstadt", "en": "Academy & Altstadt"},
            "vienna": {"ru": "Бельведер и Хофбург", "ua": "Бельведер і Гофбург", "de": "Belvedere & Hofburg", "en": "Belvedere & Hofburg"},
            "munich": {"ru": "Кунстареал и Резиденция", "ua": "Кунстареал і Резиденція", "de": "Kunstareal & Residenz", "en": "Kunstareal & Residence"},
            "dresden": {"ru": "Терраса и Эльба", "ua": "Тераса і Ельба", "de": "Elbterrasse & Altstadt", "en": "Elbe & Terrace"},
            "jena": {"ru": "Лойтрагассе · 1799", "ua": "Лойтрагассе · 1799", "de": "Leutragasse · 1799", "en": "Leutragasse · 1799"},
            "weimar": {"ru": "Классический Веймар", "ua": "Класичний Веймар", "de": "Klassisches Weimar", "en": "Classical Weimar"},
            "frankfurt-oder": {"ru": "Виадрина и Одер", "ua": "Віадріна й Одер", "de": "Viadrina & Oder", "en": "Viadrina & Oder"},
            "hamburg": {"ru": "Пожар 1842", "ua": "Пожежа 1842", "de": "Brand 1842", "en": "1842 Fire"},
        }
        zone_btn_lbl = zone_labels_map.get(city["id"], zone_labels_map["hamburg"])[lang]
        stops_word = {"en": "Stops", "de": "Stationen", "ru": "точек", "ua": "точок"}[lang]

        sec_titles = {
            "ru": ["Архитектура и история места", "Философская практика на месте", "Ключевые артефакты локации"],
            "ua": ["Архітектура та історія місця", "Філософська практика на місці", "Ключові артефакти локації"],
            "de": ["Architektur & Ortsgeschichte", "Philosophische Praxis vor Ort", "Zentrale Artefakte"],
            "en": ["Architecture & Site History", "On-Site Philosophical Practice", "Key Site Artifacts"],
        }[lang]
        legend_copy = {
            "en": ["Route Stops", "Historical Zone", "Right-drag / Ctrl — Orbit 3D"],
            "de": ["Stationen der Route", "Historische Zone", "Rechtsklick / Strg — 3D-Orbit"],
            "ru": ["Точки маршрута", "Историческая зона", "ПКМ / Ctrl — вращать 3D"],
            "ua": ["Точки маршруту", "Історична зона", "ПКМ / Ctrl — обертати 3D"],
        }[lang]

        stop_pills_html = "".join(
            f'<button type="button" class="dock-chip{" is-active" if i == 0 else ""}" data-dock-landmark="{esc(lm["id"])}"><span>{esc(lm["num"])}</span> {esc(loc(lm, "name", lang).split("(")[0].strip())}</button>'
            for i, lm in enumerate(landmarks)
        )
        first_lm = landmarks[0] if landmarks else None
        initial_day = f"{first_lm['num']} · {loc(first_lm, 'day', lang).upper()}" if first_lm else ""
        initial_inspector_html = (
            f"""
              <div class="map-overlay__hero">
                <img src="{esc(root_prefix + first_lm['img'])}" alt="{esc(loc(first_lm, 'name', lang))}" data-lightbox-src="{esc(first_lm['img'])}" />
                <div>
                  <h4 class="map-overlay__title">{esc(loc(first_lm, 'name', lang))}</h4>
                  <span class="map-overlay__addr">{esc(first_lm.get('address', ''))}</span>
                </div>
              </div>
              <div class="map-overlay__section">
                <h5>{esc(sec_titles[0])}</h5>
                <p>{esc(loc(first_lm, 'history', lang) or loc(first_lm, 'concept', lang))}</p>
              </div>
              <div class="map-overlay__section">
                <h5>{esc(sec_titles[1])}</h5>
                <p>{esc(loc(first_lm, 'practice', lang) or loc(first_lm, 'concept', lang))}</p>
              </div>
              <div class="map-overlay__artifacts">
                <strong>{esc(sec_titles[2])}:</strong><br/>
                {esc(loc(first_lm, 'artifacts', lang))}
              </div>"""
            if first_lm
            else ""
        )

        orbit_lbl = {"ru": "↻ Ракурс", "ua": "↻ Ракурс", "de": "↻ Winkel", "en": "↻ Orbit"}[lang]

        map_section_html = f"""
    <section class="hub-section city-map-section" id="city-map">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow">3D CARTOGRAPHY · {esc(loc(city, 'name', lang).upper())}</p>
          <h2 class="section-title">{esc(loc(city, 'name', lang))} 3D · {esc(tr['hub']['mapMetaCity'])}</h2>
        </div>

        <div class="city-map-split">
          <div class="map-frame city-map-split__canvas" id="map-frame" data-lazy-map="1" data-asset-ver="{ver}">
            <div class="map-frame__bar map-frame__bar--city">
              <div class="map-frame__bar-info">
                <span class="mono-label city-map-badge">{esc(loc(city, 'name', lang))} 3D · {len(landmarks)} {esc(stops_word)}</span>
                <span class="mono-label map-frame__bar-coords" id="map-active-coords">{esc(city['coords'])}</span>
              </div>
              <div class="map-frame__bar-actions">
                <button type="button" class="map-bar-btn is-active" id="btn-toggle-fire" aria-pressed="true">{esc(zone_btn_lbl)}</button>
                <button type="button" class="map-bar-btn" id="btn-orbit-3d">{esc(orbit_lbl)}</button>
              </div>
            </div>
            <div class="map3d-stage map3d-stage--city" id="map3d-stage">
              <div class="maplibre-canvas" id="maplibre-canvas" role="region" aria-label="{esc(loc(city, 'name', lang))} 3D Map"></div>
            </div>
            <div class="map-zoom-bar">
              <span class="map-legend">
                <span class="legend-item"><i class="dot dot--active"></i> <span id="legend-active">{esc(legend_copy[0])}</span></span>
                <span class="legend-item"><i class="dot dot--forming"></i> <span id="legend-forming">{esc(legend_copy[1])}</span></span>
                <span class="legend-item"><i class="dot dot--wait"></i> <span id="legend-wait">{esc(legend_copy[2])}</span></span>
              </span>
            </div>
          </div>

          <aside class="city-map-inspector" id="city-map-inspector" aria-live="polite">
            <div class="inspector-top">
              <span class="mono-label" id="ins-day">{esc(initial_day)}</span>
              <div class="inspector-nav">
                <button type="button" class="dialog-icon-btn" id="ov-prev" aria-label="Previous stop">←</button>
                <button type="button" class="dialog-icon-btn" id="ov-next" aria-label="Next stop">→</button>
              </div>
            </div>
            <div class="inspector-stops" id="hamburg-landmarks-dock" role="tablist" aria-label="City route stops">{stop_pills_html}</div>
            <div class="inspector-body" id="map-overlay-body">{initial_inspector_html}</div>
          </aside>
        </div>
      </div>
    </section>"""

    interactive_html = ""
    if city["id"] == "stuttgart":
        interactive_html = render_stuttgart_interactive(data, lang, root_prefix)
    elif city["id"] == "tuebingen":
        interactive_html = render_stuttgart_phil_interactive(data, lang, root_prefix)
    elif city.get("isFamilyRoute"):
        interactive_html = render_family_overview_section(data, city, lang)
    elif city["id"] == "berlin":
        interactive_html = render_berlin_interactive(data, lang, root_prefix)
    elif city["id"] == "berlin-architects":
        interactive_html = render_berlin_architects_interactive(data, lang, root_prefix)
    elif city["id"] == "berlin-writers":
        interactive_html = render_berlin_writers_interactive(data, lang, root_prefix)
    elif city["id"] == "frankfurt":
        interactive_html = render_frankfurt_interactive(data, lang, root_prefix)
    elif city["id"] == "dusseldorf":
        interactive_html = render_dusseldorf_interactive(data, lang, root_prefix)
    elif city["id"] == "vienna":
        interactive_html = render_vienna_interactive(data, lang, root_prefix)
    elif city["id"] == "munich":
        interactive_html = render_munich_interactive(data, lang, root_prefix)
    elif city["id"] == "dresden":
        interactive_html = render_dresden_interactive(data, lang, root_prefix)
    elif city["id"] == "jena":
        interactive_html = render_jena_interactive(data, lang, root_prefix)
    elif city["id"] == "weimar":
        interactive_html = render_weimar_interactive(data, lang, root_prefix)
    elif city["id"] == "frankfurt-oder":
        interactive_html = render_frankfurt_oder_interactive(data, lang, root_prefix)
    elif city["id"] == "hamburg":
        interactive_html = render_hamburg_interactive(data, lang, root_prefix)

    nav_trial_link = ""
    if city["id"] == "stuttgart":
        nav_trial_link = '<a href="#city-trial">1738 ↺ 1855</a>'
    elif city["id"] == "tuebingen":
        sp_nav_txt = {"en": "3 Thinkers", "de": "3 Denker", "ru": "Три гения", "ua": "Три генії"}[lang]
        nav_trial_link = f'<a href="#stuttgart-phil-trial">{esc(sp_nav_txt)}</a>'
    elif city.get("isFamilyRoute"):
        fam_nav_txt = {"en": "Day & Games", "de": "Tag & Spiele", "ru": "Игры дня", "ua": "Ігри дня"}[lang]
        nav_trial_link = f'<a href="#family-games">{esc(fam_nav_txt)}</a>'
    elif city["id"] == "berlin":
        nav_trial_link = '<a href="#berlin-veil">1831 ↔ 1900</a>'
    elif city["id"] == "berlin-architects":
        nav_trial_link = '<a href="#berlin-architects-trial">1788 ↺ 1873</a>'
    elif city["id"] == "berlin-writers":
        nav_trial_link = '<a href="#berlin-writers-trial">1797 ↺ 1848</a>'
    elif city["id"] == "frankfurt":
        nav_trial_link = '<a href="#frankfurt-trial">1848 · Totentanz</a>'
    elif city["id"] == "dusseldorf":
        dus_nav_txt = {"en": "4 Shifts", "de": "4 Ausbrüche", "ru": "4 сдвига", "ua": "4 зсуви"}[lang]
        nav_trial_link = f'<a href="#dusseldorf-trial">{esc(dus_nav_txt)}</a>'
    elif city["id"] == "vienna":
        vie_nav_txt = {"en": "Hypnosis & Sun", "de": "Hypnose & Licht", "ru": "Гипноз и свет", "ua": "Гіпноз і світло"}[lang]
        nav_trial_link = f'<a href="#vienna-trial">{esc(vie_nav_txt)}</a>'
    elif city["id"] == "munich":
        mun_nav_txt = {"en": "Athens vs. Attic", "de": "Athen vs. Dachstube", "ru": "Афины vs. Шпицвег", "ua": "Афіни vs. Шпіцвег"}[lang]
        nav_trial_link = f'<a href="#munich-trial">{esc(mun_nav_txt)}</a>'
    elif city["id"] == "dresden":
        dr_nav_txt = {"en": "Museum → Nature", "de": "Museum → Natur", "ru": "Музей → Натура", "ua": "Музей → Натура"}[lang]
        nav_trial_link = f'<a href="#dresden-trial">{esc(dr_nav_txt)}</a>'
    elif city["id"] == "jena":
        nav_trial_link = '<a href="#jena-trial">1796 ↺ 1803</a>'
    elif city["id"] == "weimar":
        nav_trial_link = '<a href="#weimar-trial">1775 ↺ 1832</a>'
    elif city["id"] == "frankfurt-oder":
        nav_trial_link = '<a href="#frankfurt-oder-trial">1799 ↺ 1811</a>'
    elif city["id"] == "hamburg":
        nav_trial_link = '<a href="#compare">1840 ↔ 1843</a>'

    nav_map_link = f'<a href="#city-map">{esc(tr["nav"]["map"])}</a>' if has_3d else ""

    trial_cta_labels = {
        "stuttgart": {
            "en": "Try 1738 ↺ 1855 Preview ↓",
            "de": "1738 ↺ 1855 Kostprobe ↓",
            "ru": "Интерактив 1738 ↺ 1855 ↓",
            "ua": "Інтерактив 1738 ↺ 1855 ↓",
        },
        "tuebingen": {
            "en": "Hegel · Schelling · Hölderlin ↓",
            "de": "Hegel · Schelling · Hölderlin ↓",
            "ru": "Гегель · Шеллинг · Гёльдерлин ↓",
            "ua": "Гегель · Шеллінг · Гельдерлін ↓",
        },
        "family": {
            "en": "How the Family Day Works ↓",
            "de": "Ablauf & Entdeckerspiele ↓",
            "ru": "Программа дня и игры ↓",
            "ua": "Програма дня та ігри ↓",
        },
        "hamburg": {
            "en": "Try 1840 ↔ 1843 Study ↓",
            "de": "1840 ↔ 1843 Vergleich ↓",
            "ru": "Сравнение 1840 ↔ 1843 ↓",
            "ua": "Порівняння 1840 ↔ 1843 ↓",
        },
        "berlin": {
            "en": "Try 1831 ↔ 1900 Curtain ↓",
            "de": "1831 ↔ 1900 Bild-Schnitt ↓",
            "ru": "Шторка 1831 ↔ 1900 ↓",
            "ua": "Шторка 1831 ↔ 1900 ↓",
        },
        "berlin-architects": {
            "en": "Sacred Axis 1788 ↺ 1873 ↓",
            "de": "Sakrale Achse 1788 ↺ 1873 ↓",
            "ru": "Ось Берлина 1788 ↺ 1873 ↓",
            "ua": "Вісь Берліна 1788 ↺ 1873 ↓",
        },
        "berlin-writers": {
            "en": "Two Arcs 1797 ↺ 1848 ↓",
            "de": "Zwei Bögen 1797 ↺ 1848 ↓",
            "ru": "Две дуги 1797 ↺ 1848 ↓",
            "ua": "Дві дуги 1797 ↺ 1848 ↓",
        },
        "frankfurt": {
            "en": "Try 1848 Totentanz ↓",
            "de": "1848 Totentanz Kostprobe ↓",
            "ru": "Интерактив 1848 · Ретель ↓",
            "ua": "Інтерактив 1848 · Ретель ↓",
        },
        "dusseldorf": {
            "en": "Try 4 Shifts Preview ↓",
            "de": "4 Ausbrüche Kostprobe ↓",
            "ru": "Интерактив: 4 сдвига ↓",
            "ua": "Інтерактив: 4 зсуви ↓",
        },
        "vienna": {
            "en": "Try Hypnosis ↔ Sun ↓",
            "de": "Hypnose ↔ Licht ↓",
            "ru": "Интерактив: гипноз и свет ↓",
            "ua": "Інтерактив: гіпноз і світло ↓",
        },
        "munich": {
            "en": "Try Athens ↔ Spitzweg ↓",
            "de": "Athen ↔ Spitzweg ↓",
            "ru": "Интерактив: 3 реальности ↓",
            "ua": "Інтерактив: 3 реальності ↓",
        },
        "dresden": {
            "en": "Museum ↔ Nature (4 Shifts) ↓",
            "de": "Museum ↔ Natur (4 Übergänge) ↓",
            "ru": "Музей ↔ Натура (4 сдвига) ↓",
            "ua": "Музей ↔ Натура (4 зсуви) ↓",
        },
        "jena": {
            "en": "Circle Arc 1796 ↺ 1803 ↓",
            "de": "Kreis-Bogen 1796 ↺ 1803 ↓",
            "ru": "Дуга кружка 1796 ↺ 1803 ↓",
            "ua": "Дуга гуртка 1796 ↺ 1803 ↓",
        },
        "weimar": {
            "en": "Weimar Matrix 1775 ↺ 1832 ↓",
            "de": "Weimar-Bogen 1775 ↺ 1832 ↓",
            "ru": "Интерактив: двор и архив ↓",
            "ua": "Інтерактив: двір і архів ↓",
        },
        "frankfurt-oder": {
            "en": "Oder → Wannsee 1799 ↺ 1811 ↓",
            "de": "Oder → Wannsee 1799 ↺ 1811 ↓",
            "ru": "Одер → Ванзее 1799 ↺ 1811 ↓",
            "ua": "Одер → Ванзее 1799 ↺ 1811 ↓",
        },
    }
    if city["id"] == "stuttgart":
        cta_primary_href = "#city-trial"
        cta_primary_lbl = trial_cta_labels["stuttgart"][lang]
    elif city["id"] == "tuebingen":
        cta_primary_href = "#stuttgart-phil-trial"
        cta_primary_lbl = trial_cta_labels["tuebingen"][lang]
    elif city.get("isFamilyRoute"):
        cta_primary_href = "#family-games"
        cta_primary_lbl = trial_cta_labels["family"][lang]
    elif city["id"] == "hamburg":
        cta_primary_href = "#compare"
        cta_primary_lbl = trial_cta_labels["hamburg"][lang]
    elif city["id"] == "berlin":
        cta_primary_href = "#berlin-veil"
        cta_primary_lbl = trial_cta_labels["berlin"][lang]
    elif city["id"] == "berlin-architects":
        cta_primary_href = "#berlin-architects-trial"
        cta_primary_lbl = trial_cta_labels["berlin-architects"][lang]
    elif city["id"] == "berlin-writers":
        cta_primary_href = "#berlin-writers-trial"
        cta_primary_lbl = trial_cta_labels["berlin-writers"][lang]
    elif city["id"] == "frankfurt":
        cta_primary_href = "#frankfurt-trial"
        cta_primary_lbl = trial_cta_labels["frankfurt"][lang]
    elif city["id"] == "dusseldorf":
        cta_primary_href = "#dusseldorf-trial"
        cta_primary_lbl = trial_cta_labels["dusseldorf"][lang]
    elif city["id"] == "vienna":
        cta_primary_href = "#vienna-trial"
        cta_primary_lbl = trial_cta_labels["vienna"][lang]
    elif city["id"] == "munich":
        cta_primary_href = "#munich-trial"
        cta_primary_lbl = trial_cta_labels["munich"][lang]
    elif city["id"] == "dresden":
        cta_primary_href = "#dresden-trial"
        cta_primary_lbl = trial_cta_labels["dresden"][lang]
    elif city["id"] == "jena":
        cta_primary_href = "#jena-trial"
        cta_primary_lbl = trial_cta_labels["jena"][lang]
    elif city["id"] == "weimar":
        cta_primary_href = "#weimar-trial"
        cta_primary_lbl = trial_cta_labels["weimar"][lang]
    elif city["id"] == "frankfurt-oder":
        cta_primary_href = "#frankfurt-oder-trial"
        cta_primary_lbl = trial_cta_labels["frankfurt-oder"][lang]
    else:
        cta_primary_href = "#dossier"
        cta_primary_lbl = tr["nav"]["dossier"] + " ↓"

    city_name = loc(city, "name", lang)
    city_title = loc(city, "title", lang)
    h1_text = city_title if city_name.lower() in city_title.lower() else f"{city_name}: {city_title}"
    if city.get("isFamilyRoute"):
        fam_suffix_lbl = {"en": "FAMILY WALK", "de": "FAMILIENTAG", "ru": "СЕМЕЙНЫЙ ДЕНЬ", "ua": "СІМЕЙНИЙ ДЕНЬ"}[lang]
        mobile_facts_suffix = f"{city.get('timing') or '10:30–16:30'} · {loc(city, 'ageRange', lang).upper()} · {fam_suffix_lbl}"
    else:
        mobile_facts_suffix = {
            "en": "6–12 GUESTS · HALL & MUSEUMS",
            "de": "6–12 PERS. · SEMINAR & MUSEEN",
            "ru": "6–12 ЧЕЛ. · ЗАЛ И МУЗЕИ",
            "ua": "6–12 ОСІБ · ЗАЛ І МУЗЕЇ",
        }[lang]

    body = f"""
<body data-page="city" data-lang="{esc(lang)}" data-url-lang="{esc(url_lang)}" data-root="{esc(root_prefix)}" data-city="{esc(city['id'])}" style="--city-accent: {esc(city['accentColor'])};">
  <div class="archival-strip">
    <div class="container archival-strip__inner">
      <a href="{esc(home_href)}" class="mono-label city-back-crumb">{esc(v3['backToAllRoutes'])}</a>
      <span class="mono-label archival-strip__right">{esc(trk['symbol'])} {esc(loc(trk, 'name', lang).upper())} · {esc(fmt_issue(city['issueNo']))}</span>
    </div>
  </div>

  <header class="site-header" id="site-header">
    <div class="container header-inner">
      <a href="{esc(home_href)}" class="brand" aria-label="All 2027 Expeditions">
        <span class="brand__mark">SG</span>
        <span class="brand__text">
          <strong>{esc(data['meta']['author'][lang])}</strong>
          <small>{esc(city_name)} · {esc(fmt_issue(city['issueNo']))}</small>
        </span>
      </a>

      <nav class="main-nav" aria-label="City navigation">
        <a href="{esc(home_href)}">{esc(v3['backToAllRoutes'])}</a>
        {nav_trial_link}
        {nav_map_link}
        <a href="#dossier">{esc(tr['nav']['dossier'])}</a>
        <a href="#ticket-section" class="nav-cta">{esc(tr['nav']['ticket'])}</a>
      </nav>

      <div class="header-controls">
        {render_lang_switch(root_prefix, url_lang, page_subpath)}
        <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Menu" aria-expanded="false">
          <span></span><span></span>
        </button>
      </div>
    </div>
    <div class="mobile-drawer" id="mobile-drawer" hidden>
      <a href="{esc(home_href)}">{esc(v3['backToAllRoutes'])}</a>
      {nav_trial_link}
      {nav_map_link}
      <a href="#dossier">{esc(tr['nav']['dossier'])}</a>
      <a href="#ticket-section">{esc(tr['nav']['ticket'])}</a>
    </div>
  </header>

  <main id="top">
    <!-- 1. BESPOKE CITY HERO -->
    <section class="hero hero--city" id="hero-section">
      <div class="container hero-grid">
        <div class="hero-copy">
          <div class="city-hero-eyebrow-row">
            <span class="track-pill" style="--pill-accent: {esc(trk['accentColor'])}">{esc(trk['symbol'])} {esc(loc(trk, 'name', lang))}</span>
            <span class="mono-label">{esc(fmt_issue(city['issueNo']))} · {esc(loc(city, 'region', lang).upper())}</span>
          </div>
          {hook_html}
          <h1 class="hero-title">{esc(h1_text)}</h1>
          <p class="hero-mobile-facts mono-label">{esc(loc(city, 'dates', lang).upper())} · {esc(mobile_facts_suffix)}</p>
          <p class="hero-subtitle">{esc(loc(city, 'subtitle', lang))}</p>
          <div class="hero-actions">
            <a href="{esc(cta_primary_href)}" class="btn btn--primary">{esc(cta_primary_lbl)}</a>
            <a href="#ticket-section" class="btn btn--outline">{esc(tr['hub']['reserveBtn'])}</a>
          </div>
        </div>
        {render_city_hero_visual(data, city, lang, root_prefix)}
      </div>
    </section>

    <!-- 2. BESPOKE CITY SIGNATURE INTERACTIVE (Live Lecture Preview First!) -->
{interactive_html}

    <!-- 3. COMPACT 56/44 EDITORIAL SPLIT 3D MAP & STOP INSPECTOR -->
{map_section_html}

    <!-- 4. FULL CITY PROGRAM DOSSIER -->
    <section class="dossier-section" id="dossier">
      <div class="container">
{render_static_dossier(data, city, lang, root_prefix)}
      </div>
    </section>

    <!-- 5. COMPACT AUTHOR STRIP (No bloat; full bio lives on Home) -->
    <section class="author-strip-section">
      <div class="container">
        <div class="author-strip">
          <img src="{esc(root_prefix)}media/sergii/sergii-portrait.jpg" alt="{esc(tr['speaker']['name'])}" loading="lazy" />
          <div class="author-strip__text">
            <span class="mono-label">{esc(tr['speaker']['eyebrow'])}</span>
            <strong>{esc(tr['speaker']['name'])}</strong>
            <span>{esc(tr['speaker']['role'])}</span>
          </div>
          <a href="{esc(home_href)}#speaker" class="btn btn--outline author-strip__cta">{esc(v3['authorStripCta'])}</a>
        </div>
      </div>
    </section>

    <!-- 6. CITY-LOCKED FAHRKARTE PRE-REGISTRATION -->
{render_ticket_section(data, lang, url_lang=url_lang, root_prefix=root_prefix, locked_city_id=city['id'])}

{siblings_section_html}
    <!-- 7. NEXT STOP RABBIT-HOLE CROSS-LINK -->
    <section class="next-city-section">
      <div class="container">
        <a href="{esc(next_href)}" class="next-city-card" style="--next-accent: {esc(next_city['accentColor'])}">
          <div>
            <span class="mono-label">{esc(next_heading_lbl)}</span>
            <h3>{esc(fmt_issue(next_city['issueNo']))} · {esc(loc(next_city, 'name', lang))}: {esc(loc(next_city, 'title', lang))}</h3>
            <span class="mono-label">{esc(next_trk['symbol'])} {esc(loc(next_trk, 'name', lang))} · {esc(loc(next_city, 'dates', lang))}</span>
          </div>
          <span class="btn btn--outline">{esc(v3['enterCityBtn'])}</span>
        </a>
      </div>
    </section>
  </main>
{render_footer_and_chrome(data, lang, url_lang, root_prefix, city, include_maplibre=False, include_bundeslaender=False)}"""

    return head + body


def _tel_href(phone: str) -> str:
    return "".join(ch for ch in str(phone or "") if ch.isdigit() or ch == "+")


def render_legal_header(
    data: dict[str, Any],
    lang: str,
    url_lang: str,
    root_prefix: str,
    active_slug: str,
    is_root_legal: bool = False,
) -> str:
    home_href = "../" if is_root_legal else f"{root_prefix}{url_lang}/"
    legal_prefix = "../" if is_root_legal else f"{root_prefix}{url_lang}/"
    imp_href = f"{legal_prefix}impressum/"
    ds_href = f"{legal_prefix}datenschutz/"

    ui = {
        "en": {
            "backStrip": "← Back to Home",
            "stripRight": "LEGAL NOTICE · GERMANY (§ 5 DDG / GDPR)",
            "navHome": "← Home",
            "navImp": "Impressum",
            "navDs": "Privacy Policy",
        },
        "de": {
            "backStrip": "← Zurück zur Startseite",
            "stripRight": "RECHTLICHE HINWEISE · DEUTSCHLAND (§ 5 DDG / DSGVO)",
            "navHome": "← Startseite",
            "navImp": "Impressum",
            "navDs": "Datenschutzerklärung",
        },
        "ru": {
            "backStrip": "← На главную",
            "stripRight": "ПРАВОВАЯ ИНФОРМАЦИЯ · ГЕРМАНИЯ (§ 5 DDG / DSGVO)",
            "navHome": "← Главная",
            "navImp": "Impressum (Реквизиты)",
            "navDs": "Конфиденциальность",
        },
        "ua": {
            "backStrip": "← На головну",
            "stripRight": "ПРАВОВА ІНФОРМАЦІЯ · НІМЕЧЧИНА (§ 5 DDG / DSGVO)",
            "navHome": "← Головна",
            "navImp": "Impressum (Реквізити)",
            "navDs": "Конфіденційність",
        },
    }[lang]

    return f"""
  <div class="archival-strip">
    <div class="container archival-strip__inner">
      <a href="{esc(home_href)}" class="mono-label city-back-crumb">{esc(ui['backStrip'])}</a>
      <span class="mono-label archival-strip__right">{esc(ui['stripRight'])}</span>
    </div>
  </div>

  <header class="site-header" id="site-header">
    <div class="container header-inner">
      <a href="{esc(home_href)}" class="brand" aria-label="Home">
        <span class="brand__mark">SG</span>
        <span class="brand__text">
          <strong>{esc(data['meta']['author'][lang])}</strong>
          <small>{esc(data['meta']['brand'][lang])}</small>
        </span>
      </a>

      <nav class="main-nav" aria-label="Legal navigation">
        <a href="{esc(home_href)}">{esc(ui['navHome'])}</a>
        <a href="{esc(imp_href)}"{' class="nav-cta"' if active_slug == 'impressum' else ''}>{esc(ui['navImp'])}</a>
        <a href="{esc(ds_href)}"{' class="nav-cta"' if active_slug == 'datenschutz' else ''}>{esc(ui['navDs'])}</a>
      </nav>

      <div class="header-controls">
        {render_lang_switch(root_prefix, url_lang, f"{active_slug}/")}
        <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Menu" aria-expanded="false">
          <span></span><span></span>
        </button>
      </div>
    </div>
    <div class="mobile-drawer" id="mobile-drawer" hidden>
      <a href="{esc(home_href)}">{esc(ui['navHome'])}</a>
      <a href="{esc(imp_href)}">{esc(ui['navImp'])}</a>
      <a href="{esc(ds_href)}">{esc(ui['navDs'])}</a>
    </div>
  </header>"""


def build_impressum_page(
    data: dict[str, Any],
    lang: str = "de",
    url_lang: str = "de",
    root_prefix: str = "../",
    is_root_legal: bool = False,
) -> str:
    cfg = data["siteConfig"]
    base_url = cfg["baseUrl"].rstrip("/")
    legal = data.get("legal") or {}
    canonical = f"{base_url}/impressum/" if is_root_legal else f"{base_url}/{url_lang}/impressum/"

    entity = legal.get("entityName", "Sergii Grygoryshyn")
    street = legal.get("streetAddress", "")
    postal_city = legal.get("postalCity", "")
    email = legal.get("email", "")
    phone = legal.get("phone", "")
    tel_clean = _tel_href(phone)
    editorial = legal.get("editorialResponsible", f"{entity}, {street}, {postal_city}, Deutschland")

    has_placeholders = any(
        "[" in str(legal.get(k, ""))
        for k in ("entityName", "streetAddress", "postalCity", "email", "phone")
    )
    banner_html = (
        """
        <div class="legal-placeholder-banner" role="note">
          <strong>Hinweis vor Veröffentlichung:</strong> Bitte ersetzen Sie die markierten Platzhalter <code>[...]</code> in <code>content.json</code> (Abschnitt <code>"legal"</code>) durch Ihre echten Kontaktdaten und führen Sie <code>rebuild.bat</code> aus.
        </div>"""
        if has_placeholders
        else ""
    )

    de_href = f"{root_prefix}de/impressum/"
    lang_note_html = ""
    if lang != "de":
        notes = {
            "en": ("Note on language version: Under German law (§ 5 DDG), the German version is legally authoritative; this English translation is provided for your convenience.", "Open German version (DE) →"),
            "ru": ("О языковой версии: согласно законодательству Германии (§ 5 DDG), юридически обязывающей является немецкая версия; русский перевод предоставлен для удобства ознакомления.", "Открыть немецкую версию (DE) →"),
            "ua": ("Щодо мовної версії: відповідно до законодавства Німеччини (§ 5 DDG), юридично визначальною є німецька версія; український переклад надано для зручності ознайомлення.", "Відкрити німецьку версію (DE) →"),
        }[lang]
        lang_note_html = f"""
        <div class="legal-lang-note" role="note">
          <span>{esc(notes[0])}</span>
          <a href="{esc(de_href)}">{esc(notes[1])}</a>
        </div>"""

    country_display = {
        "de": legal.get("country", "Deutschland"),
        "en": "Germany (Deutschland)",
        "ru": "Германия (Deutschland)",
        "ua": "Німеччина (Deutschland)",
    }[lang]

    legal_form_display = {
        "de": legal.get("legalForm", "Freiberufliche Tätigkeit / Einzelperson"),
        "en": "Freelance / Individual Provider (Freiberufliche Tätigkeit / Einzelperson)",
        "ru": "Частная практика / физическое лицо (Freiberufliche Tätigkeit / Einzelperson)",
        "ua": "Приватна практика / фізична особа (Freiberufliche Tätigkeit / Einzelperson)",
    }[lang]

    vat_display = {
        "de": legal.get("vatId", ""),
        "en": "No VAT Identification Number (USt-IdNr.) issued — this website serves solely for non-binding pre-registration without payment processing.",
        "ru": "Идентификационный номер плательщика НДС (USt-IdNr.) не присвоен — данный сайт служит исключительно для ни к чему не обязывающей предварительной заявки без приёма оплаты.",
        "ua": "Ідентифікаційний номер платника ПДВ (USt-IdNr.) не присвоєно — цей сайт слугує виключно для попередньої заявки без зобов’язань та без прийому оплати.",
    }[lang]

    media_count = sum(1 for p in (ROOT / "media").rglob("*") if p.is_file())
    copy = {
        "de": {
            "headTitle": f"Impressum (§ 5 DDG) · {entity} — Philosophische Expeditionen",
            "headDesc": "Pflichtangaben gemäß § 5 Digitale-Dienste-Gesetz (DDG) und § 18 Abs. 2 MStV.",
            "eyebrow": "RECHTLICHE PFLICHTANGABEN · DEUTSCHLAND",
            "h1": "Impressum",
            "lead": "Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG) und § 18 Abs. 2 Medienstaatsvertrag (MStV).",
            "s1Title": "1. Anbieter &amp; Verantwortlicher (§ 5 DDG)",
            "dtName": "Name / Anbieter",
            "dtForm": "Rechtsform",
            "dtAddr": "Anschrift",
            "s2Title": "2. Kontakt (schnelle elektronische &amp; unmittelbare Erreichbarkeit)",
            "dtEmail": "E-Mail",
            "dtPhone": "Telefon",
            "dtTg": "Telegram (Vorab-Koordination)",
            "s3Title": "3. Umsatzsteuer-Identifikationsnummer / Steuerlicher Hinweis",
            "s4Title": "4. Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV",
            "s5Title": "5. Hinweis zur unverbindlichen Voranmeldung &amp; Leistungsabgrenzung",
            "s5Text": "Über diese Website erfolgt ausschließlich eine kostenfreie, unverbindliche Voranmeldung (Interessenbekundung) für die geplanten Termine 2027. Es werden über diese Website weder Zahlungen abgewickelt noch verbindliche Verträge geschlossen. Die angebotenen Leistungen beziehen sich ausschließlich auf das kuratierte Vortrags-, Seminar- und Exkursionsprogramm; Anreise und Hotelübernachtung werden von den Teilnehmenden gesondert und eigenständig unmittelbar bei den jeweiligen Anbietern gebucht (kein Pauschalreiseangebot im Sinne der §§ 651a ff. BGB).",
            "s6Title": "6. Verbraucherstreitbeilegung (§ 36 VSBG)",
            "s6Text": "Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.",
            "s7Title": "7. Urheberrecht &amp; Bildnachweise",
            "s7p1": "Alle historischen Gemälde, Fresken, Grafiken, Lithografien, Kupferstiche, Stadtpläne, Daguerreotypien und historischen Fotografien (18. bis frühes 20. Jahrhundert) sind frei von Rechten Dritter (<strong>Public Domain / Public Domain Mark / CC0</strong> gem. § 64 UrhG bzw. Open-Access-Freigaben). Die verwendeten Digitalisate stammen aus Wikimedia Commons sowie den offenen Sammlungen u. a. von Städel Museum (Frankfurt), Österreichische Galerie Belvedere, Kunsthistorisches Museum Wien, Alte Nationalgalerie (Berlin), Hamburger Kunsthalle, Rijksmuseum (Amsterdam) und National Gallery of Art (Washington).",
            "s7p2": f"Die zeitgenössischen Porträt-, Veranstaltungs- und Stadtvergleichsaufnahmen (u. a. <em>Unter den Linden</em> heute sowie Aufnahmen des Veranstalters) stammen aus dem eigenen Archiv des Projektteams. Alle redaktionellen Texte, Routenkonzepte und interaktiven Formate unterliegen dem Urheberrecht von {esc(entity)}.",
            "s7p3": f"Alle {media_count} Bilddateien sind lokal auf dem Server dieses Projekts gespeichert (ohne Abruf von Drittservern). Ein vollständiges Einzelverzeichnis mit den geprüften Quellen- und Lizenzangaben zu jeder Datei liegt dem Anbieter vor und wird auf Anfrage bereitgestellt.",
        },
        "en": {
            "headTitle": f"Legal Notice / Impressum (§ 5 DDG) · {entity} — Philosophical Expeditions",
            "headDesc": "Mandatory provider disclosures under German law (§ 5 DDG and § 18(2) MStV).",
            "eyebrow": "STATUTORY DISCLOSURES · GERMANY",
            "h1": "Impressum (Legal Notice)",
            "lead": "Information provided pursuant to § 5 of the German Digital Services Act (DDG) and § 18(2) of the Interstate Media Treaty (MStV).",
            "s1Title": "1. Service Provider &amp; Responsible Party (§ 5 DDG)",
            "dtName": "Name / Provider",
            "dtForm": "Legal Status",
            "dtAddr": "Postal Address",
            "s2Title": "2. Contact Details (Direct &amp; Electronic Communication)",
            "dtEmail": "Email",
            "dtPhone": "Phone",
            "dtTg": "Telegram (Pre-Coordination)",
            "s3Title": "3. VAT Identification Number / Tax Note",
            "s4Title": "4. Responsible for Editorial Content (§ 18(2) MStV)",
            "s5Title": "5. Non-Binding Pre-Registration &amp; Scope of Services",
            "s5Text": "This website exclusively provides free, non-binding pre-registration (expression of interest) for the planned 2027 expeditions. No payments are processed and no binding contracts are concluded through this site. Offered services cover only the curated lecture, seminar, and guided walk program; travel and hotel accommodation are booked and paid for independently by participants directly with the respective providers (not a package travel contract within the meaning of §§ 651a ff. BGB).",
            "s6Title": "6. Consumer Dispute Resolution (§ 36 VSBG)",
            "s6Text": "We are neither willing nor obliged to participate in dispute resolution proceedings before a consumer arbitration board.",
            "s7Title": "7. Copyright &amp; Image Credits",
            "s7p1": "All historical paintings, frescoes, prints, lithographs, engravings, historical maps, daguerreotypes, and early photographs (18th to early 20th century) are in the <strong>Public Domain / Public Domain Mark / CC0</strong> (statutory term expiry / museum open-access release). Digitized works are sourced from Wikimedia Commons and open-access museum collections including the Städel Museum (Frankfurt), Österreichische Galerie Belvedere, Kunsthistorisches Museum Wien, Alte Nationalgalerie (Berlin), Hamburger Kunsthalle, Rijksmuseum (Amsterdam), and National Gallery of Art (Washington).",
            "s7p2": f"Contemporary portrait, lecture, and architectural comparison photographs (including the modern view of <em>Unter den Linden</em>) belong to the organizer’s own archive. All editorial texts, route concepts, and interactive features are subject to the copyright of {esc(entity)}.",
            "s7p3": f"All {media_count} image files are self-hosted locally within this site with zero third-party image requests at runtime. A complete file-by-file source and license register is maintained by the provider and available upon request.",
        },
        "ru": {
            "headTitle": f"Impressum (Реквизиты, § 5 DDG) · {entity} — Философские экспедиции",
            "headDesc": "Обязательные сведения о владельце сайта согласно законодательству Германии (§ 5 DDG и § 18 Abs. 2 MStV).",
            "eyebrow": "ПРАВОВАЯ ИНФОРМАЦИЯ · ГЕРМАНИЯ (§ 5 DDG)",
            "h1": "Impressum (Реквизиты и выходные данные)",
            "lead": "Обязательные сведения согласно § 5 Закона Германии о цифровых услугах (DDG) и § 18 абз. 2 Государственного договора о медиа (MStV).",
            "s1Title": "1. Поставщик услуг и ответственное лицо (§ 5 DDG)",
            "dtName": "Имя / Организатор",
            "dtForm": "Правовой статус",
            "dtAddr": "Почтовый адрес",
            "s2Title": "2. Контакты (быстрая электронная и прямая связь)",
            "dtEmail": "Эл. почта (Email)",
            "dtPhone": "Телефон",
            "dtTg": "Telegram (координация)",
            "s3Title": "3. Налоговый номер (USt-IdNr.) и примечание",
            "s4Title": "4. Ответственный за содержание согласно § 18 абз. 2 MStV",
            "s5Title": "5. Необязывающая предзапись и разграничение услуг",
            "s5Text": "На данном сайте осуществляется исключительно бесплатная и ни к чему не обязывающая предварительная запись (выражение интереса) на запланированные даты 2027 года. Через сайт не принимаются платежи и не заключаются обязывающие договоры. Предлагаемая программа охватывает исключительно авторские лекции, семинары и экскурсии; проезд и проживание в отеле участники бронируют и оплачивают самостоятельно напрямую у выбранных поставщиков (не является пакетным туром по смыслу §§ 651a ff. BGB).",
            "s6Title": "6. Потребительский арбитраж (§ 36 VSBG)",
            "s6Text": "Мы не обязаны и не готовы участвовать в процедурах урегулирования споров в органах потребительского арбитража.",
            "s7Title": "7. Авторское право и источники изображений",
            "s7p1": "Все исторические полотна, фрески, графика, литографии, гравюры, архивные планы, дагеротипы и фотографии XVIII — начала XX века свободны от авторских прав (<strong>Public Domain / Public Domain Mark / CC0</strong> согласно § 64 UrhG и открытым музейным публикациям). Использованы оцифрованные материалы Wikimedia Commons и открытых коллекций музеев: Städel Museum (Франкфурт), Österreichische Galerie Belvedere, Kunsthistorisches Museum (Вена), Alte Nationalgalerie (Берлин), Hamburger Kunsthalle, Rijksmuseum (Амстердам) и National Gallery of Art (Вашингтон).",
            "s7p2": f"Современные портреты, лекционные кадры и актуальный снимок Унтер-ден-Линден в Берлине принадлежат личному архиву команды проекта. Все авторские тексты, концепции маршрутов и интерактивные материалы защищены авторским правом {esc(entity)}.",
            "s7p3": f"Все {media_count} изображений размещены локально на сервере проекта без обращений к внешним хостингам. Полный пофайловый реестр с прямыми ссылками на архивные карточки и лицензии хранится у организатора и предоставляется по запросу.",
        },
        "ua": {
            "headTitle": f"Impressum (Реквізити, § 5 DDG) · {entity} — Філософські експедиції",
            "headDesc": "Обов’язкові відомості про власника сайту згідно із законодавством Німеччини (§ 5 DDG та § 18 Abs. 2 MStV).",
            "eyebrow": "ПРАВОВА ІНФОРМАЦІЯ · НІМЕЧЧИНА (§ 5 DDG)",
            "h1": "Impressum (Реквізити та вихідні дані)",
            "lead": "Обов’язкові відомості відповідно до § 5 Закону Німеччини про цифрові послуги (DDG) та § 18 ч. 2 Державного договору про медіа (MStV).",
            "s1Title": "1. Постачальник послуг та відповідальна особа (§ 5 DDG)",
            "dtName": "Ім’я / Організатор",
            "dtForm": "Правовий статус",
            "dtAddr": "Поштова адреса",
            "s2Title": "2. Контакти (швидкий електронний та безпосередній зв’язок)",
            "dtEmail": "Ел. пошта (Email)",
            "dtPhone": "Телефон",
            "dtTg": "Telegram (координація)",
            "s3Title": "3. Податковий номер (USt-IdNr.) та примітка",
            "s4Title": "4. Відповідальний за зміст згідно з § 18 ч. 2 MStV",
            "s5Title": "5. Попередній запис без зобов’язань та розмежування послуг",
            "s5Text": "На цьому сайті здійснюється виключно безкоштовний попередній запис без жодних зобов’язань на заплановані дати 2027 року. Через сайт не приймаються платежі та не укладаються зобов’язуючі договори. Запропонована програма охоплює лише авторські лекції, семінари та екскурсії; проїзд і проживання в готелі учасники бронюють і оплачують самостійно безпосередньо у постачальників (не є пакетним туром у розумінні §§ 651a ff. BGB).",
            "s6Title": "6. Вирішення спорів із споживачами (§ 36 VSBG)",
            "s6Text": "Ми не зобов’язані й не маємо наміру брати участь у процедурах врегулювання спорів перед органами споживчого арбітражу.",
            "s7Title": "7. Авторське право та походження зображень",
            "s7p1": "Усі історичні полотна, фрески, графіка, літографії, гравюри, архівні плани, дагеротипи та фотографії XVIII — початку XX століття вільні від авторських прав (<strong>Public Domain / Public Domain Mark / CC0</strong> відповідно до § 64 UrhG та відкритих музейних публікацій). Використано оцифровані матеріали Wikimedia Commons і відкритих колекцій музеїв: Städel Museum (Франкфурт), Österreichische Galerie Belvedere, Kunsthistorisches Museum (Відень), Alte Nationalgalerie (Берлін), Hamburger Kunsthalle, Rijksmuseum (Амстердам) та National Gallery of Art (Вашингтон).",
            "s7p2": f"Сучасні портрети, лекційні світлини та актуальне фото Унтер-ден-Лінден у Берліні належать особистому архіву команди проєкту. Усі авторські тексти, концепції маршрутів та інтерактивні матеріали захищені авторським правом {esc(entity)}.",
            "s7p3": f"Усі {media_count} файлів зображень розміщено локально на сервері проєкту без звернень до сторонніх хостингів. Повний пофайловий реєстр із прямими посиланнями на архівні картки та ліцензії зберігається в організатора й надається за запитом.",
        },
    }[lang]

    head = render_head(
        data=data,
        lang=lang,
        url_lang=url_lang,
        root_prefix=root_prefix,
        title=copy["headTitle"],
        description=copy["headDesc"],
        canonical_url=canonical,
        page_subpath="impressum/",
        og_image="",
        json_ld_objects=[],
        include_maplibre=False,
        noindex=True,
    )

    body = f"""
<body data-page="legal" data-lang="{esc(lang)}" data-url-lang="{esc(url_lang)}" data-root="{esc(root_prefix)}">
{render_legal_header(data, lang, url_lang, root_prefix, "impressum", is_root_legal=is_root_legal)}
  <main class="legal-page">
    <div class="container">
      <div class="legal-card">
        <p class="eyebrow">{esc(copy['eyebrow'])}</p>
        <h1 class="section-title">{esc(copy['h1'])}</h1>
        <p class="section-lead">{esc(copy['lead'])}</p>
{lang_note_html}{banner_html}
        <section class="legal-section">
          <h2>{copy['s1Title']}</h2>
          <dl class="legal-dl">
            <div><dt>{esc(copy['dtName'])}</dt><dd>{esc(entity)}</dd></div>
            <div><dt>{esc(copy['dtForm'])}</dt><dd>{esc(legal_form_display)}</dd></div>
            <div><dt>{esc(copy['dtAddr'])}</dt><dd>{esc(street)}<br/>{esc(postal_city)}<br/>{esc(country_display)}</dd></div>
          </dl>
        </section>

        <section class="legal-section">
          <h2>{copy['s2Title']}</h2>
          <dl class="legal-dl">
            <div><dt>{esc(copy['dtEmail'])}</dt><dd><a href="mailto:{esc(email)}">{esc(email)}</a></dd></div>
            <div><dt>{esc(copy['dtPhone'])}</dt><dd><a href="tel:{esc(tel_clean)}">{esc(phone)}</a></dd></div>
            <div><dt>{esc(copy['dtTg'])}</dt><dd>@Grygoryshyn</dd></div>
          </dl>
        </section>

        <section class="legal-section">
          <h2>{copy['s3Title']}</h2>
          <p>{esc(vat_display)}</p>
        </section>

        <section class="legal-section">
          <h2>{copy['s4Title']}</h2>
          <p>{esc(editorial)}</p>
        </section>

        <section class="legal-section">
          <h2>{copy['s5Title']}</h2>
          <p>{copy['s5Text']}</p>
        </section>

        <section class="legal-section">
          <h2>{copy['s6Title']}</h2>
          <p>{esc(copy['s6Text'])}</p>
        </section>

        <section class="legal-section">
          <h2>{copy['s7Title']}</h2>
          <p>{copy['s7p1']}</p>
          <p>{copy['s7p2']}</p>
          <p>{copy['s7p3']}</p>
        </section>
      </div>
    </div>
  </main>
{render_footer_and_chrome(data, lang, url_lang, root_prefix, sticky_city=None, include_maplibre=False, is_root_legal=is_root_legal)}"""
    return head + body


def build_datenschutz_page(
    data: dict[str, Any],
    lang: str = "de",
    url_lang: str = "de",
    root_prefix: str = "../",
    is_root_legal: bool = False,
) -> str:
    cfg = data["siteConfig"]
    base_url = cfg["baseUrl"].rstrip("/")
    legal = data.get("legal") or {}
    an = cfg.get("analytics") or {}
    canonical = f"{base_url}/datenschutz/" if is_root_legal else f"{base_url}/{url_lang}/datenschutz/"

    entity = legal.get("entityName", "Sergii Grygoryshyn")
    street = legal.get("streetAddress", "")
    postal_city = legal.get("postalCity", "")
    email = legal.get("email", "")
    phone = legal.get("phone", "")
    tel_clean = _tel_href(phone)
    last_updated = legal.get("lastUpdated", "25.11.2026")
    hosting_provider = legal.get("hostingProvider", "GitHub Pages")

    has_umami = bool(an.get("umamiWebsiteId"))
    has_cf = bool(an.get("cloudflareToken"))
    analytics_names = " / ".join(
        name for flag, name in ((has_umami, "Umami Analytics"), (has_cf, "Cloudflare Web Analytics")) if flag
    )

    analytics_disclosure = {
        "de": (
            f"Zur statistischen Auswertung von Seitenaufrufen nutzen wir ausschließlich eine datenschutzfreundliche, cookie-freie Webanalyse ({analytics_names}), die ohne Speicherung personenbezogener Cookies auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO arbeitet."
            if analytics_names
            else "Derzeit sind auf dieser Website keine externen Analyse- oder Werbe-Tracker aktiv."
        ),
        "en": (
            f"For aggregated page-view statistics we exclusively use privacy-friendly, cookie-free analytics ({analytics_names}) without personal tracking cookies pursuant to Art. 6(1)(f) GDPR."
            if analytics_names
            else "No external analytics or advertising trackers are currently active on this website."
        ),
        "ru": (
            f"Для агрегированной статистики посещений используется только без-cookie веб-аналитика ({analytics_names}) без рекламных трекеров на основании ст. 6 абз. 1 лит. f GDPR."
            if analytics_names
            else "В настоящее время внешние системы веб-аналитики и рекламные трекеры на сайте отключены."
        ),
        "ua": (
            f"Для агрегованої статистики відвідувань використовується лише веб-аналітика без cookie ({analytics_names}) без рекламних трекерів на підставі ст. 6 ч. 1 літ. f GDPR."
            if analytics_names
            else "Наразі зовнішні системи веб-аналітики та рекламні трекери на сайті не активні."
        ),
    }[lang]

    de_href = f"{root_prefix}de/datenschutz/"
    lang_note_html = ""
    if lang != "de":
        notes = {
            "en": ("Note on language version: Under German law (GDPR / TDDDG), the German version is legally authoritative; this English translation is provided for your convenience.", "Open German version (DE) →"),
            "ru": ("О языковой версии: согласно законодательству Германии (GDPR / TDDDG), юридически обязывающей является немецкая версия; русский перевод предоставлен для удобства ознакомления.", "Открыть немецкую версию (DE) →"),
            "ua": ("Щодо мовної версії: відповідно до законодавства Німеччини (GDPR / TDDDG), юридично визначальною є німецька версія; український переклад надано для зручності ознайомлення.", "Відкрити німецьку версію (DE) →"),
        }[lang]
        lang_note_html = f"""
        <div class="legal-lang-note" role="note">
          <span>{esc(notes[0])}</span>
          <a href="{esc(de_href)}">{esc(notes[1])}</a>
        </div>"""

    country_display = {
        "de": legal.get("country", "Deutschland"),
        "en": "Germany (Deutschland)",
        "ru": "Германия (Deutschland)",
        "ua": "Німеччина (Deutschland)",
    }[lang]

    media_count = sum(1 for p in (ROOT / "media").rglob("*") if p.is_file())
    copy = {
        "de": {
            "headTitle": f"Datenschutzerklärung (DSGVO) · {entity}",
            "headDesc": "Informationen zur Verarbeitung personenbezogener Daten gemäß DSGVO und TDDDG.",
            "eyebrow": f"DATENSCHUTZ NACH DSGVO & TDDDG · STAND: {last_updated}",
            "h1": "Datenschutzerklärung",
            "lead": "Informationen zur Verarbeitung personenbezogener Daten beim Besuch dieser Website gemäß der Datenschutz-Grundverordnung (DSGVO) und § 25 TDDDG.",
            "s1Title": "1. Allgemeine Hinweise &amp; Verantwortlicher (Art. 4 Nr. 7 DSGVO)",
            "s1Meta": f'E-Mail: <a href="mailto:{esc(email)}">{esc(email)}</a> · Telefon: <a href="tel:{esc(tel_clean)}">{esc(phone)}</a>',
            "s2Title": "2. Hosting &amp; Server-Logfiles (Art. 6 Abs. 1 lit. f DSGVO)",
            "s2Text": f"Diese Website wird als statische Webanwendung über {esc(hosting_provider)} bereitgestellt. Beim Aufruf der Seiten erfasst der Hosting-Anbieter aus Gründen der technischen Sicherheit und Systemstabilität automatisch Server-Logfiles (IP-Adresse, Datum und Uhrzeit des Abrufs, aufgerufene URL, Browsertyp und Betriebssystem). Rechtsgrundlage ist unser berechtigtes Interesse an einer sicheren und stabilen Bereitstellung (Art. 6 Abs. 1 lit. f DSGVO). Soweit hierbei eine Übermittlung in die USA erfolgt, stützt sich diese auf das EU-U.S. Data Privacy Framework sowie Standardvertragsklauseln.",
            "s3Title": "3. Lokale Ressourcen: Schriftarten &amp; interaktive 3D-Karten",
            "s3p1": "<strong>Lokale Schriftarten:</strong> Alle verwendeten Schriftarten (<em>Cormorant Garamond</em>, <em>Literata</em>, <em>IBM Plex Mono</em>) werden vollständig lokal von unserem eigenen Webspace ausgeliefert. Es findet beim Seitenaufruf keine Verbindung zu externen Servern von Google (<code>fonts.googleapis.com</code> oder <code>fonts.gstatic.com</code>) und keine Weitergabe Ihrer IP-Adresse an Dritte statt.",
            "s3p2": "<strong>Lokale 3D-Vektorkarten (OpenStreetMap / ODbL):</strong> Sämtliche Vektorkarten-Daten, Schriften und JavaScript-Bibliotheken für die interaktive Deutschland- und Stadtansicht (MapLibre GL JS) liegen vollständig lokal auf unserem eigenen Webspace. Beim Laden und Nutzen der Karten werden keine Anfragen an Drittanbieter (wie Google Maps oder externe Tile-Server) ausgelöst und keine IP-Adressen an externe Kartendienste übertragen. Die Kartendaten basieren auf <a href=\"https://www.openstreetmap.org/copyright\" target=\"_blank\" rel=\"noopener noreferrer\">OpenStreetMap-Mitwirkenden (ODbL)</a>.",
            "s4Title": "4. Unverbindliche Voranmeldung (Fahrkarte) &amp; Kontaktaufnahme",
            "s4p1": "Bei Nutzung des Voranmeldeformulars <em>Fahrkarte</em> verarbeiten wir die von Ihnen eingegebenen Daten (Name, Kontaktangabe, Wunschstadt, Personenanzahl, bevorzugte Gruppensprache sowie optionale Anmerkung) ausschließlich zur Bearbeitung Ihrer unverbindlichen Anfrage und zur Kontaktaufnahme (Art. 6 Abs. 1 lit. b bzw. Art. 6 Abs. 1 lit. a DSGVO).",
            "s4p2": "<strong>Hinweis zum technischen Versand über Telegram:</strong> Beim Absenden des Formulars wird der Anfragetext zur unmittelbaren Benachrichtigung an einen Telegram-Bot übermittelt (Messenger-Infrastruktur außerhalb des EWR). Wenn Sie diese Übermittlung nicht wünschen, senden Sie das Formular bitte nicht ab und kontaktieren Sie uns stattdessen direkt per E-Mail oder Telefon (siehe Abschnitt 1).",
            "s4p3": "Ihre Angaben werden gelöscht, sobald sie für die Beantwortung Ihrer Anfrage und die weitere Abstimmung nicht mehr erforderlich sind und keine gesetzlichen Aufbewahrungspflichten bestehen.",
            "s5Title": "5. Cookies, Browser-Speicher (§ 25 TDDDG) &amp; Webanalyse",
            "s5p1": "Diese Website verwendet <strong>keine Cookies</strong> und speichert keinerlei Tracking- oder Sitzungsdaten in <code>localStorage</code> oder <code>sessionStorage</code>. Es erfolgt kein geräteübergreifendes Tracking und kein Auslesen von Endgeräteinformationen zu Marketingzwecken; ein Cookie-Einwilligungsbanner ist nach § 25 Abs. 2 TDDDG nicht erforderlich.",
            "s6Title": "6. Ihre Rechte als betroffene Person (Art. 15–21 &amp; Art. 77 DSGVO)",
            "s6Text": "Sie haben jederzeit das Recht auf Auskunft über Ihre verarbeiteten personenbezogenen Daten (Art. 15 DSGVO), Berichtigung (Art. 16 DSGVO), Löschung (Art. 17 DSGVO), Einschränkung der Verarbeitung (Art. 18 DSGVO), Datenübertragbarkeit (Art. 20 DSGVO) sowie Widerspruch gegen Verarbeitungen auf Grundlage berechtigter Interessen (Art. 21 DSGVO). Eine erteilte Einwilligung können Sie jederzeit mit Wirkung für die Zukunft widerrufen. Darüber hinaus besteht ein Beschwerderecht bei einer zuständigen Datenschutz-Aufsichtsbehörde (Art. 77 DSGVO).",
            "s7Title": "7. Stand dieser Datenschutzerklärung",
            "s7Text": f"Diese Datenschutzerklärung entspricht dem aktuellen technischen Stand dieser Website (Stand: {esc(last_updated)}) und wird bei wesentlichen Änderungen unserer Datenverarbeitungsprozesse aktualisiert.",
        },
        "en": {
            "headTitle": f"Privacy Policy (GDPR) · {entity}",
            "headDesc": "Information on personal data processing under the GDPR and German TDDDG.",
            "eyebrow": f"PRIVACY POLICY UNDER GDPR & TDDDG · UPDATED: {last_updated}",
            "h1": "Privacy Policy (Datenschutzerklärung)",
            "lead": "Information on how personal data is processed on this website in accordance with the General Data Protection Regulation (GDPR) and § 25 TDDDG.",
            "s1Title": "1. General Information &amp; Data Controller (Art. 4(7) GDPR)",
            "s1Meta": f'Email: <a href="mailto:{esc(email)}">{esc(email)}</a> · Phone: <a href="tel:{esc(tel_clean)}">{esc(phone)}</a>',
            "s2Title": "2. Hosting &amp; Server Log Files (Art. 6(1)(f) GDPR)",
            "s2Text": f"This website is served as a static web application via {esc(hosting_provider)}. When you access pages, the hosting provider automatically records technical server log files (IP address, date and time of access, requested URL, browser type, and operating system) to ensure security and operational stability under Art. 6(1)(f) GDPR. Where US servers are involved, transfers rely on the EU-U.S. Data Privacy Framework and Standard Contractual Clauses.",
            "s3Title": "3. Locally Hosted Assets: Fonts &amp; Interactive 3D Maps",
            "s3p1": "<strong>Local Fonts:</strong> All typefaces (<em>Cormorant Garamond</em>, <em>Literata</em>, <em>IBM Plex Mono</em>) are hosted locally on our own web space. Loading any page triggers zero connections to Google servers (<code>fonts.googleapis.com</code> or <code>fonts.gstatic.com</code>) and transfers no IP address to third parties.",
            "s3p2": "<strong>Local 3D Vector Maps (OpenStreetMap / ODbL):</strong> All vector map tiles, map font glyphs, and MapLibre GL JS scripts for our Germany atlas and city maps are hosted completely locally on our own web space. Viewing or interacting with the maps triggers zero external requests (such as Google Maps or remote tile servers) and transfers no IP addresses to external map providers. Map data is based on <a href=\"https://www.openstreetmap.org/copyright\" target=\"_blank\" rel=\"noopener noreferrer\">OpenStreetMap contributors (ODbL)</a>.",
            "s4Title": "4. Non-Binding Pre-Registration (Fahrkarte) &amp; Contact",
            "s4p1": "When you submit the <em>Fahrkarte</em> form, we process the information you provide (name, contact details, preferred city, number of seats, preferred group language, and optional comment) exclusively to process your non-binding inquiry and contact you (Art. 6(1)(b) and Art. 6(1)(a) GDPR).",
            "s4p2": "<strong>Notice regarding Telegram delivery:</strong> Upon submission, your request text is transmitted to a Telegram bot to notify the organizer (messenger infrastructure located outside the EEA). If you prefer not to use Telegram transmission, please do not submit the form and instead contact us directly by email or phone (see Section 1).",
            "s4p3": "Your inquiry data is erased as soon as it is no longer needed for handling your request and no statutory retention obligations apply.",
            "s5Title": "5. Cookies, Browser Storage (§ 25 TDDDG) &amp; Analytics",
            "s5p1": "This website sets <strong>no cookies</strong> and stores no tracking or session data in <code>localStorage</code> or <code>sessionStorage</code>. No cross-device tracking or marketing storage takes place; therefore, no cookie consent banner is required under § 25(2) TDDDG.",
            "s6Title": "6. Your Rights as a Data Subject (Art. 15–21 &amp; Art. 77 GDPR)",
            "s6Text": "You have the right at any time to access your processed personal data (Art. 15 GDPR), request rectification (Art. 16 GDPR), erasure (Art. 17 GDPR), restriction of processing (Art. 18 GDPR), data portability (Art. 20 GDPR), and object to processing based on legitimate interests (Art. 21 GDPR). You may withdraw given consent at any time with future effect and lodge a complaint with a competent data protection supervisory authority (Art. 77 GDPR).",
            "s7Title": "7. Version of This Privacy Policy",
            "s7Text": f"This Privacy Policy reflects the current technical operation of this website (as of {esc(last_updated)}) and will be updated whenever our data processing setup changes.",
        },
        "ru": {
            "headTitle": f"Политика конфиденциальности (GDPR) · {entity}",
            "headDesc": "Информация об обработке персональных данных согласно регламенту ЕС (GDPR) и закону Германии TDDDG.",
            "eyebrow": f"КОНФИДЕНЦИАЛЬНОСТЬ (GDPR & TDDDG) · РЕДАКЦИЯ ОТ: {last_updated}",
            "h1": "Политика конфиденциальности (Datenschutzerklärung)",
            "lead": "Сведения об обработке персональных данных при использовании этого сайта в соответствии с Общим регламентом по защите данных (GDPR) и § 25 TDDDG.",
            "s1Title": "1. Общие положения и ответственное лицо (ст. 4 п. 7 GDPR)",
            "s1Meta": f'Email: <a href="mailto:{esc(email)}">{esc(email)}</a> · Телефон: <a href="tel:{esc(tel_clean)}">{esc(phone)}</a>',
            "s2Title": "2. Хостинг и журналы сервера (ст. 6 абз. 1 лит. f GDPR)",
            "s2Text": f"Этот сайт размещён как статическое веб-приложение на базе {esc(hosting_provider)}. При обращении к страницам провайдер хостинга в целях технической безопасности и стабильности автоматически регистрирует серверные логи (IP-адрес, дата и время запроса, запрошенный URL, тип браузера и ОС). Правовое основание — законный интерес в безопасном функционировании сайта (ст. 6 абз. 1 лит. f GDPR). Если задействуются серверы в США, передача опирается на EU-U.S. Data Privacy Framework и стандартные договорные положения ЕС.",
            "s3Title": "3. Локальные ресурсы: шрифты и интерактивные 3D-карты",
            "s3p1": "<strong>Локальные шрифты:</strong> все используемые шрифты (<em>Cormorant Garamond</em>, <em>Literata</em>, <em>IBM Plex Mono</em>) загружаются исключительно с нашего собственного сервера. При открытии страниц не устанавливаются соединения с серверами Google (<code>fonts.googleapis.com</code> или <code>fonts.gstatic.com</code>) и ваш IP-адрес не передаётся третьим лицам.",
            "s3p2": "<strong>Локальные 3D-векторные карты (OpenStreetMap / ODbL):</strong> все векторные тайлы карты Германии и городов, шрифтовые глифы и библиотека MapLibre GL JS размещены полностью локально на нашем сервере. При открытии и просмотре карт не выполняется ни одного запроса к сторонним картографическим серверам (Google Maps, OpenFreeMap и т. д.), и ваш IP-адрес никуда не передаётся. Картографические данные основаны на материалах <a href=\"https://www.openstreetmap.org/copyright\" target=\"_blank\" rel=\"noopener noreferrer\">участников OpenStreetMap (лицензия ODbL)</a>.",
            "s4Title": "4. Предварительная заявка (Fahrkarte) и обратная связь",
            "s4p1": "При заполнении и отправке формы <em>Fahrkarte</em> мы обрабатываем указанные вами сведения (имя, контакт, выбранный город, количество мест, язык группы и комментарий) исключительно для рассмотрения вашей необязывающей заявки и обратной связи (ст. 6 абз. 1 лит. b и лит. a GDPR).",
            "s4p2": "<strong>Уведомление о передаче через Telegram:</strong> после нажатия кнопки отправки текст заявки пересылается в Telegram-бот для оповещения организатора (инфраструктура мессенджера расположена за пределами ЕЭЗ). Если вы не хотите использовать передачу в Telegram, пожалуйста, не отправляйте форму и свяжитесь с нами напрямую по электронной почте или телефону (см. раздел 1).",
            "s4p3": "Ваши данные удаляются сразу после того, как необходимость в них для обработки запроса и согласования деталей отпадает и отсутствуют установленные законом сроки хранения.",
            "s5Title": "5. Файлы cookie, хранилище браузера (§ 25 TDDDG) и веб-аналитика",
            "s5p1": "Сайт <strong>не использует cookie</strong> и не сохраняет данные отслеживания или сессии в <code>localStorage</code> либо <code>sessionStorage</code>. Устройства пользователей не считываются в маркетинговых целях, поэтому баннер согласия на cookie согласно § 25 абз. 2 TDDDG не требуется.",
            "s6Title": "6. Ваши права как субъекта данных (ст. 15–21 и ст. 77 GDPR)",
            "s6Text": "Вы вправе в любое время запросить доступ к вашим персональным данным (ст. 15 GDPR), их исправление (ст. 16 GDPR), удаление (ст. 17 GDPR), ограничение обработки (ст. 18 GDPR), переносимость (ст. 20 GDPR), а также возразить против обработки на основании законного интереса (ст. 21 GDPR). Согласие можно отозвать в любой момент на будущее; также вы вправе подать жалобу в компетентный надзорный орган по защите данных (ст. 77 GDPR).",
            "s7Title": "7. Актуальность настоящей политики",
            "s7Text": f"Настоящая Политика конфиденциальности отражает фактическую техническую работу сайта (по состоянию на {esc(last_updated)}) и обновляется при изменении процессов обработки данных.",
        },
        "ua": {
            "headTitle": f"Політика конфіденційності (GDPR) · {entity}",
            "headDesc": "Інформація про обробку персональних даних згідно з регламентом ЄС (GDPR) та німецьким законом TDDDG.",
            "eyebrow": f"КОНФІДЕНЦІЙНІСТЬ (GDPR & TDDDG) · РЕДАКЦІЯ ВІД: {last_updated}",
            "h1": "Політика конфіденційності (Datenschutzerklärung)",
            "lead": "Відомості про обробку персональних даних під час користування цим сайтом відповідно до Загального регламенту про захист даних (GDPR) та § 25 TDDDG.",
            "s1Title": "1. Загальні положення та відповідальна особа (ст. 4 п. 7 GDPR)",
            "s1Meta": f'Email: <a href="mailto:{esc(email)}">{esc(email)}</a> · Телефон: <a href="tel:{esc(tel_clean)}">{esc(phone)}</a>',
            "s2Title": "2. Хостинг і журнали сервера (ст. 6 ч. 1 літ. f GDPR)",
            "s2Text": f"Цей сайт розміщено як статичний вебзастосунок на базі {esc(hosting_provider)}. Під час відкриття сторінок провайдер хостингу з міркувань технічної безпеки та стабільності автоматично реєструє серверні логи (IP-адресу, дату й час запиту, URL, тип браузера та ОС). Правова підстава — законний інтерес у безпечному функціонуванні сайту (ст. 6 ч. 1 літ. f GDPR). Якщо задіяні сервери у США, передача спирається на EU-U.S. Data Privacy Framework і стандартні договірні положення ЄС.",
            "s3Title": "3. Локальні ресурси: шрифти та інтерактивні 3D-карти",
            "s3p1": "<strong>Локальні шрифти:</strong> усі використовувані шрифти (<em>Cormorant Garamond</em>, <em>Literata</em>, <em>IBM Plex Mono</em>) завантажуються виключно з нашого власного сервера. Під час відкриття сторінок не відбувається жодних підключень до серверів Google (<code>fonts.googleapis.com</code> або <code>fonts.gstatic.com</code>) і ваша IP-адреса не передається третім особам.",
            "s3p2": "<strong>Локальні 3D-векторні карти (OpenStreetMap / ODbL):</strong> усі векторні тайли карти Німеччини й міст, шрифтові гліфи та бібліотека MapLibre GL JS розміщені повністю локально на нашому сервері. Під час відкриття та перегляду карт не здійснюється жодного запиту до сторонніх картографічних серверів (Google Maps, OpenFreeMap тощо), і ваша IP-адреса нікуди не передається. Картографічні дані базуються на матеріалах <a href=\"https://www.openstreetmap.org/copyright\" target=\"_blank\" rel=\"noopener noreferrer\">учасників OpenStreetMap (ліцензія ODbL)</a>.",
            "s4Title": "4. Попередня заявка (Fahrkarte) та зворотний зв’язок",
            "s4p1": "Під час заповнення та надсилання форми <em>Fahrkarte</em> ми обробляємо зазначені вами відомості (ім’я, контакт, обране місто, кількість місць, мова групи та коментар) виключно для опрацювання вашого попереднього запиту без зобов’язань та зворотного зв’язку (ст. 6 ч. 1 літ. b і літ. a GDPR).",
            "s4p2": "<strong>Повідомлення щодо передачі через Telegram:</strong> після натискання кнопки надсилання текст заявки пересилається до Telegram-бота для сповіщення організатора (інфраструктура месенджера розташована за межами ЄЕЗ). Якщо ви не бажаєте використовувати передачу через Telegram, не надсилайте форму, а зверніться до нас безпосередньо електронною поштою або телефоном (див. розділ 1).",
            "s4p3": "Ваші дані видаляються одразу після того, як потреба в них для опрацювання запиту й узгодження деталей відпадає та відсутні законодавчі строки зберігання.",
            "s5Title": "5. Файли cookie, сховище браузера (§ 25 TDDDG) та вебаналітика",
            "s5p1": "Сайт <strong>не використовує cookie</strong> і не зберігає дані відстеження чи сесії в <code>localStorage</code> або <code>sessionStorage</code>. Пристрої користувачів не зчитуються з маркетинговою метою, тому банер згоди на cookie за § 25 ч. 2 TDDDG не потрібен.",
            "s6Title": "6. Ваші права як суб’єкта даних (ст. 15–21 та ст. 77 GDPR)",
            "s6Text": "Ви маєте право в будь-який час запросити доступ до своїх персональних даних (ст. 15 GDPR), їх виправлення (ст. 16 GDPR), видалення (ст. 17 GDPR), обмеження обробки (ст. 18 GDPR), перенесення даних (ст. 20 GDPR), а також заперечити проти обробки на підставі законного інтересу (ст. 21 GDPR). Надану згоду можна відкликати у будь-який момент на майбутнє, а також подати скаргу до компетентного органу нагляду за захистом даних (ст. 77 GDPR).",
            "s7Title": "7. Актуальність цієї політики",
            "s7Text": f"Ця Політика конфіденційності відображає фактичну технічну роботу сайту (станом на {esc(last_updated)}) та оновлюється у разі зміни процесів обробки даних.",
        },
    }[lang]

    head = render_head(
        data=data,
        lang=lang,
        url_lang=url_lang,
        root_prefix=root_prefix,
        title=copy["headTitle"],
        description=copy["headDesc"],
        canonical_url=canonical,
        page_subpath="datenschutz/",
        og_image="",
        json_ld_objects=[],
        include_maplibre=False,
        noindex=True,
    )

    body = f"""
<body data-page="legal" data-lang="{esc(lang)}" data-url-lang="{esc(url_lang)}" data-root="{esc(root_prefix)}">
{render_legal_header(data, lang, url_lang, root_prefix, "datenschutz", is_root_legal=is_root_legal)}
  <main class="legal-page">
    <div class="container">
      <div class="legal-card">
        <p class="eyebrow">{esc(copy['eyebrow'])}</p>
        <h1 class="section-title">{esc(copy['h1'])}</h1>
        <p class="section-lead">{esc(copy['lead'])}</p>
{lang_note_html}
        <section class="legal-section">
          <h2>{copy['s1Title']}</h2>
          <p><strong>{esc(entity)}</strong><br/>
          {esc(street)}, {esc(postal_city)}, {esc(country_display)}<br/>
          {copy['s1Meta']}</p>
        </section>

        <section class="legal-section">
          <h2>{copy['s2Title']}</h2>
          <p>{copy['s2Text']}</p>
        </section>

        <section class="legal-section">
          <h2>{copy['s3Title']}</h2>
          <p>{copy['s3p1']}</p>
          <p>{copy['s3p2']}</p>
        </section>

        <section class="legal-section">
          <h2>{copy['s4Title']}</h2>
          <p>{copy['s4p1']}</p>
          <p>{copy['s4p2']}</p>
          <p>{copy['s4p3']}</p>
        </section>

        <section class="legal-section">
          <h2>{copy['s5Title']}</h2>
          <p>{copy['s5p1']}</p>
          <p>{esc(analytics_disclosure)}</p>
        </section>

        <section class="legal-section">
          <h2>{copy['s6Title']}</h2>
          <p>{copy['s6Text']}</p>
        </section>

        <section class="legal-section">
          <h2>{copy['s7Title']}</h2>
          <p>{copy['s7Text']}</p>
        </section>
      </div>
    </div>
  </main>
{render_footer_and_chrome(data, lang, url_lang, root_prefix, sticky_city=None, include_maplibre=False, is_root_legal=is_root_legal)}"""
    return head + body


def write_sitemap(data: dict[str, Any]) -> None:
    base = data["siteConfig"]["baseUrl"].rstrip("/")
    today = date.today().isoformat()
    entries = []

    def add_url(loc_url: str, page_subpath: str, priority: str) -> None:
        alts = "\n".join(
            f'    <xhtml:link rel="alternate" hreflang="{u}" href="{base}/{u}/{page_subpath}"/>'
            for _, u, _ in LANGS
        )
        entries.append(
            f"""  <url>
    <loc>{loc_url}</loc>
    <lastmod>{today}</lastmod>
    <priority>{priority}</priority>
{alts}
  </url>"""
        )

    add_url(f"{base}/", "", "1.0")
    for _, u_lang, _ in LANGS:
        add_url(f"{base}/{u_lang}/", "", "0.95")
        for c in data["cities"]:
            prio = "0.9" if not c.get("isLabStub") else "0.7"
            add_url(f"{base}/{u_lang}/{c['id']}/", f"{c['id']}/", prio)

    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
        'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
        + "\n".join(entries)
        + "\n</urlset>\n"
    )
    (ROOT / "sitemap.xml").write_text(xml, encoding="utf-8")


def write_robots(data: dict[str, Any]) -> None:
    base = data["siteConfig"]["baseUrl"].rstrip("/")
    txt = f"""User-agent: *
Allow: /

User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

Sitemap: {base}/sitemap.xml
"""
    (ROOT / "robots.txt").write_text(txt, encoding="utf-8")


def write_llms_txt(data: dict[str, Any]) -> None:
    base = data["siteConfig"]["baseUrl"].rstrip("/")
    lines = [
        "# Sergii Grygoryshyn — Philosophical & Cultural Expeditions in Germany & Vienna (2027)",
        "",
        "> Four curatorial series across Germany and Vienna led by PhD philosopher Sergii Grygoryshyn: multi-day expeditions on Artists & Photographers, Writers & Philosophers, and Architects & Sculptors, plus 1-day Family & Kids storytelling walks (10:30–16:30). Available in English, German, Russian, and Ukrainian.",
        "",
        f"- Author & Scholar: Sergii Grygoryshyn, PhD ({data['meta']['publicationsUrl']})",
        "- Format: 3–5 days for adult expeditions (group of 6–12 guests) and 1-day family walks 10:30–16:30 with games and field notebooks; pre-registration without upfront payment",
        "- Telegram Organizer: @Grygoryshyn",
        "",
        "## Curatorial Lines (Series)",
    ]
    for t in data["tracks"]:
        lines.append(f"- **{t['nameEn']}** ({t['nameDe']} / {t['nameRu']}): {t['manifestoEn']}")

    lines.append("")
    lines.append("## 2027 Expedition Cities & Direct Pages")
    for c in data["cities"]:
        trk = get_track(data, c["trackId"])
        lines.append(f"### {fmt_issue(c['issueNo'])} {c['nameEn']} ({c['nameRu']} / {c['nameDe']}) — {c['datesEn']}")
        lines.append(f"- Track: {trk['nameEn']}")
        lines.append(f"- Theme: {c['titleEn']} / {c['titleRu']}")
        lines.append(f"- Summary: {c['subtitleEn']}")
        lines.append(f"- URLs: [EN]({base}/en/{c['id']}/) · [DE]({base}/de/{c['id']}/) · [RU]({base}/ru/{c['id']}/) · [UK]({base}/uk/{c['id']}/)")
        lms = (c.get("cityMap") or {}).get("landmarks") or []
        if lms:
            lines.append("- Key Landmarks & Museums: " + "; ".join(f"{lm['nameEn']}" for lm in lms))
        lines.append("")

    (ROOT / "llms.txt").write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    data = json.loads(CONTENT_PATH.read_text(encoding="utf-8"))

    # 1. Sync data.js mirror from content.json (strip client token if hidden or serverless endpoint active)
    js_data = copy.deepcopy(data)
    cfg = js_data.get("siteConfig") or {}
    if cfg.get("hideClientBotToken") or cfg.get("formEndpoint"):
        bot_cfg = (js_data.get("meta") or {}).get("telegramBot")
        if isinstance(bot_cfg, dict) and "token" in bot_cfg:
            bot_cfg["token"] = ""

    data_js_banner = (
        "/**\n"
        " * AUTO-GENERATED FROM content.json BY build.py — DO NOT EDIT DIRECTLY.\n"
        " * Edit content.json and run `python build.py` (or double-click rebuild.bat).\n"
        " */\n"
        "window.EXPEDITIONS_DATA = "
    )
    (ROOT / "data.js").write_text(
        data_js_banner + json.dumps(js_data, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    # 2. Generate root index.html (EN default)
    (ROOT / "index.html").write_text(
        build_home_page(data, "en", "en", "", is_root_alias=True),
        encoding="utf-8",
    )

    generated = 1

    # 3. Generate localized Homes + 24 individual City Pages + 8 localized legal pages
    for lang, url_lang, _ in LANGS:
        lang_dir = ROOT / url_lang
        lang_dir.mkdir(parents=True, exist_ok=True)
        (lang_dir / "index.html").write_text(
            build_home_page(data, lang, url_lang, "../", is_root_alias=False),
            encoding="utf-8",
        )
        generated += 1

        for city in data["cities"]:
            c_dir = lang_dir / city["id"]
            c_dir.mkdir(parents=True, exist_ok=True)
            (c_dir / "index.html").write_text(
                build_city_page(data, city, lang, url_lang, "../../"),
                encoding="utf-8",
            )
            generated += 1

        imp_dir = lang_dir / "impressum"
        imp_dir.mkdir(parents=True, exist_ok=True)
        (imp_dir / "index.html").write_text(
            build_impressum_page(data, lang=lang, url_lang=url_lang, root_prefix="../../", is_root_legal=False),
            encoding="utf-8",
        )
        generated += 1

        ds_dir = lang_dir / "datenschutz"
        ds_dir.mkdir(parents=True, exist_ok=True)
        (ds_dir / "index.html").write_text(
            build_datenschutz_page(data, lang=lang, url_lang=url_lang, root_prefix="../../", is_root_legal=False),
            encoding="utf-8",
        )
        generated += 1

    # 4. Generate root canonical German legal pages (/impressum/ & /datenschutz/)
    (ROOT / "impressum").mkdir(parents=True, exist_ok=True)
    (ROOT / "impressum" / "index.html").write_text(
        build_impressum_page(data, lang="de", url_lang="de", root_prefix="../", is_root_legal=True),
        encoding="utf-8",
    )
    generated += 1

    (ROOT / "datenschutz").mkdir(parents=True, exist_ok=True)
    (ROOT / "datenschutz" / "index.html").write_text(
        build_datenschutz_page(data, lang="de", url_lang="de", root_prefix="../", is_root_legal=True),
        encoding="utf-8",
    )
    generated += 1

    # 5. Generate SEO & AI discovery root files
    write_sitemap(data)
    write_robots(data)
    write_llms_txt(data)

    print(f"Built {generated} static HTML pages + data.js + sitemap.xml + robots.txt + llms.txt successfully!")


if __name__ == "__main__":
    main()
