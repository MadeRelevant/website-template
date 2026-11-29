import assert from "node:assert/strict";
import { test } from "node:test";
import { overlap } from "../scripts/copy-overlap.mjs";

const shared = "Je klanten appen gewoon en de assistent praat mee in WhatsApp zonder dat je iets installeert.";
test("a sentence of eight words or more on both sites is reported", () => {
  assert.deepEqual(overlap(`Hallo. ${shared}`, `Iets anders. ${shared.toUpperCase()}`).length, 1);
});
test("short or different sentences are not", () => {
  assert.deepEqual(overlap("Probeer gratis. Een eigen zin die niemand anders gebruikt op zijn website vandaag.", "Probeer gratis. Een heel andere zin over iets totaal anders dan gisteren op deze site."), []);
});
