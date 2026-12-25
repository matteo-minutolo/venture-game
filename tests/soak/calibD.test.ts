import { calibrate } from './calibration';

calibrate("C", {"minCapital.base": 4000000, "minCapital.perIntensity": 0.5, "idea.rounds.chance": [0, 0.2, 0.65, 0.9, 1], "idea.rounds.months": [0, 3, 12, 16, 20], "idea.rounds.partMost": 0.28}, 12, 4);
