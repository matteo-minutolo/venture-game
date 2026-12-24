/** Where the player says in words what the logo should be, and gets eight at a time to choose from. */
import { useId, useMemo, useRef, useState } from 'react';
import { fill, it } from '../../../i18n/it';
import { logosIt } from '../../../i18n/logos.it';
import { SWATCH_IDS, SWATCHES } from '../../../logos/colours';
import type { SwatchId } from '../../../logos/colours';
import {
  colourWish, proposeLogos, STYLE_IDS, styleWish, symbolsWished, understand, varyLogo, wantsLettersAlone,
} from '../../../logos/describe';
import type { Request, StyleId, Understood, Wish } from '../../../logos/describe';
import { pairsOf } from '../../../logos/pictureColours';
import { showsLetters, showsSymbol } from '../../../logos/rules';
import { SECTOR_STYLES } from '../../../logos/sectorStyles';
import { isSymbolId } from '../../../logos/symbols';
import type { Logo } from '../../../logos/types';
import { LogoMark } from './LogoMark';
import { PICTURE_MB, readPicture } from './readPicture';

const t = logosIt.describe;

const QUICK_COLOURS: SwatchId[] = ['red', 'orange', 'yellow', 'green', 'sky', 'royal', 'violet', 'blush', 'brown', 'black', 'white', 'gold'];
const SECTORS = Object.keys(SECTOR_STYLES).sort((a, b) => (it.sector[a] ?? a).localeCompare(it.sector[b] ?? b, 'it'));
const TEXT_MOST = 500;
const NAME_MOST = 60;

const colourName = (hex: string) => {
  const id = SWATCH_IDS.find((swatch) => SWATCHES[swatch] === hex);
  return id === undefined ? hex : logosIt.colour[id].toLowerCase();
};

function optionName(logo: Logo, n: number): string {
  const figures = [
    showsSymbol(logo.layout) && isSymbolId(logo.symbol) && logosIt.symbol[logo.symbol],
    showsLetters(logo.layout) && fill(t.letters, { text: logo.text }),
  ].filter(Boolean).join(', ');
  return fill(t.option, { n: String(n), figure: figures, shape: logosIt.shape[logo.shape].toLowerCase(), ground: colourName(logo.ground), ink: colourName(logo.ink) });
}

/** What was understood, what was not, and what was thrown away: always the truth, in few words. */
function Notes({ understood, wishes, avoided }: { understood: Understood; wishes: Wish[]; avoided: string[] }) {
  const isWished = (id: string) => wishes.some((w) => !w.refused && w.label === id);
  const lines = [
    symbolsWished(wishes).length === 0 && !wantsLettersAlone(wishes) && t.nothing,
    ...understood.nearest.filter(({ word }) => isWished(word)).map(({ word, symbols }) => (
      fill(t.nearest, { word, symbols: symbols.map((id) => logosIt.symbol[id].toLowerCase()).join(', ') })
    )),
    understood.unused.length > 0 && fill(t.unused, { words: understood.unused.slice(0, 8).join(', ') }),
    understood.brands.length > 0 && fill(t.brands, { words: understood.brands.map((b) => b.word).join(', ') }),
    avoided.length > 0 && fill(t.avoided, { marks: avoided.slice(0, 2).join('; ') }),
  ].filter((line): line is string => typeof line === 'string');
  return (
    <div className="logo-notes quiet" data-testid="logo-notes">
      {lines.map((line) => <p key={line}>{line}</p>)}
    </div>
  );
}

interface Asked {
  name: string;
  sector: string;
  understood: Understood;
}

