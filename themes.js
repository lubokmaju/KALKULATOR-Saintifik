/* Sepuluh tema. Semua motif dilukis sendiri; tiada watak atau logo rasmi.
   Warna kekunci: [nombor, operasi, trigonometri, kuasa, log, kira, ingatan, padam] */
(function (root) {
'use strict';
const MOTIF = {
  bolt: '<path d="M14.5 1 4 14h6.500L8 23 20 9.500h-7z"/>',
  gear: '<path d="M10 1h4l.6 3 2.2.9L19.5 3.200l2.3 2.7-1.9 2.4.8 2.2 3 .5v3.200l-3 .6-.9 2.2 1.7 2.5-2.7 2.4-2.4-1.8-2.2.9-.5 2.700h-3.600l-.6-2.8-2.2-1-2.5 1.7-2.5-2.6 1.8-2.4-1-2.200L.5 14v-3.600l2.8-.6 1-2.200L2.7 5.200l2.6-2.5 2.3 1.8 2-.8zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" fill-rule="evenodd"/>',
  heart: '<path d="M12 21.500C5 16 1.5 12.3 1.5 8A5.7 5.7 0 0 1 12 5a5.7 5.7 0 0 1 10.5 3c0 4.3-3.5 8-10.5 13.500z"/>',
  star: '<path d="m12 1.5 3.2 6.9 7.5.9-5.5 5.2 1.4 7.400L12 18.300l-6.6 3.6 1.4-7.400L1.3 9.300l7.5-.9z"/>',
  sparkle: '<path d="M12 0c1.2 7.5 4.5 10.8 12 12-7.5 1.2-10.8 4.5-12 12C10.8 16.5 7.5 13.2 0 12 7.5 10.8 10.8 7.5 12 0z"/>',
  moon: '<path d="M15.5 1.500A10.8 10.8 0 1 0 22.8 15 9 9 0 0 1 15.5 1.500z"/>',
  bell: '<path d="M12 2a9 9 0 0 1 8.9 7.800H3.100A9 9 0 0 1 12 2zM3 11.800h18a9 9 0 0 1-7.9 8.900V17a2 2 0 1 0-2.2 0v3.700A9 9 0 0 1 3 11.800z"/>',
  prop: '<path d="M11 10V7.500C8 8 2 7.5 1 5.500S8 3 11 4.500V3h2v1.500C16 3 22 3.5 23 5.500S16 8 13 7.500V10a7 7 0 0 1 6 7H5a7 7 0 0 1 6-7zM4 18.500h16V21H4z"/>',
  note: '<path d="M8 3.5 21 1v15.500a3.8 3.3 0 1 1-2.5-3V6.500L10.5 8v11a3.8 3.3 0 1 1-2.5-3z"/>',
  crown: '<path d="m2 6 5 4.500L12 3l5 7.500L22 6l-2 11H4zM4 18.500h16V21H4z"/>',
  wave: '<path d="M0 18C1 9 7 4 13 4c5 0 8 3 8 6.500S18.5 16 16 16s-4-1.5-4-3.3 1.3-2.7 2.5-2.700c-3.5-1-7 1.5-6.5 5 .4 3 4 5 8 5 3 0 6-1 8-2.500V22H0z"/>',
  flame: '<path d="M13 1c1 5 7 7.5 7 14a8 8 0 0 1-16 0c0-3.5 2-5.5 3-8 1 1.3 1.5 2 1.7 3.500C11.5 8.5 13 5 13 1zm-.7 12c-1.5 2-3.3 2.6-3.3 4.800a3 3 0 0 0 6 0c0-2-1.7-2.8-2.7-4.800z" fill-rule="evenodd"/>',
  drop: '<path d="M12 1.500c4 5.5 7.5 9 7.5 13.500a7.5 7.5 0 0 1-15 0C4.5 10.5 8 7 12 1.500z"/>',
  leaf: '<path d="M22 2C10 1 2 6 2.5 15.500c0 1.5.4 3 1 4L13 10.5 5.5 21.500C16 24 22.5 15 22 2z"/>',
  bow: '<path d="M10 9.500C7 5.5 3 4 1.5 5.500S1 17 2.5 18.500s5-.5 7.5-4zM14 9.500c3-4 7-5.5 8.5-4s.5 11.5-1 13-5-.5-7.5-4z"/><rect x="9" y="8" width="6" height="8" rx="2.5"/>',
  flower: '<g><circle cx="12" cy="5.5" r="4.5"/><circle cx="18.3" cy="10" r="4.5"/><circle cx="16" cy="17.5" r="4.5"/><circle cx="8" cy="17.5" r="4.5"/><circle cx="5.7" cy="10" r="4.5"/></g>',
  drum: '<path d="M22 8.500C22 4 18.5 1.5 15 1.500c-5 0-8 4.5-8 9 0 1.7-.6 2.9-1.6 3.900l-1.3 1.300a2.6 2.6 0 1 0-2 3.7 2.6 2.6 0 1 0 4-1.700l1.3-1.300c1-1 2.3-1.4 4-1.4 5.6 0 10.6-2 10.6-6.500z"/>',
  palm: '<path d="M11.5 8.500C9 5.5 5.5 5 2 7.500c3-.3 5 .3 6.5 2C5.5 9.3 3 11 2 14.500c2.3-2.5 5-3.5 8.3-3 .7 3.5.4 7.5-1.3 11.500h4.500c.8-4 .7-8-.3-11.5 3 .2 5 1.5 6.3 4.5.7-3.5-.7-6-3.3-7.2 2-.8 3.8-.6 6 .7C20.5 5.8 17 4.5 13.5 7 14 4.5 13 2.5 10.5 1.200c.8 2.3 1 4.7 1 7.300z"/>',
};
const T = (id, name, o) => ({ id, name, ...o });
const THEMES = [
  T('boboi', 'BoBoiBoy', { shell: '#CF4B06', tint: '#E5661F', shift: '#3A0F00', alpha: '#FFF3B0', lcd: '#FFF6D6', ink: '#2A1405', r: 10, m: ['bolt', 'gear', 'bolt'], sticker: ['bolt', '#FFD91A', '#1F1A17'],
    keys: ['#FFFFFF', '#1F1A17', '#C8102E', '#FFD21F', '#0B7A3E', '#1C5FB8', '#7A4A21', '#1F1A17'] }),
  T('puff', 'Powerpuff Girls', { shell: '#FF9CCB', tint: '#FFB9DB', shift: '#8A0C4E', alpha: '#0B4A8F', lcd: '#F3FBFF', ink: '#2B1030', r: 16, m: ['heart', 'star', 'heart'], sticker: ['heart', '#E8257D', '#FFFFFF'],
    keys: ['#FFFFFF', '#E8257D', '#38B6E8', '#7CC942', '#38B6E8', '#7CC942', '#FFD94A', '#2B1030'] }),
  T('moon', 'Sailor Moon', { shell: '#27378F', tint: '#3547A6', shift: '#FFD75E', alpha: '#FFB8D9', lcd: '#FFF0F7', ink: '#1D2560', r: 20, m: ['moon', 'sparkle', 'moon'], sticker: ['moon', '#FFD75E', '#E0245E'],
    keys: ['#FFFFFF', '#E0245E', '#FF9EC9', '#FFD75E', '#8FD3F4', '#B79CF0', '#FF9EC9', '#E0245E'] }),
  T('dora', 'Doraemon', { shell: '#0674B8', tint: '#1E88CB', shift: '#FFE24A', alpha: '#FFFFFF', lcd: '#FFFFFF', ink: '#0B2B45', r: 26, m: ['bell', 'prop', 'bell'], sticker: ['bell', '#FFD21F', '#D7262B'],
    keys: ['#FFFFFF', '#D7262B', '#FFD21F', '#BFE8FF', '#FFD21F', '#BFE8FF', '#8A5A2B', '#D7262B'] }),
  T('bts', 'BTS', { shell: '#5B2A9D', tint: '#6E3DB2', shift: '#FFE08A', alpha: '#E3CCFF', lcd: '#F6EFFF', ink: '#2A1150', r: 14, m: ['heart', 'note', 'sparkle'], sticker: ['heart', '#C9A2FF', '#2A1150'],
    keys: ['#FFFFFF', '#2A1150', '#C9A2FF', '#FFC94D', '#F58BB8', '#8FD9D0', '#C9A2FF', '#2A1150'] }),
  T('bp', 'BLACKPINK', { shell: '#121014', tint: '#2A1622', shift: '#FF7DB4', alpha: '#FFFFFF', lcd: '#FFC4DE', ink: '#1A0610', r: 3, m: ['crown', 'heart', 'crown'], sticker: ['crown', '#FF5FA2', '#FFFFFF'],
    keys: ['#FF8FC0', '#FFFFFF', '#3B3440', '#FF3D8B', '#3B3440', '#5B2440', '#3B3440', '#FFFFFF'] }),
  T('demon', 'Demon Slayer', { shell: '#13705C', tint: '#0D5A4A', shift: '#FFE28A', alpha: '#FFFFFF', lcd: '#FFF7EC', ink: '#1C1414', r: 6, check: true, m: ['flame', 'wave', 'flame'], sticker: ['flame', '#E5352B', '#FFE28A'],
    keys: ['#FFFFFF', '#B3201F', '#1D4E9E', '#F08A24', '#F2A7BE', '#241A1A', '#F7C531', '#B3201F'] }),
  T('poke', 'Pokémon', { shell: '#FFCB1F', tint: '#FFD957', shift: '#B3141B', alpha: '#1D4A96', lcd: '#EFF8E4', ink: '#1B2440', r: 14, m: ['flame', 'drop', 'leaf'], sticker: ['bolt', '#D8232A', '#FFFFFF'],
    keys: ['#FFFFFF', '#D8232A', '#2A63B8', '#F0702A', '#3D9A46', '#7B4FA8', '#5E4632', '#22263A'] }),
  T('kitty', 'Hello Kitty', { shell: '#FFD3E0', tint: '#FFE6EE', shift: '#B5112F', alpha: '#1F4E9C', lcd: '#FFFDF7', ink: '#4A0F20', r: 18, m: ['bow', 'flower', 'bow'], sticker: ['bow', '#DE1738', '#FFFFFF'],
    keys: ['#FFFFFF', '#DE1738', '#FF8FAF', '#FFD84D', '#6FA8E8', '#FF8FAF', '#FFD84D', '#DE1738'] }),
  T('upin', 'Upin & Ipin', { shell: '#2C7C3B', tint: '#3D904B', shift: '#FFF06A', alpha: '#FFFFFF', lcd: '#EAF7FF', ink: '#12301A', r: 12, m: ['drum', 'palm', 'drum'], sticker: ['drum', '#D9812B', '#FFF06A'],
    keys: ['#FFFFFF', '#1E62C0', '#FFD91F', '#D93A2B', '#FFD91F', '#1E62C0', '#8A5A2B', '#D93A2B'] }),
];
const FAM = ['num', 'op', 'trig', 'pow', 'log', 'calc', 'mem', 'del'];

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
// Gelapkan warna sedikit demi sedikit sehingga cukup kontras untuk dibaca atas bg.
const legible = (c, bg, ink) => { for (let t = 0; t <= 1; t += .1) { const m = mix(c, ink, t); if (contrast(m, bg) >= 4.6) return m; } return ink; };
const inkOn = (bg, ink) => contrast(bg, '#FFFFFF') > contrast(bg, ink) ? '#FFFFFF' : ink;
const svg = (m, fill, size = 24) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${fill}" aria-hidden="true">${MOTIF[m]}</svg>`;

function tile(t) {
  const at = (m, x, y, s, a) => `<g transform="translate(${x} ${y}) rotate(${a} ${12 * s} ${12 * s}) scale(${s})">${MOTIF[m]}</g>`;
  const body = t.check
    ? `<path d="M0 0h36v36H0zM36 36h36v36H36z"/>`
    : at(t.m[0], 6, 5, 1.15, -14) + at(t.m[1], 50, 14, .8, 16) + at(t.m[2], 40, 46, 1.15, 12) + at(t.m[1], 8, 52, .7, -8);
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${t.check ? 72 : 80}" height="${t.check ? 72 : 80}" fill="${t.tint}">${body}</svg>`)}")`;
}
function vars(t) {
  const v = { '--shell': t.shell, '--tint': t.tint, '--tile': tile(t), '--shift': t.shift, '--alpha': t.alpha, '--on-shift': inkOn(t.shift, t.ink), '--on-alpha': inkOn(t.alpha, t.ink), '--lcd': t.lcd, '--ink': t.ink, '--r': t.r + 'px', '--on-shell': inkOn(t.shell, t.ink), '--tab': inkOn(t.shell, t.ink) === '#FFFFFF' ? t.shell : t.lcd };
  FAM.forEach((f, i) => { const c = t.keys[i]; v['--' + f] = c; v['--on-' + f] = inkOn(c, t.ink); v['--edge-' + f] = mix(c, '#000000', lum(c) < .03 ? .6 : .28); if (f !== 'num') v['--t-' + f] = legible(c, t.lcd, t.ink); });
  return v;
}
root.Themes = { THEMES, FAM, MOTIF, vars, svg, contrast, inkOn };
if (typeof module === 'object' && module.exports) module.exports = root.Themes;
})(typeof self === 'object' ? self : globalThis);
