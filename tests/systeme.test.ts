import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { auditDe, COUVERTURE, KO, NOMBRES, NUMEROS, POINTS, statutNumero } from '../src/consultant/couverture';
import { donneesDemo } from '../src/demo/donnees';
import { aujourdhui, dansNJours } from '../src/metier/regles';
import { fichesActuelles, joursOuvres, manques, REGISTRES, registre } from '../src/metier/registres';
import * as S from '../src/metier/systeme';
import { THEMES } from '../src/metier/themes';
import { rubriques } from '../src/rubriques';
import { versHTML } from '../src/outils/texte';

const s = donneesDemo();
const texte = (code: string) => S.enVigueur(s.documents.find((d) => d.code === code)!)!.fige!.toLowerCase();

describe('couverture', () => {
  it('suit 101 points, sans oubli ni ajout', () => {
    expect(NOMBRES.reduce((t, [, n]) => t + n, 0)).toBe(101);
    expect(Object.keys(COUVERTURE).sort()).toEqual([...NUMEROS].sort()); expect(KO.every((k) => NUMEROS.includes(k))).toBe(true);
  });
  it('chaque preuve existe vraiment dans le système', () => {
    for (const [n, ps] of Object.entries(COUVERTURE)) { expect(ps.length, n).toBeGreaterThan(0); for (const p of ps) { const [a, b] = p.lien.split('/'); if (a === 'documents' && b) expect(s.documents.some((d) => d.code === b), `${n} ${b}`).toBe(true); if (a === 'r') expect(registre(b), `${n} ${b}`).toBeTruthy(); } }
  });
  it('l’audit interne vérifie les 101 points, chacun une seule fois', () => { expect(Object.values(POINTS).flat().sort()).toEqual([...NUMEROS].sort()); expect(Object.keys(POINTS).sort()).toEqual(THEMES.flatMap((t) => t.points.map((p) => p.id)).sort()); });
  it('un point retiré du programme est signalé au consultant', () => { const x = donneesDemo(); expect(NUMEROS.every((n) => auditDe(n, x))).toBe(true); x.themes.find((t) => t.id === 'lot')!.points.splice(0, 1); expect(NUMEROS.filter((n) => !auditDe(n, x))).toEqual(['4.6.1']); });
  it('une preuve retirée est signalée', () => { const x = donneesDemo(); x.fiches = x.fiches.filter((f) => f.registre !== 'veille'); expect(statutNumero('1.2.5', s)).toBe('ok'); expect(statutNumero('1.2.5', x)).toBe('manque'); });
  it('aucun registre ni document n’est orphelin', () => {
    const liens = new Set(Object.values(COUVERTURE).flat().map((p) => p.lien.split('/').slice(0, 2).join('/')));
    expect(REGISTRES.filter((r) => !liens.has(`r/${r.id}`)).map((r) => r.id)).toEqual(['culture']); // repris par la revue de direction
    for (const r of REGISTRES) { expect(s.documents.some((d) => d.code === r.document), r.id).toBe(true); expect(rubriques().some((x) => x.id === r.rubrique), r.id).toBe(true); }
  });
});

