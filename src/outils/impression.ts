import type { Diagramme, Noeud } from '../metier/types';

const L = 200, H = 64;
export const echapper = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export function couper(t: string, max = 25): string[] {
  const r: string[] = [''];
  for (const m of t.split(/\s+/)) { const c = r[r.length - 1]; if (c && (c + ' ' + m).length > max) r.push(m); else r[r.length - 1] = c ? `${c} ${m}` : m; }
  return r.slice(0, 3);
}
const haut = (n: Noeud) => (n.type === 'decision' ? 100 : H);
function point(n: Noeud, cote: string): [number, number] {
  const h = haut(n);
  return cote === 't' ? [n.x, n.y] : cote === 'r' ? [n.x + L / 2, n.y + h / 2] : cote === 'l' ? [n.x - L / 2, n.y + h / 2] : [n.x, n.y + h];
}
/** Dessin vectoriel du diagramme, indépendant de l'écran. */
export function versSVG(d: Diagramme): string {
  if (!d.noeuds.length) return '<svg xmlns="http://www.w3.org/2000/svg"/>';
  const xs = d.noeuds.map((n) => n.x), ys = d.noeuds.map((n) => n.y);
  const x0 = Math.min(...xs) - L / 2 - 50, y0 = Math.min(...ys) - 20, w = Math.max(...xs) + L / 2 + 50 - x0, h = Math.max(...ys) + 120 - y0;
  const liens = d.liens.map((l) => {
    const a = d.noeuds.find((n) => n.id === l.source), b = d.noeuds.find((n) => n.id === l.target); if (!a || !b) return '';
    const [x1, y1] = point(a, l.sortie), [x2, y2] = point(b, l.entree); const cote = l.sortie === 'r' || l.sortie === 'l';
    const ext = l.sortie === 'l' ? Math.min(x1, x2) - 30 : Math.max(x1, x2) + 30;
    const c = l.sortie === l.entree && cote ? `H${ext} V${y2} H${x2}` : cote && (l.entree === 't' || l.entree === 'b') ? `H${x2} V${y2}` : cote ? `H${(x1 + x2) / 2} V${y2} H${x2}` : `V${(y1 + y2) / 2} H${x2} V${y2}`;
    return `<path d="M${x1} ${y1} ${c}" fill="none" stroke="#52605b" stroke-width="1.5" marker-end="url(#f)"/>${l.label ? `<text text-anchor="${l.sortie === 'l' ? 'end' : 'start'}" x="${l.sortie === 'l' ? x1 - 14 : cote ? x1 + 14 : x1 + 8}" y="${cote ? y1 - 6 : y1 + 16}" font-size="12">${echapper(l.label)}</text>` : ''}`;
  }).join('');
  const formes = d.noeuds.map((n) => {
    const k = haut(n), c = n.type === 'decision' ? `<path d="M${n.x} ${n.y} L${n.x + L / 2} ${n.y + k / 2} L${n.x} ${n.y + k} L${n.x - L / 2} ${n.y + k / 2}Z" fill="#fff" stroke="#1d2b27"/>` : `<rect x="${n.x - L / 2}" y="${n.y}" width="${L}" height="${k}" rx="${n.type === 'debut' ? 32 : 5}" fill="#fff" stroke="#1d2b27" ${n.type === 'transport' ? 'stroke-dasharray="6 3"' : n.type === 'stockage' ? 'stroke-width="3"' : ''}/>`;
    const t = couper(n.label, n.type === 'decision' ? 16 : 25); const y = n.y + k / 2 - ((t.length + 1) * 14) / 2 + 11;
    return c + `<text text-anchor="middle" font-size="13" font-weight="600">${t.map((x, i) => `<tspan x="${n.x}" y="${y + i * 14}">${echapper(x)}</tspan>`).join('')}</text><text x="${n.x}" y="${y + t.length * 14}" text-anchor="middle" font-size="10" fill="#52605b">${echapper(n.acteur)}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" font-family="Inter,Arial,sans-serif"><defs><marker id="f" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" fill="#52605b"/></marker></defs>${liens}${formes}</svg>`;
}
export function imprimerHTML(titre: string, societe: string, corps: string, detail = '') {
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; f.title = 'Impression';
  f.srcdoc = `<!doctype html><meta charset="utf-8"><title>${echapper(titre)}</title><style>@page{margin:14mm}body{font:12px/1.5 Arial,sans-serif;margin:0;color:#17231f}h1{font-size:19px;margin:0}h3{font-size:14px;margin:16px 0 4px;break-after:avoid}p{margin:4px 0 9px}li p,td p,th p{margin:0}.saut{break-before:page}.meta{color:#55635d;margin-bottom:16px}table{border-collapse:collapse;width:100%;margin:6px 0 12px}td,th{border:1px solid #b9c4bf;padding:5px 7px;text-align:left;vertical-align:top}tr{break-inside:avoid}th{width:38%}svg{width:100%;max-height:225mm}.orga{text-align:center}.rang{display:flex;gap:10px;justify-content:center;margin-top:14px}.poste{display:inline-block;border:1px solid #1d2b27;border-radius:5px;padding:8px 12px}.poste b,.poste small{display:block}</style><h1>${echapper(titre)}</h1><p class="meta">${[societe, detail, `imprimé le ${new Date().toLocaleDateString('fr-FR')}`].filter(Boolean).map(echapper).join(' · ')}</p>${corps}`;
  f.onload = () => { const w = f.contentWindow; if (!w) return; w.onafterprint = () => f.remove(); w.focus(); w.print(); };
  document.body.append(f);
}
export const imprimer = (d: Diagramme, societe: string) => imprimerHTML(d.nom, societe, versSVG(d), `version ${d.version}`);
