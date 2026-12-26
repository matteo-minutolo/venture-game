import { compare } from './calibration';
import * as F from './founders';

compare("no course", (capital) => F.founder({ capital, without: ["course"] }), 30, ["unknown least", "unknown medium", "able least"]);
