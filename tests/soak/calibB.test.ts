import { calibrate } from './calibration';

calibrate("B3", {"minCapital.base": 4000000, "minCapital.perIntensity": 0.5, "idea.rounds.chance": [0, 0.1, 0.45, 0.8, 0.95], "idea.rounds.months": [0, 4, 14, 18, 20], "idea.rounds.partMost": 0.2, "idea.rounds.askBelowMonths": 9}, 30, 4);
