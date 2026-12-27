/** The day somebody who is played dies, in place of everything else: until it is said as whom to go on, time stands still. */
import type { PassingView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { it } from '../../../i18n/it';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { Passage } from './Passage';

export function PassagePage() {
  const { answer, failed } = useSimQuery<PassingView | null>('passing');
  const run = useStore((s) => s.run), go = useStore((s) => s.go), tellDone = useStore((s) => s.tellDone), passing = answer?.value ?? null;
  if (passing === null) return failed ? <p className="empty" role="alert">{estatePage.failed}</p> : null;
  return (
    <Passage
      view={passing}
      onGoOn={async (personId) => {
        const why = await run({ c: 'chooseHeir', personId });
        if (why !== null) return it.errors[why];
        go('overview');
        tellDone({ kind: 'done', text: estatePage.passage.chosen.replace('{name}', passing.choices.find(({ person }) => person.id === personId)?.person.firstName ?? '') });
        return null;
      }}
    />
  );
}
