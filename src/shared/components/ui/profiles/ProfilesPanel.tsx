import { useState } from "react";
import { MAX_PROFILES } from "../../../../core/domain/profileConfig";
import { canAddProfile } from "../../../../core/logic/profile/profileLogic";
import { useProfileStore } from "../../../store/useProfileStore";
import { ProfileRow } from "./ProfileRow";
import { NewProfileForm } from "./NewProfileForm";
import { FoodGroupDefaultsSection } from "./FoodGroupDefaultsSection";
import { FoodGroupDefaultsPanel } from "./FoodGroupDefaultsPanel";

export const ProfilesPanel = () => {
  const profiles = useProfileStore((s) => s.profiles);
  const [showFoodGroups, setShowFoodGroups] = useState(false);

  if (showFoodGroups) {
    return <FoodGroupDefaultsPanel profiles={profiles} onBack={() => setShowFoodGroups(false)} />;
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="p-5 flex flex-col gap-3 max-w-xl">
        <p className="text-xs text-slate-500">
          {profiles.length}/{MAX_PROFILES} profils · objectifs et journal propres à chaque personne
        </p>
        {profiles.map((profile) => (
          <ProfileRow key={profile.id} profile={profile} canDelete={profiles.length > 1} />
        ))}
        {canAddProfile(profiles) ? (
          <NewProfileForm profiles={profiles} />
        ) : (
          <p className="pt-3 border-t border-slate-100 text-xs text-slate-500">
            Maximum de {MAX_PROFILES} profils atteint.
          </p>
        )}
        <FoodGroupDefaultsSection profiles={profiles} onOpen={() => setShowFoodGroups(true)} />
      </div>
    </div>
  );
};
