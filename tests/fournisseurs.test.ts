import { describe, expect, it } from 'vitest';
import { donneesDemo } from '../src/demo/donnees';
import { systemeNeuf } from '../src/demo/neuf';
import { VERSION_TEXTES } from '../src/demo/documents';
import * as F from '../src/metier/fournisseurs';
import { migrer } from '../src/metier/migration';
import { aujourdhui, classer, dansNJours, manquesDanger, niveauApres, peutFournir } from '../src/metier/regles';
import { registre } from '../src/metier/registres';
import * as V from '../src/metier/suivi';
import type { Danger, Fournisseur } from '../src/metier/types';

const s = donneesDemo(); const f = (id: string, e = s) => e.fournisseurs.find((x) => x.id === id)!;
const neuf = () => systemeNeuf({ societe: 'X', profil: { adresse: 'a', activite: 'b', stockage: 'c' }, modele: 0, equipe: [{ id: 'a', nom: 'A', role: 'Direction', autresRoles: ['Achats'], suppleant: 'B', tel: '1' }, { id: 'b', nom: 'B', role: 'Qualité', autresRoles: ['Logistique'], suppleant: 'A', tel: '2' }] });

describe('pièces', () => {
  it('une pièce reçue n’est pas une pièce vérifiée', () => {
    const p = { nom: 'x', pourquoi: '' }; expect(F.statutPiece(p)).toBe('manquante'); expect(F.statutPiece({ ...p, demandee: aujourdhui() })).toBe('demandee'); expect(F.statutPiece({ ...p, date: aujourdhui() })).toBe('a-verifier');
    const avis = { date: aujourdhui(), par: 'x', ok: true, note: '' }; expect(F.statutPiece({ ...p, date: aujourdhui(), avis })).toBe('ok'); expect(F.statutPiece({ ...p, date: aujourdhui(), avis: { ...avis, ok: false } })).toBe('refusee'); expect(F.statutPiece({ ...p, date: aujourdhui(), avis, expire: dansNJours(-1) })).toBe('expiree');
  });
  it('la liste dépend du certificat, du pays, du produit et du risque', () => {
    const e = donneesDemo(); const x = f('valmora', e); const noms = () => F.piecesDe(x, e).map((p) => p.nom); x.pieces = [];
    expect(noms()).not.toContain('Rapport d’audit récent, à défaut de certificat'); x.certificats = []; expect(noms()).toContain('Rapport d’audit récent, à défaut de certificat');
    x.pays = 'Espagne'; expect(noms()).not.toContain("Documents d'importation et règles du pays"); x.pays = 'Turquie'; expect(noms()).toContain("Documents d'importation et règles du pays"); expect(noms()).not.toContain('Essais de migration');
    expect(F.piecesDe({ ...x, type: 'Laboratoire' } as Fournisseur, e).map((p) => p.nom)).toContain('Attestation et liste d’accréditation');
  });
  it('une nouvelle version garde l’ancienne et redemande une lecture', () => { const e = donneesDemo(); const x = f('valmora', e); F.recevoir(x, e, 'Essai', 'a.pdf', '2026-01-01'); F.surPiece(x, e, 'Essai', (p) => { p.avis = { date: '2026-01-02', par: 'k', ok: true, note: '' }; }); F.recevoir(x, e, 'Essai', 'b.pdf'); const p = x.pieces.at(-1)!; expect(p.anciennes).toMatchObject([{ fichier: 'a.pdf' }]); expect(F.statutPiece(p)).toBe('a-verifier'); });
  it('la demande cite seulement ce qui manque, dans les deux langues', () => { const e = donneesDemo(); const x = f('valmora', e); x.pieces = x.pieces.filter((p) => p.nom !== 'Questionnaire fournisseur'); const fr = F.messageDemande(x, e, 'fr', '2027-01-15').texte; expect(fr).toContain('- Questionnaire fournisseur'); expect(F.messageDemande(x, e, 'en', '2027-01-15').texte).toContain('- Supplier questionnaire'); const bon = x.pieces.find((p) => F.statutPiece(p) === 'ok'); if (bon) expect(fr).not.toContain(`- ${bon.nom}`); });
  it('reconnaît un fichier, et ne devine pas en cas de doute', () => { const n = F.piecesDe(f('valmora'), s).map((p) => p.nom); expect(F.devinerPiece('questionnaire_valmora_2026.pdf', n)).toBe('Questionnaire fournisseur'); expect(F.devinerPiece('scan0001.pdf', n)).toBe(''); });
  it('ajoute des mois sans dépasser la fin du mois', () => { expect(F.plusMois('2026-01-31', 1)).toBe('2026-02-28'); expect(F.plusMois('2026-12-26', 12)).toBe('2027-12-26'); });
});
describe('fournisseur', () => {
  it('un accord de client terminé ne suffit plus', () => { const x = structuredClone(f('lindaro')); expect(peutFournir(x, 'huile', 'tadier').ok).toBe(true); x.accords.forEach((a) => { a.fin = dansNJours(-1); }); expect(peutFournir(x, 'huile', 'tadier').ok).toBe(false); });
  it('un certificat suspendu ne compte pas', () => { const x = structuredClone(f('valmora')); x.certificats.forEach((c) => { c.suspendu = '2026-01-01'; }); expect(peutFournir(x, 'tomate', 'lorval').ok).toBe(false); });
  it('les notes proposées viennent des faits et restent entre 1 et 4', () => { for (const x of s.fournisseurs) for (const n of F.proposerNotes(x, s)) { expect(Number(n.note)).toBeGreaterThanOrEqual(1); expect(Number(n.note)).toBeLessThanOrEqual(4); expect(n.raison).toBeTruthy(); expect(registre('evaluations')!.champs.some((c) => c.id === n.id && c.type === 'note')).toBe(true); } });
});
describe('risques et lots', () => {
  const d: Danger = { id: '1', etapeId: 'x', famille: 'x', type: 'Biologique', texte: 'x', gravite: 4, probabilite: 3, justification: 'x', mesure: '', limite: '', preuveLimite: '', surveillance: '', siEcart: '' };
  it('classe la mesure par des questions simples', () => {
    expect(classer(d)).toBe('À résoudre'); expect(classer({ ...d, mesure: 'm' })).toBe('À classer'); expect(classer({ ...d, probabilite: 1, gravite: 1 })).toBe('Règles habituelles'); expect(classer({ ...d, mesure: 'm', questions: { suite: true } })).toBe('Traité à une étape suivante');
    expect(classer({ ...d, mesure: 'm', questions: { suite: false, mesurable: true } })).toBe('Point critique'); expect(classer({ ...d, mesure: 'm', questions: { suite: false, mesurable: false } })).toBe('Mesure renforcée');
    expect(manquesDanger(d).length).toBeGreaterThan(0); expect(niveauApres({ ...d, apres: 1 })).toBe('moyen'); expect(niveauApres(d)).toBe('eleve');
  });
  it('la vue d’ensemble couvre chaque produit, et montre ce qui n’est pas étudié', () => { const v = V.vueRisques(s); expect(v).toHaveLength(s.produits.filter((p) => !p.archive).length); v.forEach((x) => expect(x.cellules).toHaveLength(V.COLONNES_RISQUE.length)); const e = donneesDemo(); e.etudes = []; expect(V.vueRisques(e)[0].cellules[0].niveau).toBeFalsy(); });
  it('toutes les quantités d’un lot sont réparties', () => { const l = s.lots[0]; expect(V.repartition(l.numero, s).reduce((t, x) => t + x.valeur, 0)).toBe(l.achete); });
  it('les analyses forment des courbes datées', () => { const t = V.tendances(s); expect(t.length).toBeGreaterThan(0); expect(t[0].message).toBeTruthy(); });
  it('un système vide s’affiche sans erreur', () => { const e = neuf(); expect(V.vueRisques(e)).toEqual([]); expect(V.tendances(e)).toEqual([]); expect(F.chiffres(e).total).toBe(0); });
});
it('une sauvegarde plus ancienne est complétée sans rien perdre', () => {
  const e = donneesDemo() as unknown as Record<string, unknown> & ReturnType<typeof donneesDemo>; const x = f('valmora', e) as unknown as Record<string, unknown>; const { id: _, ...c } = f('valmora').certificats[0]; delete x.certificats; x.certificat = c;
  for (const k of ['reglesPieces', 'referentiels', 'piecesLivraison', 'textes']) delete e[k]; e.bibliotheque = [{ type: 'Physique', texte: 'À moi', mesure: '', limite: '', preuveLimite: '', surveillance: '' }];
  const n = migrer(e); expect(f('valmora', n).certificats).toMatchObject([c]); expect(n.bibliotheque[0].texte).toBe('À moi'); expect(n.bibliotheque.length).toBeGreaterThan(30); expect(n.reglesPieces.length).toBeGreaterThan(20); expect(n.textes).toBeLessThan(VERSION_TEXTES);
});
