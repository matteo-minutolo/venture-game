import { useMemo } from 'react';
import type { ReactNode } from 'react';
import type { FameRankingView, FameRow, HouseRow, HousesView, RankingView, RankRow } from '../../engine/viewTypes';
import { fmtNumber } from '../../i18n/format';
import { housesPage } from '../../i18n/housesPage';
import { fill, it } from '../../i18n/it';
import { MarkedLink } from '../components/CompanyMark';
import { DataTable } from '../components/DataTable';
import type { Column } from '../components/DataTable';
import { EstimateText } from '../components/EstimateText';
import { Fame } from '../components/Governance';
import { Link } from '../components/Link';
import { FacedLink } from '../components/PersonLink';
import { FamilyMark } from '../components/person/FamilyMark';
import { Segmented } from '../components/Segmented';
import { ageText } from '../components/family/words';
import { useStore } from '../store';
import type { KeptScroll, RankingsState } from '../store';
import { useRememberedFlag } from '../useRemembered';
import { useSimQuery } from '../useSimQuery';

/** As many as `TABLE_LENGTH` in memory.ts, which remembers of the dead what was written here. */
const LENGTH = 100;

/** Where each list was left: whoever opens a card and comes back finds it there. */
function useKeptPlace(list: keyof RankingsState) {
  const setRankings = useStore((s) => s.setRankings);
  return { scroll: useStore((s) => s.rankings[list]), onLeave: (left: KeptScroll) => setRankings({ [list]: left }) };
}

type Kind = 'persons' | 'companies' | 'groups';

function columnsOf(kind: Kind): Column<RankRow, never>[] {
  const ofCompanies = kind !== 'persons';
  return [
    {
      id: 'rank',
      title: it.rankings.rank,
      width: '52px',
      numeric: true,
      cell: (r) => <span className="num quiet">{r.rank}</span>,
    },
    {
      id: 'name',
      title: kind === 'groups' ? it.rankings.group : ofCompanies ? it.rankings.company : it.rankings.person,
      width: 'minmax(150px, 1fr)',
      cell: (r) =>
        ofCompanies ? (
          <>
            <MarkedLink id={r.id} name={r.name} className="company-link" narrow />
            {r.isPlayer && <span className="tag tag-mine">{it.rankings.mine}</span>}
          </>
        ) : (
          <>
            <FacedLink id={r.id} name={r.name} />
            {r.isPlayer && <span className="tag tag-mine">{it.rankings.me}</span>}
          </>
        ),
    },
    {
      id: 'value',
      title: kind === 'groups' ? it.rankings.inside : ofCompanies ? it.rankings.value : it.rankings.netWorth,
      width: '190px',
      numeric: true,
      cell: (r) => <EstimateText value={r.value} />,
    },
  ];
}

/** Where the player stands, whether or not they are in the list above. */
function MyRank({ me, total }: { me: RankRow; total: number }) {
  return (
    <p className="my-rank num" data-testid="my-rank">
      <span>{fill(it.rankings.myRank, { rank: fmtNumber(me.rank), total: fmtNumber(total) })}</span>
      <EstimateText value={me.value} />
    </p>
  );
}

