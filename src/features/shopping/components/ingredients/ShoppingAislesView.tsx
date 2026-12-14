import { useMemo } from 'react';
import { HouseholdItem } from '../../../../core/domain/household';
import { IngredientGroup, ShoppingPlaceMark, ShoppingView } from '../../../../core/domain/shopping';
import { assignIngredientColumns, splitHouseholdExtrasGroup } from '../../../../core/logic/shopping/shoppingGrouping';
import { HouseholdShoppingCard } from '../HouseholdShoppingCard';
import { ShoppingCategoryCard } from './ShoppingCategoryCard';

export interface ShoppingAislesViewProps {
    allGroups: IngredientGroup[];
    groups: IngredientGroup[];
    colCount: number;
    view: ShoppingView;
    checked: Set<string>;
    stocks: Record<string, number>;
    sourceChecked: Set<string>;
    householdItems: HouseholdItem[];
    placeMark: ShoppingPlaceMark | null;
    onToggle: (key: string) => void;
    onOpenDetail: (key: string) => void;
    onManageHousehold: () => void;
}

export const ShoppingAislesView = ({
    allGroups,
    groups,
    colCount,
    view,
    checked,
    stocks,
    sourceChecked,
    householdItems,
    placeMark,
    onToggle,
    onOpenDetail,
    onManageHousehold,
}: ShoppingAislesViewProps) => {
    const shown = useMemo(() => splitHouseholdExtrasGroup(groups), [groups]);
    const columns = useMemo(
        () => assignIngredientColumns(splitHouseholdExtrasGroup(allGroups).aisles, shown.aisles, colCount),
        [allGroups, shown, colCount]
    );

    const householdCard = (householdItems.length > 0 || shown.householdExtras.length > 0) && (
        <HouseholdShoppingCard
            items={householdItems}
            extras={shown.householdExtras}
            view={view}
            checked={checked}
            sourceChecked={sourceChecked}
            placeMark={placeMark}
            onToggle={onToggle}
            onOpenDetail={onOpenDetail}
            onManage={onManageHousehold}
        />
    );

    if (shown.aisles.length === 0) return <div className="pb-4">{householdCard}</div>;

    return (
        <div className="grid gap-4 pb-4 items-start" style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}>
            {columns.map((col, ci) => (
                <div key={ci} className="flex flex-col gap-4">
                    {col.map((group, i) => (
                        <div key={group.key} className="animate-fade-in-up" style={{ animationDelay: `${(ci + i) * 60}ms` }}>
                            <ShoppingCategoryCard
                                label={group.label}
                                items={group.list}
                                checked={checked}
                                stocks={stocks}
                                sourceChecked={sourceChecked}
                                placeMark={placeMark}
                                onToggle={onToggle}
                                onOpenDetail={onOpenDetail}
                            />
                        </div>
                    ))}
                    {ci === columns.length - 1 && householdCard}
                </div>
            ))}
        </div>
    );
};
