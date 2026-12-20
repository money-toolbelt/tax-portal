// @vitest-environment jsdom
// Pull to refresh: only a release past the threshold, at the top of the page
// and outside a sheet, reads Drive again; a cancelled touch never does.

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { PULL_PX, usePullToRefresh } from "../src/shell/usePullToRefresh";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

function touch(type: string, y: number, target: EventTarget = document.body) {
  const e = new Event(type, { bubbles: true });
  Object.defineProperty(e, "touches", { value: type === "touchend" || type === "touchcancel" ? [] : [{ clientY: y }] });
  act(() => {
    target.dispatchEvent(e);
  });
}

/** A pull from y = 100 down by `dy` (the indicator moves half of it). */
function pull(dy: number, end: "touchend" | "touchcancel" = "touchend", target?: EventTarget) {
  touch("touchstart", 100, target);
  touch("touchmove", 100 + dy, target);
  touch(end, 0, target);
}

describe("usePullToRefresh", () => {
  test("a release past the threshold refreshes once, and the indicator follows the finger", () => {
    const onRefresh = vi.fn();
    const { result } = renderHook(() => usePullToRefresh(true, onRefresh));
    touch("touchstart", 100);
    touch("touchmove", 140);
    expect(result.current).toBe(20);
    touch("touchmove", 100 + PULL_PX * 2);
    expect(result.current).toBe(PULL_PX);
    touch("touchend", 0);
    expect(result.current).toBe(0);
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["short of the threshold", () => pull(PULL_PX)],
    ["cancelled by the system", () => pull(PULL_PX * 3, "touchcancel")],
    [
      "begun when the page is scrolled down",
      () => {
        Object.defineProperty(window, "scrollY", { value: 10, configurable: true });
        pull(PULL_PX * 3);
      },
    ],
    [
      "begun inside a sheet",
      () => {
        const d = document.createElement("dialog");
        const inner = document.createElement("p");
        d.append(inner);
        document.body.append(d);
        pull(PULL_PX * 3, "touchend", inner);
      },
    ],
  ])("no refresh when %s", (_, gesture) => {
    const onRefresh = vi.fn();
    const { result } = renderHook(() => usePullToRefresh(true, onRefresh));
    gesture();
    expect(onRefresh).not.toHaveBeenCalled();
    expect(result.current).toBe(0);
  });

  test("nothing happens while it is off (the demo, or a read already running)", () => {
    const onRefresh = vi.fn();
    const { result } = renderHook(() => usePullToRefresh(false, onRefresh));
    touch("touchstart", 100);
    touch("touchmove", 100 + PULL_PX * 3);
    expect(result.current).toBe(0);
    touch("touchend", 0);
    expect(onRefresh).not.toHaveBeenCalled();
  });
});
