import { compare } from './calibration';
import * as F from './founders';

compare("no hiring", (capital) => F.founder({ capital, without: ["hiring", "product"] }), 30, ["unknown least", "unknown medium", "able least"]);
