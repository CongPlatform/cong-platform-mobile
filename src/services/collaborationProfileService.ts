// Operações dos perfis de colaboração.
import { apiRequest } from "./api";


export type CollaborationRole =
  | "developer"
  | "designer"
  | "translator"
  | "volunteer";

export type DeveloperExperienceLevel =
  | "beginner"
  | "intermediate"
  | "advanced";

export type VolunteerOpportunityPreference =
  | "recurring"
  | "punctual"
  | "both";

export type VolunteerFrequency =
  | "punctual"
  | "monthly"
  | "weekly"
  | "flexible";


export interface DeveloperProfileData {
  technologies: string[];
  experienceLevel: DeveloperExperienceLevel;
  portfolioUrl?: string;
}


export interface DesignerProfileData {
  specialties: string[];
  tools: string[];
  portfolioUrl?: string;
}
export interface TranslatorProfileData {
  languages: string[];
  accessibilitySkills: string[];
  notes?: string;
}


export interface VolunteerLocation {
  city: string;
  state: string;
  radiusKm: number;
  remote: boolean;
}

export interface VolunteerAvailabilityDetails {
  days: string[];
  periods: string[];
  frequency: VolunteerFrequency;
}

export interface VolunteerProfileData {
  interestAreas: string[];
  availability?: string;
  causes: string[];
  location: VolunteerLocation;
  availabilityDetails: VolunteerAvailabilityDetails;
  opportunityPreference: VolunteerOpportunityPreference;
}


export type CollaborationProfileData =
  | DeveloperProfileData
  | DesignerProfileData
  | TranslatorProfileData
  | VolunteerProfileData;


export interface CollaborationProfile {
  id: string;
  role: CollaborationRole;
  profileData: CollaborationProfileData;
  isActive: boolean;
}


interface CollaborationProfilesResponse {
  profiles: CollaborationProfile[];
}

interface CollaborationProfileResponse {
  profile: CollaborationProfile;
}


/** GET /api/account/me/collaboration-profiles. Retorna perfis de colaboração cadastrados. */
export async function listCollaborationProfiles(): Promise<
  CollaborationProfile[]
> {
  const response =
    await apiRequest<CollaborationProfilesResponse>(
      "/api/account/me/collaboration-profiles",
      {
        method: "GET",
      },
    );

  return response.profiles;
}


/** POST /api/account/me/collaboration-profiles. Recebe os dados do perfil e retorna o perfil criado. */
export async function createCollaborationProfile(
  role: CollaborationRole,
  profileData: CollaborationProfileData,
): Promise<CollaborationProfile> {
  const response =
    await apiRequest<CollaborationProfileResponse>(
      "/api/account/me/collaboration-profiles",
      {
        method: "POST",
        body: JSON.stringify({
          role,
          profileData,
        }),
      },
    );

  return response.profile;
}


export async function updateCollaborationProfile(
  profileId: string,
  profileData: CollaborationProfileData,
): Promise<CollaborationProfile> {
  const response =
    await apiRequest<CollaborationProfileResponse>(
      `/api/account/me/collaboration-profiles/${profileId}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          profileData,
        }),
      },
    );

  return response.profile;
}


export async function activateCollaborationProfile(
  profileId: string,
): Promise<CollaborationProfile> {
  const response =
    await apiRequest<CollaborationProfileResponse>(
      "/api/account/me/collaboration-profiles/active",
      {
        method: "PATCH",
        body: JSON.stringify({
          profileId,
        }),
      },
    );

  return response.profile;
}


export async function deleteCollaborationProfile(
  profileId: string,
): Promise<void> {
  await apiRequest<void>(
    `/api/account/me/collaboration-profiles/${profileId}`,
    {
      method: "DELETE",
    },
  );
}