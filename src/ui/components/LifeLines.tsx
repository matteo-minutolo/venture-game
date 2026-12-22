/**
 * The picture behind the opening screens: each line is the life of a company.
 * Some end on a cross, some join a stronger one, some reach the stock exchange.
 */
const WIDTH = 1600;
const HEIGHT = 900;
const GAP = 14;

/** Always the same picture. */
function numbers(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

type End = 'open' | 'failed' | 'joined' | 'listed';

function drawLives() {
  const next = numbers(20270101);
  const lives = Array.from({ length: Math.floor(HEIGHT / GAP) }, (_, i) => {
    const y = GAP / 2 + i * GAP;
    const start = next() ** 1.3 * WIDTH * 0.85;
    const length = 60 + next() ** 2 * WIDTH * 0.9;
    const end = Math.min(WIDTH, start + length);
    const draw = next();
    const kind: End =
      end === WIDTH ? 'open' : draw < 0.5 ? 'failed' : draw < 0.75 ? 'joined' : 'listed';
    return { y, start, end, kind };
  });
  // A company can only join one that is there, on the line below.
  return lives.map((life, i) => {
    const below = lives[i + 1];
    const met = below !== undefined && below.start < life.end - GAP && below.end > life.end + GAP;
    return life.kind === 'joined' && !met ? { ...life, kind: 'failed' as const } : life;
  });
}

const LIVES = drawLives();

export function LifeLines() {
  return (
    <svg className="lives" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {LIVES.map(({ y, start, end, kind }) => (
        <g key={y} className={`life life-${kind}`}>
          <circle cx={start} cy={y} r="1.5" />
          {kind === 'joined' ? (
            <path d={`M${start} ${y}H${end - GAP}q${GAP / 2} 0 ${GAP / 2} ${GAP / 2}t${GAP / 2} ${GAP / 2}`} />
          ) : (
            <path d={`M${start} ${y}H${kind === 'listed' ? WIDTH : end}`} />
          )}
          {kind === 'failed' && <path className="mark" d={`M${end - 3} ${y - 3}l6 6m0-6l-6 6`} />}
          {kind === 'listed' && <circle className="mark" cx={end} cy={y} r="3.5" />}
        </g>
      ))}
    </svg>
  );
}
