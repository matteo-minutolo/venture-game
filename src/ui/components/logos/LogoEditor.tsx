/** Where the player draws the logo of a company: every choice is seen at once, at the sizes the game shows it. */
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { fill } from '../../../i18n/it';
import { logosIt as t } from '../../../i18n/logos.it';
import { SWATCH_IDS, SWATCHES } from '../../../logos/colours';
import { generateLogo } from '../../../logos/generate';
import { typeset } from '../../../logos/lettering';
import { cleanText, fitsShape, isReadableGround, isReadableInk, readLogo, settleLogo, showsLetters, showsSymbol, textMaxOf } from '../../../logos/rules';
import { isSymbolId, SYMBOL_GROUPS, SYMBOL_IDS } from '../../../logos/symbols';
import type { SymbolGroupId, SymbolId } from '../../../logos/symbols';
import { FACE_IDS, LAYOUT_IDS, SHAPE_IDS } from '../../../logos/types';
import type { FaceId, Logo } from '../../../logos/types';
import { Segmented } from '../Segmented';
import { DescribeLogo } from './DescribeLogo';
import { LogoMark } from './LogoMark';
import './logos.css';

const GROUP_IDS = Object.keys(SYMBOL_GROUPS) as SymbolGroupId[];
const symbolsOf = (group: SymbolGroupId) => Object.keys(SYMBOL_GROUPS[group]) as SymbolId[];

function groupOf(symbol: string): SymbolGroupId {
  return GROUP_IDS.find((group) => (symbolsOf(group) as string[]).includes(symbol)) ?? 'abstract';
}

function colourName(hex: string): string {
  const id = SWATCH_IDS.find((swatch) => SWATCHES[swatch] === hex);
  return id === undefined ? hex : t.colour[id];
}

interface Option {
  id: string;
  name: string;
  disabled?: boolean;
  tile: ReactNode;
}

/** Tiles of which one is on. They are radio buttons: Tab reaches the group, arrows move in it. */
function Tiles({ title, note, options, value, onChange, className }: {
  title: string;
  note?: ReactNode;
  options: Option[];
  value: string;
  onChange(id: string): void;
  className: string;
}) {
  const id = useId();
  return (
    <section className="logo-field">
      <header>
        <h3 id={id}>{title}</h3>
        {note}
      </header>
      <div role="radiogroup" aria-labelledby={id} className={`logo-tiles ${className}`}>
        {options.map((option) => (
          <label key={option.id} className="logo-tile" title={option.name}>
            <input
              type="radio"
              name={id}
              aria-label={option.name}
              checked={option.id === value}
              disabled={option.disabled}
              onChange={() => onChange(option.id)}
            />
            {option.tile}
          </label>
        ))}
      </div>
    </section>
  );
}

function FaceSample({ face }: { face: FaceId }) {
  const { d, width, swell } = typeset('AR', face);
  return (
    <svg height={20} width={(width * 20) / 104} viewBox={`-2 -2 ${width + 4} 104`} aria-hidden="true">
      <path d={d} fill="currentcolor" stroke="currentcolor" strokeWidth={swell} strokeLinejoin="round" />
    </svg>
  );
}

/** `current` has its own tile when it is none of the usual ones, as those taken from a picture. */
function swatches(isFine: (colour: string) => boolean, current: string): Option[] {
  const own: Option[] = SWATCH_IDS.some((swatch) => SWATCHES[swatch] === current) ? [] : [{
    id: current, name: fill(t.ownColour, { colour: current }), tile: <span className="logo-swatch" style={{ background: current }} />,
  }];
  return own.concat(SWATCH_IDS.map((swatch) => {
    const hex = SWATCHES[swatch];
    const disabled = !isFine(hex);
    return {
      id: hex, disabled, tile: <span className="logo-swatch" style={{ background: hex }} />,
      name: disabled ? fill(t.unreadable, { colour: t.colour[swatch] }) : t.colour[swatch],
    };
  }));
}

/** What had to follow a change, in words. */
function consequences(asked: Logo, settled: Logo): string {
  return [
    asked.layout !== settled.layout && fill(t.layoutChanged, { layout: t.layout[settled.layout] }),
    asked.ground !== settled.ground && fill(t.groundChanged, { colour: colourName(settled.ground) }),
    asked.ink !== settled.ink && fill(t.inkChanged, { colour: colourName(settled.ink) }),
  ].filter(Boolean).join(' ');
}

