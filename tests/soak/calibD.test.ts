import { compare } from './calibration';
import * as F from './founders';

compare({"idea.byAbility": 0.25}, "byAb25 handsOff", (capital) => F.handsOff({ capital }), 30, ["unknown least", "unknown medium", "able least", "famous least"]);
