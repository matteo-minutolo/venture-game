import { compare } from './calibration';
import * as F from './founders';

compare({"idea.rounds.chance": [0, 0.15, 0.55, 0.7, 0.85]}, "chance70 handsOff", (capital) => F.handsOff({ capital }), 30, ["unknown least", "unknown medium", "able least", "famous least"]);
