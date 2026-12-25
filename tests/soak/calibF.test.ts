import { calibrate } from './calibration';

calibrate("E-part35", {"minCapital.base": 4000000, "minCapital.perIntensity": 0.5, "idea.rounds.chance": [0, 0.15, 0.55, 0.85, 1], "idea.rounds.months": [0, 3, 10, 15, 20], "idea.rounds.partMost": 0.35}, 12, 4);
