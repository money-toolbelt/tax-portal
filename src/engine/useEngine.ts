import { useEffect, useState } from "react";
import { loadEngine, type Engine } from "./engine";

export type EngineState = { kind: "loading" } | { kind: "ready"; engine: Engine } | { kind: "error"; message: string };

export function useEngine(): EngineState {
  const [state, setState] = useState<EngineState>({ kind: "loading" });
  useEffect(() => {
    let live = true;
    loadEngine().then(
      (engine) => live && setState({ kind: "ready", engine }),
      (e: unknown) => live && setState({ kind: "error", message: `The engine did not load: ${String(e)}` }),
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}
