import { MealTimes } from '../../../core/domain/mealTimes';
import { MealTimesForm } from './MealTimesForm';
import { Sheet } from './Sheet';

export interface MealTimesSheetProps {
    times: MealTimes;
    onSave: (times: MealTimes) => void;
    onClose: () => void;
}

export const MealTimesSheet = ({ times, onSave, onClose }: MealTimesSheetProps) => (
    <Sheet title="Horaires des repas" subtitle="Un repas passe en gris une fois son heure de fin passée. Enregistré sur cet appareil." onClose={onClose}>
        <MealTimesForm times={times} onSave={(next) => { onSave(next); onClose(); }} />
    </Sheet>
);
