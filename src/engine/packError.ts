/** What is wrong with a data pack, all of it at once. Apart from datapack.ts, for the modules whose part of a pack it checks. */
export class DataPackError extends Error {
  readonly problems: string[];

  constructor(problems: string[]) {
    super(`Invalid data pack:\n${problems.join('\n')}`);
    this.name = 'DataPackError';
    this.problems = problems;
  }
}
