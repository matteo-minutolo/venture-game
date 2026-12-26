import { useState } from 'react';
import { isHoldingId } from '../../engine/holdingIds';
import type { Cents, Stage } from '../../engine/types';
import type { BidView, DealsView, ListingView, OfferView, RoundView, RulesView } from '../../engine/viewTypes';
import { fmtDate, fmtEstimateOfOffer, fmtNumber, fmtStake } from '../../i18n/format';
import { groupPage } from '../../i18n/groupPage';
import { fill, it } from '../../i18n/it';
import { withdrawListing, withdrawOffer } from '../components/actions/PrivateActions';
import { withdrawSubscription } from '../components/actions/RoundAction';
import { BidCard } from '../components/BidCard';
import { MarkedLink } from '../components/CompanyMark';
import { ProposalButton } from '../components/ConfirmDialog';
import type { Proposal } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import type { Column, Sort } from '../components/DataTable';
import { Money } from '../components/Money';
import { TraitHint } from '../components/person/TraitSaid';
import { HolderName } from '../components/PersonLink';
import { daysLeft } from '../components/RoundTerms';
import { Segmented } from '../components/Segmented';
import { SectorTag, StageTag, VerdictTag } from '../components/Tags';
import { fullAllotment } from '../deals';
import { useStore } from '../store';
import type { DealsTab } from '../store';
import { useSimQuery } from '../useSimQuery';

const t = it.deals;
const { column } = t;

/** What every kind of operation has. */
interface Deal {
  id: number;
  companyId: number;
  companyName: string;
  /** The holding through which it is done. */
  via?: { id: number; name: string };
}
type Columns<T> = Column<T, never>[];
/** What open rounds can be sorted by. */
type RoundKey = 'company' | 'sector' | 'stage' | 'target' | 'agreed' | 'estimate' | 'offer' | 'minTicket' | 'closes';

const company = <T extends Deal>(): Column<T, never> => ({
  id: 'company',
  title: column.company,
  width: 'minmax(170px, 1.6fr)',
  cell: (d) => (
    <span className="via-cell">
      <MarkedLink id={d.companyId} name={d.companyName} className="company-link" />
      {d.via !== undefined && <span className="quiet">{fill(groupPage.via.by, { name: d.via.name })}</span>}
    </span>
  ),
});

const amount = <T,>(id: string, title: string, of: (d: T) => number): Column<T, never> => ({
  id, title, width: 'minmax(124px, 0.8fr)', numeric: true, cell: (d) => <Money value={of(d)} />,
});

const date = <T,>(id: string, title: string, of: (d: T) => string): Column<T, never> => ({
  id, title, width: 'minmax(100px, 0.7fr)', numeric: true,
  cell: (d) => <span className="num">{fmtDate(of(d))}</span>,
});

function Withdraw<T extends Deal>({ deal, proposalOf, heldBy }: {
  deal: T;
  /** The id of what says why it cannot be taken back now; undefined if it can. */
  heldBy: string | undefined;
  proposalOf(d: T, cash: Cents): Proposal;
}) {
  const cash = useStore((s) => s.header?.cash ?? 0);
  const proposal = proposalOf(deal, cash), { via } = deal;
  // The money goes back to the holding: of the player's cash there is nothing to say.
  const theirs = via === undefined ? proposal : {
    ...proposal, facts: proposal.facts.filter(({ label }) => label !== it.action.cashAfter).map((one) => (one.label === it.action.backToCash ? { ...one, label: fill(groupPage.via.backTo, { name: via.name }) } : one)),
  };
  return (
    <ProposalButton
      label={it.common.withdraw} className="plain" describedBy={heldBy} disabled={heldBy !== undefined} proposal={theirs}
    />
  );
}

const HELD_NOTE = 'subscriptions-held';
/** A post there keeps the player from taking back what they have put in: the company page says until when. */
const heldBy = (r: RoundView) => (r.most === null || r.cheapForFounder ? undefined : HELD_NOTE);

const withdrawal = <T extends Deal>(
  proposalOf: (d: T, cash: Cents) => Proposal, heldByOf?: (d: T) => string | undefined,
): Column<T, never> => ({
  id: 'action',
  title: column.action,
  width: '76px',
  numeric: true,
  cell: (d) => (
    // With a key: another operation in the same row must not take over an open dialog.
    <Withdraw key={d.id} deal={d} proposalOf={proposalOf} heldBy={heldByOf?.(d)} />
  ),
});

const sharesOf = (d: OfferView | ListingView) => <span className="num">{fmtNumber(d.shares)}</span>;
const totalOf = (d: OfferView | ListingView) => d.shares * d.pricePerShare;

