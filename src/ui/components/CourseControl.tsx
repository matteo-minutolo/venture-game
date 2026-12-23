/** Lets a shareholder with enough of a company ask its board for another course. */
import { useState } from 'react';
import { COURSES } from '../../engine/types';
import type { Course, Id } from '../../engine/types';
import type { AskedView, GovernanceView } from '../../engine/viewTypes';
import { fmtDate } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';

const t = it.governance;

function request(company: { id: Id; name: string }, course: Course): Proposal {
  const name = it.course[course];
  return {
    title: fill(t.askCourseTitle, { course: name }),
    text: fill(t.askCourseText, { company: company.name, course: name, help: it.courseHelp[course] }),
    facts: [],
    note: t.askCourseNote,
    command: { c: 'proposeCourse', companyId: company.id, course },
    refusals: { alreadyOpen: t.courseBlock.alreadyAsked, notAllowed: t.courseBlock.cooldown },
    done: t.askCourseDone,
  };
}

interface Props {
  company: { id: Id; name: string };
  view: GovernanceView;
  /** What the player has asked this board already, and still waits. */
  asked: AskedView[];
}

/**
 * Under the course, only for who may ask: with enough of the company, where a board
 * decides the course. The board decides, at its next meeting; a request made already
 * says so, and until when it waits.
 */
export function CourseControl({ company, view, asked }: Props) {
  const [done, setDone] = useState<string | null>(null);
  const { courseAsk } = view;
  const others = COURSES.filter((course) => course !== view.course);
  const reasons = others.map((course) => courseAsk[course].reason);
  // Too small a stake, or nobody on a board: nothing to offer, and nothing to explain here.
  if (reasons.some((reason) => reason === 'belowThreshold' || reason === 'noBoard')) return null;
  const waiting = asked.find((a) => a.kind === 'course');
  const whyNot = (course: Course): string | null => {
    const { reason } = courseAsk[course];
    if (reason === null || reason === 'current' || reason === 'belowThreshold' || reason === 'noBoard') return null;
    if (reason === 'alreadyAsked' && waiting !== undefined && waiting.meetingIso !== null) {
      return fill(t.courseAsked, { date: fmtDate(waiting.meetingIso) });
    }
    return t.courseBlock[reason];
  };
  // The same reason for both is said once.
  const said = [...new Set(others.map(whyNot).filter((why) => why !== null))];
  return (
    <div className="course-control" data-testid="course-control">
      <p className="quiet gov-lead">{t.askCourseLead}</p>
      <div className="course-buttons" role="group" aria-label={t.askCourse}>
        {others.map((course) => (
          <ProposalButton
            key={course}
            label={fill(t.askCourseButton, { course: it.course[course] })}
            disabled={!courseAsk[course].available}
            proposal={request(company, course)}
            onDone={setDone}
          />
        ))}
      </div>
      {done !== null && said.length === 0 && (
        <p className="done" role="status">
          {done}
        </p>
      )}
      {said.map((why) => (
        <p className="quiet gov-lead" key={why}>
          {why}
        </p>
      ))}
    </div>
  );
}
