import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { donneesDemo } from '../src/demo/donnees';
import { systemeNeuf } from '../src/demo/neuf';
import { appliquer, configurer, manques, registre, REGISTRES } from '../src/metier/registres';
import * as S from '../src/metier/systeme';
import type { Formulaire } from '../src/metier/types';
import * as A from '../src/metier/audit';
import { papier } from '../src/ecrans/Audit';
import { versTexte } from '../src/outils/EditeurTexte';
import * as B from '../src/stockage/base';
import { changements, decouper, estEtat, recomposer } from '../src/stockage/decoupe';
import { creerZip, lireZip } from '../src/stockage/sauvegarde';

const memoriser = (o: B.Objet[], m = new Map<string, { json: string; rev: number; n: number }>()) => { for (const x of o) if (x.supprime) m.delete(x.cle); else m.set(x.cle, { json: JSON.stringify(x.v), rev: x.rev, n: x.n }); return m; };
const fichier = (t: string): B.FichierBase => ({ id: 'f1', nom: 'bulletin é.pdf', type: 'application/pdf', taille: new TextEncoder().encode(t).length, date: '', par: 'x', contenu: new Blob([t]) });

describe('base locale', () => {
  it('découpe et recompose sans rien perdre', () => { const e = donneesDemo(); const { objets } = changements(new Map(), e, 'x'); expect(objets).toHaveLength(decouper(e).size); expect(estEtat(e)).toBe(true); expect(JSON.parse(JSON.stringify(recomposer(objets)))).toEqual(JSON.parse(JSON.stringify(e))); });
  it('n’écrit que la fiche modifiée, avec sa trace', () => {
    const e = donneesDemo(); const c = memoriser(changements(new Map(), e, 'x').objets); expect(changements(c, e, 'x').objets).toEqual([]); e.clients[1].nom = 'Neuf';
    const r = changements(c, e, 'Karim'); expect(r.objets.map((o) => [o.cle, o.rev])).toEqual([['clients/tadier', 2]]); expect(r.traces[0]).toMatchObject({ action: 'modification', par: 'Karim', avant: { nom: 'Grossiste Tadier' } });
  });
  it('une suppression laisse une marque, jamais un trou', () => { const e = donneesDemo(); const c = memoriser(changements(new Map(), e, 'x').objets); e.diagrammes = []; const { objets } = changements(c, e, 'x'); expect(objets[0]).toMatchObject({ cle: 'diagrammes/flux', supprime: true, rev: 2 }); expect(recomposer(objets).diagrammes).toEqual([]); });
  it('écrit et relit dans IndexedDB, et remplace tout ou rien', async () => {
    const { objets, traces } = changements(new Map(), donneesDemo(), 'x'); await B.ecrire(objets, traces); expect(await B.lireObjets()).toHaveLength(objets.length); expect((await B.lireJournal(5))).toHaveLength(5);
    await expect(B.remplacerTout([{ cle: 'a', v: () => 1 } as unknown as B.Objet], [], [])).rejects.toBeTruthy(); expect(await B.lireObjets()).toHaveLength(objets.length);
  });
  it('sauvegarde et restaure tout, fichiers compris', async () => { const e = donneesDemo(); const z = await creerZip(e, [{ cle: 'a', date: 'd', par: 'p', action: 'création' }], [fichier('bonjour')]); const r = lireZip(z); expect(r.etat).toEqual(JSON.parse(JSON.stringify(e))); expect(await r.fichiers[0].contenu.text()).toBe('bonjour'); expect(r.journal).toHaveLength(1); });
  it('refuse une sauvegarde abîmée ou étrangère', async () => { expect(() => lireZip(strToU8('non'))).toThrow(/lisible/); expect(() => lireZip(zipSync({ a: strToU8('x') }))).toThrow(/pas une sauvegarde/); const z = unzipSync(await creerZip(donneesDemo(), [], [fichier('bonjour')])); delete z[Object.keys(z).find((k) => k.startsWith('fichiers/'))!]; expect(() => lireZip(zipSync(z))).toThrow(/manquant/); });
});

