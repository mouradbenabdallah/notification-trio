#!/usr/bin/env python3
"""Writes the animated SVGs of the README into docs/. Same geometry as src/draw.js."""
import math
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / 'docs'
FONT = "system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif"
GREEN, RED, WHITE = '#59d973', '#ff5a4d', '#fff'


def arc(cx, cy, r, a, b):
    p = lambda d: f'{cx + r * math.cos(math.radians(d)):.2f} {cy + r * math.sin(math.radians(d)):.2f}'
    return f'M{p(a)}A{r} {r} 0 {int(b - a > 180)} 1 {p(b)}'


def icon(s, kind):
    """One icon of size s with its animation, origin at the top left."""
    c, w = s / 2, s * 0.1
    r = c - w / 2 - s * 0.03
    y = c + s * 0.13
    stroke = lambda d, color=WHITE, extra='': (
        f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w:.2f}" stroke-linecap="round" {extra}/>')
    split = kind in ('charging', 'low')
    ring = arc(c, c, r, 150, 240) + arc(c, c, r, 300, 390) if split else arc(c, c, r, 150, 390)
    out = [stroke(ring, extra='stroke-opacity=".3"')]
    if kind == 'charging':
        fill = arc(c, c, r, 150, 240) + arc(c, c, r, 300, 345)
        out.append(stroke(fill, GREEN))
        # One continuous arc, masked at the gap: dashes restart on each subpath.
        mask = f'gap{s}'
        out.append(f'<mask id="{mask}" maskUnits="userSpaceOnUse" x="0" y="0" width="{s}" height="{s}">{stroke(fill)}</mask>')
        flow = stroke(arc(c, c, r, 150, 345), '#d6ffe0', 'class="flow" pathLength="100" stroke-dasharray="22 200"')
        out.append(f'<g mask="url(#{mask})">{flow}</g>')
        end = (c + r * math.cos(math.radians(345)), c + r * math.sin(math.radians(345)))
        out.append(f'<circle class="beat" cx="{end[0]:.2f}" cy="{end[1]:.2f}" r="{w:.2f}" fill="#d6ffe0"/>')
        pts = [(.56, 0), (.40, .17), (.49, .17), (.44, .31), (.61, .12), (.51, .12)]
        out.append('<path class="bolt" fill="%s" d="M%sz"/>' % (GREEN, 'L'.join(f'{a*s:.1f} {b*s:.1f}' for a, b in pts)))
    elif kind == 'low':
        out.append(stroke(arc(c, c, r, 150, 176), RED, 'class="pulse"'))
        out.append(stroke(f'M{c} {s*.05}V{s*.12}', RED, 'class="pulse"'))
        out.append(f'<rect class="pulse" x="{c-w/2:.2f}" y="{s*.21:.2f}" width="{w:.2f}" height="{w:.2f}" fill="{RED}"/>')
    else:
        out.append(stroke(arc(c, c, r, 150, 330)))
    # volume
    if kind == 'muted':
        my, d = c + r - s * 0.06, s * 0.08
        out.append(stroke(f'M{c-d} {my-d}L{c+d} {my+d}M{c-d} {my+d}L{c+d} {my-d}', extra='class="pulse"'))
    else:
        out.append(stroke(arc(c, c, r, 65, 115), extra='stroke-opacity=".3"'))
        vol = 'class="vol" pathLength="100" stroke-dasharray="100 100"' if kind == 'volume' else ''
        # drawn from the left end, like the extension
        vp = (f'M{c + r*math.cos(math.radians(115)):.2f} {c + r*math.sin(math.radians(115)):.2f}'
              f'A{r} {r} 0 0 0 {c + r*math.cos(math.radians(65)):.2f} {c + r*math.sin(math.radians(65)):.2f}')
        out.append(stroke(vp, extra=vol))
    # Wi-Fi
    wifi = [f'<circle cx="{c}" cy="{y:.2f}" r="{s*.075:.2f}" fill="#fff"/>']
    for i, rad in enumerate((0.19, 0.34)):
        cls = f'class="sweep s{i}"' if kind == 'connecting' else ''
        wifi.append(f'<path d="{arc(c, round(y, 2), s*rad, 225, 315)}" fill="none" stroke="#fff" '
                    f'stroke-width="{s*.085:.2f}" stroke-linecap="round" {cls}/>')
    wifi = ''.join(wifi)
    if kind == 'volume':
        out.append(f'<g class="out">{wifi}</g><text class="in" x="{c}" y="{c+s*.15:.1f}" font-size="{s*.4:.0f}" '
                   'font-weight="700" text-anchor="middle" fill="#fff">80</text>')
    elif kind == 'off':
        out.append(f'<g opacity=".3">{wifi}</g>')
        out.append(stroke(f'M{c-s*.22} {y-s*.36}L{c+s*.22} {y+s*.05}'))
    else:
        out.append(wifi)
    return ''.join(out)


