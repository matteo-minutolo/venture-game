import { compare } from './calibration';
import * as F from './founders';

compare("no product", (capital) => F.founder({ capital, without: ["product"] }), 30, ["unknown least", "unknown medium", "able least"]);
