import { describe, expect, it } from "vitest";
import { pageParams } from "../src/paging";

const q = (o: Record<string, string>) => (k: string) => o[k];

describe("pageParams", () => {
  it("uses the defaults when nothing is asked", () => {
    expect(pageParams(q({}), 20, 100)).toEqual({ page: 1, pageSize: 20, skip: 0 });
  });
  it("computes the offset", () => {
    expect(pageParams(q({ page: "3", pageSize: "10" }), 20, 100)).toEqual({ page: 3, pageSize: 10, skip: 20 });
  });
  it("clamps nonsense and oversized requests", () => {
    expect(pageParams(q({ page: "-4", pageSize: "100000" }), 20, 100)).toEqual({ page: 1, pageSize: 100, skip: 0 });
    expect(pageParams(q({ page: "abc", pageSize: "0" }), 20, 100)).toEqual({ page: 1, pageSize: 20, skip: 0 });
    expect(pageParams(q({ pageSize: "2.9" }), 20, 100).pageSize).toBe(2);
  });
});
