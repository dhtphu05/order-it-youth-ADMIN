import { beforeEach, describe, expect, it } from "vitest";
import {
  createVolunteerSaleDraft,
  loadVolunteerSaleDraft,
  saveVolunteerSaleDraft,
  volunteerSaleDraftKey,
} from "./volunteer-sale-draft";

beforeEach(() => sessionStorage.clear());
describe("volunteer sale draft", () => {
  it("restores an uncertain attempt with the same key and never stores a seller code", () => {
    const draft = {
      ...createVolunteerSaleDraft(),
      customerName: "Khách A",
      attempted: true,
      seller_code: "AB123",
    };
    saveVolunteerSaleDraft(draft);
    expect(sessionStorage.getItem(volunteerSaleDraftKey)).not.toContain(
      "AB123",
    );
    expect(loadVolunteerSaleDraft()).toMatchObject({
      customerName: "Khách A",
      attempted: true,
      idemKey: draft.idemKey,
    });
  });
  it("ignores corrupt storage rather than breaking the public entry", () => {
    sessionStorage.setItem(volunteerSaleDraftKey, "invalid-json");
    expect(loadVolunteerSaleDraft()).toBeNull();
  });
});
