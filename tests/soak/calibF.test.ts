import { compare } from './calibration';
import * as F from './founders';

compare("no rounds", (capital) => F.founder({ capital, without: ["rounds"] }), 30, ["unknown least", "unknown medium", "able least"]);
