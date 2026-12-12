/**
 * The home screen's design system, "Logo Balance", chosen 2026-12-11 from twenty trials. It is a mix of the four colours in the FunFin logo: sapphire (the
 * letters), gold (the "u"), candle green (the "i") and ink (the cap). A theme picks which colour
 * leads, which two support it and where, a neutral tint, a corner radius and a typeface; the full
 * light and dark sets of --ff-*, --art-* and --bd-* variables are derived from that. The matching
 * write-up of each is docs/design-trials/<nn>-<slug>/DESIGN.md (scripts/design-trials.mjs).
 *
 * Gold never leads: white text on gold fails contrast. It supports, as hover edges, picture
 * accents, backdrop lines and icon tints.
 */

const FONTS = {
  poppins: "'Poppins', system-ui, sans-serif",
  system: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
};

// The logo's colours, each as [h, s, l] shades for light (L) and dark (D):
// main = fills and links, mid = edges and accents, soft = tinted background, on = text on soft.
export const BRAND = {
  sapphire: { hex: '#005494', L: { main: [206, 100, 29], mid: [211, 62, 56], soft: [210, 100, 95], on: [208, 97, 24] }, D: { main: [209, 63, 43], link: [211, 94, 79], mid: [211, 62, 60], soft: [212, 46, 19], on: [211, 100, 88] } },
  green: { hex: '#079982', L: { main: [171, 100, 24], mid: [171, 70, 40], soft: [163, 63, 91], on: [170, 100, 15] }, D: { main: [171, 60, 34], link: [167, 50, 66], mid: [167, 45, 54], soft: [171, 45, 15], on: [165, 60, 82] } },
  gold: { hex: '#FEC400', L: { main: [44, 100, 42], mid: [46, 100, 50], soft: [42, 100, 90], on: [41, 100, 18] }, D: { main: [46, 100, 50], link: [43, 100, 74], mid: [46, 100, 56], soft: [42, 60, 15], on: [43, 100, 80] } },
  ink: { hex: '#19222F', L: { main: [215, 30, 14], mid: [213, 10, 45], soft: [214, 18, 93], on: [215, 30, 20] }, D: { main: [214, 20, 30], link: [213, 20, 84], mid: [213, 12, 62], soft: [214, 18, 20], on: [213, 25, 88] } },
};
const NEUTRAL = { cool: [215, 18], warm: [40, 18], plain: [220, 6], blue: [210, 30], mint: [165, 14] };

// name, one line, lead, second, third, neutral, card radius (px), font, extras
// extras: stripe = a thin sapphire/gold/green rule on each team card; multi = the figure icons
// take the three colours in turn.
export const THEMES = [
  ['Logo Balance', 'Sapphire leads, gold edges, green pictures: the logo as it is', 'sapphire', 'gold', 'green', 'cool', 16, 'poppins', { stripe: true, multi: true }],
].map(([name, note, lead, second, third, neutral, radius, font, extras], i) => ({
  id: i + 1, name, note, lead, second, third, neutral, radius, font, ...extras, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
}));

const hsl = (h, s, l) => `hsl(${h} ${s}% ${l}%)`;
const tri = (h, s, l) => `${h} ${s}% ${l}%`; // for hsl(var(--x) / alpha)

const c = (x) => hsl(x[0], x[1], x[2]);
const t3 = (x) => tri(x[0], x[1], x[2]);
const alpha = (x, a) => `hsl(${x[0]} ${x[1]}% ${x[2]}% / ${a})`;

