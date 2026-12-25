import { calibrate } from './calibration';

calibrate("D2", {"minCapital.base": 4000000, "minCapital.perIntensity": 0.5, "idea.rounds.chance": [0, 0.15, 0.6, 0.85, 0.95], "idea.rounds.months": [0, 4, 12, 17, 20], "idea.rounds.partMost": 0.22, "idea.rounds.askBelowMonths": 9}, 20, 4);
