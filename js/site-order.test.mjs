import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SECTION_ORDER,
  moveItem,
  moveItemStep,
  moveSection,
  normalizeSectionOrder,
  sectionDisplayLabel,
} from "./site-order.js";

test("normalizeSectionOrder returns complete default order when missing or malformed", () => {
  assert.deepEqual(normalizeSectionOrder(undefined), DEFAULT_SECTION_ORDER);
  assert.deepEqual(normalizeSectionOrder(null), DEFAULT_SECTION_ORDER);
  assert.deepEqual(normalizeSectionOrder([]), DEFAULT_SECTION_ORDER);
  assert.deepEqual(
    normalizeSectionOrder(["research", "unknown", "research", "work"]),
    ["research", "work", "experience", "stack", "certs", "play"]
  );
});

test("moveItem reorders immutably and handles boundary conditions", () => {
  const input = ["a", "b", "c", "d"];
  assert.deepEqual(moveItem(input, 2, 0), ["c", "a", "b", "d"]);
  assert.deepEqual(input, ["a", "b", "c", "d"]);
  assert.deepEqual(moveItem(input, -1, 2), ["a", "b", "c", "d"]);
  assert.deepEqual(moveItem(input, 0, 99), ["a", "b", "c", "d"]);
  assert.deepEqual(moveItem(null, 0, 1), []);
});

test("moveItemStep supports up, down, top, and bottom without overflowing", () => {
  const input = ["first", "second", "third"];
  assert.deepEqual(moveItemStep(input, 0, "up"), ["first", "second", "third"]);
  assert.deepEqual(moveItemStep(input, 2, "down"), ["first", "second", "third"]);
  assert.deepEqual(moveItemStep(input, 2, "up"), ["first", "third", "second"]);
  assert.deepEqual(moveItemStep(input, 0, "down"), ["second", "first", "third"]);
  assert.deepEqual(moveItemStep(input, 2, "top"), ["third", "first", "second"]);
  assert.deepEqual(moveItemStep(input, 0, "bottom"), ["second", "third", "first"]);
});

test("moveSection sends research to the top cleanly", () => {
  const reordered = moveSection(DEFAULT_SECTION_ORDER, "research", "top");
  assert.equal(reordered[0], "research");
  assert.deepEqual(reordered, ["research", "work", "experience", "stack", "certs", "play"]);

  const upOnce = moveSection(DEFAULT_SECTION_ORDER, "research", "up");
  assert.deepEqual(upOnce, ["work", "experience", "research", "stack", "certs", "play"]);

  const unknown = moveSection(DEFAULT_SECTION_ORDER, "nonexistent", "top");
  assert.deepEqual(unknown, DEFAULT_SECTION_ORDER);
});

test("sectionDisplayLabel prefers custom copy heading and falls back to default", () => {
  assert.equal(sectionDisplayLabel("research", { research: "Published Papers" }), "Published Papers");
  assert.equal(sectionDisplayLabel("research", { research: "  " }), "Research");
  assert.equal(sectionDisplayLabel("work", null), "Selected work");
});
