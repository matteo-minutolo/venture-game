import { calibrate } from './calibration';

calibrate("C2", {"minCapital.base": 4000000, "minCapital.perIntensity": 0.5, "idea.rounds.chance": [0, 0.2, 0.65, 0.9, 0.95], "idea.rounds.months": [0, 5, 15, 18, 20], "idea.rounds.partMost": 0.2, "idea.rounds.askBelowMonths": 9}, 20, 4);
