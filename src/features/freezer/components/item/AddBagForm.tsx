import { useState } from "react";
import { FreezerBag } from "../../../../core/domain/freezer";
import { Unit } from "../../../../core/domain/ingredient";
import { parseDecimal } from "../../../../core/utils/numberUtils";
import { BagFields } from "./BagFields";
import { bagQuantity } from "../../../../core/logic/freezer/freezerStockLogic";

export interface AddBagFormProps {
  onSave: (bag: Omit<FreezerBag, "id" | "addedDate">) => void;
  onCancel: () => void;
  template: FreezerBag | undefined;
  saving?: boolean;
}

export const AddBagForm = ({ onSave, onCancel, template, saving }: AddBagFormProps) => {
  const [quantity, setQuantity] = useState(template ? String(bagQuantity(template)).replace(".", ",") : "");
  const [unit, setUnit] = useState<Unit>(template?.unit ?? Unit.G);
  const [preparation, setPreparation] = useState<string>(template?.preparation ?? "");

  const parsedQty = parseDecimal(quantity);
  const canSave = parsedQty !== null && parsedQty > 0;

  const handleSave = () => {
    if (!canSave || saving) return;
    onSave({
      quantity: parsedQty,
      unit,
      preparation: preparation || undefined,
    });
  };

  return (
    <div className="pt-2 mt-1 border-t border-slate-100">
      <BagFields
        quantity={quantity}
        unit={unit}
        preparation={preparation}
        canSave={canSave}
        saving={saving}
        onQuantityChange={setQuantity}
        onUnitChange={setUnit}
        onPreparationChange={setPreparation}
        onSave={handleSave}
        onCancel={onCancel}
      />
    </div>
  );
};
