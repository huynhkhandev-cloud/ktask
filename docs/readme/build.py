"""Generate the animated SVGs used by the root README.

GitHub renders README images without scripts, so every effect is CSS inside the
SVG. Run from the repository root after `npm install`:

    python3 docs/readme/build.py
"""

import base64
import json
import re
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent
SHOTS = ROOT / "app/src/features/landing/assets"
LUCIDE = ROOT / "node_modules/lucide-react/dist/esm/icons"

W = 1200
TIGHT = 'letter-spacing="-2"'
CTA = "#d63a00"
FONT = "'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

# Values from the Ktask design tokens and glass.css.
THEMES = {
    "light": dict(wall="#e9eef8", blob=0.85, text="#111827", muted="#55637a", glass="#ffffff",
                  tint=0.55, strong=0.78, rim="#ffffff", edge="#0f172a", edge_a=0.08,
                  shadow="#1e2952", shadow_a=0.22, accent="#ff4b0b"),
    "dark": dict(wall="#0b0f1a", blob=0.55, text="#f8fafc", muted="#a0aec0", glass="#1e2536",
                 tint=0.55, strong=0.78, rim="#ffffff", edge="#000000", edge_a=0.45,
                 shadow="#000000", shadow_a=0.5, accent="#ff6a1a"),
}

TILES = {
    "green": ("#34d399", "#059669"), "blue": ("#60a5fa", "#2563eb"), "orange": ("#fb923c", "#d63a00"),
    "teal": ("#2dd4bf", "#0f766e"), "amber": ("#fbbf24", "#b45309"), "ink": ("#64748b", "#1e293b"),
}

EASE = "cubic-bezier(.16,1,.3,1)"


def lucide(name, x, y, size, color="#fff", width=1.9):
    """Draw a lucide icon from the installed package."""
    source = (LUCIDE / f"{name}.mjs").read_text()
    shapes = []
    for tag, attrs in re.findall(r'\[\s*"(\w+)",\s*\{(.*?)\}\s*\]', source, re.S):
        pairs = re.findall(r'(\w+):\s*"([^"]*)"', attrs)
        body = " ".join(f'{key}="{value}"' for key, value in pairs if key != "key")
        shapes.append(f"<{tag} {body}/>")
    if not shapes:
        raise ValueError(f"no shapes found for icon {name}")
    return (f'<g transform="translate({x} {y}) scale({size / 24})" fill="none" stroke="{color}" '
            f'stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round">{"".join(shapes)}</g>')


def text(x, y, content, size, color, weight=400, anchor="start", extra=""):
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{color}" '
            f'text-anchor="{anchor}" {extra}>{escape(content)}</text>')


def glass(x, y, w, h, r, t, strong=False, extra=""):
    """Frosted panel: tint, highlight, hairline edge, bright top rim, night-blue shadow."""
    alpha = t["strong"] if strong else t["tint"]
    return (
        f'<g {extra}><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{t["glass"]}" '
        f'fill-opacity="{alpha}" filter="url(#shadow)"/>'
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="url(#sheen)"/>'
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="none" stroke="{t["edge"]}" '
        f'stroke-opacity="{t["edge_a"]}"/>'
        f'<rect x="{x + 1}" y="{y + 1}" width="{w - 2}" height="{h - 2}" rx="{max(r - 1, 0)}" fill="none" '
        f'stroke="url(#rim)"/></g>'
    )


def tile(x, y, size, hue, icon):
    return (f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="{size * .28}" fill="url(#tile-{hue})"/>'
            f'<rect x="{x + 1}" y="{y + 1}" width="{size - 2}" height="{size - 2}" rx="{size * .28 - 1}" '
            f'fill="none" stroke="#fff" stroke-opacity=".35"/>'
            + lucide(icon, x + size * .24, y + size * .24, size * .52))