CSS = '''
.flow{animation:flow 1.8s linear infinite}@keyframes flow{0%{stroke-dashoffset:22}86%,100%{stroke-dashoffset:-100}}
.beat{animation:beat 1.8s ease-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes beat{0%,85%{opacity:0;transform:scale(1.5)}92%{opacity:.85;transform:scale(1)}100%{opacity:0;transform:scale(1.6)}}
.bolt{animation:bolt 1.8s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes bolt{0%,40%,70%,100%{transform:scale(1)}55%{transform:scale(1.2)}}
.sweep{animation:sweep 1.2s steps(1) infinite}.s1{animation-name:sweep2}
@keyframes sweep{0%{opacity:.3}33%,100%{opacity:1}}@keyframes sweep2{0%{opacity:.3}66%,100%{opacity:1}}
.vol{animation:vol 4s cubic-bezier(.2,.7,.3,1) infinite}@keyframes vol{0%,15%{stroke-dashoffset:50}28%,80%{stroke-dashoffset:15}95%,100%{stroke-dashoffset:50}}
.out{animation:out 4s ease infinite}@keyframes out{0%,14%,62%,100%{opacity:1}20%,55%{opacity:0}}
.in{animation:in 4s ease infinite}@keyframes in{0%,14%,62%,100%{opacity:0}20%,55%{opacity:1}}
.pulse{animation:pulse 1.6s ease-in-out infinite}@keyframes pulse{50%{opacity:.35}}
.a{animation:drift 14s ease-in-out infinite alternate}.b{animation:drift 18s ease-in-out -6s infinite alternate-reverse}
.c{animation:drift 22s ease-in-out -3s infinite alternate}@keyframes drift{from{transform:translate(-60px,-20px)}to{transform:translate(70px,30px)}}
.three{animation:three 7s ease infinite}@keyframes three{0%,35%,95%,100%{opacity:1;transform:translateX(0)}45%,85%{opacity:0;transform:translateX(30px)}}
.one{animation:one 7s ease infinite}@keyframes one{0%,38%,90%,100%{opacity:0}50%,82%{opacity:1}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}.in,.beat,.three{opacity:0}}
'''


def svg(name, w, h, title, body):
    (DOCS / name).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" '
        f'font-family="{FONT}">\n<title>{title}</title>\n<style>{CSS}</style>\n{body}\n</svg>\n')


