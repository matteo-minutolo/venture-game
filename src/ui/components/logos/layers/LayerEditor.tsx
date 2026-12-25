/** Where a logo is put together out of layers: what can be added, the drawing itself, its elements and their colours. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { fill } from '../../../../i18n/it';
import { logoEditorIt } from '../../../../i18n/logoEditor.it';
import { logosIt } from '../../../../i18n/logos.it';
import { kitOf, STYLE_IDS, type Offer, type StyleId } from '../../../../logos/v2/catalogue';
import { inksFor, legibleOn, repaint, replaceLetter, shortName } from '../../../../logos/v2/compose';
import { figuredWord } from '../../../../logos/v2/layouts';
import { styleOf } from '../../../../logos/v2/library';
import { textParts, textWidth } from '../../../../logos/v2/letters';
import { ELEMENTS_MAX, HOLE, type Element, type LayeredLogo } from '../../../../logos/v2/model';
import { readSavedLogo, saveLogo } from '../../../../logos/v2/save';
import { remarksOn, type Remark } from '../../../../logos/v2/under';
import { useDrawingsState } from '../useDrawings';
import { LayeredMark } from '../LayeredMark';
import { AddPanel } from './AddPanel';
import { ColourPanel, OUTLINE } from './ColourPanel';
import { ElementFields } from './ElementFields';
import { settle, widen } from './geometry';
import { Icon } from './Icon';
import { LayerList, nameOf } from './LayerList';
import { LogoCanvas } from './LogoCanvas';
import type { useHistory } from './useHistory';
import './layers.css';

const t = logoEditorIt;
const styleIn = (logo: LayeredLogo): StyleId => (STYLE_IDS as readonly string[]).includes(logo.style) ? logo.style as StyleId : 'geometrico';
const WIDTHS: [number, string][] = [[100, t.canvas.square], [150, t.canvas.medium], [220, t.canvas.wide]];

interface Props {
  company: string;
  trade: string;
  sector: string;
  history: ReturnType<typeof useHistory<LayeredLogo>>;
  /** Given only logos that a saved game accepts. */
  onSave(logo: LayeredLogo): void;
  onCancel(): void;
}

/** Nothing to see is no logo: spaces and signs that are not drawn count for nothing. */
const showsSomething = (logo: LayeredLogo) =>
  logo.elements.some((e) => e.hidden !== true && (e.kind !== 'text' || textParts(e).some(({ part }) => part.d !== '')));

/** As a saved game will give it back; null if it is not one to save. */
const asSaved = (logo: LayeredLogo) => (showsSomething(logo) ? readSavedLogo(JSON.parse(JSON.stringify(saveLogo(logo)))) : null);