def wallpaper(t, height):
    blobs = [("#ff6a1a", 1010, 40, 430, 300, -18, 13), ("#ffb547", 40, height * .62, 380, 260, 24, 17),
             ("#2f7cf6", 920, height * .98, 420, 300, 12, 15), ("#14b8a6", 330, 30, 270, 190, -32, 19)]
    parts = [f'<rect width="{W}" height="{height}" fill="{t["wall"]}"/>']
    for i, (color, cx, cy, rx, ry, turn, secs) in enumerate(blobs):
        parts.append(
            f'<g class="drift" style="animation-duration:{secs}s;animation-direction:'
            f'{"alternate-reverse" if i % 2 else "alternate"}" opacity="{t["blob"]}">'
            f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" transform="rotate({turn} {cx} {cy})" '
            f'fill="url(#blob{i})"/></g>')
    gradients = "".join(
        f'<radialGradient id="blob{i}"><stop offset="0" stop-color="{b[0]}"/>'
        f'<stop offset=".45" stop-color="{b[0]}" stop-opacity=".6"/>'
        f'<stop offset="1" stop-color="{b[0]}" stop-opacity="0"/></radialGradient>'
        for i, b in enumerate(blobs))
    return gradients, "".join(parts)


def document(name, theme, height, label, css, body, defs=""):
    t = THEMES[theme]
    blob_defs, wall = wallpaper(t, height)
    tiles = "".join(
        f'<linearGradient id="tile-{key}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{a}"/>'
        f'<stop offset="1" stop-color="{b}"/></linearGradient>' for key, (a, b) in TILES.items())
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {height}" width="{W}" height="{height}" role="img" aria-label="{escape(label)}">
<title>{escape(label)}</title>
<style>
text {{ font-family: {FONT}; }}
.drift {{ animation: drift 13s ease-in-out infinite alternate; }}
@keyframes drift {{ to {{ transform: translate(70px, -42px); }} }}
{css}
@media (prefers-reduced-motion: reduce) {{ * {{ animation: none !important; }} }}
</style>
<defs>
{blob_defs}{tiles}
<linearGradient id="sheen" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="{.28 if theme == "light" else .1}"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{t["rim"]}" stop-opacity="{.95 if theme == "light" else .28}"/><stop offset=".35" stop-color="{t["rim"]}" stop-opacity=".08"/><stop offset="1" stop-color="{t["rim"]}" stop-opacity="{.4 if theme == "light" else .08}"/></linearGradient>
<linearGradient id="ink" x1="0" y1="0" x2="1" y2="0"><stop offset=".1" stop-color="#ff4b0b"/><stop offset=".45" stop-color="#ff8a1f"/><stop offset="1" stop-color="#2f7cf6"/></linearGradient>
<filter id="shadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="18" stdDeviation="20" flood-color="{t["shadow"]}" flood-opacity="{t["shadow_a"]}"/></filter>
<clipPath id="frame"><rect width="{W}" height="{height}" rx="36"/></clipPath>
{defs}
</defs>
<g clip-path="url(#frame)">{wall}{body}</g>
</svg>
'''
    (OUT / f"{name}-{theme}.svg").write_text(svg)


def hero(theme):
    t = THEMES[theme]
    css = f'''