describe('contenu attendu', () => {
  const attendu: Record<string, string[]> = {
    'POL-01': ['écouter', 'environnement', 'culture de sécurité', 'sûrs, légaux', 'recette', 'objectifs'],
    'PRO-01': ['approuve', 'archivée', 'lisent', 'signé', 'droits d\'accès', 'durée de vie du produit plus un an', 'sans durée de vie', 'copié'],
    'PRO-02': ['possible', 'transmettre', 'prestataires', 'accord écrit', 'toutes les parties', 'marque d\'un client'], 'PRO-03': ['allergènes', 'pays', 'le client accepte', 'archivée', 'déclaration', 'ancien stock', 'lisibilité'],
    'PRO-04': ['dangers', 'fraude', 'brevet', 'vraie ligne', 'durée de vie', 'goûter', 'utilisation', 'étiquette'], 'PRO-05': ['certificat', 'accord écrit', 'haccp', 'audits', 'analyses', 'réclamations', 'service', 'zones d\'origine', 'authenticité', 'une fois par an'],
    'PRO-07': ['deux sens', 'quantités', 'dernière étape de fabrication', 'allergènes', 'ogm', 'échantillon', 'liste de tous les lots'], 'PRO-08': ['17025', 'client', 'bloquer', 'trois mois', 'alerte', 'comparés'],
    'PRO-09': ['biologiques', 'chimiques', 'physiques', 'allergènes', 'gravité', 'probabilité', 'limite', 'prouver', 'surveille', 'une fois par an', 'aide extérieure'], 'PRO-10': ['substitution', 'étiquetage', 'ajout caché', 'contrefaçon', 'emballage', 'plan', 'une fois par an', 'direction'],
    'PRO-12': ['marqué', 'confirmation écrite', 'risque pour la santé', 'détruire', 'usine', 'propriétaire', 'seule'], 'PRO-13': ['cause', 'qui', 'pour quand', 'vérifier plus tard', 'direction', 'fournisseur'],
    'PRO-14': ['équipe de crise', 'formé', 'jour et nuit', 'avocat', 'autorités', 'consommateur', 'presse', 'trois jours ouvrés', 'au moins un par an', 'chronomètre'], 'PRO-15': ['signatures', 'durée', 'formateur', 'contenu', 'questionnaire', 'nouvelle loi', 'fiche'],
    'PRO-16': ['tout le système', 'une fois par an', 'risque', 'traçabilité', 'permanence', 'jamais son propre travail', 'direction', 'action'], 'PRO-17': ['lois', 'recherche', 'bonnes pratiques', 'fraudes'], 'PRO-18': ['mesurables', 'moyens', 'une fois par an', 'trois jours ouvrés', 'nom ou d\'adresse', 'améliorations'],
  };
  for (const [c, mots] of Object.entries(attendu)) it(`${c} est complet`, () => expect(mots.filter((m) => !texte(c).includes(m))).toEqual([]));
  it('la revue de direction examine tous les sujets', () => expect(S.SECTIONS_REVUE.map((x) => x.id)).toEqual(expect.arrayContaining(['audits', 'clients', 'produits', 'actions', 'objectifs', 'culture', 'avant', 'changements', 'ameliorer', 'risques', 'moyens'])));
  it('la feuille de formation contient les cinq informations et les signatures', () => { const ids = registre('formations')!.champs.filter((c) => c.requis).map((c) => c.id); expect(ids).toEqual(expect.arrayContaining(['participants', 'signatures', 'date', 'duree', 'contenu', 'formateur', 'verif', 'resultat'])); });
  it('aucun numéro ni terme de référentiel dans les textes du client', () => {
    const lire = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => f.isDirectory() ? (f.name === 'consultant' ? [] : lire(`${d}/${f.name}`)) : /\.tsx?$/.test(f.name) ? [`${d}/${f.name}`] : []);
    for (const f of lire('src')) expect(readFileSync(f, 'utf8').match(/\bKO\b|[Ee]xigence n|\b[1-6]\.[1-8]\.[1-9]\b/), f).toBeNull();
  });
  it('n’emploie aucune longue phrase du texte officiel', () => {
    const off = process.env.NORME; if (!off) return; // texte sous droits : jamais dans le projet
    const mots = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' '); const suite = (m: string[]) => m.slice(7).map((_, i) => m.slice(i, i + 8).join(' '));
    const o = new Set(suite(mots(readFileSync(off, 'utf8')))); const notres = [...s.documents.map((d) => d.versions.at(-1)!.texte), ...THEMES.flatMap((t) => [t.test, t.pourquoi, ...t.points.map((p) => p.texte)]), ...REGISTRES.flatMap((r) => [r.aide, ...r.champs.map((c) => c.nom)])];
    expect(o.size).toBeGreaterThan(5000); expect(notres.flatMap((t) => suite(mots(t))).filter((x) => o.has(x))).toEqual([]);
  });
});

