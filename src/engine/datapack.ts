/**
 * The world content (sectors, names, tunable parameters), kept outside the
 * engine and validated here. The engine never imports a specific pack: the
 * caller passes the raw data to `loadDataPack`.
 */
import { z } from 'zod';
import type { Cents } from './types';

export interface Sector {
  id: string;
  /** Shown to the player. */
  name: string;
  /** Yearly revenue of the whole market. */
  marketSize: Cents;
  /** Yearly, as a fraction. */
  growth: number;
  /** 0..1, sensitivity to the economic cycle. */
  cyclicality: number;
  /** 0..1, how much capital it takes to grow. */
  capitalIntensity: number;
  /** 0..1, typical profit on revenue. */
  margin: number;
  /** New companies per year. */
  foundingRate: number;
  revenueMultiple: number;
  ebitdaMultiple: number;
}

export interface Start {
  cash: Cents;
  /** Monthly. */
  salary: Cents;
  /** Index into `Params.lifestyles`. */
  lifestyle: 0 | 1 | 2;
}

export interface Params {
  initialCompanies: number;
  initialPersons: number;
  initialInvestors: number;
  warmupMonths: number;
  founderShares: number;
  roundRunwayTriggerMonths: number;
  roundTargetMonths: number;
  roundOpenDays: number;
  roundMinFill: number;
  minTicketFloor: Cents;
  motionDays: number;
  agendaThreshold: number;
  distressGraceMonths: number;
  /** [min, max] fraction over true valuation. */
  acquisitionPremium: [number, number];
  ipoMinRevenueY: Cents;
  /** [min, max] fraction of new shares sold to the public. */
  ipoFloat: [number, number];
  listedDailyVolumeCap: number;
  taxRate: number;
  fundDistributionRate: number;
  /** Monthly living cost, one per lifestyle level. */
  lifestyles: [Cents, Cents, Cents];
  starts: { modest: Start; medium: Start; large: Start };
  knowledge: {
    outsiderFinancialError: number;
    outsiderStarsHalfWidth: number;
    holderStarsHalfWidth: number;
  };
}

export interface DataPack {
  id: string;
  country: string;
  currency: string;
  sectors: Sector[];
  names: {
    male: string[];
    female: string[];
    last: string[];
    companyPrefix: string[];
    companySuffix: string[];
  };
  params: Params;
}

export class DataPackError extends Error {
  readonly problems: string[];

  constructor(problems: string[]) {
    super(`Invalid data pack:\n${problems.join('\n')}`);
    this.name = 'DataPackError';
    this.problems = problems;
  }
}

const text = z.string().min(1);
const money = z.int().nonnegative();
const count = z.int().nonnegative();
const positiveCount = z.int().positive();
const fraction = z.number().min(0).max(1);
const range = z
  .tuple([fraction, fraction])
  .refine(([min, max]) => min <= max, { error: 'range minimum is above its maximum' });
const names = z.array(text).min(1);

const sectorSchema: z.ZodType<Sector> = z.strictObject({
  id: text,
  name: text,
  marketSize: money,
  growth: z.number().min(-1).max(1),
  cyclicality: fraction,
  capitalIntensity: fraction,
  margin: fraction,
  foundingRate: z.number().nonnegative(),
  revenueMultiple: z.number().positive(),
  ebitdaMultiple: z.number().positive(),
});

const startSchema: z.ZodType<Start> = z.strictObject({
  cash: money,
  salary: money,
  lifestyle: z.literal([0, 1, 2]),
});

const paramsSchema: z.ZodType<Params> = z.strictObject({
  initialCompanies: positiveCount,
  initialPersons: positiveCount,
  initialInvestors: positiveCount,
  warmupMonths: count,
  founderShares: positiveCount,
  roundRunwayTriggerMonths: count,
  roundTargetMonths: positiveCount,
  roundOpenDays: positiveCount,
  roundMinFill: fraction,
  minTicketFloor: money,
  motionDays: positiveCount,
  agendaThreshold: fraction,
  distressGraceMonths: count,
  acquisitionPremium: range,
  ipoMinRevenueY: money,
  ipoFloat: range,
  listedDailyVolumeCap: fraction,
  taxRate: fraction,
  fundDistributionRate: fraction,
  lifestyles: z.tuple([money, money, money]),
  starts: z.strictObject({ modest: startSchema, medium: startSchema, large: startSchema }),
  knowledge: z.strictObject({
    outsiderFinancialError: fraction,
    outsiderStarsHalfWidth: z.number().nonnegative(),
    holderStarsHalfWidth: z.number().nonnegative(),
  }),
});

const packSchema: z.ZodType<DataPack> = z.strictObject({
  id: text,
  country: text,
  currency: text,
  sectors: z.array(sectorSchema).min(1),
  names: z.strictObject({
    male: names,
    female: names,
    last: names,
    companyPrefix: names,
    companySuffix: names,
  }),
  params: paramsSchema,
});

/**
 * Checked on the raw input, so that it is reported even when some sector is
 * malformed (zod would skip a refinement on the whole array).
 */
function duplicateSectorIds(raw: unknown): string[] {
  const sectors = (raw as { sectors?: unknown } | null | undefined)?.sectors;
  if (!Array.isArray(sectors)) return [];
  const seen = new Set<string>();
  const problems: string[] = [];
  sectors.forEach((sector: unknown, i) => {
    const id = (sector as { id?: unknown } | null | undefined)?.id;
    if (typeof id !== 'string') return;
    if (seen.has(id)) problems.push(`sectors.${i}.id: duplicate sector id "${id}"`);
    seen.add(id);
  });
  return problems;
}

/** Validates raw pack data; throws `DataPackError` listing every problem. */
export function loadDataPack(raw: unknown): DataPack {
  const result = packSchema.safeParse(raw);
  const problems = [
    ...(result.error?.issues ?? []).map(
      (issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`,
    ),
    ...duplicateSectorIds(raw),
  ];
  if (!result.success || problems.length > 0) throw new DataPackError(problems);
  return result.data;
}