.condense {{ animation: condense .9s {EASE} both; }}
@keyframes condense {{ from {{ opacity: 0; transform: translateY(40px); filter: blur(14px); }} to {{ opacity: 1; transform: none; filter: blur(0); }} }}
.ring {{ stroke-dasharray: 104; animation: ring 6s {EASE} infinite; }}
@keyframes ring {{ 0% {{ stroke-dashoffset: 104; }} 70%, 100% {{ stroke-dashoffset: 0; }} }}
.spin {{ stroke-dasharray: 26 14; animation: march 1.6s linear infinite; }}
@keyframes march {{ to {{ stroke-dashoffset: -80; }} }}
.bob {{ animation: bob 4.5s ease-in-out infinite alternate; }}
@keyframes bob {{ from {{ transform: translateY(-9px); }} to {{ transform: translateY(9px); }} }}
.burst {{ animation: burst 1s {EASE} both; }}
@keyframes burst {{ from {{ opacity: 0; transform: translate(var(--dx), var(--dy)); }} to {{ opacity: 1; transform: none; }} }}
'''
    body = [glass(40, 30, 190, 58, 29, t, True),
            '<circle cx="72" cy="59" r="18" fill="none" stroke="url(#ink)" stroke-width="2.5" class="ring" transform="rotate(-90 72 59)"/>',
            f'<rect x="60" y="47" width="24" height="24" rx="12" fill="#ff4b0b"/>',
            '<path transform="translate(60 47) scale(.75)" d="M8 7h5v18H8zM15 16l8-9h6l-9 10 9 8h-7z" fill="#fff"/>',
            text(100, 57, "Ktask", 20, t["text"], 800), text(100, 74, "by Kworks", 11, t["muted"], 600)]

    body += [glass(400, 120, 400, 46, 23, t, True),
             '<rect x="400" y="120" width="400" height="46" rx="23" fill="none" stroke="url(#ink)" stroke-width="2" class="spin"/>',
             text(600, 149, "Part of the Kworks ecosystem", 17, t["text"], 700, "middle")]

    body += [f'<g class="condense" style="animation-delay:.1s">{text(600, 250, "Ship the sprint", 70, t["text"], 800, "middle", TIGHT)}</g>',
             f'<g class="condense" style="animation-delay:.34s">{text(600, 330, "you actually planned.", 70, "url(#ink)", 800, "middle", TIGHT)}</g>',
             f'<g class="condense" style="animation-delay:.6s">{text(600, 382, "Backlog, board, tests and wiki in one workspace, in Vietnamese or English.", 21, t["muted"], 500, "middle")}</g>',
             f'<g class="condense" style="animation-delay:.8s"><rect x="435" y="414" width="158" height="48" rx="24" fill="{CTA}" filter="url(#shadow)"/>'
             + text(514, 444, "Open Ktask", 17, "#fff", 700, "middle")
             + glass(607, 414, 158, 48, 24, t)
             + text(686, 444, "MCP ready", 17, t["text"], 700, "middle") + "</g>"]

    notes = [(34, 180, "bug", "orange", "PAY-3 moved", "to In Progress", 260, 60),
             (928, 112, "circle-check", "green", "PAY-2 is", "in review", -260, 90),
             (60, 452, "flag", "blue", "Sprint 14", "is running", 250, -110),
             (906, 440, "flask-conical", "teal", "A test case", "failed", -250, -110)]
    for i, (x, y, icon, hue, top, bottom, dx, dy) in enumerate(notes):
        body.append(
            f'<g class="burst" style="--dx:{dx}px;--dy:{dy}px;animation-delay:{1 + i * .18}s">'
            f'<g class="bob" style="animation-delay:-{i * 1.1}s">' + glass(x, y, 236, 78, 22, t, True)
            + tile(x + 16, y + 18, 42, hue, icon) + text(x + 72, y + 36, top, 17, t["text"], 700)
            + text(x + 72, y + 60, bottom, 15, t["muted"], 500) + "</g></g>")
    document("hero", theme, 570, "Ktask: ship the sprint you actually planned", css, "".join(body))


def windows(theme):
    """The workflow carousel: real screenshots sliding, with a lens on the step."""
    t = THEMES[theme]
    steps = [("Plan", "backlog", "Size the backlog, set a goal, pull in only what the team can carry."),
             ("Build", "board", "Drag work across the board. Teammates see every move live."),
             ("Follow up", "dashboard", "Everyone starts the day knowing what is theirs and what is next.")]
    css = f'''