const STAGES: Stage[] = ['idea', 'seed', 'early', 'growth', 'mature', 'decline'];

const KEYS: Record<RoundKey, (r: RoundView) => number | string> = {
  company: (r) => r.companyName,
  sector: (r) => it.sector[r.sectorId] ?? r.sectorId,
  stage: (r) => STAGES.indexOf(r.stage),
  target: (r) => r.targetAmount,
  agreed: (r) => r.offer.agreed,
  estimate: ({ offer: { estimate: e } }) => e.low + e.high,
  offer: (r) => r.offer.dearness,
  minTicket: (r) => r.minTicket,
  closes: (r) => r.daysLeft,
};

function sorted(rounds: RoundView[], { by, dir }: Sort<RoundKey>): RoundView[] {
  const key = KEYS[by];
  const compare = (a: number | string, b: number | string) =>
    typeof a === 'string' ? a.localeCompare(b as string, 'it') : a - (b as number);
  const sign = dir === 'asc' ? 1 : -1;
  return [...rounds].sort((a, b) => sign * compare(key(a), key(b)));
}

const ROUNDS = ([
  {
    ...company(),
    width: 'minmax(171px, 1.2fr)',
    cell: (r) => <MarkedLink id={r.companyId} name={r.companyName} className="company-link" narrow />,
  },
  { id: 'sector', title: column.sector, width: 'minmax(108px, 1fr)', cell: (r) => <SectorTag sectorId={r.sectorId} /> },
  { id: 'stage', title: column.stage, width: 'minmax(131px, 1fr)', cell: (r) => (isHoldingId(r.companyId) ? null : <StageTag stage={r.stage} />) },
  { ...amount('target', column.target, (r) => r.targetAmount), width: 'minmax(86px, 0.7fr)' },
  { ...amount('agreed', column.agreed, (r) => r.offer.agreed), width: 'minmax(93px, 0.7fr)' },
  {
    id: 'estimate',
    title: column.estimate,
    width: 'minmax(114px, 1fr)',
    numeric: true,
    // The title says already that it is an estimate.
    cell: (r) => <span className="num range" title={it.common.estimateHelp}>{fmtEstimateOfOffer(r.offer.estimate, r.offer)}</span>,
  },
  { id: 'offer', title: column.offer, width: 'minmax(133px, 0.8fr)', cell: (r) => <VerdictTag verdict={r.offer.verdict} /> },
  { ...amount('minTicket', column.minTicket, (r) => r.minTicket), width: 'minmax(64px, 0.6fr)' },
  {
    id: 'closes',
    title: column.closes,
    width: 'minmax(83px, 0.6fr)',
    numeric: true,
    cell: (r) => <span className="num" title={fmtDate(r.closesIso)}>{daysLeft(r.daysLeft)}</span>,
  },
] as Columns<RoundView>).map((c): Column<RoundView, RoundKey> => ({ ...c, sortBy: c.id as RoundKey }));

const SUBSCRIPTIONS: Columns<RoundView> = [
  company(),
  amount('amount', column.amount, (r) => r.myCommitment),
  amount('price', column.price, (r) => r.pricePerShare),
  {
    id: 'stake',
    title: column.stake,
    width: '104px',
    numeric: true,
    cell: (r) => <span className="num">{fmtStake(fullAllotment(r, r.myCommitment).stake)}</span>,
  },
  date('closes', column.closes, (r) => r.closesIso),
  withdrawal(withdrawSubscription, heldBy),
];

const OFFERS: Columns<OfferView> = [
  company(),
  { id: 'seller', title: column.seller, width: 'minmax(150px, 1fr)', cell: (o) => <HolderName id={o.sellerId} name={o.sellerName} kind={o.sellerKind} /> },
  { id: 'shares', title: column.shares, width: '90px', numeric: true, cell: sharesOf },
  amount('price', column.price, (o) => o.pricePerShare),
  amount('amount', column.amount, totalOf),
  {
    ...date<OfferView>('decides', column.decides, (o) => o.decidesIso),
    cell: (o) => <span className="num">{fmtDate(o.decidesIso)} <TraitHint marks={o.marks} which={o.id} /></span>,
  },
  withdrawal(withdrawOffer),
];

/** The bids received, each with its figures; accepting one needs the tax rate, which comes with the rules. */
function Bids({ bids, rules }: { bids: BidView[]; rules: RulesView | undefined }) {
  if (bids.length === 0) return <p className="empty">{t.empty.received}</p>;
  return (
    <div className="bid-list">
      {bids.map((b) => (
        // With a key: another bid in the same place must not take over an open dialog.
        <BidCard key={b.id} bid={b} rules={rules} />
      ))}
    </div>
  );
}

