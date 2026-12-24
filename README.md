# SIGNAL / STRUCTURE — Henok Frehun Tsige

A hand-built portfolio site: editorial layout, a code-built Three.js instrument
in the hero, tilt-responsive project cards, scroll reveals and full case studies.
No build step, no framework, no dependencies except Three.js, which is vendored
locally in `assets/vendor/`.

## Structure

```
index.html                  Home: hero, about, skills, work, contact
work/
  multilingual-ocr.html     Case study 01 — Amharic & Awngi offline OCR
  agentic-rag.html          Case study 02 — EAII retrieval + agents
  bethel-perfume-mart.html  Case study 03 — live storefront and admin
  react-agent.html          Case study 04 — ReAct agent + evals
assets/
  css/tokens.css            Palette, type scale, spacing, motion tokens
  css/base.css              Reset, typography, focus, reduced motion
  css/layout.css            Header, nav, hero, sections, footer
  css/components.css        Buttons, project cards, skills, timeline, contact
  css/work.css              Case study pages
  js/main.js                Nav, progress, reveals, parallax, form, copy-email
  js/hero-scene.js          Three.js hero instrument
  js/tilt.js                Project card tilt
  vendor/three.module.min.js  Three.js r160 (local, no CDN)
```

## Run it locally

Any static server works — there is nothing to compile.

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

or `npx serve .`

Opening `index.html` directly from the file system mostly works, but the ES
modules in `assets/js/` need `http://`, so use a server.

## Edit your content

| What | Where |
| --- | --- |
| Name, hero statement, meta line | `index.html`, the `<section class="hero">` block |
| Bio, "how I work", timeline | `index.html`, `<section id="about">` |
| Skill clusters | `index.html`, `.skills-grid` — each cluster is one `<article class="skill">` |
| Projects | `index.html`, `.work-list` — one `<article class="project">` per project |
| Case study text | the matching file in `work/` |
| Email address | search for `Henokfrehun15@gmail.com` (header, contact, footer, `data-mailto` on the form) |
| Social links | `index.html` contact + footer, and the `sameAs` block in the JSON-LD |
| Colours, fonts, spacing | `assets/css/tokens.css` |
| SEO tags | `<head>` of `index.html` (title, description, Open Graph, JSON-LD Person) |

Each project card links to its case study through the project title, and the
whole card is clickable because the title link is stretched over it
(`.project-title a::after` in `assets/css/components.css`). Add a project by
copying a card, changing the text, and pointing the link at a new file in `work/`.

The project "artwork" is inline SVG, not images — every diagram is editable text
inside the HTML, so there are no image assets to replace or optimise.

## The 3D scene

`assets/js/hero-scene.js` builds the hero instrument in code: a flat-shaded
icosahedron core, three orbital rings with nodes, and two thin signal routes.
It is loaded lazily after first paint.

- **Pointer / touch:** rotation follows the cursor with easing and inertia.
- **Scroll:** a small tilt and camera pull as the page moves.
- **Off screen:** the render loop is stopped by an `IntersectionObserver` and on
  tab blur.
- **Phones (≤ 760px):** fewer ring segments and nodes, pixel ratio capped at 1.6.
- **Reduced motion:** one static frame, no loop, no pointer response.
- **No WebGL:** the scene never initialises and the CSS orbit composition in
  `.hero-fallback` stays visible.

To restyle it, edit the colours and geometry in `hero-scene.js` — the values are
plain hex numbers matching the palette tokens.

## Accessibility

- Skip link, visible focus rings, 44px minimum target sizes.
- Case studies are real pages, so they work with JavaScript disabled.
- All diagrams have `role="img"` and an `aria-label`; decorative art is
  `aria-hidden`.
- `prefers-reduced-motion` disables the hero loop, card tilt, parallax and
  reveal animations.
- Body text uses ink-on-paper pairs at 4.5:1 or better; vermilion is reserved
  for large labels, rules and markers.

## Deploy for free

**GitHub Pages** — push the repository, then in *Settings → Pages* choose the
branch and `/ (root)`. All paths are relative, so it works from a project
subpath such as `henokfrehun15.github.io/portfolio`.

**Netlify** — drag the folder onto app.netlify.com/drop, or connect the repo with
build command empty and publish directory `.`.

**Vercel** — import the repo, framework preset *Other*, no build command, output
directory `.`.

The contact form has no backend by design: it validates in the browser and opens
the visitor's email app with the message pre-filled. If you want submissions
delivered without an email client, point the form at a static form service
(Formspree, Netlify Forms) and replace the submit handler in
`assets/js/main.js`.
