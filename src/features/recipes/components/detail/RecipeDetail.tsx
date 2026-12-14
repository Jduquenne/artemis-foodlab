import { useMemo, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, ChefHat, Snowflake } from 'lucide-react';
import { useFoodsSnapshot, useRecipesSnapshot } from '../../../../shared/hooks/useCatalogueSnapshot';
import { calculateRecipeMacros } from '../../../../core/logic/nutrition/macroLogic';
import { getLinkedBases, getCategoryRecipeIds } from '../../../../core/logic/recipe/recipeListLogic';
import { initialDetailPortions, resolveInitialPortions, scaleRecipeToPortions } from '../../../../core/logic/recipe/recipeScalingLogic';
import { RecipeToolbar } from './RecipeToolbar';
import { RecipeCostSheet } from './RecipeCostSheet';
import { RecipeCookingSheet } from './RecipeCookingSheet';
import { useRecipeCooking } from '../../../../shared/hooks/useRecipeCooking';
import { RecipeNotFound } from './RecipeNotFound';
import { recipeToBuilderState } from '../../../../core/logic/recipeBuilder/recipeBuilderMapper';
import { useIsAdmin } from '../../../../shared/hooks/useIsAdmin';
import { useRecipeBuilderStore } from '../../../../shared/store/useRecipeBuilderStore';
import { MacroCircles } from '../macro/MacroCircles';
import { LinkedBaseLink } from './LinkedBaseLink';
import { CookedWeightInfo } from './CookedWeightInfo';
import { useRecipeCost } from '../../../../shared/hooks/useRecipeCost';
import { RecipeRecetteCard } from '../../../../shared/components/ui/RecipeRecetteCard';
import { RecipeBookCard } from '../../../../shared/components/ui/RecipeBookCard';
import { useModalBack } from '../../../../shared/hooks/useModalBack';
import { useMediaSrc } from '../../../../shared/hooks/useMediaSrc';
import { useMediaStore } from '../../../../shared/store/useMediaStore';
import { mealContextLabel, parseMealContext } from '../../../../core/logic/planning/mealContextLogic';
import { leftoverPortions } from '../../../../core/logic/freezer/frozenBatchLogic';
import { CookingModeView } from '../cooking/CookingModeView';
import { FreezeBatchSheet } from './FreezeBatchSheet';
import { isBatchCookable } from '../../../../core/domain/recipePredicates';