describe('adaptation', () => {
  const s = donneesDemo(); const perso: Formulaire = { id: 'perso-1', rubrique: 'controles', titre: 'Réception', aide: '', qui: 'Logistique', garder: '5 ans', document: 'PRO-06', champs: [{ id: 'sujet', nom: 'Lot', type: 'texte', requis: true }, { id: 't', nom: 'Température', type: 'nombre', max: 4 }, { id: 'p', nom: 'Propre', type: 'oui', alerte: true }] };
  it('un registre créé contrôle ses limites', () => { const r = appliquer(undefined, perso); expect(r.etat!({ t: '5' }, s)[0]).toBe('danger'); expect(r.probleme!({ t: '5', p: 'Non' }, s)).toBe('Hors limite : Température, Propre'); expect(r.probleme!({ t: '4', p: 'Oui' }, s)).toBeNull(); configurer([perso]); expect(registre('perso-1')?.titre).toBe('Réception'); configurer([]); expect(registre('perso-1')).toBeUndefined(); });
  it('on ne peut pas casser un registre fourni', () => { const b = REGISTRES.find((r) => r.id === 'blocages')!; const r = appliquer(b, { ...perso, id: 'blocages', champs: [{ id: 'decision', nom: 'Verdict', type: 'choix', options: ['Donner'], masque: true }] }); expect(r.champs.map((c) => c.id).sort()).toEqual(b.champs.map((c) => c.id).sort()); const d = r.champs.find((c) => c.id === 'decision')!; expect(d).toMatchObject({ nom: 'Verdict', requis: true, masque: false }); expect(d.options).toEqual([...b.champs.find((c) => c.id === 'decision')!.options!, 'Donner']); expect(manques(r, { decision: 'Libérer hors spécification' }, s).join()).toMatch(/propriétaire/); });
  it('l’éditeur rend notre format', () => { const t = (text: string, bold = false) => ({ type: 'text', text, ...(bold ? { marks: [{ type: 'bold' }] } : {}) }); const p = (...c: object[]) => ({ type: 'paragraph', content: c }); expect(versTexte({ type: 'doc', content: [{ type: 'heading', content: [t('Titre')] }, p(t('Un '), t('mot', true)), { type: 'orderedList', content: [{ type: 'listItem', content: [p(t('a'))] }, { type: 'listItem', content: [p(t('b'))] }] }, { type: 'dessin', attrs: { quoi: 'diagramme' } }, { type: 'table', content: [{ type: 'tableRow', content: [{ type: 'tableHeader', content: [p(t('x'))] }, { type: 'tableHeader', content: [p(t('y'))] }] }] }] })).toBe('## Titre\nUn **mot**\n1. a\n2. b\n[[diagramme]]\n| x | y |'); });
});

