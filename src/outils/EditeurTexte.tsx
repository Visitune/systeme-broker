import { EditorContent, mergeAttributes, Node, useEditor, useEditorState, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import { useRef } from 'react';
import { quiEst } from '../metier/systeme';
import { useEtat } from '../magasin';
import { ROLES } from '../demo/neuf';
import { NOMS_DESSINS, versHTML } from './texte';

const Dessin = Node.create({
  name: 'dessin', group: 'block', atom: true, draggable: true,
  addAttributes: () => ({ quoi: { default: 'diagramme', parseHTML: (e) => e.getAttribute('data-dessin'), renderHTML: (a) => ({ 'data-dessin': a.quoi }) } }),
  parseHTML: () => [{ tag: 'div[data-dessin]' }],
  renderHTML: ({ HTMLAttributes, node }) => ['div', mergeAttributes(HTMLAttributes, { class: 'place-dessin' }), `${NOMS_DESSINS[node.attrs.quoi] ?? 'Dessin'} : inséré automatiquement`],
});
const enLigne = (n?: JSONContent): string => (n?.content ?? []).map((x) => x.type === 'hardBreak' ? '\n' : x.type === 'text' ? (x.marks?.some((m) => m.type === 'bold') && x.text?.trim() ? `**${x.text}**` : x.text ?? '') : enLigne(x)).join('');
/** Du texte mis en forme vers notre format simple, celui qui est comparé et figé. */
export function versTexte(doc: JSONContent): string {
  const r: string[] = [];
  const liste = (n: JSONContent) => { let i = 1; for (const li of n.content ?? []) for (const x of li.content ?? []) if (/List$/.test(x.type ?? '')) liste(x); else { const t = enLigne(x).replace(/\n/g, ' ').trim(); if (t) r.push(`${n.type === 'orderedList' ? `${i++}.` : '-'} ${t}`); } };
  for (const n of doc.content ?? []) {
    if (n.type === 'heading') r.push('', `## ${enLigne(n).trim()}`);
    else if (n.type === 'dessin') r.push(`[[${n.attrs?.quoi}]]`);
    else if (n.type === 'table') for (const l of n.content ?? []) r.push(`| ${(l.content ?? []).map((c) => (c.content ?? []).map(enLigne).join(' ').replace(/[|\n]/g, ' ').trim()).join(' | ')} |`);
    else if (/List$/.test(n.type ?? '')) liste(n);
    else { const t = enLigne(n).trim(); if (t) r.push(t); }
  }
  return r.join('\n').trim();
}

export function EditeurTexte({ texte, changer }: { texte: string; changer: (t: string) => void }) {
  const s = useEtat(); const cb = useRef(changer); cb.current = changer;
  const ed = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [3] }, blockquote: false, codeBlock: false, code: false, horizontalRule: false, italic: false, strike: false, underline: false, link: false }), TableKit.configure({ table: { resizable: false } }), Dessin],
    content: versHTML(texte, { diagramme: '<div data-dessin="diagramme"></div>', organigramme: '<div data-dessin="organigramme"></div>' }),
    editorProps: { attributes: { class: 'feuille edition', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Texte du document' } }, onUpdate: ({ editor }) => cb.current(versTexte(editor.getJSON())),
  });
  const a = useEditorState({ editor: ed, selector: ({ editor: e }) => ({ gras: e.isActive('bold'), titre: e.isActive('heading'), liste: e.isActive('bulletList'), num: e.isActive('orderedList'), table: e.isActive('table'), retour: e.can().undo(), refaire: e.can().redo() }) });
  const c = () => ed.chain().focus(); const B = ({ n, on, f, non }: { n: string; on?: boolean; f: () => void; non?: boolean }) => <button type="button" className="btn" aria-pressed={on} disabled={non} onMouseDown={(e) => e.preventDefault()} onClick={f}>{n}</button>;
  return <><div className="barre outils-texte" role="toolbar" aria-label="Mise en forme"><B n="Titre" on={a.titre} f={() => c().toggleHeading({ level: 3 }).run()} /><B n="Gras" on={a.gras} f={() => c().toggleBold().run()} /><B n="Liste" on={a.liste} f={() => c().toggleBulletList().run()} /><B n="Étapes" on={a.num} f={() => c().toggleOrderedList().run()} />
    <B n="Tableau" f={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />{a.table && <><B n="+ ligne" f={() => c().addRowAfter().run()} /><B n="+ colonne" f={() => c().addColumnAfter().run()} /><B n="− ligne" f={() => c().deleteRow().run()} /><B n="− colonne" f={() => c().deleteColumn().run()} /><B n="Retirer le tableau" f={() => c().deleteTable().run()} /></>}
    <B n="Annuler" non={!a.retour} f={() => c().undo().run()} /><B n="Refaire" non={!a.refaire} f={() => c().redo().run()} />
    <select aria-label="Insérer" value="" onChange={(e) => { const v = e.target.value; if (v.startsWith('[[')) c().insertContent({ type: 'dessin', attrs: { quoi: v.slice(2, -2) } }).run(); else c().insertContent(v).run(); }}><option value="">Insérer…</option><option value="[[diagramme]]">Le diagramme</option><option value="[[organigramme]]">L’organigramme</option><option value="{{societe}}">Nom de la société</option><option value="{{activite}}">Notre activité</option>{ROLES.map((r) => <option key={r} value={`{{${r}}}`}>{r} : {quiEst(s, r)?.nom ?? 'personne'}</option>)}</select></div><EditorContent editor={ed} /></>;
}
