import { calibrate } from './calibration';

calibrate("B", {"minCapital.base": 4000000, "minCapital.perIntensity": 0.5, "idea.rounds.chance": [0, 0.1, 0.45, 0.75, 0.95], "idea.rounds.months": [0, 3, 9, 15, 20], "idea.rounds.partMost": 0.28}, 12, 4);
