import type { OllamaModel } from "@/types";

export type Capability = "completion" | "embedding";

// Ollama versions that don't report capabilities give [], those count as capable of anything
export const supports = (model: OllamaModel, capability: Capability) =>
  model.capabilities.length === 0 || model.capabilities.includes(capability);