export const RecipeDetail = () => {
  const { recipeId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const recipes = useRecipesSnapshot();
  const foods = useFoodsSnapshot();
  const recipe = recipeId ? recipes[recipeId] : undefined;
  const mealPhotoUrl = recipe?.assets?.mealPhoto?.url;
  const instructionsPhotoUrl = useMediaSrc(recipe?.assets?.instructionsPhoto);
  const categoryId = searchParams.get('category');
  const portionsParam = searchParams.get('portions');
  const mealContext = parseMealContext(searchParams.get('meal'));
  const [cooking, setCooking] = useState(false);
  const [freezing, setFreezing] = useState(false);
  const { isLeaving, goBack } = useModalBack(
    categoryId ? `/recipes/category/${categoryId}` : '/recipes',
  );
  const loadFromRecipe = useRecipeBuilderStore(s => s.loadFromRecipe);
  const isAdmin = useIsAdmin();
  const categoryRecipeIds = useMemo(
    () => (categoryId ? getCategoryRecipeIds(recipes, categoryId) : []),
    [recipes, categoryId],
  );

  const currentIndex = categoryRecipeIds.indexOf(recipeId ?? '');
  const prevId = currentIndex > 0 ? categoryRecipeIds[currentIndex - 1] : null;
  const nextId = currentIndex !== -1 && currentIndex < categoryRecipeIds.length - 1 ? categoryRecipeIds[currentIndex + 1] : null;

  const [lastRecipeId, setLastRecipeId] = useState(recipeId);
  const plannedPortions = resolveInitialPortions(recipe?.defaultPortions ?? 1, portionsParam);
  const [portions, setPortions] = useState(() => initialDetailPortions(recipe, portionsParam, mealContext !== null));

  const [openSheet, setOpenSheet] = useState<'cost' | 'cooking' | null>(null);

  if (recipeId !== lastRecipeId) {
    setLastRecipeId(recipeId);
    setPortions(initialDetailPortions(recipe, portionsParam, mealContext !== null));
    setOpenSheet(null);
  }

  const scaledRecipe = useMemo(
    () => (recipe ? scaleRecipeToPortions(recipe, portions) : null),
    [recipe, portions],
  );

  const macros = useMemo(() => {
    if (!recipe) return null;
    try {
      return calculateRecipeMacros(recipe, recipes, foods);
    } catch {
      return null;
    }
  }, [recipe, recipes, foods]);

  const cost = useRecipeCost(recipe, portions);
  const cookingRows = useRecipeCooking(recipe, portions);

  const linkedBases = useMemo(
    () => (scaledRecipe ? getLinkedBases(recipes, scaledRecipe) : []).flatMap((base) => {
      const recipe = recipes[base.id];
      return recipe ? [{ ...base, recipe }] : [];
    }),
    [recipes, scaledRecipe],
  );

  if (!recipe) return <RecipeNotFound />;
  if (!scaledRecipe || (!mealPhotoUrl && !instructionsPhotoUrl)) return null;

  const handleEditInBuilder = () => {
    loadFromRecipe(recipeToBuilderState(recipe.code, recipe));
    navigate('/recipe-builder');
  };

  const navigateTo = (id: string) => {
    navigate(`/recipes/detail/${id}?category=${categoryId}`, { replace: true });
  };

  return (
    <div className={`fixed inset-0 z-50 bg-slate-50 flex flex-col p-4 md:p-6 ${isLeaving ? 'modal-center-exit' : 'modal-center-enter'}`}>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            aria-label="Retour"
            onClick={goBack}
            className="p-2 rounded-xl text-slate-400 hover:text-orange-600 hover:bg-orange-50 transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base sm:text-xl tablet:text-2xl font-black text-slate-900 leading-snug">
            {recipe.name}
          </h1>
        </div>
        <div className="sm:ml-auto shrink-0">
          <RecipeToolbar
            portions={portions}
            onPortionsChange={setPortions}
            cost={cost}
            onOpenCost={() => setOpenSheet('cost')}
            onOpenCooking={cookingRows.length > 0 ? () => setOpenSheet('cooking') : undefined}
            onEdit={isAdmin ? handleEditInBuilder : undefined}
            onOpenMacros={() => navigate(`/recipes/detail/${recipeId}/macros`)}
            onStartCooking={() => setCooking(true)}
          />
        </div>
      </div>

      {mealContext && (
        <p className="shrink-0 -mt-2 mb-3 flex items-center gap-2 px-3 py-2 rounded-xl bg-orange-50 dark:bg-orange-950/30 text-sm text-slate-700">
          <ChefHat className="w-4 h-4 text-orange-500 shrink-0" />
          <span className="min-w-0">
            <span className="font-bold text-orange-600">{mealContextLabel(mealContext)}</span>
            <span className="text-slate-500"> · quantités pour {portions} portion{portions > 1 ? 's' : ''}</span>
            {recipe.wholeBatchOnly && leftoverPortions(portions, plannedPortions) > 0 && (
              <span className="text-slate-500"> ({plannedPortions} prévue{plannedPortions > 1 ? 's' : ''} · {leftoverPortions(portions, plannedPortions)} en reste)</span>
            )}
          </span>
          {(isBatchCookable(recipe) || recipe.wholeBatchOnly) && (
            <button type="button" onClick={() => setFreezing(true)} className="ml-auto shrink-0 flex items-center gap-1 text-xs font-bold text-sky-600 hover:text-sky-700">
              <Snowflake className="w-3.5 h-3.5" />
              Mettre au congélateur
            </button>
          )}
        </p>
      )}

      <div className="flex-1 min-h-0 flex items-center gap-2">

        {categoryId && (
          <button
            aria-label="Recette précédente"
            onClick={() => prevId && navigateTo(prevId)}
            disabled={!prevId}
            className="shrink-0 p-2 rounded-xl text-slate-400 hover:text-orange-600 hover:bg-orange-50 transition-colors disabled:opacity-20 disabled:pointer-events-none"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        {linkedBases.length > 0 && (
          <div className="hidden sm:flex flex-1 min-h-0 items-center justify-end pr-3">
            <div className="flex flex-col items-center gap-3">
              {linkedBases.map(({ id, name, portions: basePortions, recipe: baseRecipe }) => (
                <LinkedBaseLink key={id} id={id} name={name} portions={basePortions} recipe={baseRecipe} />
              ))}
            </div>
          </div>
        )}

        {mealPhotoUrl ? (
          <div className="flex-[3] min-w-0 self-stretch overflow-hidden">
            {recipe.assets.bookPhoto
              ? <RecipeBookCard recipeId={recipe.code} recipe={scaledRecipe} fill />
              : <RecipeRecetteCard recipeId={recipe.code} recipe={scaledRecipe} fill />
            }
          </div>
        ) : (
          <img
            src={instructionsPhotoUrl}
            alt={recipe.name}
            onError={() => useMediaStore.getState().reportFailure(recipe.assets.instructionsPhoto?.key)}
            className="flex-[3] min-w-0 max-h-full object-contain rounded-2xl shadow-sm"
          />
        )}

        <div className="hidden sm:flex flex-1 min-h-0 flex-col items-center justify-center gap-2 pl-3">
          {macros && <MacroCircles macros={macros} />}
          <CookedWeightInfo recipe={recipe} macros={macros} />
        </div>

        {categoryId && (
          <button
            aria-label="Recette suivante"
            onClick={() => nextId && navigateTo(nextId)}
            disabled={!nextId}
            className="shrink-0 p-2 rounded-xl text-slate-400 hover:text-orange-600 hover:bg-orange-50 transition-colors disabled:opacity-20 disabled:pointer-events-none"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}

      </div>

      {(macros || linkedBases.length > 0) && (
        <div className="flex sm:hidden shrink-0 pt-3 flex-col gap-3">
          {macros && (
            <div className="flex items-center justify-center gap-4">
              <MacroCircles macros={macros} compact />
              <CookedWeightInfo recipe={recipe} macros={macros} compact />
            </div>
          )}
          {linkedBases.length > 0 && (
            <div className="flex flex-wrap gap-3 items-start justify-center w-full">
              {linkedBases.map(({ id, name, portions: basePortions, recipe: baseRecipe }) => (
                <LinkedBaseLink key={id} id={id} name={name} portions={basePortions} recipe={baseRecipe} compact />
              ))}
            </div>
          )}
        </div>
      )}

      {freezing && <FreezeBatchSheet recipe={recipe} portions={portions} plannedPortions={plannedPortions} onClose={() => setFreezing(false)} />}

      {cooking && (
        <CookingModeView recipe={recipe} portions={portions} instructionsPhotoUrl={instructionsPhotoUrl} onClose={() => setCooking(false)} />
      )}
      {openSheet === 'cost' && cost && (
        <RecipeCostSheet cost={cost} portions={portions} onClose={() => setOpenSheet(null)} />
      )}
      {openSheet === 'cooking' && cookingRows.length > 0 && (
        <RecipeCookingSheet rows={cookingRows} portions={portions} onClose={() => setOpenSheet(null)} />
      )}

    </div>
  );
};
