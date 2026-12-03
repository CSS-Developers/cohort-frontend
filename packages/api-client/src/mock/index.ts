/** Import from "@cohort/api-client/mock" only behind NEXT_PUBLIC_API_MOCK, so it never ships to production. */
export { mockTransport, registerMockGrader, resetMockData, mockFlag, setMockFlag, type MockGrader } from "./server";
export { execMockCommand, resetMockLab } from "./shell";
// Loaded after ./server so its routes register on the same router.
export { setMockAccessState, issueSampleCertificate, replayMockOnboarding } from "./extra";
