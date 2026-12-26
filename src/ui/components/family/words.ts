/** How the page of the family says ages, prices and names. */
import type { Cents } from '../../../engine/types';
import type { LifePerson } from '../../../engine/viewTypes';
import { familyPage as t } from '../../../i18n/familyPage';
import { fmtExactMoney, fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { pointsText } from '../../../i18n/lifeEvents';

export const nameOf = ({ firstName, lastName }: Pick<LifePerson, 'firstName' | 'lastName'>): string => `${firstName} ${lastName}`;
export const ageText = (age: number): string => (age === 0 ? t.ageNone : age === 1 ? t.ageOne : fill(t.age, { n: fmtNumber(age) }));
export const gesturePrice = (cost: Cents, attention: number): string => fill(attention > 0 ? t.gesturePrice : t.gestureCheap, { cost: fmtExactMoney(cost), attention: pointsText(attention) });
