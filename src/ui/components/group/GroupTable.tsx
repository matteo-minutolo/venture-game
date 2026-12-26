/** The same facts as the map, in a list: for who prefers one, and to put them in order. */
import { useMemo, useState } from 'react';
import type { Id } from '../../../engine/types';
import type { GroupNode, GroupView } from '../../../engine/viewTypes';
import { groupPage } from '../../../i18n/groupPage';
import { MarkedLink } from '../CompanyMark';
import { DataTable } from '../DataTable';
import type { Column, Sort } from '../DataTable';
import { figureOf, middleOf, partText, ruleOf, ruleText, stuckIn } from './knots';
import type { Rule } from './knots';

const t = groupPage;
type By = 'name' | 'mine' | 'value' | 'cash' | 'dividend';
type Row = { node: GroupNode; rule: Rule; owners: string };

const COLUMNS: Column<Row, By>[] = [
  { id: 'name', title: t.column.name, width: 'minmax(160px, 1.2fr)', sortBy: 'name', cell: ({ node }) => <MarkedLink id={node.id} name={node.name} className="company-link" /> },
  { id: 'owners', title: t.column.owners, width: 'minmax(200px, 2fr)', cell: ({ owners }) => <span title={owners}>{owners}</span> },
  { id: 'decides', title: t.column.decides, width: 'minmax(150px, 1fr)', cell: ({ node, rule }) => <span className={`list-rule rule-${rule}`}><i className={`seal seal-${rule}`} aria-hidden="true" />{ruleText(node, rule)}</span> },
  { id: 'mine', title: t.column.mine, width: '88px', numeric: true, sortBy: 'mine', cell: ({ node }) => <span className="num">{figureOf(node, 'mine')}</span> },
  { id: 'value', title: t.column.value, width: '94px', numeric: true, sortBy: 'value', cell: ({ node }) => <span className="num">{figureOf(node, 'value')}</span> },
  { id: 'cash', title: t.column.cash, width: '90px', numeric: true, sortBy: 'cash', cell: ({ node }) => <span className="num">{figureOf(node, 'cash')}</span> },
  { id: 'dividend', title: t.column.dividend, width: '106px', numeric: true, sortBy: 'dividend', cell: ({ node }) => <span className="num">{figureOf(node, 'dividend')}</span> },
];

const amountOf = (node: GroupNode, by: Exclude<By, 'name'>): number =>
  (by === 'mine' ? node.mine : by === 'value' ? middleOf(node.value) : by === 'cash' ? (node.cash === null ? -1 : middleOf(node.cash)) : node.dividendY ?? -1);

export function GroupTable({ view, onOpen }: { view: Pick<GroupView, 'nodes' | 'links'>; onOpen(id: Id): void }) {
  const [sort, setSort] = useState<Sort<By>>({ by: 'value', dir: 'desc' });
  const onSort = (by: By) => setSort((was) => ({ by, dir: was.by === by ? (was.dir === 'asc' ? 'desc' : 'asc') : by === 'name' ? 'asc' : 'desc' }));
  const rows = useMemo(() => {
    const names = new Map(view.nodes.map(({ id, name }) => [id, name])), stuck = stuckIn(view);
    const all = view.nodes.map((node): Row => ({
      node, rule: ruleOf(node, stuck),
      owners: [...view.links.filter(({ companyId }) => companyId === node.id).map(({ ownerId, part }) => `${names.get(ownerId)!} ${partText(part)}`),
        ...node.others.map(({ name, kind, part }) => `${kind === 'public' ? t.public : name} ${partText(part)}`)].join(', '),
    }));
    const way = sort.dir === 'asc' ? 1 : -1, { by } = sort;
    return all.sort((a, b) => way * (by === 'name' ? a.node.name.localeCompare(b.node.name, 'it') : amountOf(a.node, by) - amountOf(b.node, by)) || a.node.id - b.node.id);
  }, [view, sort]);
  return (
    <div className="group-table" data-testid="group-table">
      <DataTable label={t.views.list} columns={COLUMNS} total={rows.length} rowAt={(i) => rows[i]} onOpen={({ node }) => onOpen(node.id)} sort={sort} onSort={onSort} layout="dense" />
    </div>
  );
}
