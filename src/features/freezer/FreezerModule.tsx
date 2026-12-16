import { useState, useMemo, useEffect } from "react";
import { SearchX, Snowflake } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { getCategories, syncFreezerFromApi } from "../../core/services/freezerService";
import { FreezerCategoryCard } from "./components/category/FreezerCategoryCard";
import { FreezerCategoryDetail } from "./components/category/FreezerCategoryDetail";
import { FreezerHeader } from "./components/category/FreezerHeader";
import { AddCategoryForm } from "./components/category/AddCategoryForm";
import { FreezerSearchField } from "./components/category/FreezerSearchField";
import { filterFreezerCategories } from "../../core/logic/freezer/freezerSearchLogic";
import { foldText } from "../../core/utils/textUtils";
import { markScrolling } from "../../shared/utils/scrollGuard";
import { useAuthStore } from "../../shared/store/useAuthStore";

export const FreezerModule = () => {
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const liveCategories = useLiveQuery(() => getCategories(), []);
  const categories = useMemo(() => liveCategories ?? [], [liveCategories]);

  const authStatus = useAuthStore((s) => s.status);
  useEffect(() => {
    if (authStatus === 'authenticated') syncFreezerFromApi();
  }, [authStatus]);

  const activeCategory = categories.find(c => c.id === activeCategoryId) ?? null;
  const searching = foldText(query) !== "";
  const matches = useMemo(() => filterFreezerCategories(categories, query), [categories, query]);
  const closeSearch = () => {
    setQuery("");
    setSearchOpen(false);
  };
  const subtitle = searching
    ? `${matches.length} ${matches.length === 1 ? "catégorie" : "catégories"} sur ${categories.length}`
    : `${categories.length} ${categories.length === 1 ? "catégorie" : "catégories"}`;

  if (activeCategory) {
    return <FreezerCategoryDetail category={activeCategory} onBack={() => setActiveCategoryId(null)} />;
  }

  return (
    <div className="h-full flex flex-col gap-4 overflow-hidden">
      <FreezerHeader
        subtitle={subtitle}
        search={categories.length > 0 && (
          <FreezerSearchField open={searchOpen} value={query} onOpen={() => setSearchOpen(true)} onChange={setQuery} onClose={closeSearch} />
        )}
      />

      <div className="flex-1 min-h-0 overflow-y-auto" onScroll={markScrolling}>
        {categories.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400 pb-16">
            <Snowflake className="w-12 h-12 text-slate-300" />
            <p className="text-sm font-medium text-center">Aucune catégorie pour l'instant</p>
            <p className="text-xs text-center">Crée ta première catégorie pour organiser ton congélateur</p>
          </div>
        ) : matches.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400 pb-16">
            <SearchX className="w-12 h-12 text-slate-300" />
            <p className="text-sm font-medium text-center">Rien de tel au congélateur</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pb-4 items-start">
            {matches.map(({ category, matchedItemIds }) => (
              <FreezerCategoryCard
                key={category.id}
                category={category}
                matchedItemIds={matchedItemIds}
                onClick={() => setActiveCategoryId(category.id)}
              />
            ))}
          </div>
        )}
      </div>

      {!searching && (
        <div className="shrink-0 pb-2">
          <AddCategoryForm />
        </div>
      )}
    </div>
  );
};
