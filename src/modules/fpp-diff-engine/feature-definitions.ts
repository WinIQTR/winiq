import {
  FeatureCategory,
  FeatureScope,
  FeatureStatus,
  FeatureValueType,
} from "@/generated/prisma/client";

import { registerFeature } from "@/modules/feature-registry";

import { FPP_DIFF_FEATURE_KEYS, type FppDiffFeatureKey } from "./types";

export function registerFppDiffFeatures(): void {
  const definitions: Array<{
    key: FppDiffFeatureKey;
    name: string;
    description: string;
    unit: string;
    minimumValue: number;
    maximumValue: number;
  }> = [
    {
      key: "fpp_l10_goals_diff",
      name: "FPP L10 Goals Diff",
      description:
        "Own last-10 goals-for average minus opponent last-10 (Football_Prediction_Project style).",
      unit: "goals/game",
      minimumValue: -5,
      maximumValue: 5,
    },
    {
      key: "fpp_l10_shots_diff",
      name: "FPP L10 Shots Diff",
      description:
        "Own last-10 shots average minus opponent last-10 (Neon MatchTeamStatistic).",
      unit: "shots/game",
      minimumValue: -20,
      maximumValue: 20,
    },
    {
      key: "fpp_l10_shots_on_target_diff",
      name: "FPP L10 Shots On Target Diff",
      description:
        "Own last-10 shots-on-target average minus opponent (proxy where shots-inside-box is unavailable).",
      unit: "shots/game",
      minimumValue: -12,
      maximumValue: 12,
    },
    {
      key: "fpp_l10_possession_diff",
      name: "FPP L10 Possession Diff",
      description:
        "Own last-10 possession % average minus opponent last-10.",
      unit: "pp",
      minimumValue: -50,
      maximumValue: 50,
    },
    {
      key: "fpp_l10_corners_diff",
      name: "FPP L10 Corners Diff",
      description:
        "Own last-10 corners average minus opponent last-10.",
      unit: "corners/game",
      minimumValue: -10,
      maximumValue: 10,
    },
    {
      key: "fpp_l10_fouls_diff",
      name: "FPP L10 Fouls Diff",
      description:
        "Own last-10 fouls average minus opponent last-10.",
      unit: "fouls/game",
      minimumValue: -15,
      maximumValue: 15,
    },
  ];

  for (const definition of definitions) {
    registerFeature({
      key: definition.key,
      name: definition.name,
      description: definition.description,
      scope: FeatureScope.TEAM,
      category: FeatureCategory.RECENT_FORM,
      valueType: FeatureValueType.NUMBER,
      status: FeatureStatus.ACTIVE,
      unit: definition.unit,
      minimumValue: definition.minimumValue,
      maximumValue: definition.maximumValue,
      higherIsBetter: true,
      availableBeforeMatch: true,
      requiredDataSource: "INTERNAL_MATCH_TEAM_STATISTICS",
      calculationVersion: "fpp-diff-l10-v1",
    });
  }
}

export { FPP_DIFF_FEATURE_KEYS };
export type { FppDiffFeatureKey };
