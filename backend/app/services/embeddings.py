import math

import httpx

from app.core.config import get_settings

TARGET_EMBEDDING_DIM = 768


class EmbeddingError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


def require_embedding_config() -> tuple[str, str]:
    settings = get_settings()
    base_url = settings.ollama_base_url.strip().rstrip("/")
    model = settings.ollama_embedding_model.strip()
    if not base_url or not model:
        raise EmbeddingError(
            "ollama_not_configured",
            "Chưa cấu hình OLLAMA_BASE_URL hoặc OLLAMA_EMBEDDING_MODEL trên backend.",
        )
    return base_url, model


def _format_inputs(model: str, texts: list[str], *, query: bool) -> list[str]:
    lowered = model.lower()
    if "nomic-embed" in lowered:
        prefix = "search_query: " if query else "search_document: "
        return [f"{prefix}{value}" for value in texts]
    if "qwen3-embedding" in lowered and query:
        return [
            f"Instruct: Retrieve relevant academic passages to answer the question.\nQuery: {value}"
            for value in texts
        ]
    return list(texts)


def embed_batch(
    client: httpx.Client,
    texts: list[str],
    title: str,
    *,
    query: bool = False,
) -> tuple[list[list[float]], int | None]:
    base_url, model = require_embedding_config()
    payload: dict[str, object] = {
        "model": model,
        "input": _format_inputs(model, texts, query=query),
        "options": {"num_ctx": 2048},
    }
    try:
        response = client.post(f"{base_url}/api/embed", json=payload)
    except httpx.RequestError as exc:
        raise EmbeddingError(
            "ollama_connection",
            "Không kết nối được Ollama. Vui lòng kiểm tra dịch vụ Ollama và thử lại.",
        ) from exc
    if response.status_code != 200:
        raise EmbeddingError(
            f"ollama_http_{response.status_code}",
            "Ollama từ chối yêu cầu embedding. Kiểm tra model đã được tải về và cấu hình Ollama.",
        )
    try:
        data = response.json()
        embeddings = data["embeddings"]
        if not isinstance(embeddings, list) or len(embeddings) != len(texts):
            raise ValueError("Unexpected embedding count")
        vectors = []
        for values in embeddings:
            if (
                not isinstance(values, list)
                or len(values) < TARGET_EMBEDDING_DIM
                or any(
                    type(value) not in (int, float) or not math.isfinite(value)
                    for value in values
                )
            ):
                raise ValueError("Invalid embedding values")
            # Matryoshka truncation (e.g. qwen3-embedding:0.6b 1024 -> 768) + L2 normalization
            sliced = values[:TARGET_EMBEDDING_DIM]
            norm = math.sqrt(sum(value * value for value in sliced))
            if not math.isfinite(norm) or norm == 0:
                raise ValueError("Invalid embedding norm")
            vectors.append([value / norm for value in sliced])
        tokens = data.get("prompt_eval_count")
        if tokens is not None and (type(tokens) is not int or tokens < 0):
            tokens = None
    except (ValueError, KeyError, TypeError, AttributeError, OverflowError) as exc:
        raise EmbeddingError(
            "ollama_invalid_response",
            "Ollama trả về embedding không hợp lệ.",
        ) from exc
    return vectors, tokens