describe('client neuf', () => {
  const neuf = () => systemeNeuf({ societe: 'Neuf', profil: { adresse: 'a', activite: 'Nous vendons du savon.', stockage: 'Un prestataire stocke.' }, modele: 0, equipe: [{ id: 'a', nom: 'Ana', role: 'Direction', autresRoles: ['Achats'], suppleant: 'Bob', tel: '1' }, { id: 'b', nom: 'Bob', role: 'Qualité', autresRoles: ['Logistique'], suppleant: 'Ana', tel: '2' }] });
  it('ne contient aucune donnée de l’exemple', () => { const t = JSON.stringify(neuf()); expect(t).not.toMatch(/Albérac|Karim|Claire Morel|Sofia|Hugo Petit|Lorval|Valmora|Ferrand|Borealis/); expect(estEtat(neuf())).toBe(true); });
  it('tous les textes s’approuvent à deux personnes, noms remplis', () => { const s = neuf(); for (const d of s.documents) { d.versions[0].etat = 'En relecture'; expect(S.approuver(d, 'Ana', s), d.code).toBeNull(); expect(S.enVigueur(d)!.fige).not.toMatch(/\{\{/); } expect(S.enVigueur(s.documents.find((d) => d.code === 'MAN-01')!)!.fige).toMatch(/savon[\s\S]*Achats : Ana/); });
  it('l’audit est prêt, avec des auditeurs indépendants', () => { const s = neuf(); expect(s.audits).toHaveLength(1); for (const x of s.audits[0].sections) expect(S.rolesDe(s.equipe.find((p) => p.id === x.auditeur)!)).not.toContain(x.responsable); });
  it('un changement de personne signale les documents concernés', () => { const s = donneesDemo(); expect(s.documents.filter((d) => S.nomsPerimes(d, s))).toEqual([]); s.equipe[1].nom = 'Autre'; expect(s.documents.filter((d) => S.nomsPerimes(d, s)).length).toBeGreaterThan(10); });
});

describe('audit interne', () => {
  const remplir = (s: ReturnType<typeof donneesDemo>) => { const a = s.audits.find((x) => !x.fait)!; for (const x of a.sections) { x.vu = 'Vu'; x.exemples = A.choixExemples(x.exemple, s).slice(0, A.attendus(x, s)).map((y) => y.id); for (const p of x.points) p.resultat = 'oui'; } a.conclusion = 'Bien'; a.transmisA = ['cm']; const d = new Date(); s.retraits.push({ id: 'r1', lot: 'VAL-2291', exercice: true, debut: d.toISOString(), fin: d.toISOString(), retrouve: { lorval: 640, tadier: 260, mirepin: 108 }, etapes: [], conclusion: 'Bien', ameliorer: 'Rien' } as unknown as typeof s.retraits[number]); for (const x of a.sections) x.exemples = A.choixExemples(x.exemple, s).slice(0, A.attendus(x, s)).map((y) => y.id); return a; };
  it('ne se termine que complet, prouvé et présenté à la direction', () => {
    const s = donneesDemo(); const a = remplir(s); expect(A.resteAudit(a, s)).toEqual([]); a.transmisA = ['kb']; expect(A.resteAudit(a, s).join()).toMatch(/direction/); a.transmisA = ['cm'];
    const x = a.sections[3]; delete x.points[0].resultat; expect(A.resteSection(x, a, s)).toEqual(['1 point(s) à voir']); x.points[0].resultat = 'ecart'; expect(A.resteSection(x, a, s).join()).toMatch(/expliquer/); x.points[0].note = 'Un client oublié'; x.vu = ' '; expect(A.resteSection(x, a, s)).toEqual(['écrire ce qui a été vu']); x.vu = 'Vu'; x.exemples = []; expect(A.resteSection(x, a, s).join()).toMatch(/exemple/);
  });
  it('refuse un auditeur du sujet ou non formé, accepte une personne extérieure nommée', () => { const s = donneesDemo(); const a = remplir(s), x = a.sections[3]; x.auditeur = 'hp'; expect(A.resteSection(x, a, s).join()).toMatch(/propre travail/); a.sections[0].auditeur = 'hp'; expect(A.resteSection(a.sections[0], a, s).join()).toMatch(/former/); x.auditeur = A.EXTERNE; expect(A.resteSection(x, a, s)).toEqual(['choisir l’auditeur']); a.externe = 'Cabinet, auditeur qualifié'; expect(A.resteSection(x, a, s)).toEqual([]); });
  it('pas de « conforme » sans exercice ni test de l’année', () => { const s = donneesDemo(); const a = remplir(s); s.retraits = []; a.sections[5].exemples = []; expect(A.resteSection(a.sections[5], a, s).join()).toMatch(/exercice de retrait/); a.sections[5].points[3].resultat = 'ecart'; a.sections[5].points[3].note = 'Pas fait'; expect(A.resteSection(a.sections[5], a, s)).toEqual([]); s.fiches = s.fiches.filter((f) => f.registre !== 'tracabilite'); expect(A.resteSection(a.sections[3], a, s).join()).toMatch(/test de traçabilité/); });
  it('chaque écart devient un problème, une seule fois', () => { const s = donneesDemo(); const a = remplir(s); let n = 900; const p = a.sections[1].points; p[0].resultat = p[1].resultat = 'ecart'; p[0].note = 'Un'; p[1].note = 'Deux'; p[1].problemeId = 'P-1'; const avant = s.problemes.length; A.terminer(s, a.id, () => `P-${n++}`); expect(s.problemes).toHaveLength(avant + 1); expect(s.problemes[0]).toMatchObject({ id: 'P-900', titre: 'Un', origine: a.id }); expect(a.fait).toBeTruthy(); });
  it('montre les faits du lot', () => { const s = donneesDemo(); expect(A.faitsExemple('lot', 'VAL-2291', s).faits.join(' ')).toMatch(/Clients : .*Lorval.*Acheté/s); });
  it('le PDF contient tous les points et protège le texte', () => { const s = donneesDemo(); const a = s.audits[0]; a.conclusion = '<b>x</b>'; const h = papier(a, s); expect(h).not.toContain('<b>x'); expect(h.match(/☐ Conforme/g)!.length).toBe(A.comptes(a).total - A.comptes(a).vus); });
  it('reprend les anciennes données sans perdre ce qui a été fait', () => {
    const s = donneesDemo(); const q = (reponse?: 'oui' | 'ecart') => [{ question: 'Ancienne ?', reponse, preuve: reponse ? 'Preuve' : '', problemeId: reponse === 'ecart' ? 'P-3' : undefined }];
    const v = { ...s, themes: [{ id: 'crise', titre: 'Crise', responsable: 'Qualité', annuel: true, pourquoi: '', questions: ['Ancienne ?'] }, { id: 'moi', titre: 'Mon sujet', responsable: 'Achats', annuel: true, pourquoi: 'x', questions: ['Mon point ?'] }], audits: [{ id: 'a', theme: 'crise', prevu: '2026-01-01', auditeur: 'cm', fait: '2026-01-02', reponses: q('ecart'), conclusion: 'ok', transmisA: ['cm'] }, { id: 'b', theme: 'moi', prevu: '2027-01-01', auditeur: 'cm', reponses: q(), conclusion: '', transmisA: [] }] } as unknown as typeof s;
    const r = A.migrer(v); expect(r.themes.map((t) => t.id)).toContain('moi'); expect(r.themes).toHaveLength(12); expect(r.audits).toHaveLength(2); expect(r.audits[0]).toMatchObject({ id: 'a', fait: '2026-01-02', sections: [{ vu: 'Preuve', points: [{ resultat: 'ecart', problemeId: 'P-3' }] }] }); expect(r.audits[1].sections).toHaveLength(12); expect(JSON.stringify(A.migrer(structuredClone(r)))).toBe(JSON.stringify(r));
  });
});