.track {{ animation: track 15s {EASE} infinite; }}
@keyframes track {{ 0%, 27% {{ transform: translateX(0); }} 33%, 60% {{ transform: translateX(-1200px); }} 66%, 94% {{ transform: translateX(-2400px); }} 100% {{ transform: translateX(0); }} }}
.lens {{ animation: lens 15s {EASE} infinite; }}
@keyframes lens {{ 0%, 27% {{ transform: translateX(0); }} 33%, 60% {{ transform: translateX(150px); }} 66%, 94% {{ transform: translateX(300px); }} 100% {{ transform: translateX(0); }} }}
.rise {{ animation: rise 1.1s {EASE} both; }}
@keyframes rise {{ from {{ opacity: 0; transform: translateY(70px); }} to {{ opacity: 1; transform: none; }} }}
'''
    body = [f'<rect x="370" y="30" width="460" height="52" rx="26" fill="{t["edge"]}" fill-opacity="{.09 if theme == "light" else .35}"/>',
            glass(375, 35, 150, 42, 21, t, True, 'class="lens"')]
    body += [text(450 + i * 150, 62, name, 17, t["text"], 700, "middle") for i, (name, _, _) in enumerate(steps)]

    slides, clips = [], ""
    for i, (name, shot, caption) in enumerate(steps):
        data = base64.b64encode((SHOTS / f"{shot}.jpg").read_bytes()).decode()
        x = 150 + i * 1200
        clips += f'<clipPath id="shot{i}"><rect x="{x + 10}" y="152" width="880" height="490" rx="18"/></clipPath>'
        lights = "".join(f'<circle cx="{x + 30 + j * 22}" cy="130" r="6.5" fill="{c}"/>'
                         for j, c in enumerate(("#ff5f57", "#febc2e", "#28c840")))
        slides.append(
            text(600 + i * 1200, 684, caption, 20, t["text"], 600, "middle")
            + glass(x, 108, 900, 544, 26, t, True) + lights
            + text(x + 450, 135, name, 14, t["muted"], 700, "middle")
            + f'<g clip-path="url(#shot{i})"><rect x="{x + 10}" y="152" width="880" height="490" fill="#fff"/>'
            f'<image href="data:image/jpeg;base64,{data}" x="{x + 10}" y="152" width="880" height="490" '
            f'preserveAspectRatio="xMidYMin slice"/></g>')
    body.append(f'<g class="rise"><g class="track">{"".join(slides)}</g></g>')
    document("workflow", theme, 710, "Plan, build and follow up: the Ktask backlog, board and dashboard",
             css, "".join(body), clips)


def features(theme):
    t = THEMES[theme]
    css = f'''
.fly {{ animation: fly 1.2s {EASE} both; }}
@keyframes fly {{ from {{ opacity: 0; transform: translate(var(--dx), var(--dy)); }} to {{ opacity: 1; transform: none; }} }}
.bob {{ animation: bob 3.6s ease-in-out infinite alternate; }}
@keyframes bob {{ to {{ transform: translateY(-7px); }} }}
.glint {{ animation: glint 7s ease-in-out infinite; }}
@keyframes glint {{ 0%, 55% {{ transform: translateX(-400px); }} 85%, 100% {{ transform: translateX(1500px); }} }}
'''
    cells = [
        (40, 110, 737, "flask-conical", "green", "Test management", ["Write test cases next to the story, run them,", "and open a bug from a failed result."], -420, 90),
        (793, 110, 367, "book-open", "blue", "Wiki", ["Decisions and runbooks live", "beside their project."], 380, 60),
        (40, 326, 367, "chart-column", "orange", "Queries and reports", ["Save a filter once, turn it", "into a chart or spreadsheet."], -360, 120),
        (423, 326, 737, "gauge", "teal", "Metrics and goals", ["Define a KPI from work items or test results", "and see when it drifts off target."], 440, 100),
        (40, 542, 552, "workflow", "amber", "Automation and webhooks", ["Move items, notify people and call your own", "services when work changes."], -300, 200),
        (608, 542, 552, "sparkles", "ink", "AI assists", ["Draft acceptance criteria, split an epic,", "summarize a sprint. You review before saving."], 300, 200),
    ]
    body = [text(40, 72, "Everything the team keeps around the work.", 40, t["text"], 800, extra='letter-spacing="-1"')]
    clip = ""
    for i, (x, y, w, icon, hue, title, lines, dx, dy) in enumerate(cells):
        clip += f'<rect x="{x}" y="{y}" width="{w}" height="200" rx="28"/>'
        body.append(
            f'<g class="fly" style="--dx:{dx}px;--dy:{dy}px;animation-delay:{i * .12}s">'
            + glass(x, y, w, 200, 28, t)
            + f'<g class="bob" style="animation-delay:-{i * .7}s">{tile(x + 28, y + 26, 52, hue, icon)}</g>'
            + text(x + 28, y + 118, title, 23, t["text"], 800)
            + "".join(text(x + 28, y + 150 + j * 26, line, 17, t["muted"], 500) for j, line in enumerate(lines))
            + "</g>")
    # The sweep is skewed by its parent so the translate animation stays intact.
    body.append(f'<g clip-path="url(#cells)"><g transform="skewX(-16)"><rect class="glint" x="0" y="100" width="120" '
                f'height="660" fill="#fff" fill-opacity="{.22 if theme == "light" else .07}"/></g></g>')
    document("features", theme, 780, "Ktask features: tests, wiki, reports, metrics, automation and AI",
             css, "".join(body), f'<clipPath id="cells">{clip}</clipPath>')


def architecture(theme):
    t = THEMES[theme]
    css = '''
