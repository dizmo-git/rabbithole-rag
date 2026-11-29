import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Spinner } from "./ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "./ui/input-group";
import { ModelSelect } from "./ModelSelect";
import { LuEye, LuEyeOff, LuSettings } from "react-icons/lu";
import { useState } from "react";
import type { AppSettings, OllamaModel, Provider } from "@/types";
import { supports } from "@/lib/models";
import {
  getApiKeyHint,
  getModels,
  getSettings,
  modelErrorMessage,
  saveApiKey,
  updateSettings,
} from "@/api/settings";

export function SettingsDialog() {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  // null = not loaded yet
  const [models, setModels] = useState<Record<Provider, OllamaModel[] | null>>({
    ollama: null,
    ollama_cloud: null,
  });
  // The chat model picked per provider, so switching back and forth keeps each
  // pick. settings.chat_model is only the starting value.
  const [picks, setPicks] = useState<Record<Provider, string>>({
    ollama: "",
    ollama_cloud: "",
  });
  const [keyHint, setKeyHint] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const provider = settings?.chat_provider ?? "ollama";
  const providerModels = models[provider];
  // never leave the field empty: no pick yet means the first chat model
  const chatModel =
    picks[provider] ||
    providerModels?.find((m) => supports(m, "completion"))?.name ||
    "";
  const needsKey = provider === "ollama_cloud" && !keyHint && !apiKey.trim();

  // the cloud list barely changes, so it's fetched once and kept
  const loadCloudModels = () => {
    if (models.ollama_cloud) return;
    getModels("ollama_cloud")
      .then((m) => setModels((prev) => ({ ...prev, ollama_cloud: m })))
      .catch((err) => setError(modelErrorMessage(err)));
  };

  // local models are refetched on every open: they may have been pulled/removed
  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setError(null);
    setApiKey("");
    setShowKey(false);
    Promise.all([getSettings(), getModels(), getApiKeyHint()])
      .then(([s, local, hint]) => {
        setSettings(s);
        setPicks({ ollama: "", ollama_cloud: "", [s.chat_provider]: s.chat_model });
        setModels((prev) => ({ ...prev, ollama: local }));
        setKeyHint(hint);
        if (s.chat_provider === "ollama_cloud") loadCloudModels();
      })
      .catch((err) => setError(modelErrorMessage(err)));
  };

  const handleProviderChange = (value: string) => {
    // radix lets you click the active item off, keep one selected
    if (!settings || !value) return;
    setSettings({ ...settings, chat_provider: value as Provider });
    if (value === "ollama_cloud") loadCloudModels();
  };

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    setError(null);
    try {
      // the key goes first: the backend won't save Cloud settings without one
      if (provider === "ollama_cloud" && apiKey.trim()) {
        setKeyHint(await saveApiKey(apiKey.trim()));
        setApiKey("");
      }
      await updateSettings({ ...settings, chat_model: chatModel });
      setOpen(false);
    } catch (err) {
      setError(modelErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="ghost" aria-label="Settings">
          <LuSettings />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Ollama models used by the app</DialogDescription>
        </DialogHeader>

        {settings && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="chat-model">Chat model</Label>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  spacing={0}
                  value={provider}
                  onValueChange={handleProviderChange}
                  aria-label="Chat provider"
                >
                  <ToggleGroupItem value="ollama">Local</ToggleGroupItem>
                  <ToggleGroupItem value="ollama_cloud">Ollama Cloud</ToggleGroupItem>
                </ToggleGroup>
              </div>
              <ModelSelect
                id="chat-model"
                models={providerModels ?? []}
                capability="completion"
                // "" while loading, so the placeholder shows instead of a blank field
                value={providerModels ? chatModel : ""}
                onChange={(m) => setPicks({ ...picks, [provider]: m })}
                disabled={!providerModels}
                placeholder={providerModels ? undefined : "Loading models…"}
              />
            </div>

            {provider === "ollama_cloud" && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="ollama-api-key">API key</Label>
                <InputGroup>
                  <InputGroupInput
                    id="ollama-api-key"
                    type={showKey ? "text" : "password"}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    // a saved key shows as its last 4 characters, typing replaces it
                    placeholder={keyHint ? `••••••••${keyHint}` : "Paste your API key"}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      aria-label={showKey ? "Hide key" : "Show key"}
                      onClick={() => setShowKey(!showKey)}
                      disabled={!apiKey}
                    >
                      {showKey ? <LuEyeOff /> : <LuEye />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="embedding-model">
                Default embedding model for new notebooks
              </Label>
              <ModelSelect
                id="embedding-model"
                models={models.ollama ?? []}
                capability="embedding"
                value={settings.embedding_model}
                onChange={(embedding_model) =>
                  setSettings({ ...settings, embedding_model })
                }
              />
              <p className="text-sm text-muted-foreground">
                Existing notebooks keep the model they were created with.
              </p>
            </div>
          </div>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            onClick={handleSave}
            disabled={!settings || !chatModel || needsKey || saving}
          >
            {saving && <Spinner />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
