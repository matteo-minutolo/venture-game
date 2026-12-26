import { compare } from './calibration';
import * as F from './founders';

compare({}, "E3 founder", (capital) => F.founder({ capital }), 30, ["unknown least", "unknown medium", "able least", "famous least"]);
