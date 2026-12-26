import { compare } from './calibration';
import * as F from './founders';

compare("no own money", (capital) => F.founder({ capital, without: ["own money"] }), 30, ["unknown least", "unknown medium", "able least"]);