/** The colour roles for one theme and mode ('light' | 'dark'), as { '--var': value }. */
export function themeVars(t, mode) {
  const L = mode === 'light';
  const k = L ? 'L' : 'D';
  const [nh, ns] = NEUTRAL[t.neutral];
  const a = BRAND[t.lead][k];
  const b = BRAND[t.second][k];
  const d = BRAND[t.third][k];
  const neutrals = L ? {
    '--ff-canvas': hsl(nh, ns, 97), '--ff-surface': hsl(nh, ns, 100), '--ff-raised': hsl(nh, ns, 100), '--ff-sunken': hsl(nh, ns, 93),
    '--ff-border': hsl(nh, ns, 87), '--ff-border-strong': hsl(nh, ns, 78), '--ff-divider': hsl(nh, ns, 93),
    '--ff-text-1': hsl(215, 30, 14), '--ff-text-2': hsl(nh, Math.min(ns, 12), 34), '--ff-text-3': hsl(nh, Math.min(ns, 12), 44),
    '--ff-hover': hsl(nh, ns, 96), '--ff-panel-head': `hsl(${nh} ${ns}% 20% / 0.03)`, '--bd-night': hsl(nh, ns, 97),
  } : {
    '--ff-canvas': hsl(nh, ns + 8, 9), '--ff-surface': hsl(nh, ns + 6, 14), '--ff-raised': hsl(nh, ns + 6, 17), '--ff-sunken': hsl(nh, ns + 8, 7),
    '--ff-border': hsl(nh, ns + 6, 22), '--ff-border-strong': hsl(nh, ns + 6, 30), '--ff-divider': hsl(nh, ns + 6, 19),
    '--ff-text-1': hsl(nh, Math.min(ns, 14), 90), '--ff-text-2': hsl(nh, Math.min(ns, 14), 70), '--ff-text-3': hsl(nh, Math.min(ns, 14), 58),
    '--ff-hover': hsl(nh, ns + 6, 17), '--ff-panel-head': 'hsl(0 0% 100% / 0.03)', '--bd-night': hsl(nh, ns + 8, 9),
  };
  const v = {
    ...neutrals,
    // The lead colour: fills, the hero, links, icon strokes.
    '--ff-primary': c(a.main), '--ff-link': c(L ? a.main : a.link),
    '--ff-primary-soft': c(a.soft), '--ff-on-primary-soft': c(a.on),
    // The second colour: hover edges, the focus ring, the hover price line, status dots.
    '--ff-focus': c(b.mid),
    // Team pictures: lead fills, second accents, third in the soft areas and the halo.
    '--art-ink': L ? hsl(215, 30, 16) : hsl(nh, 18, 66), '--art-deep': L ? hsl(215, 30, 16) : c(a.main),
    '--art-paper': L ? hsl(nh, ns, 100) : hsl(nh, ns + 8, 22), '--art-soft': c(d.soft), '--art-main': c(L ? a.main : a.mid), '--art-mid': c(b.mid),
    '--art-halo': alpha(d.soft, L ? 0.8 : 0.6), '--art-shadow': L ? 'hsl(215 30% 14% / 0.08)' : 'hsl(0 0% 0% / 0.35)',
    // Backdrops: lines in the second colour, fields in the lead.
    '--bd-sky': t3(L ? b.mid : (b.link || b.mid)), '--bd-deep': t3(L ? a.main : a.soft), '--bd-sap': t3(L ? a.main : b.mid),
    // The three brand colours, for the rule and the figure icons.
    '--mix-1': c(BRAND.sapphire[k].mid), '--mix-2': c(BRAND.gold[k].mid), '--mix-3': c(BRAND.green[k].mid),
    '--mix-1-soft': c(BRAND.sapphire[k].soft), '--mix-2-soft': c(BRAND.gold[k].soft), '--mix-3-soft': c(BRAND.green[k].soft),
    '--mix-1-on': c(L ? BRAND.sapphire.L.main : BRAND.sapphire.D.link), '--mix-2-on': c(L ? BRAND.gold.L.on : BRAND.gold.D.link), '--mix-3-on': c(L ? BRAND.green.L.main : BRAND.green.D.link),
  };
  v['--ff-r'] = `${t.radius}px`;
  v['--ff-font'] = FONTS[t.font];
  return v;
}

/**
 * Only the team-picture colours (--art-*) of theme `t`, for `selector` in both modes. The sidebar's
 * team card uses it so its picture matches the home screen's outside the home screen too.
 */
export function artCss(t, selector) {
  const only = (vars) => Object.entries(vars).filter(([k]) => k.startsWith('--art-')).map(([k, val]) => `${k}:${val};`).join('');
  return `html:not(.dark) ${selector} { ${only(themeVars(t, 'light'))} }\nhtml.dark ${selector} { ${only(themeVars(t, 'dark'))} }`;
}

/** One <style> text that applies theme `t` to the home screen in both modes. */
export function themeCss(t) {
  const block = (vars) => Object.entries(vars).map(([k, val]) => `${k}:${val};`).join('');
  const scope = 'html[data-ff-theme]';
  return `
${scope}:not(.dark), ${scope}:not(.dark) .ff-launch { ${block(themeVars(t, 'light'))} }
${scope}.dark, ${scope}.dark .ff-launch { ${block(themeVars(t, 'dark'))} }
${scope} .ff-console { font-family: var(--ff-font); }
${scope} .ff-launch :is(.rounded-2xl, .rounded-3xl) { border-radius: var(--ff-r); }
${scope} .ff-launch :is(.rounded-xl, .rounded-lg) { border-radius: min(var(--ff-r), 12px); }
${scope}.dark .ff-launch .ff-card { background: var(--ff-surface); border-color: var(--ff-border); }
${scope}.dark .ff-launch .ff-tile:hover { background: var(--ff-raised); border-color: var(--ff-focus); }
${scope}.dark .ff-launch [class*="dark:bg-[#12223a]"] { background: var(--ff-surface); border-color: var(--ff-border); }
${scope}.dark .ff-launch-hero { background: var(--ff-primary); border-color: transparent; }
${scope}.dark .ff-launch-hero a { background: var(--ff-primary); }
${scope}.dark .ff-launch-hero a:hover { background: hsl(0 0% 100% / 0.08); }
${t.stripe ? `
${scope} .ff-launch .ff-tile::before { content: ''; position: absolute; left: 18px; right: 18px; top: 0; height: 3px; border-radius: 0 0 3px 3px; background: linear-gradient(90deg, var(--mix-1) 0 60%, var(--mix-2) 60% 80%, var(--mix-3) 80% 100%); pointer-events: none; }` : ''}
${t.multi ? [1, 2, 3].map((n) => `
${scope} .ff-launch .grid > :nth-child(3n+${n}) > .ff-fig > span:first-child { background: var(--mix-${n}-soft); }
${scope} .ff-launch .grid > :nth-child(3n+${n}) > .ff-fig svg { color: var(--mix-${n}-on); }`).join('') : ''}
`;
}