export function DescribeLogo({ company, sector, onChoose }: {
  company: string;
  sector: string;
  onChoose(logo: Logo): void;
}) {
  const id = useId();
  const [name, setName] = useState(company);
  const [chosenSector, setSector] = useState(sector);
  const [text, setText] = useState('');
  const [styles, setStyles] = useState<StyleId[]>([]);
  const [colours, setColours] = useState<SwatchId[]>([]);
  const [picture, setPicture] = useState<string[]>([]);
  const [pictureError, setPictureError] = useState('');
  const [asked, setAsked] = useState<Asked | null>(null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [like, setLike] = useState<{ logo: Logo; page: number } | null>(null);
  /** Only the last picture chosen counts, however long an earlier one takes. */
  const reading = useRef(0);
  const file = useRef<HTMLInputElement>(null);
  /** Takes the focus when what had it is gone. */
  const answers = useRef<HTMLDivElement>(null);

  const quick = useMemo(() => [
    ...styles.map((style) => styleWish(style, logosIt.style[style])),
    ...colours.map((colour) => colourWish(colour, logosIt.colour[colour].toLowerCase())),
  ], [styles, colours]);
  const wishes = useMemo(
    () => [...(asked?.understood.wishes ?? []).filter((w) => !removed.includes(w.id)), ...quick],
    [asked, removed, quick],
  );
  const answer = useMemo(() => {
    if (asked === null) return null;
    const request: Request = {
      name: asked.name, sector: asked.sector, wishes, avoid: asked.understood.brands.flatMap((b) => b.symbols), pictureColours: pairsOf(picture),
    };
    return like === null ? proposeLogos(request, page) : varyLogo(like.logo, request, like.page);
  }, [asked, wishes, picture, page, like]);

  const restart = () => {
    setPage(0);
    setLike(null);
  };
  const toggle = <T extends string>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  const submit = () => {
    setAsked({ name, sector: chosenSector, understood: understand(text, name) });
    setRemoved([]);
    restart();
  };
  const remove = (wish: Wish) => {
    const [style, colour] = [styles.find((s) => styleWish(s, '').id === wish.id), colours.find((c) => colourWish(c, '').id === wish.id)];
    if (style !== undefined) setStyles(toggle(styles, style));
    else if (colour !== undefined) setColours(toggle(colours, colour));
    else setRemoved([...removed, wish.id]);
    restart();
    answers.current?.focus();
  };
  const choosePicture = async (chosen: File | undefined) => {
    if (chosen === undefined) return;
    const turn = ++reading.current;
    const result = await readPicture(chosen);
    if (turn !== reading.current) return;
    if ('error' in result) {
      setPicture([]);
      setPictureError(fill(t.pictureErrors[result.error], { mb: String(PICTURE_MB) }));
    } else {
      setPicture(result.colours);
      setPictureError('');
    }
    restart();
  };

  const logos = answer?.logos ?? [];
  return (
    <div className="logo-describe">
      <form
        className="logo-wishes"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor={`${id}-name`}>{t.company}</label>
        <input id={`${id}-name`} value={name} maxLength={NAME_MOST} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        <label htmlFor={`${id}-sector`}>{t.sector}</label>
        <select id={`${id}-sector`} value={chosenSector} onChange={(e) => setSector(e.target.value)}>
          {(SECTORS.includes(chosenSector) ? SECTORS : [chosenSector, ...SECTORS]).map((s) => <option key={s} value={s}>{it.sector[s] ?? s}</option>)}
        </select>
        <label htmlFor={`${id}-text`}>{t.text}</label>
        <textarea
          id={`${id}-text`}
          value={text}
          rows={4}
          maxLength={TEXT_MOST}
          placeholder={t.example}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Shift for a new line, as where messages are written.
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <span id={`${id}-style`}>{t.style}</span>
        <div role="group" aria-labelledby={`${id}-style`} className="logo-quick">
          {STYLE_IDS.map((style) => (
            <button
              key={style}
              type="button"
              aria-pressed={styles.includes(style)}
              onClick={() => {
                setStyles(toggle(styles, style));
                restart();
              }}
            >
              {logosIt.style[style]}
            </button>
          ))}
        </div>
        <span id={`${id}-colours`}>{t.colours}</span>
        <div role="group" aria-labelledby={`${id}-colours`} className="logo-quick colours">
          {QUICK_COLOURS.map((colour) => (
            <button
              key={colour}
              type="button"
              aria-label={logosIt.colour[colour]}
              title={logosIt.colour[colour]}
              aria-pressed={colours.includes(colour)}
              onClick={() => {
                setColours(toggle(colours, colour));
                restart();
              }}
            >
              <span className="logo-swatch" style={{ background: SWATCHES[colour] }} />
            </button>
          ))}
        </div>
        <div className="logo-picture">
          <label className="control">
            {t.picture}
            <input
              ref={file}
              type="file"
              accept="image/png,image/jpeg"
              aria-label={t.picture}
              aria-describedby={`${id}-picture`}
              onChange={(e) => {
                void choosePicture(e.target.files?.[0]);
                // So that the same file can be chosen again.
                e.target.value = '';
              }}
            />
          </label>
          {pictureError !== '' ? <p id={`${id}-picture`} role="alert" className="logo-error">{pictureError}</p>
            : picture.length === 0 ? <p id={`${id}-picture`} className="quiet">{fill(t.pictureHelp, { mb: String(PICTURE_MB) })}</p>
              : (
                <p id={`${id}-picture`} className="logo-found">
                  <span role="img" aria-label={fill(t.pictureColours, { colours: picture.join(', ') })}>
                    {picture.map((hex) => <span key={hex} className="logo-swatch" style={{ background: hex }} />)}
                  </span>
                  <button
                    type="button"
                    className="plain"
                    onClick={() => {
                      reading.current++;
                      setPicture([]);
                      restart();
                      file.current?.focus();
                    }}
                  >
                    {t.pictureRemove}
                  </button>
                </p>
              )}
        </div>
        <button type="submit" className="primary">{t.submit}</button>
      </form>

      <div className="logo-answers" ref={answers} tabIndex={-1}>
        {asked === null || answer === null ? <p className="logo-empty quiet">{t.empty}</p> : (
          <>
            <div className="logo-chips">
              {wishes.length > 0 && <span className="quiet">{t.understood}</span>}
              {wishes.map((wish) => {
                const label = wish.refused ? fill(t.refused, { wish: wish.label }) : wish.label;
                return (
                  <button key={wish.id} type="button" aria-label={fill(t.remove, { wish: label })} title={fill(t.remove, { wish: label })} onClick={() => remove(wish)}>
                    {label}
                  </button>
                );
              })}
            </div>
            {like !== null && (
              <p className="logo-like">
                <LogoMark logo={like.logo} size={32} />
                <span>{t.likeTitle}</span>
                <button
                  type="button"
                  className="plain"
                  onClick={() => {
                    setLike(null);
                    answers.current?.focus();
                  }}
                >
                  {t.backToAll}
                </button>
              </p>
            )}
            <ul className="logo-options" aria-label={t.results}>
              {logos.map((logo, i) => (
                <li key={`${i}-${JSON.stringify(logo)}`}>
                  <button type="button" className="logo-option" aria-label={optionName(logo, i + 1)} onClick={() => onChoose(logo)}>
                    <LogoMark logo={logo} size={124} />
                    <span className="logo-row">
                      <LogoMark logo={logo} size={20} />
                      <span>{asked.name}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="plain"
                    aria-label={fill(t.likeOf, { n: String(i + 1) })}
                    onClick={() => {
                      setLike({ logo, page: 0 });
                      answers.current?.focus();
                    }}
                  >
                    {t.like}
                  </button>
                </li>
              ))}
            </ul>
            <div className="logo-after">
              <Notes understood={asked.understood} wishes={wishes} avoided={answer.avoided} />
              <button type="button" className="control" onClick={() => (like === null ? setPage(page + 1) : setLike({ ...like, page: like.page + 1 }))}>
                {t.more}
              </button>
            </div>
            <p className="logo-hidden" role="status">{fill(t.shown, { count: String(logos.length), page: String((like?.page ?? page) + 1) })}</p>
          </>
        )}
      </div>
    </div>
  );
}
