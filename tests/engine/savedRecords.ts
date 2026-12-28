/** What a save is made of, read off types.ts as it is today: whoever adds a field is found by the tests that ask something of every field there is. */
import { readFileSync } from 'node:fs';
import ts from 'typescript';

/** Every record that is reached going from `World` to whatever it names, with its fields and what each of them holds, as it is written; and the lists of one name, as `Bequest`, under `type`. */
export function savedRecords(): { records: Map<string, Map<string, string>>; types: Map<string, string> } {
  const file = ts.createSourceFile('types.ts', readFileSync(new URL('../../src/engine/types.ts', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true);
  const all = new Map<string, ts.InterfaceDeclaration | ts.TypeAliasDeclaration>();
  file.forEachChild((node) => {
    if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) all.set(node.name.text, node);
  });
  const textOf = (node: ts.Node | undefined): string => node?.getText(file).replace(/\s+/g, ' ') ?? '';
  const fields = (one: ts.InterfaceDeclaration): [string, string][] => [
    ...one.members.map((member): [string, string] => [(member.name as ts.Identifier).text, textOf((member as ts.PropertySignature).type)]),
    ...(one.heritageClauses ?? []).flatMap((clause) => clause.types.flatMap(({ expression }) => fields(all.get((expression as ts.Identifier).text) as ts.InterfaceDeclaration))),
  ];
  const records = new Map<string, Map<string, string>>(), types = new Map<string, string>();
  const visit = (name: string): void => {
    const one = all.get(name);
    if (one === undefined || records.has(name) || types.has(name)) return;
    if (ts.isInterfaceDeclaration(one)) records.set(name, new Map(fields(one)));
    else types.set(name, textOf(one.type));
    const walk = (node: ts.Node): void => {
      if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName)) visit(node.typeName.text);
      node.forEachChild(walk);
    };
    one.forEachChild(walk);
  };
  visit('World');
  return { records, types };
}
