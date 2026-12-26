// La vie du système après un an : reprendre, relire, former, sans tout refaire.
import { describe, expect, it } from 'vitest';
import { donneesDemo } from '../src/demo/donnees';
import { systemeNeuf } from '../src/demo/neuf';
import * as R from '../src/metier/regles';
import { fichesActuelles, manques, registre, reprendre } from '../src/metier/registres';
import * as S from '../src/metier/systeme';
// @ts-expect-error module de test sans types
import { auditer, resumer } from './audit-blanc.mjs';

const j = R.aujourdhui();
describe('après un an', () => {
  it('refaire garde les textes, jamais les preuves', () => {
    const r = registre('evaluations')!, v = reprendre(r, { fournisseur: 'valmora', date: '2020-01-01', audits: '4', secu: 'fic:x:a.pdf', conclusion: 'Bon', prochaine: '2021-01-01' }, j);
    expect(v).toEqual({ fournisseur: 'valmora', conclusion: 'Bon', date: j }); expect(manques(r, v, donneesDemo()).length).toBeGreaterThan(0);
  });
  it('un plan refait remplace l’ancien ; deux fournisseurs gardent chacun leur étude de fraude', () => {
    const f = (id: string, registre: string, valeurs: Record<string, string>) => ({ id, registre, valeurs, creee: j, par: 'x', corrections: [], signee: { date: j, par: 'x' } });
    expect(fichesActuelles(registre('plan')!, [f('a', 'plan', { produit: 'p', parametre: 'pH', prochaine: '2020-01-01' }), f('b', 'plan', { produit: 'p', parametre: 'pH' }), f('c', 'plan', { produit: 'p', parametre: 'Listeria' })]).map((x) => x.id)).toEqual(['b', 'c']);
    expect(fichesActuelles(registre('fraude')!, [f('a', 'fraude', { sujet: 's', fournisseur: '1' }), f('b', 'fraude', { sujet: 's', fournisseur: '2' })])).toHaveLength(2);
  });
  it('relire un document garde la version et la trace', () => { const d = donneesDemo().documents[0], n = d.versions.length; d.revue = R.dansNJours(-1); S.relire(d, 'Karim Benali'); expect(d.versions).toHaveLength(n); expect(d.revue).toBe(R.dansNJours(365)); expect(d.relectures).toEqual([{ date: j, par: 'Karim Benali', version: S.enVigueur(d)!.n }]); });
  it('un rôle ajouté doit lire la politique et suivre les formations communes', () => {
    const s = donneesDemo(), p = { id: 'n', nom: 'Nina', role: 'Commercial', suppleant: '', tel: '' }; s.equipe.push(p);
    expect(S.besoinsDe(s, p)).toEqual(['pg-accueil', 'pg-crise', 'pg-probleme']); expect(S.toutAFaire(s).filter((t) => t.texte.startsWith('Lire «') && t.detail === 'Nina').length).toBeGreaterThan(3); s.besoins.Commercial = []; expect(S.besoinsDe(s, p)).toEqual([]);
  });
  it('la revue annuelle des risques est annoncée un mois avant, avec la bonne raison', () => { const s = donneesDemo(), e = s.etudes[0], d = s.diagrammes.find((x) => x.id === e.diagrammeId)!; e.validee = { date: R.dansNJours(-340), par: 'x', etapes: R.etapesDe(d) }; const t = R.aFaire(s).find((x) => x.texte.startsWith('Revoir les risques'))!; expect(t.date).toBe(R.dansNJours(25)); expect(t.detail).toMatch(/par an/); });
});
describe('audit blanc : témoin', () => {
  it('un système vide échoue presque partout', () => { const e = systemeNeuf({ societe: 'Vide', profil: { activite: 'a', stockage: 'b', adresse: 'c' }, equipe: [{ id: 'q', nom: 'Q', role: 'Qualité', suppleant: '', tel: '' }] } as Parameters<typeof systemeNeuf>[0]); const r = resumer(auditer({ e, fichiers: new Set(), journal: [] }, j)); expect(r.points).toBe(101); expect(r.tenus).toBeLessThan(r.attentes * 0.15); });
});