export function LayerEditor({ company, trade, sector, history, onSave, onCancel }: Props) {
  const { value: logo, change, undo, redo, canUndo, canRedo } = history;
  const [picked, setPicked] = useState<number | null>(null);
  const [part, setPart] = useState(0);
  const [flash, setFlash] = useState<number | null>(null);
  // After going back, what was selected may be there no more.
  const selected = picked !== null && picked < logo.elements.length ? picked : null;
  const chosen = selected === null ? undefined : logo.elements[selected];
  const style = styleIn(logo);
  const full = logo.elements.length >= ELEMENTS_MAX;
  const shownPart = part === OUTLINE || (chosen !== undefined && part < chosen.colours.length) ? part : 0;

  const select = (index: number | null, at = 0) => {
    setPicked(index);
    setPart(at);
    setFlash(null);
  };
  const setElements = (elements: Element[], tag?: string) => change({ ...logo, elements }, tag);
  const put = (index: number, e: Element, tag?: string) => setElements(logo.elements.map((old, i) => (i === index ? e : old)), tag);
  const edit = (values: Partial<Element>, tag: string) => {
    if (selected === null || chosen === undefined) return;
    const next = { ...chosen, ...values } as Element;
    for (const key of Object.keys(next) as (keyof Element)[]) if (next[key] === undefined) delete next[key];
    put(selected, settle(next, logo.width), `${tag}-${selected}`);
  };
  const add = (e: Element, behind = false) => {
    if (full) return;
    setElements(behind ? [e, ...logo.elements] : [...logo.elements, e]);
    select(behind ? 0 : logo.elements.length);
  };
  const addOffer = ({ kind, id }: Offer) => {
    if (kind === 'symbol' && styleOf(id) === 'scritta') {
      // Into the word that is there, or into a new one with the name of the company.
      const made = replaceLetter(logo, id, ELEMENTS_MAX, selected);
      const word = made === null ? figuredWord(shortName(company), id, 'massiccio', kitOf('scritta').palettes[0]![0]!, inksFor(style, kind, id)) : null;
      if (made !== null) change(made.logo);
      else if (word !== null) change(word);
      if (made !== null || word !== null) { select(made?.at ?? null); return; }
    }
    const e: Element = { kind, id, x: logo.width / 2, y: 50, size: kind === 'shape' ? 96 : 60, colours: inksFor(style, kind, id) };
    // A shape goes under what is there; the rest must be seen on it.
    if (kind === 'shape') add(e, true);
    // Where there is a figure already, a second one starts small above it, with a gap that keeps the two apart.
    else if (kind === 'symbol' && logo.elements.some((x) => x.kind === 'symbol')) add({ ...legibleOn(logo, { ...e, y: 18, size: 34 }), outline: { width: 1.6, colour: HOLE } });
    else add(legibleOn(logo, e));
  };
  const addText = (face: string) => {
    const text = shortName(company);
    const size = Math.min(16, (logo.width * 0.86) / textWidth(text, face, 1));
    const y = logo.elements.some((e) => e.kind !== 'text') ? 88 : 50;
    add(legibleOn(logo, settle({ kind: 'text', text, face, x: logo.width / 2, y, size, colours: [kitOf(style).palettes[0]!.at(-1)!] }, logo.width), 2.2));
  };
  const remove = (index: number) => {
    setElements(logo.elements.filter((_, i) => i !== index));
    if (selected === null) return;
    select(index === selected ? null : selected > index ? selected - 1 : selected);
  };
  const reorder = (index: number, by: 1 | -1) => {
    const to = index + by;
    if (to < 0 || to >= logo.elements.length) return;
    const elements = [...logo.elements];
    [elements[index], elements[to]] = [elements[to]!, elements[index]!];
    setElements(elements);
    if (selected === index) setPicked(to);
    else if (selected === to) setPicked(index);
  };
  const duplicate = () => {
    if (chosen === undefined || selected === null || full) return;
    setElements([...logo.elements.slice(0, selected + 1), settle({ ...chosen, x: chosen.x + 6, y: chosen.y + 6 }, logo.width), ...logo.elements.slice(selected + 1)]);
    select(selected + 1, shownPart);
  };
  const colour = (at: number, value: string, tag?: string) => {
    if (chosen === undefined) return;
    if (at === OUTLINE) edit({ outline: { width: chosen.outline?.width ?? 2, colour: value } }, tag ?? 'outline');
    else edit({ colours: chosen.colours.map((c, i) => (i === at ? value : c)) }, tag ?? `colour-${at}`);
  };

  const onCanvasKey = (e: KeyboardEvent) => {
    if (chosen === undefined || selected === null) return;
    const step = e.shiftKey ? 5 : 1;
    const act: Record<string, () => void> = {
      ArrowLeft: () => edit({ x: chosen.x - step }, 'nudge'), ArrowRight: () => edit({ x: chosen.x + step }, 'nudge'),
      ArrowUp: () => edit({ y: chosen.y - step }, 'nudge'), ArrowDown: () => edit({ y: chosen.y + step }, 'nudge'),
      '+': () => edit({ size: chosen.size + 2 }, 'resize'), '-': () => edit({ size: chosen.size - 2 }, 'resize'),
      ',': () => edit({ turn: (chosen.turn ?? 0) - 5 }, 'rotate'), '.': () => edit({ turn: (chosen.turn ?? 0) + 5 }, 'rotate'),
      PageUp: () => reorder(selected, 1), PageDown: () => reorder(selected, -1),
      Delete: () => remove(selected), Backspace: () => remove(selected),
    };
    const run = e.ctrlKey || e.metaKey ? (e.key.toLowerCase() === 'd' ? duplicate : undefined) : act[e.key];
    if (run === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    run();
  };

  // The same functions at every step, each doing what is right for the logo of that moment.
  const now = useRef({ addOffer, addText, change, logo, select });
  useLayoutEffect(() => { now.current = { addOffer, addText, change, logo, select }; });
  const adding = useMemo(() => ({
    style: (s: StyleId) => now.current.change({ ...now.current.logo, style: s }, 'style'),
    offer: (o: Offer) => now.current.addOffer(o),
    text: (face: string) => now.current.addText(face),
    example: (example: LayeredLogo) => { now.current.change(example); now.current.select(null); },
  }), []);

  // While something is dragged, small sizes and remarks follow at the end of each step rather than hold it back.
  const settled = useSettled(logo);
  const drawings = useDrawingsState(settled);
  const isReady = drawings === 'ready';
  const remarks = useMemo(() => (isReady ? remarksOn(settled) : []), [settled, isReady]);
  const isSeen = showsSomething(settled);
  const ready = useMemo(() => (isReady ? asSaved(settled) : null), [settled, isReady]);
  const save = () => {
    // What was done a moment ago counts too.
    const last = logo === settled ? ready : asSaved(logo);
    if (last !== null) onSave(last);
  };
  const trouble = drawings === 'failed' ? t.remark.notLoaded : logo.elements.length > 0 && !isSeen ? t.remark.nothingSeen : null;
  const isCustom = !WIDTHS.some(([w]) => w === logo.width);

  return (
    <div className="layer-editor">
      <div className="layer-side">
        <AddPanel
          style={style}
          company={company}
          trade={trade}
          sector={sector}
          full={full}
          onStyle={adding.style}
          onAdd={adding.offer}
          onText={adding.text}
          onExample={adding.example}
        />
        <section className="layer-previews" aria-label={t.preview.title}>
          <LayeredMark logo={settled} size={256} label={fill(logosIt.logoOf, { company })} />
          <div>
            {[64, 32, 20].map((size) => <figure key={size} aria-hidden="true"><LayeredMark logo={settled} size={size} /><figcaption className="num">{size}</figcaption></figure>)}
          </div>
        </section>
      </div>

      <div className="layer-middle">
        <div className="canvas-tools">
          <button type="button" className="small-button" disabled={!canUndo} onClick={undo}><Icon name="undo" />{t.canvas.undo}</button>
          <button type="button" className="small-button" disabled={!canRedo} onClick={redo}><Icon name="redo" />{t.canvas.redo}</button>
          <label>
            {t.canvas.width}
            <select value={logo.width} onChange={(e) => change(widen(logo, Number(e.target.value)))}>
              {WIDTHS.map(([w, name]) => <option key={w} value={w}>{name}</option>)}
              {isCustom && <option value={logo.width}>{t.canvas.custom}</option>}
            </select>
          </label>
        </div>
        <LogoCanvas
          logo={logo}
          selected={selected}
          flash={flash}
          label={fill(t.canvas.label, { name: chosen === undefined ? t.canvas.none : nameOf(chosen) })}
          emptyText={t.canvas.empty}
          onSelect={select}
          onChange={put}
          onKeyDown={onCanvasKey}
        />
        <div className="layer-fields">
          {chosen === undefined || selected === null ? <p className="quiet">{t.fields.none} {t.canvas.help}</p>
            : <ElementFields key={selected} element={chosen} style={style} width={logo.width} onChange={edit} onDuplicate={duplicate} canDuplicate={!full} />}
        </div>
      </div>

      <div className="layer-right">
        <LayerList
          logo={logo}
          selected={selected}
          onSelect={(i) => select(i)}
          onHide={(i) => { const e = { ...logo.elements[i]! }; if (e.hidden === true) delete e.hidden; else e.hidden = true; put(i, e); }}
          onMove={reorder}
          onRemove={remove}
        />
        <ColourPanel
          element={chosen}
          style={style}
          part={shownPart}
          onPart={setPart}
          onFlash={setFlash}
          onColour={colour}
          onOutline={(outline) => edit({ outline }, 'outline')}
          onPalette={(palette) => change(repaint(logo, palette))}
        />
        <Remarks logo={settled} remarks={remarks} trouble={trouble} isReady={isReady} />
        <footer className="logo-buttons">
          <button type="button" className="control" onClick={onCancel}>{logosIt.cancel}</button>
          <button type="button" className="primary" disabled={ready === null} onClick={save}>{logosIt.save}</button>
        </footer>
      </div>
    </div>
  );
}

function Remarks({ logo, remarks, trouble, isReady }: { logo: LayeredLogo; remarks: Remark[]; trouble: string | null; isReady: boolean }) {
  const lines = trouble !== null ? [trouble] : remarks.slice(0, 2).map((r) => (r.kind === 'smallFaint' ? t.remark.smallFaint : fill(t.remark[r.kind], { name: nameOf(logo.elements[r.index]!) })));
  return (
    <div className={`layer-remarks${lines.length > 0 ? ' warn' : ''}`} role="status">
      {lines.length === 0 ? <p>{logo.elements.length === 0 || !isReady ? '' : t.remark.fine}</p> : lines.map((line) => <p key={line}>{line}</p>)}
    </div>
  );
}

const PAUSE_MS = 90;
/** The value once it has stood still for a moment. */
function useSettled<T>(value: T): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}
