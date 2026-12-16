import { useState, useMemo, useEffect } from 'react';
import { CalendarDays, ArrowLeft } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { ConsolidatedIngredient, RecipeCard, ShoppingLayout } from '../../core/domain/shopping';
import { ApiShoppingExtra, extrasToIngredients } from '../../core/logic/shopping/shoppingApiMapper';
import { computeUncheckedCount, effectiveQuantity, remainingToBuy, usesStockEntry } from '../../core/logic/shopping/shoppingChecks';
import { isUnlinkedMealLine, recipesToFix } from '../../core/logic/shopping/shoppingUnlinkedLogic';
import { recipeToBuilderState } from '../../core/logic/recipeBuilder/recipeBuilderMapper';
import { useRecipeBuilderStore } from '../../shared/store/useRecipeBuilderStore';
import { FoodPrice } from '../../core/domain/price';
import { updateMe } from '../../core/services/authService';
import { buildShoppingClipboardText } from '../../core/logic/shopping/shoppingClipboard';
import { PlaceFilter, filterIngredientsByPlace, placeFilterTitle } from '../../core/logic/shopping/shoppingPlaceLogic';
import {
    groupIngredients,
    filterGroupedIngredients,
} from '../../core/logic/shopping/shoppingGrouping';
import { buildRecipeCards } from '../../core/logic/shopping/shoppingRecipeCards';
import { getShoppingListForDays, getBasesForDays, getFrozenTakeoutsForDays } from '../../core/services/shoppingListService';
import { getRecords as getHouseholdRecords } from '../../core/services/householdService';
import { syncWeekFromApi } from '../../core/services/planningService';
import { ApiExtraBody } from '../../core/services/shoppingPeriodService';
import { markScrolling } from '../../shared/utils/scrollGuard';
import { useMenuStore } from '../../shared/store/useMenuStore';
import { SHOPPING_DAYS_PENDING_KEY, ShoppingDaysSheet } from './components/sheets/ShoppingDaysSheet';
import { ShoppingDay } from '../../core/domain/planning';
import { ShoppingDaysMode } from '../../core/logic/shopping/shoppingDaysPresetLogic';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { resolveShoppingAisles } from '../../core/logic/shopping/shoppingCategoryOrderLogic';
import { useCustomShoppingCategoryStore } from '../../shared/store/useCustomShoppingCategoryStore';
import { CategoryOrderModal } from './components/order/CategoryOrderModal';
import { ColBreakpoint, useColCount } from '../../shared/hooks/useColCount';
import { useFreezerStock } from '../../shared/hooks/useFreezerStock';
import { useFreezerCategories } from '../../shared/hooks/useFreezerCategories';
import { FrozenTakeoutCard } from './components/FrozenTakeoutCard';
import { freezerLabelsByItem, itemFreezerBags } from '../../core/logic/shopping/shoppingFreezerLogic';
import { useShoppingPeriodChecks } from '../../shared/hooks/useShoppingPeriodChecks';
import { ShoppingAislesView } from './components/ingredients/ShoppingAislesView';
import { ShoppingMealsView } from './components/meals/ShoppingMealsView';
import { ShoppingItemSheet } from './components/sheets/ShoppingItemSheet';
import { StockEntrySheet } from './components/sheets/StockEntrySheet';
import { PricePerKgModal } from './components/PricePerKgModal';
import { ShoppingEmptyState } from './components/ShoppingEmptyState';
import { HouseholdPanel } from './components/household/HouseholdPanel';
import { AddExtraModal } from './components/AddExtraModal';
import { ShoppingHeader } from './components/header/ShoppingHeader';
import { useShoppingModeStore } from '../../shared/store/useShoppingModeStore';
import { useNotificationStore } from '../../shared/store/useNotificationStore';
import { useRefreshStore } from '../../shared/store/useRefreshStore';
import { useFoodsSnapshot, useHouseholdSnapshot, useRecipeMetricsSnapshot, useRecipesSnapshot } from '../../shared/hooks/useCatalogueSnapshot';
import { useProfileStore } from '../../shared/store/useProfileStore';
import { useAccompanimentStore } from '../../shared/store/useAccompanimentStore';
import { formatBagDate } from '../../core/utils/dateUtils';
import { estimateCost } from '../../core/logic/price/priceLogic';
import { shoppingLinesToPrice } from '../../core/logic/shopping/shoppingPriceLines';
import { EstimateSheet } from './components/price/EstimateSheet';
import { useFoodPrices } from '../../shared/hooks/useFoodPrices';
import { useIsAdmin } from '../../shared/hooks/useIsAdmin';
import { useIsDemo } from '../../shared/hooks/useIsDemo';
import { usePriceStore } from '../../shared/store/usePriceStore';
import { withPending } from '../../shared/utils/withPending';
import { CAN_SHARE_TEXT, shareText } from '../../shared/utils/shareText';
import { ConfirmActionModal } from '../../shared/components/ui/ConfirmActionModal';
import { PriceSection } from './components/price/PriceSection';
import { PriceEntrySheet } from './components/price/PriceEntrySheet';
import { PriceStoresSheet } from './components/price/PriceStoresSheet';
import { PriceSettingsSheet } from './components/price/PriceSettingsSheet';
import { PageHeading } from '../../shared/components/layout/PageHeading';
import { usePersonDefaultsStore } from '../../shared/store/usePersonDefaultsStore';

