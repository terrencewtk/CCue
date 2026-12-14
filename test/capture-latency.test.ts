import assert from "node:assert/strict";
import test from "node:test";
import { CaptureController } from "../electron/capture/capture-controller";
import type { WindowManager } from "../electron/ui/window-manager";

function createCapture() {
  const requested: string[] = [];
  const controller = new CaptureController({
    sendCaptionState() {},
    sendDebug() {}
  } as unknown as WindowManager);
  controller["capturing"] = true;
  controller["translationReady"] = true;
  controller["localTranslation"].translate = async (text) => {
    requested.push(text);
    return text;
  };
  const utterance = (text: string) => ({ text, startMs: 0, endMs: 500, translation: "" });
  return {
    requested,
    partial: (text: string) => controller["handlePartial"](utterance(text), "test"),
    final: (text: string) => controller["handleFinal"](utterance(text), "test")
  };
}

test("a burst of speech revisions shares a deadline and translates the latest text", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const capture = createCapture();
  capture.partial("今");
  t.mock.timers.tick(12);
  capture.partial("今日");
  t.mock.timers.tick(10);
  capture.partial("今日は");
  assert.deepEqual(capture.requested, []);
  t.mock.timers.tick(2);
  assert.deepEqual(capture.requested, ["今日は"]);
});

test("a final skips the draft timer and cancels the pending revision", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const capture = createCapture();
  capture.partial("今");
  capture.final("今日。");
  assert.deepEqual(capture.requested, ["今日。"]);
  t.mock.timers.tick(250);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(capture.requested, ["今日。"]);
});
