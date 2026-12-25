import { calibrate } from './calibration';

calibrate("D", {"minCapital.base": 4000000, "minCapital.perIntensity": 0.5, "idea.rounds.chance": [0, 0.15, 0.55, 0.85, 1], "idea.rounds.months": [0, 4, 10, 15, 20], "idea.rounds.partMost": 0.25}, 12, 4);
