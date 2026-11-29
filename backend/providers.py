from pathlib import Path
from typing import Literal

from dotenv import dotenv_values, set_key
from ollama import AsyncClient

# Where the chat model runs. Embeddings are always local: Ollama Cloud has no
# embedding models.
Provider = Literal["ollama", "ollama_cloud"]

CLOUD_HOST = "https://ollama.com"
API_KEY_VAR = "OLLAMA_API_KEY"
# gitignored; resolved from this file, not the cwd
ENV_PATH = Path(__file__).resolve().parent / ".env"


def get_api_key() -> str | None:
    # Re-read on every call, so a key saved from the settings dialog works at once.
    # A backend restart would also wipe all data (doSeed in main.py).
    return dotenv_values(ENV_PATH).get(API_KEY_VAR) or None


def save_api_key(key: str) -> None:
    set_key(ENV_PATH, API_KEY_VAR, key)


def get_client(provider: Provider) -> AsyncClient:
    if provider == "ollama":
        return AsyncClient()
    # listing cloud models works without a key, only chat needs it
    key = get_api_key()
    headers = {"Authorization": f"Bearer {key}"} if key else None
    return AsyncClient(host=CLOUD_HOST, headers=headers)
