import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetHistoryForTest,
  getHistory,
  onHistoryChange,
  recordMessage,
} from "../../src/state/messageHistory.ts";
import {
  __resetFetchMessageForTest,
  __resetMessageStateForTest,
  __setFetchMessageForTest,
  preloadMessage,
  receiveMessageEvent,
} from "../../src/views/message.ts";

const CONFIG = { chargeServerUrl: "http://localhost:8088", ghdagUiUrl: "http://localhost:8080" };

describe("messageHistory", () => {
  beforeEach(() => __resetHistoryForTest());

  it("keeps messages newest first", () => {
    recordMessage("first", new Date(1000));
    recordMessage("second", new Date(2000));
    assert.deepEqual(
      getHistory().map((e) => e.text),
      ["second", "first"],
    );
  });

  it("does not duplicate a refetch of the latest message", () => {
    assert.equal(recordMessage("same\n"), true);
    assert.equal(recordMessage("same"), false);
    assert.equal(getHistory().length, 1);
  });

  it("records a message again once another one came in between", () => {
    recordMessage("a");
    recordMessage("b");
    recordMessage("a");
    assert.deepEqual(
      getHistory().map((e) => e.text),
      ["a", "b", "a"],
    );
  });

  it("ignores empty messages (message.txt cleared)", () => {
    assert.equal(recordMessage("  \n"), false);
    assert.equal(getHistory().length, 0);
  });

  it("caps the history at 100 entries", () => {
    for (let i = 0; i < 105; i++) recordMessage(`m${i}`);
    assert.equal(getHistory().length, 100);
    assert.equal(getHistory()[0].text, "m104");
  });

  it("notifies listeners only when an entry is added", () => {
    let calls = 0;
    onHistoryChange(() => calls++);
    recordMessage("x");
    recordMessage("x");
    assert.equal(calls, 1);
  });
});

describe("message view feeds the history", () => {
  beforeEach(() => {
    __resetHistoryForTest();
    __resetMessageStateForTest();
  });

  it("records messages from /events and from fetches, but not errors", async () => {
    __setFetchMessageForTest(async () => ({ ok: true, data: "fetched" }));
    await preloadMessage(CONFIG);
    await receiveMessageEvent({ ok: true, data: "pushed" });
    await receiveMessageEvent({ ok: false, error: "x" });
    __resetFetchMessageForTest();
    assert.deepEqual(
      getHistory().map((e) => e.text),
      ["pushed", "fetched"],
    );
  });
});
