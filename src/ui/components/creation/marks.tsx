/** The small drawings of the creation: a mark for each trait, a house for each family, a sign for each school. Ours, in one line of brass. */
import type { FamilyKind, SchoolLevel, TraitId } from '../../../engine/types';
import '../person/traits.css';

/** On a square of 24. */
const TRAIT_MARKS: Record<TraitId, string> = {
  visionario: 'M2.500 18h19M6 18a6 6 0 0 1 12 0M12 8V4.500M5 11L2.800 8.800M19 11l2.200-2.200',
  metodico: 'M4 6.500l1.600 1.600L8.500 5M4 12.500l1.600 1.600 2.900-3.100M4 18.500l1.600 1.600 2.900-3.100M12 6.500h8M12 12.500h8M12 18.500h8',
  prudente: 'M12 3l7.500 2.600v5.600c0 5-3.200 8-7.500 9.800-4.300-1.800-7.500-4.800-7.500-9.800V5.600zM12 7.500v9',
  temerario: 'M13.500 2.500L5.500 14H11l-1.500 7.500L18.500 10H13z',
  carismatico: 'M4 19h16M4.200 15.500L3 7l5 4 4-7 4 7 5-4-1.200 8.500z',
  schivo: 'M20 14.800A8.300 8.300 0 1 1 9.800 4a6.700 6.700 0 0 0 10.200 10.800z',
  studioso: 'M12 6.500C10 5 7 4.500 3.500 5v13.500c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V20',
  istintivo: 'M12 12.500c-3 0-5.200 2.800-5.200 4.900 0 1.900 1.800 2.800 5.200 2.200 3.400.6 5.200-.3 5.200-2.200 0-2.100-2.200-4.900-5.200-4.900zM5.200 9.500v2M9.200 5v3M14.800 5v3M18.800 9.500v2',
  leale: 'M9 7a5 5 0 1 0 0 10A5 5 0 0 0 9 7zM15 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  spregiudicato: 'M12 2.500l2.500 4V15h-5V6.500zM6.500 15h11M12 15v6M12 6.500V12',
  paziente: 'M6.500 3h11M6.500 21h11M8 3c0 5 8 6.500 8 9s-8 4-8 9M16 3c0 5-8 6.500-8 9s8 4 8 9M10 19h4',
  impaziente: 'M8 12h12M14.500 6.500L20 12l-5.500 5.500M3 8.500h6M3 15.500h6M2 12h2.500',
  generoso: 'M4.500 11.500h15V20h-15zM3 7.500h18v4H3zM12 7.500V20M12 7.500C8.500 7.500 7 6 7.600 4.500 8.500 2.700 12 4 12 7.500c0-3.500 3.500-4.800 4.400-3C17 6 15.500 7.500 12 7.500',
  avido: 'M6 6.500C6 5 8.700 4 12 4s6 1 6 2.500S15.300 9 12 9 6 8 6 6.500zM6 6.500v5.500c0 1.500 2.700 2.500 6 2.500s6-1 6-2.500V6.500M6 12v5.500C6 19 8.700 20 12 20s6-1 6-2.500V12',
  diplomatico: 'M3 4.500h11.500v8H8.500l-3 2.800v-2.800H3zM17.500 8.500H21v8h-2.500v2.800l-3-2.800H9.500V15',
  schietto: 'M4 4h16v11.500h-8.500l-4 4.500v-4.500H4zM12 7v4M12 13v.3',
  ambizioso: 'M2.500 20L9 9.500l3.800 5.700 2.200-3.200L21.500 20zM9 9.500V3l5.500 2L9 7',
  appagato: 'M4.500 10h12.500v4.500a5 5 0 0 1-5 5H9.500a5 5 0 0 1-5-5zM17 11h1.800a2.300 2.300 0 0 1 0 4.700H17M8 3.500c-1 1.200 1 2.200 0 3.500M13 3.500c-1 1.200 1 2.200 0 3.500',
  instancabile: 'M7 8c-5.500 0-5.500 8 0 8 4 0 6-8 10-8 5.500 0 5.500 8 0 8-4 0-6-8-10-8z',
  conviviale: 'M4 4h6.500v4.500a3.250 3.250 0 0 1-6.500 0zM7.250 11.800V20M4.500 20H10M13.500 4H20v4.500a3.250 3.250 0 0 1-6.500 0zM16.750 11.800V20M14 20h5.500M4 7h6.500M13.500 7H20',
  perfezionista: 'M7 4.500h10L21 10l-9 10.500L3 10zM3 10h18M8.500 10L12 20.500 15.500 10M7 4.500L8.500 10 12 4.500 15.500 10 17 4.500',
  pragmatico: 'M4.500 8.500L9 4l8.500 1.500L20 9l-3.500 1.500L13 8.500l-2 2zM10.500 11L4 19l2.200 1.800L13 12.500',
  negoziatore: 'M12 4v16M8 20h8M4.500 7h15M4.500 7l-3 7a3.200 3.200 0 0 0 6 0zM19.500 7l-3 7a3.200 3.200 0 0 0 6 0z',
  accomodante: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM8.800 9.500v.8M15.200 9.500v.8M8 13.800c.9 1.700 2.300 2.500 4 2.500s3.100-.8 4-2.500',
  accentratore: 'M12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM12 2v5M10 5l2 2 2-2M12 22v-5M10 19l2-2 2 2M2 12h5M5 10l2 2-2 2M22 12h-5M19 10l-2 2 2 2',
  delegante: 'M12 3a2.300 2.300 0 1 0 0 4.600A2.300 2.300 0 0 0 12 3zM12 7.600V16M5 16v-4h14v4M5 16a2.300 2.300 0 1 0 0 4.600A2.300 2.300 0 0 0 5 16zM12 16a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600zM19 16a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600z',
  creativo: 'M9.300 17.500h5.400M10 20.500h4M9.300 15c-2.300-1.400-3.600-3.300-3.600-5.700a6.300 6.300 0 0 1 12.600 0c0 2.400-1.300 4.300-3.600 5.700zM12 15v-4l-2-1.500M12 11l2-1.500',
  analitico: 'M3.500 20.500h17M6 20V14M11 20V9.500M16 20v-7M4 9.500L9.500 5l5 3.500L20.500 3.500M17 3.500h3.500V7',
  temprato: 'M3 8.500h5c0 3 2 4 4 4.500v2L9 18v2h9v-2l-2.500-3v-2c3-.5 5-2.500 5.500-6H8',
  disilluso: 'M12 20.500C6 16 3 13 3 9a4.600 4.600 0 0 1 9-1.500A4.600 4.600 0 0 1 21 9c0 4-3 7-9 11.500zM12 7.500L10 12l4 2-2 4',
  ispirato: 'M12 2.500l2.300 7.200 7.200 2.300-7.200 2.300-2.300 7.200-2.300-7.200L2.500 12l7.200-2.300z',
};
/** For a trait of a later game. */
const ANY = 'M12 5l7 7-7 7-7-7z';

