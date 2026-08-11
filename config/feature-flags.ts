export type FeatureFlags = {
  aiCoachEnabled: boolean;
  aiAccountabilityEnabled: boolean;
  humanAccountabilityEnabled: boolean;
  knowledgeEngineEnabled: boolean;
  screenTimeEnabled: boolean;
  premiumAnalyticsEnabled: boolean;
};

export const featureFlags: FeatureFlags = {
  aiCoachEnabled: false,
  aiAccountabilityEnabled: false,
  humanAccountabilityEnabled: false,
  knowledgeEngineEnabled: false,
  screenTimeEnabled: false,
  premiumAnalyticsEnabled: false,
};