/** What makes a sale unlikely. */
function ListingNotes({ listing }: { listing: ListingView }) {
  return (
    <span className="listing-notes">
      {listing.isAboveEstimate && <span>{t.aboveEstimate}</span>}
      {listing.isOld && <span>{t.old}</span>}
    </span>
  );
}

const LISTINGS: Columns<ListingView> = [
  company(),
  { id: 'shares', title: column.shares, width: '90px', numeric: true, cell: sharesOf },
  amount('price', column.price, (l) => l.pricePerShare),
  amount('asked', column.asked, totalOf),
  date('since', column.since, (l) => l.openedIso),
  { id: 'notes', title: column.notes, width: 'minmax(250px, 1.6fr)', cell: (l) => <ListingNotes listing={l} /> },
  withdrawal(withdrawListing),
];

function DealsTable<T extends Deal>({ tab, rows, columns, layout, rowTestId }: {
  tab: Exclude<DealsTab, 'rounds' | 'received'>;
  rows: T[];
  columns: Columns<T>;
  layout?: 'tall' | 'dense';
  rowTestId?: string;
}) {
  const go = useStore((s) => s.go);
  if (rows.length === 0) return <p className="empty">{t.empty[tab]}</p>;
  return (
    <DataTable
      label={t.title}
      columns={columns}
      total={rows.length}
      rowAt={(i) => rows[i]}
      onOpen={(d) => go('company', { companyId: d.companyId })}
      rowsKey={tab}
      layout={layout}
      rowTestId={rowTestId}
    />
  );
}

function RoundsTable({ rounds }: { rounds: RoundView[] }) {
  const go = useStore((s) => s.go);
  const [sort, setSort] = useState<Sort<RoundKey>>({ by: 'closes', dir: 'asc' });
  if (rounds.length === 0) return <p className="empty">{t.empty.rounds}</p>;
  const rows = sorted(rounds, sort);
  return (
    <DataTable
      label={t.title}
      columns={ROUNDS}
      total={rows.length}
      rowAt={(i) => rows[i]}
      sort={sort}
      onSort={(by) => setSort({ by, dir: by === sort.by && sort.dir === 'asc' ? 'desc' : 'asc' })}
      onOpen={(r) => go('company', { companyId: r.companyId })}
      rowsKey={`${sort.by} ${sort.dir}`}
      layout="packed"
      rowTestId="open-round"
    />
  );
}

function table(tab: DealsTab, deals: DealsView, rules: RulesView | undefined) {
  switch (tab) {
    case 'rounds':
      return <RoundsTable rounds={deals.openRounds} />;
    case 'subscriptions':
      return (
        <>
          {deals.mySubscriptions.some((r) => heldBy(r) !== undefined) && (
            <p className="quiet" id={HELD_NOTE}>
              {t.held}
            </p>
          )}
          <DealsTable key={tab} tab={tab} rows={deals.mySubscriptions} columns={SUBSCRIPTIONS} />
        </>
      );
    case 'offers':
      return <DealsTable key={tab} tab={tab} rows={deals.myOffers} columns={OFFERS} />;
    case 'received':
      return <Bids bids={deals.bids} rules={rules} />;
    case 'listings':
      return <DealsTable key={tab} tab={tab} rows={deals.myListings} columns={LISTINGS} layout="tall" />;
  }
}

/** Where money can go now, and where the player's is waiting. */
export function Deals() {
  const tab = useStore((s) => s.dealsTab);
  const setTab = useStore((s) => s.setDealsTab);
  const { answer, failed } = useSimQuery<DealsView>('deals');
  const deals = answer?.value;
  const rules = useSimQuery<RulesView>('rules').answer?.value;
  const counts: Record<DealsTab, number> = {
    rounds: deals?.openRounds.length ?? 0,
    subscriptions: deals?.mySubscriptions.length ?? 0,
    offers: deals?.myOffers.length ?? 0,
    received: deals?.bids.length ?? 0,
    listings: deals?.myListings.length ?? 0,
  };
  const tabs = (Object.keys(counts) as DealsTab[]).map((value) => ({
    value,
    label: fill(t[value], { n: fmtNumber(counts[value]) }),
  }));
  return (
    <section className="screen">
      <header className="screen-head">
        <h1>{t.title}</h1>
      </header>
      {deals !== undefined && (
        <>
          <div className="filters">
            <Segmented label={t.tabs} options={tabs} value={tab} onChange={setTab} />
          </div>
          <p className="quiet table-note">{t.help[tab]}</p>
          {table(tab, deals, rules)}
        </>
      )}
      {failed && deals === undefined && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}
