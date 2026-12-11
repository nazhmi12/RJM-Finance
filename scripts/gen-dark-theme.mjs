// Generates src/theme-dark.generated.css from src/styles.css.
// Every color in styles.css gets a dark-mode counterpart scoped to
// :root[data-theme="dark"]. Run again after changing colors in styles.css:
//   npm run theme:dark
import { readFileSync, writeFileSync } from 'node:fs';
import postcss from 'postcss';

const SRC = new URL('../src/styles.css', import.meta.url);
const OUT = new URL('../src/theme-dark.generated.css', import.meta.url);
const SCOPE = ':root[data-theme="dark"]';

// Selectors that represent printed "paper" and must stay light.
const SKIP_SELECTOR = /invoice-sheet|invoice-paper|\bprint\b/;

const FG_PROPS = new Set(['color', 'fill', 'stroke', 'caret-color', 'text-decoration-color']);
const BG_PROPS = /^(background|background-color|background-image|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|box-shadow)$/;

const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\bwhite\b|\bblack\b/g;

function parseHex(hex) {
  if (hex === 'white') return [255, 255, 255, 1];
  if (hex === 'black') return [0, 0, 0, 1];
  let h = hex.slice(1);
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
  const n = (i) => parseInt(h.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h, s, l, a) {
  const k = (n) => (n + h / 30) % 12;
  const f = (n) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const hex = (x) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}${a < 1 ? hex(a) : ''}`;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function mapForeground([r, g, b, a]) {
  const [h, s, l] = rgbToHsl(r, g, b);
  if (l >= 0.85) return null; // white text sits on colored surfaces already
  if (s >= 0.4 && l >= 0.42) return null; // saturated accents read fine on dark
  if (l < 0.6) return hslToHex(h, Math.min(s, 0.55), clamp(0.92 - l * 0.45, 0.66, 0.92), a);
  return hslToHex(h, s, Math.max(0.58, l - 0.08), a);
}

function mapBackground([r, g, b, a]) {
  const [h, s, l] = rgbToHsl(r, g, b);
  if (a < 0.5) return null; // translucent overlays and shadows work in both themes
  if (l > 0.82) {
    // Tinted chips keep their hue; neutral surfaces get a faint brand-green cast.
    const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    if (chroma >= 0.038) return hslToHex(h, Math.min(s * 0.5, 0.3), clamp(0.16 + (1 - l) * 0.5, 0.16, 0.26), a);
    return hslToHex(150, 0.08, clamp(0.115 + (1 - l) * 0.75, 0.115, 0.24), a);
  }
  if (s >= 0.2 && l >= 0.2) return null; // brand and accent colors stay as they are
  if (l < 0.2) return null; // already dark
  return hslToHex(h, s, 1 - l, a);
}

function convert(value, mapper) {
  let changed = false;
  const out = value.replace(COLOR_RE, (m) => {
    const mapped = mapper(parseHex(m.toLowerCase()));
    if (mapped && mapped !== m) changed = true;
    return mapped || m;
  });
  return changed ? out : null;
}

function insideSkippedAtRule(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (p.type === 'atrule' && /print|prefers-reduced-motion/.test(p.params)) return true;
  }
  return false;
}

const root = postcss.parse(readFileSync(SRC, 'utf8'));
const out = postcss.root();

root.walkRules((rule) => {
  if (rule.parent.type === 'atrule' && /keyframes/.test(rule.parent.name)) return;
  if (insideSkippedAtRule(rule)) return;

  const decls = [];
  rule.walkDecls((decl) => {
    const prop = decl.prop.toLowerCase();
    let mapped = null;
    if (FG_PROPS.has(prop)) mapped = convert(decl.value, mapForeground);
    else if (BG_PROPS.test(prop)) mapped = convert(decl.value, mapBackground);
    if (!mapped) return;

    // Emit only the color part of shorthands, so the dark rule (which has higher
    // specificity) never re-applies widths or styles that later rules removed.
    let outProp = decl.prop;
    let outValue = mapped;
    const colors = mapped.match(COLOR_RE) || [];
    if (/^(border(-(top|right|bottom|left))?|outline)$/.test(prop) && colors.length === 1) {
      outProp = `${prop}-color`;
      outValue = colors[0];
    } else if (prop === 'background' && colors.length === 1 && mapped.trim() === colors[0]) {
      outProp = 'background-color';
    }
    decls.push(postcss.decl({ prop: outProp, value: outValue, important: decl.important }));
  });
  if (!decls.length) return;

  const selectors = rule.selectors.filter((sel) => !SKIP_SELECTOR.test(sel));
  if (!selectors.length) return;

  const scoped = postcss.rule({
    selectors: selectors.map((sel) =>
      /^(html|:root)\b/.test(sel) ? sel.replace(/^(html|:root)/, SCOPE) : `${SCOPE} ${sel}`
    ),
  });
  decls.forEach((d) => scoped.append(d));

  let target = out;
  const chain = [];
  for (let p = rule.parent; p && p.type === 'atrule'; p = p.parent) chain.unshift(p);
  for (const at of chain) {
    let existing = target.nodes.find((n) => n.type === 'atrule' && n.name === at.name && n.params === at.params && n.__gen);
    if (!existing) {
      existing = postcss.atRule({ name: at.name, params: at.params });
      existing.__gen = true;
      target.append(existing);
    }
    target = existing;
  }
  target.append(scoped);
});

const header = '/* Generated by scripts/gen-dark-theme.mjs from src/styles.css. Do not edit by hand. */\n';
writeFileSync(OUT, header + out.toString().replace(/\n{3,}/g, '\n\n') + '\n');
console.log(`Wrote ${OUT.pathname}`);