export function TraitMark({ id, size = 24 }: { id: TraitId; size?: number }) {
  return (
    <svg className="trait-mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={TRAIT_MARKS[id] ?? ANY} />
    </svg>
  );
}

/** On a strip of 96 by 44: the ground is at 41. */
const HOUSES: Record<FamilyKind, string> = {
  unknown: 'M4 41h88M30 41V8h36v33M36 14h6M54 14h6M36 21h6M54 21h6M36 28h6M54 28h6M45 41v-8h6v8M42 8V4M66 20h14v21M71 26h4M71 33h4',
  comfortable: 'M4 41h88M24 41V21L43 8l19 13v20M20 24L43 8l23 16M39 41V30h8v11M29 26h6v6h-6zM51 26h6v6h-6zM55 16V9h4v10M78 41v-8M78 33c-6 0-8-4-7-8 1-5 4-8 7-8s6 3 7 8c1 4-1 8-7 8zM10 41v-5M14 41v-5M8 38h9',
  business: 'M4 41h88M16 41V22l13-8v8l13-8v8l13-8v27M68 41V10h8v31M55 27h13M66 10h12M72 6c3-3-2-3 1-6M22 29h6v5h-6zM35 29h6v5h-6zM47 41V30h5M80 41V30h9v11',
  famous: 'M4 41h88M14 41V20h68v21M10 20h76M28 20L48 6l20 14M34 41V24M43 41V24M53 41V24M62 41V24M20 26h6v7h-6zM70 26h6v7h-6zM48 6V1l6 2-6 2M30 41h36M48 12a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
};
export function HouseMark({ family }: { family: FamilyKind }) {
  return <svg className="house-mark" width={96} height={44} viewBox="0 0 96 44" aria-hidden="true"><path d={HOUSES[family]} /></svg>;
}

/** On a square of 32. */
const SCHOOL_MARKS: Record<SchoolLevel, string> = {
  basic: 'M7 28V13a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v15zM12 7V5a4 4 0 0 1 8 0v2M11 28v-9h10v9M11 22h10M12 13h8',
  diploma: 'M6 5h20v18H6zM10 10h12M10 14h12M10 18h5M20 17a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18.500 22.500V29l1.500-1.500 1.500 1.500v-6.500',
  degree: 'M2 12L16 5l14 7-14 7zM8 15v8c4 3.500 12 3.500 16 0v-8M27 13.500V23M27 23l-1.500 4h3z',
  top: 'M3 28h26M5 25h22M4 12L16 4l12 8zM8 12v13M13 12v13M19 12v13M24 12v13M16 7.500v1.500',
};
export function SchoolMark({ level }: { level: SchoolLevel }) {
  return <svg className="school-mark" width={32} height={32} viewBox="0 0 32 32" aria-hidden="true"><path d={SCHOOL_MARKS[level]} /></svg>;
}
