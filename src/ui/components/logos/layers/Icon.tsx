/** Small signs for the buttons of the editor, drawn as lines. */
const LINES = {
  shown: 'M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8ZM8 6A2 2 0 1 1 8 10 2 2 0 0 1 8 6Z',
  hidden: 'M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8M2.5 13.5L13.5 2.5',
  up: 'M8 13V3M3.5 7.5L8 3L12.5 7.5',
  down: 'M8 3V13M3.5 8.5L8 13L12.5 8.5',
  remove: 'M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5',
  undo: 'M6 3L2.5 6.5L6 10M3 6.5H10A3.5 3.5 0 0 1 10 13.5H7',
  redo: 'M10 3L13.5 6.5L10 10M13 6.5H6A3.5 3.5 0 0 0 6 13.5H9',
};
export const Icon = ({ name }: { name: keyof typeof LINES }) => (
  <svg width={16} height={16} viewBox="0 0 16 16" fill="none" stroke="currentcolor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={LINES[name]} /></svg>
);
