// Cas difficiles : ce qui doit être refusé, préparé ou signalé.
import { describe, expect, it } from 'vitest';
import { COUVERTURE, statutNumero } from '../src/consultant/couverture';
import { donneesDemo } from '../src/demo/donnees';
import * as E from '../src/metier/enchainements';
import { migrer } from '../src/metier/migration';
import * as R from '../src/metier/regles';
import { manques, registre } from '../src/metier/registres';
import type { Etat, Retrait } from '../src/metier/types';

const s = () => donneesDemo(); const j = R.aujourdhui();
const liv = (x: Partial<Parameters<typeof E.peutLivrer>[1]> = {}) => ({ lot: 'VAL-2304', clientId: 'lorval', quantite: 10, transporteurId: 'borealis', date: j, ...x });
const signer = (e: Etat, registre: string, valeurs: Record<string, string>, id = registre + Math.random()) => { e.fiches.push({ id, registre, valeurs, creee: j, par: 'kb', corrections: [], signee: { date: j, par: 'Karim Benali' } }); return id; };

describe('livrer', () => {
  it('livraison normale : rien à redire', () => expect(E.peutLivrer(s(), liv())).toEqual({ interdit: [], exception: [] }));
  it('jamais plus que le stock', () => { expect(E.peutLivrer(s(), liv({ quantite: 501 })).interdit.join()).toMatch(/Il reste 500/); expect(E.peutLivrer(s(), liv({ quantite: 500 })).interdit).toEqual([]); });
  it('modifier une livraison ne compte pas deux fois sa quantité', () => expect(E.peutLivrer(s(), liv({ quantite: 800, sauf: 'L-1202' })).interdit).toEqual([]));
  it('fournisseur bloqué, certificat expiré : seulement par exception', () => {
    const a = s(); a.fournisseurs[0].decision.statut = 'bloque'; expect(E.peutLivrer(a, liv()).exception.length).toBeGreaterThan(0); expect(E.peutAcheter(a, 'valmora', 'tomate').exception.join()).toMatch(/bloqué/);
    const b = s(); b.fournisseurs[0].certificats[0].echeance = R.dansNJours(-1); expect(E.peutLivrer(b, liv()).exception.length).toBeGreaterThan(0);
  });
  it('certificat qui ne couvre pas le produit', () => { const a = s(); a.lots.push({ numero: 'PV', produitId: 'poivron', fournisseurId: 'valmora', achete: 10 }); expect(E.peutLivrer(a, liv({ lot: 'PV' })).exception.join()).toMatch(/ne couvre pas/); });
  it('transporteur sans certificat ni contrat', () => { const a = s(); a.fournisseurs.find((f) => f.id === 'borealis')!.certificats = []; expect(E.peutLivrer(a, liv()).exception).toEqual([]); a.fiches = a.fiches.filter((f) => f.id !== 'ctr-borealis'); expect(E.peutLivrer(a, liv()).exception.join()).toMatch(/ni certificat/); });
  it('la limite d’un client ne vaut que pour lui', () => {
    const a = s(); a.clients[0].analyses = [{ id: 'x', produitId: 'tomate', parametre: 'Listeria', limite: '10 UFC/g', rythme: 'Chaque lot' }]; expect(E.peutLivrer(a, liv()).exception.join()).toMatch(/sans résultat/);
    signer(a, 'analyses', { lot: 'VAL-2304', parametre: 'Listeria', valeur: '40', unite: 'UFC/g', conforme: 'Oui', recu: j }); expect(E.peutLivrer(a, liv()).exception.join()).toMatch(/dépasse la limite de ce client/); expect(E.peutLivrer(a, liv({ clientId: 'mirepin' })).exception).toEqual([]);
  });
  it('seules la qualité, la direction ou leur remplaçant décident', () => { const a = s(); expect(E.habilite(a, 'Karim Benali')).toBe(true); expect(E.habilite(a, 'Hugo Petit')).toBe(a.equipe.some((p) => ['Qualité', 'Direction'].includes(p.role) && p.suppleant === 'Hugo Petit')); });
});