.wire { stroke-dasharray: 10 8; animation: flow .7s linear infinite; }
@keyframes flow { to { stroke-dashoffset: -18; } }
.halo { animation: halo 2.4s ease-out infinite; transform-box: fill-box; transform-origin: center; }
@keyframes halo { from { opacity: .7; transform: scale(.9); } to { opacity: 0; transform: scale(1.18); } }
'''

    def node(x, y, w, icon, hue, title, sub):
        return (glass(x, y, w, 90, 24, t, True) + tile(x + 18, y + 21, 48, hue, icon)
                + text(x + 80, y + 40, title, 19, t["text"], 800) + text(x + 80, y + 66, sub, 14, t["muted"], 500))

    wires = ["M290 105 C360 105 380 225 450 225", "M290 225 H450", "M290 345 C360 345 380 225 450 225",
             "M750 225 C820 225 840 105 910 105", "M750 225 H910", "M750 225 C820 225 840 345 910 345"]
    body = [f'<path d="{d}" fill="none" stroke="{t["accent"]}" stroke-width="3" class="wire"/>' for d in wires]
    body.append(f'<rect x="450" y="160" width="300" height="130" rx="34" fill="none" stroke="{t["accent"]}" stroke-width="3" class="halo"/>')
    body += [node(40, 60, 250, "monitor", "blue", "Web app", "React 19, Vite"),
             node(40, 180, 250, "bot", "teal", "AI clients", "MCP at /mcp"),
             node(40, 300, 250, "plug", "amber", "Integrators", "Public REST API"),
             glass(450, 160, 300, 130, 34, t, True), tile(476, 196, 58, "orange", "server"),
             text(550, 219, "API", 26, t["text"], 800), text(550, 246, "NestJS modular", 16, t["muted"], 500),
             text(550, 268, "monolith", 16, t["muted"], 500),
             node(910, 60, 250, "database", "green", "MongoDB", "Replica set"),
             node(910, 180, 250, "zap", "orange", "Redis", "Queues and sockets"),
             node(910, 300, 250, "hard-drive", "ink", "Object storage", "S3 compatible")]
    document("architecture", theme, 450, "Web, AI and integration clients call the NestJS API, which uses MongoDB, Redis and S3 storage",
             css, "".join(body))


def manifesto(theme):
    t = THEMES[theme]
    lines = ["Work, tests, docs and metrics stop living in four", "different places. The whole team looks at the",
             "same sprint, and everyone knows the next move."]
    css = '''
.lit { animation: lit 10s linear infinite both; }
@keyframes lit { 0% { opacity: .14; } 6%, 86% { opacity: 1; } 100% { opacity: .14; } }
.march { stroke-dasharray: 60 940; animation: march 6s linear infinite; }
@keyframes march { to { stroke-dashoffset: -1000; } }
'''
    body = [glass(40, 30, 1120, 270, 40, t),
            '<rect x="40" y="30" width="1120" height="270" rx="40" fill="none" stroke="url(#ink)" stroke-width="2.5" pathLength="1000" class="march"/>']
    body += [f'<g class="lit" style="animation-delay:{i * 1.3}s">'
             + text(600, 118 + i * 64, line, 38, t["text"], 700, "middle", 'letter-spacing="-.5"') + "</g>"
             for i, line in enumerate(lines)]
    document("manifesto", theme, 330, " ".join(lines), css, "".join(body))


if __name__ == "__main__":
    for theme_name in THEMES:
        for render in (hero, windows, features, architecture, manifesto):
            render(theme_name)
    print(json.dumps(sorted(p.name for p in OUT.glob("*.svg"))))