function Ranking({ kind, side }: { kind: Kind; side?: ReactNode }) {
  const go = useStore((s) => s.go);
  const { answer, failed } = useSimQuery<RankingView>('rankings', kind, LENGTH);
  const columns = useMemo(() => columnsOf(kind), [kind]);
  const kept = useKeptPlace(kind);
  const { rows, me = null, total = 0 } = answer?.value ?? {};
  return (
    <section className="ranking">
      <header>
        <h2>{it.rankings[kind]}</h2>
        {side}
      </header>
      {rows !== undefined && (
        <DataTable
          label={it.rankings[kind]}
          columns={columns}
          {...kept}
          total={rows.length}
          rowAt={(i) => rows[i]}
          isMarked={(r) => r.isPlayer}
          onOpen={kind === 'groups' ? (r) => go('group', { companyId: r.id }) : kind === 'companies' ? (r) => go('company', { companyId: r.id }) : (r) => go('person', { personId: r.id })}
        />
      )}
      {me !== null && <MyRank me={me} total={total} />}
      {failed && rows === undefined && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}

/** The post a person is known for, with the company it is in. */
function PostText({ post }: { post: FameRow['post'] }) {
  if (post === null) return it.rankings.noPost;
  const [before, after] = fill(it.rankings.postAt, { role: it.roleKind[post.kind] }).split('{company}');
  return (
    <>
      {before}
      <Link to="company" params={{ companyId: post.companyId }}>
        {post.companyName}
      </Link>
      {after}
    </>
  );
}

const FAME_COLUMNS: Column<FameRow, never>[] = [
  {
    id: 'rank',
    title: it.rankings.rank,
    width: '52px',
    numeric: true,
    cell: (r) => <span className="num quiet">{r.rank}</span>,
  },
  {
    id: 'name',
    title: it.rankings.person,
    width: 'minmax(150px, 1fr)',
    cell: (r) => (
      <span className="fame-who">
        <span>
          <FacedLink id={r.id} name={r.name} />
          {r.isPlayer && <span className="tag tag-mine">{it.rankings.me}</span>}
        </span>
        <span className="quiet">
          <PostText post={r.post} />
        </span>
      </span>
    ),
  },
  {
    id: 'fame',
    title: it.rankings.fame,
    width: '160px',
    cell: (r) => <Fame stars={r.fameStars} />,
  },
];

/** The living by the fame everybody sees, and where the player stands among them. */
function FameRanking({ side }: { side: ReactNode }) {
  const go = useStore((s) => s.go);
  const { answer, failed } = useSimQuery<FameRankingView>('fameRanking', LENGTH);
  const kept = useKeptPlace('fame');
  const { rows, me = null, total = 0 } = answer?.value ?? {};
  return (
    <section className="ranking">
      <header>
        <h2>{it.rankings.fameTitle}</h2>
        {side}
      </header>
      <p className="quiet ranking-note">{it.rankings.fameNote}</p>
      {rows !== undefined && (
        <DataTable
          label={it.rankings.fameTitle}
          columns={FAME_COLUMNS}
          {...kept}
          total={rows.length}
          rowAt={(i) => rows[i]}
          isMarked={(r) => r.isPlayer}
          layout="tall"
          rowTestId="fame-row"
          onOpen={(r) => go('person', { personId: r.id })}
        />
      )}
      {me !== null && (
        <p className="my-rank num" data-testid="my-fame-rank">
          <span>{fill(it.rankings.myFameRank, { rank: fmtNumber(me.rank), total: fmtNumber(total) })}</span>
          <Fame stars={me.fameStars} />
        </p>
      )}
      {failed && rows === undefined && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}

type PersonsBy = 'wealth' | 'fame' | 'houses';
type CompaniesBy = 'companies' | 'groups';
const COMPANIES_BY: { value: CompaniesBy; label: string }[] = [{ value: 'companies', label: it.rankings.companyKind }, { value: 'groups', label: it.rankings.groupKind }];
const PERSONS_BY: { value: PersonsBy; label: string }[] = [
  { value: 'wealth', label: it.rankings.wealth },
  { value: 'fame', label: it.rankings.fame },
];
const HOUSES_TOO = [...PERSONS_BY, { value: 'houses' as const, label: housesPage.rankings }];

type RankedHouse = HouseRow & { rank: number };
const HOUSE_COLUMNS: Column<RankedHouse, never>[] = [
  { id: 'rank', title: it.rankings.rank, width: '52px', numeric: true, cell: ({ rank }) => <span className="num quiet">{rank}</span> },
  {
    id: 'name', title: housesPage.family, width: 'minmax(150px, 1fr)',
    cell: ({ familyId, name, isMine, head }) => (
      <span className="fame-who">
        <span className="house-ranked"><FamilyMark id={familyId} name={name} size={18} /> {name}{isMine && <span className="tag tag-mine">{housesPage.mine}</span>}</span>
        <span className="quiet">{fill(housesPage.head, { name: `${head.person.firstName} ${head.person.lastName}`, age: ageText(head.age) })}</span>
      </span>
    ),
  },
  { id: 'worth', title: housesPage.sorts.worth, width: '170px', numeric: true, cell: ({ worth }) => <EstimateText value={{ ...worth, exact: worth.low === worth.high }} /> },
  { id: 'prestige', title: housesPage.sorts.prestige, width: '160px', cell: ({ prestige }) => <Fame stars={prestige} /> },
];

/** The great families by what they have; for who plays each leads to its page. */
function HouseRanking({ side }: { side: ReactNode }) {
  const go = useStore((s) => s.go), hasPlayer = useStore((s) => s.hasPlayer);
  const { answer, failed } = useSimQuery<HousesView>('houses', 'worth', 0, LENGTH), rows = answer?.value.rows.map((row, i): RankedHouse => ({ ...row, rank: i + 1 }));
  return (
    <section className="ranking" data-testid="house-ranking">
      <header>
        <h2>{housesPage.title}</h2>
        {side}
      </header>
      <p className="quiet ranking-note">{housesPage.worthHelp} {housesPage.starsHelp}</p>
      {rows !== undefined && (
        <DataTable
          label={housesPage.title} columns={HOUSE_COLUMNS} total={rows.length} rowAt={(i) => rows[i]} isMarked={({ isMine }) => isMine} layout="tall" rowTestId="house-row"
          onOpen={({ familyId, head }) => (hasPlayer ? go('family', { houseId: familyId }) : go('person', { personId: head.person.id }))}
        />
      )}
      {failed && rows === undefined && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}

export function Rankings() {
  // Kept while the player visits a card and comes back.
  const [by, setBy] = useRememberedFlag('rankingsByFame', false), [byHouse, setByHouse] = useRememberedFlag('rankingsByHouse', false);
  // In a game begun before them there is nothing to put in order.
  const hasHouses = useSimQuery<HousesView>('houses', 'worth', 0, 1).answer?.value?.areThereOthers === true, isByHouse = hasHouses && byHouse;
  const [byGroup, setByGroup] = useRememberedFlag('rankingsByGroup', false);
  // Where nobody has a holding there is nothing to choose.
  const hasGroups = (useSimQuery<RankingView>('rankings', 'groups', 1).answer?.value.total ?? 0) > 0;
  const side = (
    <Segmented<PersonsBy>
      label={it.rankings.kind}
      options={hasHouses ? HOUSES_TOO : PERSONS_BY}
      value={isByHouse ? 'houses' : by ? 'fame' : 'wealth'}
      onChange={(value) => { setByHouse(value === 'houses'); if (value !== 'houses') setBy(value === 'fame'); }}
    />
  );
  return (
    <section className="screen">
      <header className="screen-head">
        <h1>{it.rankings.title}</h1>
        <p className="count">{it.rankings.note}</p>
      </header>
      <div className="rankings">
        {isByHouse ? <HouseRanking side={side} /> : by ? <FameRanking side={side} /> : <Ranking kind="persons" side={side} />}
        <Ranking
          key={hasGroups && byGroup ? 'groups' : 'companies'} kind={hasGroups && byGroup ? 'groups' : 'companies'}
          side={hasGroups && <Segmented<CompaniesBy> label={it.rankings.kindOfCompany} options={COMPANIES_BY} value={byGroup ? 'groups' : 'companies'} onChange={(value) => setByGroup(value === 'groups')} />}
        />
      </div>
    </section>
  );
}
