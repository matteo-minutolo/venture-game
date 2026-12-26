import { compare } from './calibration';
import * as F from './founders';

compare("founder", (capital) => F.founder({ capital, without: [] }), 30, ["unknown least", "unknown medium", "able least"]);
