import { calibrate } from './calibration';

calibrate("E", {"minCapital.base": 4000000, "minCapital.perIntensity": 0.5, "idea.rounds.chance": [0, 0.25, 0.7, 0.9, 1], "idea.rounds.months": [0, 4, 12, 17, 20], "idea.rounds.partMost": 0.25}, 12, 4);
