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
      customerPhone: "090 123 4567",
      attempted: true,
      seller_code: "AB123",
    };
    saveVolunteerSaleDraft(draft);
    expect(sessionStorage.getItem(volunteerSaleDraftKey)).not.toContain(
      "AB123",
    );
    expect(loadVolunteerSaleDraft()).toMatchObject({
      customerName: "Khách A",
      customerPhone: "090 123 4567",
      attempted: true,
      idemKey: draft.idemKey,
    });
  });
  it("reads older drafts with no customer phone", () => {
    sessionStorage.setItem(volunteerSaleDraftKey, JSON.stringify({
      customerName: "Khách A", items: [], idemKey: "existing-key", attempted: true,
    }));
    expect(loadVolunteerSaleDraft()).toMatchObject({
      customerName: "Khách A", customerPhone: "", idemKey: "existing-key", attempted: true,
    });
  });

  it("ignores corrupt storage rather than breaking the public entry", () => {
    sessionStorage.setItem(volunteerSaleDraftKey, "invalid-json");
    expect(loadVolunteerSaleDraft()).toBeNull();
  });
});
