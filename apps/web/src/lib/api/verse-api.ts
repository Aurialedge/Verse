import {
  MOCK_ACTIVITY,
  MOCK_INVITATIONS,
  MOCK_PROJECTS,
  MOCK_TEMPLATES,
  MOCK_USER,
} from "@/lib/mock/mock-data";

/**
 * Clean API repository boundary for VERSE.
 *
 * Phase 1 uses the local mock preview provider below (`DATA_SOURCE = "mock"`).
 * Phase 2 swaps each method to authenticated HTTP requests against NestJS `/api/v1`
 * without altering UI components or client stores.
 */
export const DATA_SOURCE: "mock" | "api" = "mock";

export const apiBootstrap = {
  getSeedState() {
    return {
      user: MOCK_USER,
      projects: MOCK_PROJECTS,
      invitations: MOCK_INVITATIONS,
      activity: MOCK_ACTIVITY,
    };
  },
  getProjectTemplates() {
    return MOCK_TEMPLATES;
  },
};
