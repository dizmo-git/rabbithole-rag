import type { AppSettings, OllamaModel, Provider } from "@/types";
import { isAxiosError } from "axios";
import api from "./client";

export const getSettings = async (): Promise<AppSettings> => {
  const res = await api.get<AppSettings>("/settings/");
  return res.data;
};

export const updateSettings = async (
  settings: AppSettings,
): Promise<AppSettings> => {
  const res = await api.put<AppSettings>("/settings/", settings);
  return res.data;
};

export const getModels = async (
  provider: Provider = "ollama",
): Promise<OllamaModel[]> => {
  const res = await api.get<OllamaModel[]>("/settings/models", {
    params: { provider },
  });
  return res.data;
};

// Last 4 characters of the saved Ollama Cloud key, null if none is saved
export const getApiKeyHint = async (): Promise<string | null> => {
  const res = await api.get<{ hint: string | null }>("/settings/ollama-api-key");
  return res.data.hint;
};

// The backend checks the key against Ollama Cloud before saving it
export const saveApiKey = async (key: string): Promise<string | null> => {
  const res = await api.put<{ hint: string | null }>(
    "/settings/ollama-api-key",
    { key },
  );
  return res.data.hint;
};

// Turns a failed settings/models request into something to show the user
export const modelErrorMessage = (err: unknown): string => {
  if (isAxiosError(err)) {
    if (err.response?.status === 503) return "Can't reach Ollama. Is it running?";
    if (err.response?.data?.detail) return String(err.response.data.detail);
  }
  return "Something went wrong";
};