def banner():
    glow = ''.join(f'<radialGradient id="{i}"><stop offset="0" stop-color="{col}" stop-opacity=".55"/>'
                   f'<stop offset="1" stop-color="{col}" stop-opacity="0"/></radialGradient>'
                   for i, col in (('g', '#2da44e'), ('u', '#338ced'), ('v', '#9b5de5')))
    pill = lambda x, width, color, text: (
        f'<rect x="{x}" y="272" width="{width}" height="36" rx="18" fill="{color}" fill-opacity=".22" stroke="{color}"/>'
        f'<text x="{x + width/2}" y="296" font-size="16" font-weight="600" text-anchor="middle" fill="#fff">{text}</text>')
    # GNOME's three separate icons, drawn simply
    three = ('<g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round">'
             f'<path d="{arc(0, 7, 14, 225, 315)}{arc(0, 7, 7, 225, 315)}"/><circle cx="0" cy="7" r="1"/>'
             '<path d="M36 -4h5l7-6v20l-7-6h-5z" fill="#fff"/><path d="M54-5q5 5 0 10"/>'
             '<rect x="80" y="-7" width="26" height="14" rx="3"/><path d="M110-3v6"/><path d="M85 0h12" stroke-width="7"/></g>')
    body = f'''<defs><clipPath id="card"><rect width="1200" height="380" rx="22"/></clipPath>{glow}
<linearGradient id="t" x1="0" x2="1"><stop offset="0" stop-color="#6ee787"/><stop offset="1" stop-color="#58a6ff"/></linearGradient></defs>
<g clip-path="url(#card)"><rect width="1200" height="380" fill="#111319"/>
<circle class="a" cx="180" cy="40" r="330" fill="url(#g)"/><circle class="b" cx="1000" cy="90" r="360" fill="url(#u)"/><circle class="c" cx="600" cy="420" r="340" fill="url(#v)"/>
<text x="56" y="128" font-size="72" font-weight="800" fill="#fff">Status Trio</text>
<text x="56" y="194" font-size="31" font-weight="700" fill="url(#t)">Wi-Fi. Battery. Volume. One icon.</text>
<text x="56" y="232" font-size="19" fill="#c9d1d9">An animated top-bar extension for GNOME, free and open source.</text>
{pill(56, 168, '#4a86cf', 'GNOME 46 · 49–51')}{pill(236, 76, '#f1c40f', 'GJS')}{pill(324, 76, '#2da44e', 'MIT')}
<rect x="690" y="34" width="454" height="56" rx="14" fill="#000" fill-opacity=".65" stroke="#30363d"/>
<text x="714" y="68" font-size="17" font-weight="600" fill="#fff">12:00</text>
<g class="three" transform="translate(0 0)"><g transform="translate(990 62)">{three}</g></g>
<g class="one" transform="translate(1090 46)">{icon(32, 'charging')}</g>
<g transform="translate(807 118)">{icon(220, 'charging')}</g></g>'''
    svg('banner.svg', 1200, 380, 'Status Trio: Wi-Fi, battery and volume in one animated GNOME top-bar icon.', body)


def states():
    names = [('charging', 'Charging'), ('connecting', 'Connecting'), ('volume', 'Volume change'),
             ('low', 'Low battery'), ('muted', 'Muted'), ('off', 'Wi-Fi off')]
    body = '<rect width="900" height="190" rx="16" fill="#16181d"/>'
    for i, (kind, label) in enumerate(names):
        body += (f'<g transform="translate({30 + i*145} 26)">{icon(110, kind)}'
                 f'<text x="55" y="142" font-size="15" text-anchor="middle" fill="#c9d1d9">{label}</text></g>')
    svg('states.svg', 900, 190, 'The icon while charging, connecting, changing volume, low, muted and with Wi-Fi off.', body)


def line():
    colors = ['#2da44e', '#338ced', '#9b5de5', '#ec5f7b', '#f1c40f', '#2da44e']
    stops = ''.join(f'<stop offset="{i/5}" stop-color="{c}"/>' for i, c in enumerate(colors))
    (DOCS / 'line.svg').write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 4" width="900" height="4" preserveAspectRatio="none" role="presentation">
<style>.m{{animation:go 8s linear infinite}}@keyframes go{{to{{transform:translateX(-900px)}}}}@media(prefers-reduced-motion:reduce){{.m{{animation:none}}}}</style>
<defs><linearGradient id="g" x1="0" x2="1">{stops}</linearGradient><clipPath id="r"><rect width="900" height="4" rx="2"/></clipPath></defs>
<g clip-path="url(#r)"><g class="m"><rect width="900" height="4" fill="url(#g)"/><rect x="900" width="900" height="4" fill="url(#g)"/></g></g>
</svg>
''')


banner()
states()
line()