const SHOPPING_COLUMNS: readonly ColBreakpoint[] = [
    { minWidth: 1024, cols: 3 },
    { minWidth: 768, cols: 2 },
];

const NO_INGREDIENTS: ConsolidatedIngredient[] = [];

export const ShoppingModule = () => {
    const navigate = useNavigate();
    const shoppingDays = useMenuStore((s) => s.shoppingDays);
    const currentPeriodId = useMenuStore((s) => s.currentPeriodId);
    const setShoppingDays = useMenuStore((s) => s.setShoppingDays);
    const [showDays, setShowDays] = useState(false);
    const pickShoppingDays = (days: ShoppingDay[], mode: ShoppingDaysMode) => {
        withPending(SHOPPING_DAYS_PENDING_KEY, () => setShoppingDays(days, mode))
            .then(() => setShowDays(false))
            .catch(() => undefined);
    };
    const authStatus = useAuthStore((s) => s.status);
    const savedCategoryOrder = useAuthStore((s) => s.user?.shoppingCategoryOrder ?? null);
    const placeName = useAuthStore((s) => s.user?.shoppingPlaceName ?? null);
    const customCategories = useCustomShoppingCategoryStore((s) => s.categories);
    const categoryOrder = useMemo(
        () => resolveShoppingAisles(savedCategoryOrder, customCategories),
        [savedCategoryOrder, customCategories]
    );
    const recipes = useRecipesSnapshot();
    const { baseGrams } = useRecipeMetricsSnapshot();
    const foods = useFoodsSnapshot();
    const profiles = useProfileStore(s => s.profiles);
    const accompaniments = useAccompanimentStore(s => s.accompaniments);
    const householdDb = useHouseholdSnapshot();
    const allHouseholdItems = useMemo(() => Object.values(householdDb), [householdDb]);
    const refreshTick = useRefreshStore((s) => s.tick);

    const colCount = useColCount(SHOPPING_COLUMNS);
    const { foodBags } = useFreezerStock();
    const [layout, setLayout] = useState<ShoppingLayout>('aisles');
    const [showHousehold, setShowHousehold] = useState(false);
    const view = useShoppingModeStore((s) => s.view);
    const setView = useShoppingModeStore((s) => s.setView);
    const askPriceOnCheck = useShoppingModeStore((s) => s.askPriceOnCheck);
    const setAskPriceOnCheck = useShoppingModeStore((s) => s.setAskPriceOnCheck);
    const [placeFilter, setPlaceFilter] = useState<PlaceFilter>('all');
    const [showPriceCalc, setShowPriceCalc] = useState(false);
    const [showCategoryOrder, setShowCategoryOrder] = useState(false);
    const [detailKey, setDetailKey] = useState<string | null>(null);
    const [priceEntry, setPriceEntry] = useState<{ key: string; inCart: boolean } | null>(null);
    const [priceToDelete, setPriceToDelete] = useState<FoodPrice | null>(null);
    const [showPriceStores, setShowPriceStores] = useState(false);
    const [showPriceSettings, setShowPriceSettings] = useState(false);
    const [showEstimate, setShowEstimate] = useState(false);
    const foodPrices = useFoodPrices();
    const setUser = useAuthStore((s) => s.setUser);
    const isAdmin = useIsAdmin();
    const loadBuilderRecipe = useRecipeBuilderStore((s) => s.loadFromRecipe);
    const fixRecipe = (code: string) => {
        const recipe = recipes[code];
        if (!recipe) return;
        loadBuilderRecipe(recipeToBuilderState(code, recipe));
        navigate('/recipe-builder');
    };
    const isDemo = useIsDemo();
    const canEditPrices = isAdmin && !isDemo;
    const [stockKey, setStockKey] = useState<string | null>(null);
    const [extraModal, setExtraModal] = useState<{ open: boolean; extra: ApiShoppingExtra | null }>({ open: false, extra: null });

    useEffect(() => {
        if (authStatus !== 'authenticated') return;
        const weekKeys = new Set(shoppingDays.map(d => `${d.year}-${d.week}`));
        for (const key of weekKeys) {
            const [year, week] = key.split('-').map(Number);
            if (year !== undefined && week !== undefined) syncWeekFromApi(year, week);
        }
    }, [authStatus, shoppingDays, refreshTick]);

    const personDefaults = usePersonDefaultsStore((s) => s.defaults);
    const ingredients = useLiveQuery(
        () => getShoppingListForDays(shoppingDays, { recipes, baseGrams, foods, profiles, accompaniments, personDefaults }),
        [shoppingDays, recipes, baseGrams, foods, profiles, accompaniments, personDefaults]
    );

    const basesRaw = useLiveQuery(
        () => getBasesForDays(shoppingDays, { recipes, baseGrams, foods, profiles, accompaniments, personDefaults }),
        [shoppingDays, recipes, baseGrams, foods, profiles, accompaniments, personDefaults]
    );
    const bases = useMemo(() => basesRaw ?? [], [basesRaw]);

    const freezerCategories = useFreezerCategories();
    const frozenTakeoutsRaw = useLiveQuery(
        () => getFrozenTakeoutsForDays(shoppingDays, recipes, freezerCategories),
        [shoppingDays, recipes, freezerCategories]
    );
    const frozenTakeouts = useMemo(() => frozenTakeoutsRaw ?? [], [frozenTakeoutsRaw]);

    const householdRecords = useLiveQuery(() => getHouseholdRecords(), []);
    const householdItems = useMemo(() => {
        if (!householdRecords) return [];
        const checkedIds = new Set(householdRecords.map(r => r.id));
        return allHouseholdItems.filter(i => checkedIds.has(i.id));
    }, [householdRecords, allHouseholdItems]);

    const recipeCards = useMemo<RecipeCard[]>(
        () => ingredients ? buildRecipeCards(ingredients, bases, recipes, frozenTakeouts) : [],
        [ingredients, bases, recipes, frozenTakeouts]
    );

    const {
        extras,
        checkableKeys,
        checked,
        stocks,
        sourceChecked,
        freezerSelection,
        atPlace,
        toggleItem,
        toggleAtPlace,
        setAtPlaceForKeys,
        setStock,
        toggleSourceCheck,
        toggleSourceBatch,
        toggleFreezerBag,
        saveExtra,
        removeExtra,
    } = useShoppingPeriodChecks(currentPeriodId, ingredients ?? NO_INGREDIENTS, allHouseholdItems);

    const extraIngredients = useMemo(() => extrasToIngredients(extras), [extras]);
    const displayIngredients = useMemo(
        () => (ingredients ? [...ingredients, ...extraIngredients] : undefined),
        [ingredients, extraIngredients],
    );

    const detailItem = detailKey ? displayIngredients?.find((i) => i.key === detailKey) ?? null : null;
    const priceItem = priceEntry ? displayIngredients?.find((i) => i.key === priceEntry.key) ?? null : null;
    const stockItem = stockKey ? displayIngredients?.find((i) => i.key === stockKey) ?? null : null;
    const detailBags = useMemo(() => (detailItem ? itemFreezerBags(detailItem, foodBags) : []), [detailItem, foodBags]);
    const freezerLabels = useMemo(() => freezerLabelsByItem(displayIngredients ?? [], foodBags), [displayIngredients, foodBags]);

    const handleToggleFreezerBag = (bagId: string) => {
        if (detailItem) toggleFreezerBag(detailItem.key, bagId, detailBags);
    };

    const plannedRecipes = useMemo(
        () => recipeCards.map(c => ({ code: c.recipeId, name: c.recipeName })),
        [recipeCards]
    );

    const submitExtra = (body: ApiExtraBody) => saveExtra(extraModal.extra?.id ?? null, body);

    const handleEditExtra = (extraId: string) => {
        setDetailKey(null);
        setExtraModal({ open: true, extra: extras.find(e => e.id === extraId) ?? null });
    };

    const effectivePlaceFilter: PlaceFilter = placeName ? placeFilter : 'all';

    const placeIngredients = useMemo(
        () => displayIngredients ? filterIngredientsByPlace(displayIngredients, atPlace, effectivePlaceFilter) : undefined,
        [displayIngredients, atPlace, effectivePlaceFilter]
    );

    const allGroupedItems = useMemo(
        () => placeIngredients ? groupIngredients(placeIngredients, categoryOrder) : [],
        [placeIngredients, categoryOrder]
    );

    const groupedItems = useMemo(
        () => placeIngredients ? filterGroupedIngredients(placeIngredients, categoryOrder, view, checked, stocks, sourceChecked) : [],
        [placeIngredients, categoryOrder, view, checked, stocks, sourceChecked]
    );

    const shownHouseholdItems = useMemo(
        () => (effectivePlaceFilter === 'place' ? [] : householdItems),
        [householdItems, effectivePlaceFilter]
    );

    const priceLines = useMemo(
        () => shoppingLinesToPrice(placeIngredients ?? [], checked, stocks, sourceChecked),
        [placeIngredients, checked, stocks, sourceChecked]
    );
    const estimate = useMemo(
        () => (foodPrices.store ? estimateCost(priceLines, foods, foodPrices.priceByFood) : null),
        [priceLines, foods, foodPrices]
    );

    const uncheckedCount = useMemo(
        () => computeUncheckedCount(placeIngredients ?? [], checked, stocks, sourceChecked, shownHouseholdItems),
        [placeIngredients, checked, stocks, sourceChecked, shownHouseholdItems]
    );

    const daysLabel = useMemo(() => {
        if (shoppingDays.length === 0) return null;
        const n = shoppingDays.length;
        return `${n} jour${n > 1 ? 's' : ''} sélectionné${n > 1 ? 's' : ''}`;
    }, [shoppingDays]);

    const listText = () => {
        const uncheckedHousehold = shownHouseholdItems.filter(i => !checked.has(`household::${i.id}`));
        return buildShoppingClipboardText(allGroupedItems, checked, stocks, sourceChecked, uncheckedHousehold, placeFilterTitle(effectivePlaceFilter, placeName));
    };

    const handleShare = async () => {
        const outcome = await shareText('Liste de courses', listText());
        if (outcome === 'failed') useNotificationStore.getState().push({ message: 'Partage impossible : la liste reste disponible avec « Copier la liste »', variant: 'error', duration: 3500 });
    };

    const handleCopy = async () => {
        const text = listText();
        const written = await navigator.clipboard.writeText(text).then(() => true, () => false);
        useNotificationStore.getState().push({
            message: written ? 'Liste copiée' : 'Copie refusée par le navigateur',
            variant: written ? 'info' : 'error',
            duration: 2500,
        });
    };

    const quantityToPrice = (item: ConsolidatedIngredient) =>
        remainingToBuy(item, stocks, sourceChecked) || effectiveQuantity(item, sourceChecked);

    const selectPriceStore = (id: string) => {
        withPending('price-store-select', async () => setUser(await updateMe({ priceStoreId: id }))).catch(() => undefined);
    };

    const handleToggleItem = (key: string) => {
        const item = displayIngredients?.find((i) => i.key === key);
        const asksPrice = askPriceOnCheck && canEditPrices && !!foodPrices.store
            && !!item?.foodId && item.totalQuantity > 0 && !checked.has(key);
        toggleItem(key).then(() => {
            if (asksPrice) setPriceEntry({ key, inCart: true });
        }, () => undefined);
    };

    const stopAskingPrice = () => {
        setAskPriceOnCheck(false);
        setPriceEntry(null);
    };

    const confirmDeletePrice = (price: FoodPrice) =>
        withPending(`price-delete:${price.id}`, () => usePriceStore.getState().deletePrice(price)).then(
            () => {
                setPriceToDelete(null);
                return true;
            },
            () => false,
        );

    const hasList = !!ingredients && shoppingDays.length > 0;
    return (
        <>
            <div className="h-full flex flex-col gap-4 overflow-hidden">
                {showHousehold ? (
                    <div className="shrink-0 flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setShowHousehold(false)}
                            aria-label="Revenir à la liste de courses"
                            className="p-2 -ml-2 rounded-xl text-slate-500 hover:text-orange-600 hover:bg-muted transition-colors"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                        <PageHeading title="Articles du quotidien" subtitle="Ce qu'on rachète régulièrement" />
                    </div>
                ) : (
                    <ShoppingHeader
                        daysLabel={daysLabel}
                        remainingCount={hasList ? uncheckedCount : null}
                        view={view}
                        onViewChange={setView}
                        onAddExtra={currentPeriodId ? () => setExtraModal({ open: true, extra: null }) : null}
                        layout={layout}
                        onLayoutChange={setLayout}
                        placeName={placeName}
                        placeFilter={effectivePlaceFilter}
                        onPlaceFilterChange={setPlaceFilter}
                        estimate={hasList && estimate ? { total: estimate.total, missingCount: estimate.missing.length, onOpen: () => setShowEstimate(true) } : null}
                        options={{
                            onOpenPriceSettings: foodPrices.stores.length > 0 || canEditPrices ? () => setShowPriceSettings(true) : null,
                            onOpenHousehold: () => setShowHousehold(true),
                            onOpenAisleOrder: () => setShowCategoryOrder(true),
                            onOpenPriceCalc: () => setShowPriceCalc(true),
                            onCopy: hasList ? () => { handleCopy().catch(() => undefined); } : null,
                            onShare: hasList && CAN_SHARE_TEXT ? () => { handleShare().catch(() => undefined); } : null,
                            onChangeDays: () => setShowDays(true),
                        }}
                    />
                )}

                <div
                    className="flex-1 min-h-0 overflow-y-auto pr-1"
                    onScroll={markScrolling}
                >
                    {!showHousehold && layout === 'aisles' && hasList && frozenTakeouts.length > 0 && (
                        <FrozenTakeoutCard takeouts={frozenTakeouts} />
                    )}
                    {showHousehold ? (
                        <HouseholdPanel colCount={colCount} />
                    ) : shoppingDays.length === 0 ? (
                        <ShoppingEmptyState
                            title="Aucune période de courses sélectionnée"
                            hint="Choisis les jours de tes prochaines courses"
                            icon={<CalendarDays className="w-12 h-12 opacity-30" />}
                            action={
                                <button
                                    onClick={() => setShowDays(true)}
                                    className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white px-5 py-2.5 rounded-xl font-bold transition-colors"
                                >
                                    <CalendarDays className="w-4 h-4" />
                                    Choisir les jours
                                </button>
                            }
                        />
                    ) : !ingredients ? (
                        <div className="h-full flex items-center justify-center text-slate-400">
                            Chargement...
                        </div>
                    ) : layout === 'meals' ? (
                        <ShoppingMealsView
                            cards={recipeCards}
                            colCount={colCount}
                            sourceChecked={sourceChecked}
                            checkableKeys={checkableKeys}
                            placeName={placeName}
                            atPlace={atPlace}
                            onToggleAllAtPlace={setAtPlaceForKeys}
                            onToggleSource={toggleSourceCheck}
                            onToggleBatch={toggleSourceBatch}
                            onOpenDetail={setDetailKey}
                        />
                    ) : (displayIngredients?.length ?? 0) === 0 && shownHouseholdItems.length === 0 ? (
                        frozenTakeouts.length > 0 ? null : <ShoppingEmptyState title="Aucun repas planifié sur cette période" hint="Planifie des repas ou ajoute un article" />
                    ) : effectivePlaceFilter !== 'all' && (placeIngredients?.length ?? 0) === 0 && shownHouseholdItems.length === 0 ? (
                        <ShoppingEmptyState
                            title={effectivePlaceFilter === 'place' ? `Rien n'est marqué à acheter à ${placeName}` : 'Rien à acheter ailleurs'}
                            hint={effectivePlaceFilter === 'place' ? "Ouvre le détail d'un article pour le marquer" : 'Tout est marqué comme à acheter sur place'}
                        />
                    ) : groupedItems.length === 0 && shownHouseholdItems.length === 0 ? (
                        <ShoppingEmptyState title="Tout est pris !" hint="Plus rien à acheter. Choisis « Tout » pour revoir la liste." />
                    ) : (
                        <ShoppingAislesView
                            allGroups={allGroupedItems}
                            groups={groupedItems}
                            colCount={colCount}
                            view={view}
                            checked={checked}
                            stocks={stocks}
                            sourceChecked={sourceChecked}
                            householdItems={shownHouseholdItems}
                            marks={{ place: placeName && effectivePlaceFilter === 'all' ? { name: placeName, keys: atPlace } : null, freezer: freezerLabels }}
                            onToggle={handleToggleItem}
                            onOpenDetail={setDetailKey}
                            onManageHousehold={() => setShowHousehold(true)}
                        />
                    )}
                </div>
            </div>

            {detailItem && (
                <ShoppingItemSheet
                    item={detailItem}
                    stock={stocks[detailItem.key] ?? 0}
                    sourceChecked={sourceChecked}
                    placeName={placeName}
                    atPlace={atPlace.has(detailItem.key)}
                    freezerBags={detailBags}
                    selectedBagIds={freezerSelection[detailItem.key] ?? []}
                    priceSection={detailItem.foodId ? (
                        <PriceSection
                            quantity={quantityToPrice(detailItem)}
                            unit={detailItem.unit}
                            food={foods[detailItem.foodId]}
                            price={foodPrices.priceByFood.get(detailItem.foodId)}
                            store={foodPrices.store}
                            canEdit={canEditPrices}
                            onEdit={() => setPriceEntry({ key: detailItem.key, inCart: false })}
                            onDelete={() => setPriceToDelete(foodPrices.priceByFood.get(detailItem.foodId ?? '') ?? null)}
                        />
                    ) : null}
                    unlinked={isUnlinkedMealLine(detailItem)}
                    recipesToFix={recipesToFix(detailItem, recipes)}
                    onFixRecipe={isAdmin ? fixRecipe : null}
                    onOpenStock={usesStockEntry(detailItem) ? () => { setDetailKey(null); setStockKey(detailItem.key); } : null}
                    onToggleAtPlace={toggleAtPlace}
                    onToggleSource={toggleSourceCheck}
                    onToggleBag={handleToggleFreezerBag}
                    onEditExtra={handleEditExtra}
                    onDeleteExtra={removeExtra}
                    onClose={() => setDetailKey(null)}
                />
            )}

            {priceItem?.foodId && foodPrices.store && (
                <PriceEntrySheet
                    key={priceItem.key}
                    name={priceItem.name}
                    unit={priceItem.unit}
                    foodId={priceItem.foodId}
                    food={foods[priceItem.foodId]}
                    storeId={foodPrices.store.id}
                    storeName={`${foodPrices.store.name}, ${foodPrices.store.city}`}
                    currentPrice={foodPrices.priceByFood.get(priceItem.foodId)}
                    initialQuantity={quantityToPrice(priceItem)}
                    inCart={priceEntry?.inCart ?? false}
                    footer={priceEntry?.inCart ? (
                        <button type="button" onClick={stopAskingPrice} className="-mt-2 self-center text-xs font-semibold text-slate-400 underline hover:text-slate-600">
                            Ne plus demander le prix pendant ces courses
                        </button>
                    ) : undefined}
                    onClose={() => setPriceEntry(null)}
                />
            )}

            {priceToDelete && (
                <ConfirmActionModal
                    title="Supprimer ce prix ?"
                    intro={`Le prix du ${formatBagDate(priceToDelete.recordedAt)} sera retiré de l'historique. Le prix précédent, s'il existe, redeviendra le prix actuel.`}
                    confirmLabel="Supprimer"
                    danger
                    onConfirm={() => confirmDeletePrice(priceToDelete)}
                    onCancel={() => setPriceToDelete(null)}
                />
            )}

            {showPriceSettings && (
                <PriceSettingsSheet
                    stores={foodPrices.stores}
                    activeStoreId={foodPrices.store?.id ?? null}
                    onSelectStore={selectPriceStore}
                    askPriceOnCheck={canEditPrices && foodPrices.store ? askPriceOnCheck : null}
                    onAskPriceOnCheckChange={setAskPriceOnCheck}
                    onManageStores={canEditPrices ? () => { setShowPriceSettings(false); setShowPriceStores(true); } : null}
                    onClose={() => setShowPriceSettings(false)}
                />
            )}

            {showPriceStores && <PriceStoresSheet onClose={() => setShowPriceStores(false)} />}

            {showDays && (
                <ShoppingDaysSheet
                    hasPeriod={currentPeriodId !== null}
                    onPick={pickShoppingDays}
                    onOpenPlanning={() => navigate('/planning')}
                    onClose={() => setShowDays(false)}
                />
            )}

            {showEstimate && estimate && foodPrices.store && (
                <EstimateSheet estimate={estimate} store={foodPrices.store} onClose={() => setShowEstimate(false)} />
            )}

            {stockItem && (
                <StockEntrySheet
                    key={stockItem.key}
                    item={stockItem}
                    needed={effectiveQuantity(stockItem, sourceChecked)}
                    stock={stocks[stockItem.key] ?? 0}
                    onSave={(value) => setStock(stockItem.key, value)}
                    onClose={() => setStockKey(null)}
                />
            )}

            {showCategoryOrder && (
                <CategoryOrderModal initialOrder={categoryOrder} onClose={() => setShowCategoryOrder(false)} />
            )}

            {showPriceCalc && (
                <PricePerKgModal onClose={() => setShowPriceCalc(false)} />
            )}

            {extraModal.open && (
                <AddExtraModal
                    extra={extraModal.extra}
                    plannedRecipes={plannedRecipes}
                    onClose={() => setExtraModal({ open: false, extra: null })}
                    onSubmit={submitExtra}
                />
            )}
        </>
    );
};