interface Draft {
  logo: Logo;
  /** As it was written: a layout with less room shows only its start. */
  typed: string;
}

interface Props {
  company: string;
  sector: string;
  /** The logo to start from; without one, a proposal. */
  initial?: Logo;
  /** What is seen first: the drawing, unless said otherwise. */
  startWith?: 'draw' | 'describe';
  /** From 0 to 1, for the proposals. */
  random?(): number;
  /** Given only logos that `readLogo` accepts. */
  onSave(logo: Logo): void;
  onCancel(): void;
}

export function LogoEditor({ company, sector, initial, startWith = 'draw', random = Math.random, onSave, onCancel }: Props) {
  const propose = (): Draft => {
    const logo = generateLogo(Math.floor(random() * 2 ** 32), 0, company, sector);
    return { logo, typed: logo.text };
  };
  const [draft, setDraft] = useState<Draft>(() => (initial === undefined ? propose() : { logo: initial, typed: initial.text }));
  const [past, setPast] = useState<Draft[]>([]);
  const [said, setSaid] = useState('');
  const [group, setGroup] = useState<SymbolGroupId | 'all'>(() => groupOf(draft.logo.symbol));
  const [mode, setMode] = useState(startWith);
  const drawing = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState(0);
  // The proposal that was pressed is no longer there to keep the focus.
  useEffect(() => {
    if (chosen > 0) drawing.current?.focus();
  }, [chosen]);
  const id = useId();

  const { typed } = draft;
  const logo: Logo = { ...draft.logo, text: cleanText(typed, textMaxOf(draft.logo.layout)) };
  const valid = readLogo(logo);
  const isMissingText = showsLetters(logo.layout) && logo.text === '';

  const show = (next: Draft) => {
    setDraft(next);
    setSaid('');
    if (group !== 'all') setGroup(groupOf(next.logo.symbol));
  };
  const change = (part: Partial<Logo>) => {
    const asked = { ...logo, ...part };
    const settled = settleLogo(asked);
    setDraft({ logo: settled, typed });
    setSaid(consequences(asked, settled));
  };

  // Tiles show the shape or the layout alone, in the colours of the page.
  const sample = { ...logo, ground: '#a9b9ba', ink: '#0f1c22' };
  const shown = group === 'all' ? SYMBOL_IDS : symbolsOf(group);

  return (
    <section className="logo-editor" aria-labelledby={`${id}-title`}>
      <header className="logo-head">
        <h2 id={`${id}-title`}>{t.title}</h2>
        <Segmented<'describe' | 'draw'>
          label={t.describe.tabs}
          value={mode}
          onChange={setMode}
          options={[{ value: 'describe', label: t.describe.tab }, { value: 'draw', label: t.describe.drawTab }]}
        />
        {mode === 'describe' && <button type="button" className="control" onClick={onCancel}>{t.cancel}</button>}
      </header>
      {/* Kept while the other is seen, so that going back finds the same proposals. */}
      <div hidden={mode !== 'describe'}>
        <DescribeLogo
          company={company}
          sector={sector}
          onChoose={(proposal) => {
            setPast([...past, draft]);
            show({ logo: proposal, typed: proposal.text });
            setMode('draw');
            setChosen(chosen + 1);
          }}
        />
      </div>
      <div className="logo-draw" hidden={mode !== 'draw'} ref={drawing} tabIndex={-1}>
        <div className="logo-preview">
          <div className="logo-stage">
            <LogoMark logo={logo} size={208} label={fill(t.logoOf, { company })} />
          </div>
          <div className="logo-sizes" aria-hidden="true">
            <LogoMark logo={logo} size={64} />
            <LogoMark logo={logo} size={32} />
            <LogoMark logo={logo} size={20} />
          </div>
          <p className="logo-row" aria-label={t.inList}>
            <LogoMark logo={logo} size={20} />
            <span>{company}</span>
          </p>
          <button
            type="button"
            className="control"
            onClick={() => {
              setPast([...past, draft]);
              show(propose());
            }}
          >
            {t.propose}
          </button>
          <button
            type="button"
            className="control"
            disabled={past.length === 0}
            onClick={() => {
              show(past.at(-1)!);
              setPast(past.slice(0, -1));
            }}
          >
            {t.back}
          </button>
          <p className="logo-said quiet" role="status">{said}</p>
        </div>

        <div className="logo-choices">
          <Tiles
            title={t.shapeTitle}
            className="shapes"
            value={logo.shape}
            onChange={(shape) => change({ shape: shape as Logo['shape'] })}
            options={SHAPE_IDS.map((shape) => ({
              id: shape,
              name: t.shape[shape],
              tile: shape === 'none'
                ? <span className="logo-no-shape" />
                : <LogoMark logo={{ ...sample, shape, layout: 'letters', text: '' }} size={26} compact={false} />,
            }))}
          />
          <Tiles
            title={t.layoutTitle}
            className="layouts"
            value={logo.layout}
            onChange={(layout) => change({ layout: layout as Logo['layout'] })}
            options={LAYOUT_IDS.map((layout) => ({
              id: layout,
              name: t.layout[layout],
              disabled: !fitsShape(layout, logo.shape),
              tile: (
                <>
                  <LogoMark logo={{ ...sample, shape: 'rounded', layout, face: 'linear', text: layout === 'above' || layout === 'band' ? 'ABCDE' : 'A' }} size={38} compact={false} />
                  <span>{t.layout[layout]}</span>
                </>
              ),
            }))}
          />
          <section className="logo-field">
            <header>
              <h3>
                <label htmlFor={`${id}-text`}>{t.textTitle}</label>
              </h3>
            </header>
            <div className="logo-text">
              <input
                id={`${id}-text`}
                value={typed}
                maxLength={40}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={isMissingText}
                aria-describedby={`${id}-text-help`}
                onChange={(e) => {
                  setDraft({ logo: draft.logo, typed: e.target.value });
                  setSaid('');
                }}
              />
              {isMissingText
                ? <p id={`${id}-text-help`} className="logo-error" role="alert">{t.textMissing}</p>
                : (
                  <p id={`${id}-text-help`} className="quiet">
                    {showsLetters(logo.layout) ? fill(t.textHelp, { max: String(textMaxOf(logo.layout)) }) : t.textHidden}
                  </p>
                )}
            </div>
          </section>
          <Tiles
            title={t.faceTitle}
            className="faces"
            value={logo.face}
            onChange={(face) => change({ face: face as FaceId })}
            options={FACE_IDS.map((face) => ({
              id: face,
              name: t.face[face],
              tile: (
                <>
                  <FaceSample face={face} />
                  <span>{t.face[face]}</span>
                </>
              ),
            }))}
          />
        </div>

        <div className="logo-choices">
          <Tiles
            title={t.symbolTitle}
            className="symbols"
            value={logo.symbol}
            onChange={(symbol) => isSymbolId(symbol) && change({ symbol })}
            note={(
              <>
                {!showsSymbol(logo.layout) && <span className="quiet">{t.symbolHidden}</span>}
                <select aria-label={t.groupLabel} value={group} onChange={(e) => setGroup(e.target.value as SymbolGroupId | 'all')}>
                  <option value="all">{t.allGroups}</option>
                  {GROUP_IDS.map((g) => <option key={g} value={g}>{t.group[g]}</option>)}
                </select>
              </>
            )}
            options={shown.map((symbol) => ({
              id: symbol,
              name: t.symbol[symbol],
              tile: <LogoMark logo={{ ...sample, shape: 'none', layout: 'symbol', symbol, ground: '#8fa3a8', ink: '#ece6d6' }} size={32} />,
            }))}
          />
          <Tiles
            title={t.groundTitle}
            className="swatches"
            value={logo.ground}
            onChange={(ground) => change({ ground })}
            note={<span className="quiet">{t.colourHelp}</span>}
            options={swatches((c) => isReadableGround(c, logo.shape), logo.ground)}
          />
          <Tiles
            title={t.inkTitle}
            className="swatches"
            value={logo.ink}
            onChange={(ink) => change({ ink })}
            options={swatches((c) => isReadableInk(c, logo.ground, logo.shape), logo.ink)}
          />
          <footer className="logo-buttons">
            <button type="button" className="control" onClick={onCancel}>{t.cancel}</button>
            <button type="button" className="primary" disabled={valid === null} onClick={() => valid !== null && onSave(valid)}>{t.save}</button>
          </footer>
        </div>
      </div>
    </section>
  );
}
