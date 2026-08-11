export type SubscriptionTier = "free" | "plus" | "pro";

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  photoURL?: string;
  currency: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
  onboardingCompleted: boolean;
  subscriptionTier: SubscriptionTier;
  aiPersonalizationEnabled: boolean;
};
