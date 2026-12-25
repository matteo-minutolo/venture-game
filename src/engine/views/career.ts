/** What the interface reads about the working life of the player, and about whom a post could go to. */
import type { ExecArea, Id, World } from '../types';
import type { CandidateView, CareerView } from '../viewTypes';

/** Null for who only watches. */
// STUB Task 8
export const careerView: (w: World, obs: Id) => CareerView | null = () => null;

/** Who would come to that post of the company; nobody for an observer who has no say there. */
// STUB Task 8
export const candidatesView: (
  w: World, obs: Id, companyId: Id, post: ExecArea | 'ceo' | 'director',
) => CandidateView[] = () => [];
