import type { Etat } from '../metier/types';
import { echapper, versSVG } from './impression';

export function organigrammeHTML(s: Etat): string {
  const boite = (p: Etat['equipe'][number]) => `<div class="poste"><b>${echapper(p.role)}</b>${echapper(p.nom)}<small>remplacé par ${echapper(p.suppleant)}</small></div>`;
  const [tete, ...autres] = [...s.equipe].sort((a, b) => Number(b.role === 'Direction') - Number(a.role === 'Direction'));
  return `<div class="orga">${boite(tete)}<div class="rang">${autres.map(boite).join('')}</div></div>`;
}
export const NOMS_DESSINS: Record<string, string> = { diagramme: 'Diagramme', organigramme: 'Organigramme' };
const gras = (t: string) => echapper(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
export const dessins = (s: Etat): Record<string, string> => ({ diagramme: s.diagrammes[0] ? `<div class="dessin">${versSVG(s.diagrammes[0])}</div>` : '', organigramme: organigrammeHTML(s) });
/** Mise en forme simple et sûre : tout le texte est échappé. */
export function versHTML(texte: string, d: Record<string, string>): string {
  let r = '', liste = '', lignes = 0;
  const fermer = () => { if (lignes) { r += '</tbody></table>'; lignes = 0; } if (liste) { r += `</${liste}>`; liste = ''; } };
  const item = (type: string, t: string) => { if (liste !== type) { fermer(); r += `<${type}>`; liste = type; } r += `<li><p>${gras(t)}</p></li>`; };
  for (const l of texte.split('\n')) {
    const num = l.match(/^\d+\. (.*)/), dessin = l.match(/^\[\[(\w+)\]\]$/);
    const cases = l.match(/^\| (.*) \|$/);
    if (cases) { if (!lignes) { fermer(); r += '<table><tbody>'; } const b = lignes++ ? 'td' : 'th'; r += `<tr>${cases[1].split(' | ').map((x) => `<${b}><p>${gras(x.trim())}</p></${b}>`).join('')}</tr>`; continue; }
    if (lignes) fermer();
    if (l.startsWith('- ')) item('ul', l.slice(2));
    else if (num) item('ol', num[1]);
    else { fermer(); if (l.startsWith('## ')) r += `<h3>${gras(l.slice(3))}</h3>`; else if (dessin) r += d[dessin[1]] ?? ''; else if (l.trim()) r += `<p>${gras(l)}</p>`; }
  }
  fermer(); return r;
}
