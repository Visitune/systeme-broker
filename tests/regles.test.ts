import { describe, expect, it } from 'vitest';
import { donneesDemo } from '../src/demo/donnees';
import { MODELES } from '../src/demo/donnees';
import * as R from '../src/metier/regles';

const s = () => donneesDemo();
const f = (id: string) => s().fournisseurs.find((x) => x.id === id)!;

describe('fournisseurs', () => {
  it('certificat valable et couvrant : possible', () => expect(R.peutFournir(f('valmora'), 'tomate', 'lorval').ok).toBe(true));
  it('certificat valable mais produit non couvert : refus', () => {
    const r = R.peutFournir(f('valmora'), 'poivron', 'lorval');
    expect(r.ok).toBe(false); expect(r.raison).toContain('ne couvre pas');
  });
  it("sans certificat : seulement le client qui a donné son accord", () => {
    expect(R.peutFournir(f('lindaro'), 'huile', 'tadier').ok).toBe(true);
    expect(R.peutFournir(f('lindaro'), 'huile', 'lorval').ok).toBe(false);
  });
  it('bloqué : jamais, même certifié', () => expect(R.peutFournir(f('karimel'), 'paprika', 'tadier').ok).toBe(false));
  it('certificat expiré ou non reconnu : sous conditions et refus', () => {
    const x = f('valmora'); x.certificats[0].echeance = R.dansNJours(-1);
    expect(R.statutFournisseur(x).statut).toBe('conditions'); expect(R.peutFournir(x, 'tomate', 'lorval').ok).toBe(false);
    const y = f('valmora'); y.certificats[0].reconnu = false;
    expect(R.peutFournir(y, 'tomate', 'lorval').ok).toBe(false);
  });
  it('valable encore le jour de son échéance', () => { const x = f('valmora'); x.certificats[0].echeance = R.aujourdhui(); expect(R.peutFournir(x, 'tomate', 'lorval').ok).toBe(true); });
});

describe('affaire', () => {
  it('ne se valide que si chaque écart est réglé', () => {
    const a = s().affaires[0];
    expect(R.resteAFaire(a, true)).toHaveLength(2);
    a.faisabilite.forEach((q) => (q.ok = true)); a.lignes[0].etat = 'accepte'; a.lignes[1].etat = 'refuse';
    expect(R.resteAFaire(a, true)[0]).toContain('accord écrit du client');
    a.lignes[1].etat = 'derogation'; expect(R.resteAFaire(a, true)).toEqual(['2 réponse(s) sans preuve.']);
    a.lignes[0].preuve = { date: '2026-01-01', par: 'x', note: 'E-mail' }; a.lignes[1].preuve = { date: '2026-01-01', par: 'x', note: 'Au téléphone' }; expect(R.resteAFaire(a, true)).toEqual(['1 réponse(s) sans preuve.']); a.lignes[1].preuve.fichier = 'accord.pdf';
    expect(R.resteAFaire(a, true)).toEqual([]); expect(R.resteAFaire(a, false)).toHaveLength(1);
  });
  it('masque le nom du client', () => expect(R.masquer('Enseigne Lorval demande', ['Enseigne Lorval'], 'Notre client')).toBe('Notre client demande'));
});

describe('lots', () => {
  it('retrouve clients, quantités et écart', () => {
    const e = s(); const lot = e.lots[0];
    expect(R.clientsDuLot(lot.numero, e.livraisons).map((c) => c.quantite)).toEqual([640, 260, 108]);
    expect(R.bilan(lot, e.livraisons)).toEqual({ achete: 1200, livre: 1008, sorti: 0, stock: 180, ecart: 12, pourcent: 99, compte: true });
  });
});

describe('actions', () => {
  const a = { id: '1', texte: '', qui: '', pour: '2026-01-01', faite: '2026-01-10', verifierLe: '2026-01-24' };
  it("l'efficacité ne se vérifie pas le jour même", () => {
    expect(R.peutVerifier(a, '2026-01-10')).toBe(false); expect(R.peutVerifier(a, '2026-01-23')).toBe(false); expect(R.peutVerifier(a, '2026-01-24')).toBe(true);
    expect(R.peutVerifier({ ...a, verifierLe: '2026-01-10' }, '2026-01-10')).toBe(false);
  });
});

describe('diagramme et risques', () => {
  it("signale l'étude quand une étape change, pas quand elle est déplacée", () => {
    const e = s(); const d = e.diagrammes[0]; const et = e.etudes[0];
    expect(R.etudeARevoir(d, et)).toBe(false);
    d.noeuds[1].x += 300; expect(R.etudeARevoir(d, et)).toBe(false);
    d.noeuds.push({ ...d.noeuds[1], id: 'neuf', label: 'Contrôle visuel' }); expect(R.changementsDepuisValidation(d, et).ajoutees).toEqual(['Contrôle visuel']);
  });
  it('aligne tous les modèles sans superposer, même avec une boucle', () => {
    for (const m of MODELES) {
      const d = R.aligner({ id: 'x', nom: '', version: 1, noeuds: m.noeuds, liens: m.liens });
      expect(new Set(d.noeuds.map((n) => `${n.x}/${n.y}`)).size).toBe(d.noeuds.length);
    }
  });
  it("l'alignement sépare les réponses d'une question", () => {
    const d = R.aligner(s().diagrammes[0]); const q = d.noeuds.find((n) => n.type === 'decision')!;
    const sorties = d.liens.filter((l) => l.source === q.id).map((l) => l.sortie);
    expect(new Set(sorties).size).toBe(sorties.length);
  });
  it('classe les risques', () => expect([R.niveau(1, 3), R.niveau(2, 2), R.niveau(4, 2), R.niveau(3, 3)]).toEqual(['faible', 'moyen', 'moyen', 'eleve']));
});

describe('dates et liste à faire', () => {
  it('classe les échéances', () => {
    expect(R.statutDate('2026-01-01', '2026-01-02')).toBe('depasse'); expect(R.statutDate('2026-02-01', '2026-01-02')).toBe('a-prevoir'); expect(R.statutDate('2026-12-01', '2026-01-02')).toBe('ok');
  });
  it('est triée et ignore les fournisseurs bloqués', () => {
    const t = R.aFaire(s()); expect(t.map((x) => x.date)).toEqual(t.map((x) => x.date).sort());
    expect(t.some((x) => x.texte.includes('Karimel'))).toBe(false); expect(t.some((x) => x.texte.includes('Valmora'))).toBe(true);
  });
});
