import { describe, it, expect } from "vitest";
import { hashPassword, comparePassword } from "../../server/password";

describe("password hashing", () => {
  it("hashes and verifies a password correctly", async () => {
    const password = "SecurePass123!";
    const hash = await hashPassword(password);
    expect(typeof hash).toBe("string");
    expect(hash).toContain(":");
    expect(await comparePassword(password, hash)).toBe(true);
    expect(await comparePassword("wrong-password", hash)).toBe(false);
  });

  it("rejects malformed stored hashes", async () => {
    expect(await comparePassword("anything", "not-a-hash")).toBe(false);
    expect(await comparePassword("anything", "")).toBe(false);
  });
});
