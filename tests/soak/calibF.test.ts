import { compare } from './calibration';
import * as F from './founders';

compare({"idea.rounds.chance": [0, 0.15, 0.55, 0.7, 0.75], "idea.rounds.months": [0, 4, 14, 14, 14], "idea.rounds.partMost": 0.25}, "part25c75 handsOff", (capital) => F.handsOff({ capital }), 30, ["unknown least", "unknown medium", "able least", "famous least"]);