describe('blocage', () => {
  it('une fiche non signée bloque ; seule une libération libère', () => {
    for (const [d, bloque] of [['Détruire', true], ['Renvoyer', true], ['Trier ou retravailler', true], ['Libérer, produit conforme', false], ['Libérer hors spécification', false]] as const) { const a = s(); const id = E.preparerBlocage(a, 'VAL-2304', 'Doute'); expect(E.peutLivrer(a, liv()).interdit.join()).toMatch(/bloqué/); const f = a.fiches.find((x) => x.id === id)!; Object.assign(f.valeurs, { decision: d, fin: j }); f.signee = { date: j, par: 'kb' }; expect(E.blocageDe(a, 'VAL-2304').bloque, d).toBe(bloque); }
  });
  it('un ancien tri n’empêche pas une libération plus récente', () => { const a = s(); signer(a, 'blocages', { lot: 'VAL-2304', decision: 'Trier ou retravailler', fin: R.dansNJours(-3) }); expect(E.blocageDe(a, 'VAL-2304').bloque).toBe(true); signer(a, 'blocages', { lot: 'VAL-2304', decision: 'Libérer, produit conforme', fin: j }); expect(E.blocageDe(a, 'VAL-2304').bloque).toBe(false); });
  it('la logistique ne signe pas une libération', () => { const a = s(); const v = a.fiches.find((f) => f.id === 'bl-1')!.valeurs; expect(manques(registre('blocages')!, v, a)).toEqual([]); a.equipe.forEach((p) => { p.suppleant = p.nom; }); a.moi = 'Hugo Petit'; expect(manques(registre('blocages')!, v, a).join()).toMatch(/ne peut pas signer/); });
});

describe('spécification par client', () => {
  it('la demande d’un client ne change ni la base ni les autres', () => {
    const a = s(); const p = a.produits.find((x) => x.id === 'tomate')!, base = structuredClone(p.spec), af = a.affaires[0]; const pv = { date: j, par: 'kb', note: 'E-mail', fichier: 'a.pdf' }; af.lignes[0].etat = 'accepte'; af.lignes[1].etat = 'derogation'; af.lignes[1].preuve = pv;
    expect(R.appliquerAffaire(p, af, 'kb')).toBe(5); expect(p.spec).toEqual(base); expect(R.specPour(p, 'mirepin').spec).toEqual(base); const n = R.specPour(p, 'lorval', 'valmora'); expect(n.version).toBe(5); expect(n.spec.find((l) => l.id === 'sel')!.client).toBe('0,8 % maximum'); expect(n.spec.find((l) => l.id === 'metal')!.accord).toEqual(pv); expect(R.ecartsSpec(n.spec)).toEqual([]);
    expect(E.aRevoir(a).some((x) => /Faire accepter la version 5/.test(x.texte))).toBe(true);
  });
});

describe('retrait', () => {
  it('un vrai retrait pendant un exercice prépare tout', () => {
    const a = s(); E.lancerRetrait(a, 'VAL-2291', 'Exercice', true, 'P-900'); expect(E.blocageDe(a, 'VAL-2291').bloque).toBe(false); const r = E.lancerRetrait(a, 'VAL-2291', 'Verre', false, 'P-901');
    expect(a.retraits).toHaveLength(2); expect(E.blocageDe(a, 'VAL-2291').bloque).toBe(true); const l = a.fiches.filter((f) => r.fiches!.includes(f.id)).map((f) => f.registre).sort(); expect(l).toEqual(['blocages', 'infos-client', 'infos-client', 'infos-client', 'organisme']); expect(a.problemes[0]).toMatchObject({ id: 'P-901', gravite: 'Santé', lot: 'VAL-2291' });
  });
  it('vide, il ne prouve rien', () => { const a = s(); const r = E.lancerRetrait(a, 'VAL-2291', 'Exercice', true, 'P-900') as Retrait; r.fin = new Date().toISOString(); expect(E.retraitComplet(r, a)).toBe(false); expect(statutNumero('5.5.2', a)).toBe('manque'); r.etapes.forEach((e, i) => { if (i) e.faite = r.fin; else e.sans = 'Pas de presse'; }); r.retrouve = { lorval: 0, tadier: 260, mirepin: 108 }; r.conclusion = r.ameliorer = 'Vu'; expect(E.resteRetrait(r, a)).toEqual([]); });
});

describe('problèmes', () => {
  it('ne se termine ni sans cause, ni sans preuve, ni sans réponse', () => {
    const a = s(); const p = a.problemes[0]; expect(E.resteProbleme({ ...p, causes: [], reponse: undefined, jugement: undefined }, a).join()).toMatch(/fondée.*réponse au client.*cause/); p.actions[0].efficace = true; p.envoiFournisseur = { date: j, par: 'kb', note: 'E-mail' }; expect(E.resteProbleme(p, a)).toEqual([]); delete p.actions[0].preuve; expect(E.resteProbleme(p, a)).toEqual(['garder une preuve de chaque action']);
  });
  it('action inefficace : il en faut une autre', () => { const a = s(); const p = a.problemes[0]; p.actions[0].efficace = false; expect(E.resteProbleme(p, a).join()).toMatch(/nouvelle action/); });
  it('risque pour la santé : chaque client du lot est informé', () => { const a = s(); const p = a.problemes[0]; p.gravite = 'Santé'; expect(E.resteProbleme(p, a).join()).toMatch(/informer 3 client/); });
  it('reconnaît une réclamation répétée', () => { const a = s(); const p = a.problemes[0]; a.problemes.push({ ...p, id: 'x1' }, { ...p, id: 'x2' }, { ...p, id: 'x3', categorie: 'Étiquette' }); expect(E.repetitions(p, a)).toHaveLength(2); });
});

