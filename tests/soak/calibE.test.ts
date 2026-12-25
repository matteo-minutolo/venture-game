import { calibrate } from './calibration';

calibrate("E3", {"minCapital.base": 4000000, "minCapital.perIntensity": 0.5, "idea.rounds.chance": [0, 0.15, 0.55, 0.85, 0.95], "idea.rounds.months": [0, 4, 14, 18, 20], "idea.rounds.partMost": 0.2, "idea.rounds.askBelowMonths": 9, "idea.byFame": 1}, 30, 4);
