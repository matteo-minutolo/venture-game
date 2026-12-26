import { compare } from './calibration';
import * as F from './founders';

compare("no challenge", (capital) => F.founder({ capital, without: ["challenge"] }), 30, ["unknown least", "unknown medium", "able least"]);
