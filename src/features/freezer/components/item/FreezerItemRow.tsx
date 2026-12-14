import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Snowflake, Plus, MoreVertical, Trash2, Loader2, BookOpen, ArrowRightLeft } from "lucide-react";
import { FreezerItem } from "../../../../core/domain/freezer";
import { addBagToFoodItem } from "../../../../core/services/freezerService";
import { recipeFoodPath } from "../../../../core/logic/recipe/recipeFoodFilterLogic";
import { getFoodBagsSummary } from "../../../../core/logic/freezer/freezerStockLogic";
import { FloatingMenu } from "../../../../shared/components/ui/FloatingMenu";
import { usePendingKey } from "../../../../shared/hooks/usePendingKey";
import { withPending } from "../../../../shared/utils/withPending";
import { MoveFreezerItemModal } from "../modal/MoveFreezerItemModal";
import { BatchFreezerItemRow } from "./BatchFreezerItemRow";
import { BagRow } from "./BagRow";
import { AddBagForm } from "./AddBagForm";
import { latestBagOf } from "../../../../core/logic/freezer/freezerStockLogic";

export interface FreezerItemRowProps {
  item: FreezerItem;
  categoryId: string;
  onDelete: () => void;
}

export const FreezerItemRow = ({ item, categoryId, onDelete }: FreezerItemRowProps) => {
  const navigate = useNavigate();
  const [addingBag, setAddingBag] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [itemMenuOpen, setItemMenuOpen] = useState(false);
  const itemMenuButtonRef = useRef<HTMLButtonElement>(null);
  const deletePending = usePendingKey(`freezer-item-delete:${item.id}`);
  const savingBag = usePendingKey(`freezer-bag-add:${item.id}`);

  if (item.type === "batch") {
    return <BatchFreezerItemRow item={item} categoryId={categoryId} onDelete={onDelete} />;
  }

  const isEmpty = item.bags.length === 0;
  const foodId = item.foodId;

  return (
    <>
    <div className={`bg-surface rounded-2xl border border-slate-200 px-3 py-2.5 transition ${isEmpty ? "opacity-60" : ""} ${deletePending ? "opacity-50 pointer-events-none" : ""}`}>
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 bg-muted">
          <Snowflake className={`w-4 h-4 ${isEmpty ? "text-slate-300" : "text-slate-500"}`} />
        </div>

        <div className="flex-1 min-w-0">
          <p className={`text-sm font-semibold truncate ${isEmpty ? "text-slate-400" : "text-slate-800"}`}>{item.name}</p>
          <p className="text-[11px] text-slate-400 truncate">{getFoodBagsSummary(item)}</p>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {foodId && (
            <button
              aria-label="Voir les recettes avec cet aliment"
              title="Voir les recettes avec cet aliment"
              onClick={() => navigate(recipeFoodPath(foodId))}
              className="p-2 rounded-xl text-slate-400 hover:text-orange-500 hover:bg-orange-50 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
            </button>
          )}
          <button
            aria-label="Ajouter un sac"
            onClick={() => setAddingBag(a => !a)}
            className="p-2 rounded-xl text-slate-400 hover:text-orange-500 hover:bg-orange-50 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            ref={itemMenuButtonRef}
            aria-label="Options"
            onClick={() => setItemMenuOpen(o => !o)}
            className="p-2 rounded-xl text-slate-300 hover:text-slate-600 hover:bg-muted transition-colors"
          >
            {deletePending ? <Loader2 className="w-4 h-4 animate-spin text-orange-400" /> : <MoreVertical className="w-4 h-4" />}
          </button>
          <FloatingMenu open={itemMenuOpen} anchorRef={itemMenuButtonRef} onClose={() => setItemMenuOpen(false)}>
            <button
              onClick={() => { setItemMenuOpen(false); setMoveOpen(true); }}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-muted transition-colors"
            >
              <ArrowRightLeft className="w-4 h-4 shrink-0" />
              Déplacer vers…
            </button>
            <button
              onClick={() => { setItemMenuOpen(false); onDelete(); }}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-500 hover:bg-red-50 transition-colors"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              Supprimer l'aliment
            </button>
          </FloatingMenu>
        </div>
      </div>

      {(item.bags.length > 0 || addingBag) && (
        <div className="mt-2 ml-4 pl-3 border-l-2 border-muted flex flex-col gap-1">
          {item.bags.map(bag => (
            <BagRow
              key={bag.id}
              bag={bag}
              categoryId={categoryId}
              itemId={item.id}
            />
          ))}

          {addingBag && (
            <AddBagForm
              template={latestBagOf(item.bags)}
              saving={savingBag}
              onSave={async bag => {
                const added = await withPending(`freezer-bag-add:${item.id}`, async () => {
                  await addBagToFoodItem(categoryId, item.id, bag);
                  return true;
                }).catch(() => false);
                if (added) setAddingBag(false);
              }}
              onCancel={() => setAddingBag(false)}
            />
          )}
        </div>
      )}
    </div>
    {moveOpen && <MoveFreezerItemModal item={item} categoryId={categoryId} onClose={() => setMoveOpen(false)} />}
    </>
  );
};
