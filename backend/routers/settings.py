import asyncio

import requests
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.providers import (
    CLOUD_HOST,
    Provider,
    get_api_key,
    get_client,
    save_api_key,
)
from backend.settings import AppSettings, get_settings, save_settings

router = APIRouter(prefix="/settings")


class OllamaModel(BaseModel):
    name: str
    family: str | None
    parameter_size: str | None
    # from `ollama show`, e.g. ["completion", "tools"] or ["embedding"].
    # Empty on Ollama servers too old to report it.
    capabilities: list[str]


class ApiKey(BaseModel):
    key: str


class ApiKeyHint(BaseModel):
    # last 4 characters of the saved key, so the dialog can show which one is set;
    # the key itself never leaves the backend
    hint: str | None


@router.get("/")
async def read_settings() -> AppSettings:
    return get_settings()


@router.put("/")
async def update_settings(settings: AppSettings) -> AppSettings:
    if settings.chat_provider == "ollama_cloud" and not get_api_key():
        raise HTTPException(status_code=400, detail="Add an Ollama API key first")

    # embeddings are always local, only the chat model can come from the cloud
    local = {m.name for m in await list_models("ollama")}
    if settings.embedding_model not in local:
        raise HTTPException(
            status_code=400, detail=f"Model not installed: {settings.embedding_model}"
        )
    if settings.chat_provider == "ollama":
        chat = local
    else:
        chat = {m.name for m in await list_models(settings.chat_provider)}
    if settings.chat_model not in chat:
        raise HTTPException(
            status_code=400, detail=f"Model not available: {settings.chat_model}"
        )

    save_settings(settings)
    print(f"Settings updated: {settings}")
    return settings


@router.get("/models")
async def models(provider: Provider = "ollama") -> list[OllamaModel]:
    return await list_models(provider)


@router.get("/ollama-api-key")
async def read_api_key() -> ApiKeyHint:
    key = get_api_key()
    return ApiKeyHint(hint=key[-4:] if key else None)


@router.put("/ollama-api-key")
async def update_api_key(body: ApiKey) -> ApiKeyHint:
    key = body.key.strip()
    if not key:
        raise HTTPException(status_code=400, detail="API key is empty")

    # /api/balance needs a valid key but costs nothing, so it doubles as a key check
    try:
        resp = await asyncio.to_thread(
            requests.get,
            f"{CLOUD_HOST}/api/balance",
            headers={"Authorization": f"Bearer {key}"},
            timeout=10,
        )
    except requests.RequestException:
        raise HTTPException(status_code=502, detail="Can't reach Ollama Cloud")
    if resp.status_code == 401:
        raise HTTPException(status_code=400, detail="Invalid API key")

    save_api_key(key)
    print("Ollama API key updated")
    return ApiKeyHint(hint=key[-4:])


async def list_models(provider: Provider = "ollama") -> list[OllamaModel]:
    client = get_client(provider)
    try:
        listed = [m for m in (await client.list()).models if m.model]
        # `list` doesn't say what a model can do, only `show` does, one call per model
        shown = await asyncio.gather(*(client.show(m.model) for m in listed))
    except ConnectionError:
        if provider == "ollama":
            raise HTTPException(status_code=503, detail="Ollama is not reachable")
        raise HTTPException(status_code=502, detail="Can't reach Ollama Cloud")

    return [
        OllamaModel(
            name=m.model,  # type: ignore[arg-type]  # filtered above
            family=m.details.family if m.details else None,
            parameter_size=m.details.parameter_size if m.details else None,
            capabilities=s.capabilities or [],
        )
        for m, s in zip(listed, shown)
    ]