describe('changements', () => {
  it('nom, permanence, prestataire', () => {
    const a = s(); const t = () => E.aRevoir(a).map((x) => x.texte).join('\n'); expect(t()).not.toMatch(/organisme/); a.societe = 'Autre nom'; expect(t()).toMatch(/Prévenir l’organisme/); expect(statutNumero('1.2.7', a)).toBe('manque');
    a.fiches = a.fiches.filter((f) => f.registre !== 'permanences'); expect(E.trousPermanence(a)).toEqual([j]);
  });
  it('emballage changé : preuve du premier lot', () => { const a = s(); const v = { ...a.fiches.find((f) => f.id === 'emb-boite')!.valeurs, changement: 'Nouveau vernis' }; expect(manques(registre('emballages')!, v, a).join()).toMatch(/premier lot/); });
  it('l’ancien stock saisi devient un comptage', () => { const a = s() as Etat; const l = a.lots[0] as Etat['lots'][number] & { stock?: number }; delete l.compte; l.stock = 180; const b = migrer(structuredClone(a)); expect(R.bilan(b.lots[0], b.livraisons)).toMatchObject({ stock: 180, ecart: 12, compte: true }); expect(JSON.stringify(migrer(structuredClone(b)))).toBe(JSON.stringify(b)); });
  it('comptage, puis livraison, puis destruction', () => { const l = { numero: 'L', produitId: 'p', fournisseurId: 'f', achete: 100, compte: { date: j, par: 'x', quantite: 58, livre: 40, sorti: 0 }, sorties: [{ date: j, par: 'x', quantite: 8, motif: 'casse' }] }; const x = (id: string, quantite: number) => ({ id, lot: 'L', quantite, clientId: 'c', transporteurId: 't', date: j, pieces: [] }); expect(R.bilan(l, [x('1', 40), x('2', 10)])).toMatchObject({ livre: 50, sorti: 8, stock: 40, ecart: 2 }); });
});

describe('contrôle du consultant', () => {
  const preuve = (n: string, nom: RegExp) => COUVERTURE[n].find((p) => nom.test(p.nom))!;
  it('retirer la preuve d’un seul objet fait quitter le vert, et le nomme', () => {
    const cas: [string, RegExp, (a: Etat) => void, RegExp][] = [['2.3.2', /valuation/, (a) => { a.fiches = a.fiches.filter((f) => !(f.registre === 'evaluations' && f.valeurs.fournisseur === 'borealis')); }, /Borealis/], ['4.5.1', /mballage/, (a) => { a.fiches = a.fiches.filter((f) => f.id !== 'emb-boite'); }, /omate/], ['5.2.2', /exigées/, (a) => { a.fiches = a.fiches.filter((f) => f.id !== 'pl-pest'); }, /Pesticides/]];
    for (const [n, nom, casser, qui] of cas) { const avant = preuve(n, nom).compte!(s()), a = s(); casser(a); const c = preuve(n, nom).compte!(a); expect(c.fait, n).toBe(avant.fait - 1); expect(c.manquants.join(), n).toMatch(qui); expect(preuve(n, nom).statut(a), n).not.toBe('ok'); }
  });
  it('distingue « aucun cas » de « manquant »', () => { const a = s(); a.problemes = []; expect(preuve('5.4.1', /causes/).statut(a)).toBe('aucun'); a.produits = []; expect(preuve('4.5.1', /mballage/).statut(a)).toBe('manque'); });
  it('un point éliminatoire ne s’écarte pas, et l’accès reste manquant', () => { const a = s(); const x = { motif: 'x', par: 'y', date: j }; a.nonApplicables = { '4.6.1': x, '4.3.4': x }; expect(statutNumero('4.6.1', a)).not.toBe('na'); expect(statutNumero('4.3.4', a)).toBe('na'); expect(statutNumero('2.2.2', a)).toBe('manque'); });
});