describe('enregistrements', () => {
  it('toutes les fiches de démonstration sont complètes et valables', () => { for (const f of s.fiches) expect(manques(registre(f.registre)!, f.valeurs, s), f.id).toEqual([]); for (const r of REGISTRES) expect(s.fiches.some((f) => f.registre === r.id), r.id).toBe(true); });
  it('une fiche signée se corrige sans perdre l’ancienne version', () => { const f = structuredClone(s.fiches[0]); const avant = f.valeurs; expect(() => S.corriger(f, {}, '', 'x')).toThrow(); S.corriger(f, { objet: 'neuf' }, 'erreur', 'Sofia Lopez'); expect(f.corrections[0].valeurs).toEqual(avant); expect(f.signee!.par).toBe('Sofia Lopez'); });
  const b = (r: string, v: Record<string, string>) => registre(r)!.bloque!(v, s).length;
  it('refuse les signatures qui n’auraient pas de sens', () => {
    expect(b('blocages', { decision: 'Libérer hors spécification' })).toBe(1); expect(b('blocages', { decision: 'Libérer hors spécification', accord: 'a.pdf' })).toBe(0);
    expect(b('formations', { participants: 'kb|sl', signatures: 'kb' })).toBe(1); expect(b('analyses', { conforme: 'Oui', valeur: '0,9', limite: '0,8' })).toBe(1); expect(b('plan', { accredite: 'Non' })).toBe(1); expect(b('organisme', { type: 'Rappel ou retrait', inutile: 'x' })).toBe(1); expect(b('postes', { personne: 'kb', signe: 'sl' })).toBe(1);
  });
  it('compte les jours ouvrés', () => { expect(joursOuvres('2026-12-18', '2026-12-23')).toBe(3); expect(joursOuvres('2026-12-19', '2026-12-21')).toBe(1); const e = registre('organisme')!.etat!; expect(e({ type: 'Rappel ou retrait', date: '2026-12-18', informe: '2026-12-24' }, s)[0]).toBe('danger'); });
  it('une ancienne évaluation ne réclame plus rien', () => { const x = donneesDemo(); const f = x.fiches.find((y) => y.id === 'ev-valmora')!; x.fiches.push({ ...structuredClone(f), id: 'n', valeurs: { ...f.valeurs, date: aujourdhui() } }); expect(fichesActuelles(registre('evaluations')!, x.fiches).filter((y) => y.valeurs.fournisseur === 'valmora').map((y) => y.id)).toEqual(['n']); });
});

describe('documents, formation, audits', () => {
  it('un auteur n’approuve pas son texte ; l’ancienne version est archivée et figée', () => {
    const d = structuredClone(s.documents.find((x) => x.code === 'PRO-13')!); const avant = S.enVigueur(d)!.fige; d.versions.push({ n: 2, etat: 'Brouillon', texte: 'Neuf {{Qualité}}', motif: 'm', auteur: 'Karim Benali', date: aujourdhui() });
    expect(S.approuver(d, 'Claire Morel', s)).toMatch(/relecture/); d.versions[1].etat = 'En relecture'; expect(S.approuver(d, 'Karim Benali', s)).toMatch(/auteur/); expect(S.approuver(d, 'Claire Morel', s)).toBeNull();
    expect(d.versions[0]).toMatchObject({ etat: 'Archivé', fige: avant }); expect(S.enVigueur(d)!.fige).toBe('Neuf Karim Benali'); expect(S.aLire(d, s)).toHaveLength(4);
  });
  it('compare deux versions', () => expect(S.differences('a\nb\nc', 'a\nx\nc').map((x) => x.t + x.ligne)).toEqual(['=a', '-b', '+x', '=c']));
  it('le texte affiché est échappé', () => expect(versHTML('<img src=x onerror=1>', {})).not.toContain('<img'));
  it('le tableau des formations voit les manques et les dates', () => { expect(S.competence(s, 'hp', 'pg-probleme').etat).toBe('manque'); expect(S.competence(s, 'kb', 'pg-crise').etat).toBe('bientot'); expect(S.competence(s, 'kb', 'pg-crise', dansNJours(100)).etat).toBe('perime'); expect(S.competence(s, 'hp', 'pg-audit').etat).toBe('sans'); });
  it('aucun auditeur ne vérifie son propre sujet', () => { for (const a of s.audits) for (const x of a.sections) expect(S.rolesDe(s.equipe.find((p) => p.id === x.auditeur)!)).not.toContain(x.responsable); });
  it('la liste à faire rappelle revue, exercice et formations', () => { const t = S.toutAFaire(s).map((x) => x.texte).join('|'); expect(t).toMatch(/revue de direction/); expect(t).toMatch(/exercice de retrait/); expect(t).toMatch(/Former Hugo Petit/); });
});
