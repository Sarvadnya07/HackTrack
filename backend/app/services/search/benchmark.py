"""Pure-Python Search & RAG retrieval evaluation harness for HackTrack.

Provides a reproducible local benchmark corpus of Pune/Maharashtra developer
opportunities, baseline and field-weighted lexical/trigram rankers, standard
information-retrieval metrics (Precision@K, Recall@K, NDCG@K, MRR), latency
measurement, and a citation-correctness helper.

No external vector databases, embeddings APIs, or network calls are required.
"""

from __future__ import annotations

import math
import re
import time
from collections.abc import Callable, Sequence
from collections.abc import Set as AbstractSet
from dataclasses import dataclass

_TOKEN_RE = re.compile(r"[a-z0-9]+")


@dataclass(frozen=True)
class BenchmarkDocument:
    """A single HackTrack-style opportunity document in the benchmark corpus."""

    id: str
    title: str
    description: str
    category: str
    city: str
    tags: tuple[str, ...] = ()
    format: str = "in_person"


@dataclass(frozen=True)
class BenchmarkQuery:
    """A benchmark query paired with its ground-truth relevant document IDs."""

    query: str
    relevant_ids: frozenset[str]
    intent: str


@dataclass(frozen=True)
class QueryEvaluation:
    """Evaluation metrics for a single benchmark query."""

    query: str
    intent: str
    retrieved_ids: tuple[str, ...]
    precision_at_k: float
    recall_at_k: float
    ndcg_at_k: float
    reciprocal_rank: float
    latency_ms: float


@dataclass(frozen=True)
class EvaluationReport:
    """Aggregated evaluation metrics across a benchmark query suite."""

    k: int
    num_queries: int
    mean_precision_at_k: float
    mean_recall_at_k: float
    mean_ndcg_at_k: float
    mrr: float
    mean_latency_ms: float
    per_query: tuple[QueryEvaluation, ...] = ()
    precision_at_1: float = 0.0
    mean_relevant_count: float = 0.0
    theoretical_max_precision_at_k: float = 0.0


RankFn = Callable[[str, Sequence[BenchmarkDocument]], list[str]]

DEFAULT_BENCHMARK_CORPUS: tuple[BenchmarkDocument, ...] = (
    BenchmarkDocument(
        id="evt-pune-genai-hack",
        title="Pune GenAI Builders Hackathon 2026",
        description=(
            "A 36-hour hackathon in Baner focused on RAG pipelines, agentic "
            "workflows, LLM evaluation, and multimodal apps built with Python "
            "and TypeScript."
        ),
        category="hackathon",
        city="Pune",
        tags=("ai", "genai", "llm", "rag", "python", "agents"),
        format="in_person",
    ),
    BenchmarkDocument(
        id="evt-hinjewadi-k8s-ws",
        title="Kubernetes & Cloud Native Workshop",
        description=(
            "Hands-on DevOps workshop in Hinjewadi covering Docker, Kubernetes "
            "deployments, Helm charts, observability with Prometheus, and CI/CD."
        ),
        category="workshop",
        city="Pune",
        tags=("kubernetes", "docker", "devops", "cloud", "cicd"),
        format="in_person",
    ),
    BenchmarkDocument(
        id="evt-shivajinagar-react",
        title="React & Next.js Performance Meetup",
        description=(
            "Evening developer meetup in Shivajinagar exploring React Server "
            "Components, Core Web Vitals, caching strategies, and frontend "
            "accessibility."
        ),
        category="meetup",
        city="Pune",
        tags=("react", "nextjs", "frontend", "typescript", "web"),
        format="in_person",
    ),
    BenchmarkDocument(
        id="evt-coep-cyber-ctf",
        title="Deccan CyberSec CTF",
        description=(
            "Capture the Flag cybersecurity competition featuring web "
            "exploitation, reverse engineering, cryptography, and binary "
            "analysis challenges."
        ),
        category="ctf",
        city="Pune",
        tags=("cybersecurity", "ctf", "security", "cryptography", "infosec"),
        format="hybrid",
    ),
    BenchmarkDocument(
        id="evt-mumbai-fintech-hack",
        title="Mumbai FinTech & UPI Innovation Sprint",
        description=(
            "Weekend hackathon for payment APIs, fraud detection with machine "
            "learning, open banking, and compliant fintech infrastructure."
        ),
        category="hackathon",
        city="Mumbai",
        tags=("fintech", "upi", "payments", "ml", "apis"),
        format="in_person",
    ),
    BenchmarkDocument(
        id="evt-pune-postgres-talk",
        title="PostgreSQL Indexing & PostGIS Deep Dive",
        description=(
            "Technical session on query planning, GIN and GiST indexes, "
            "full-text search, pgvector, and geospatial queries for backend "
            "engineers."
        ),
        category="meetup",
        city="Pune",
        tags=("postgresql", "postgis", "database", "sql", "backend"),
        format="hybrid",
    ),
    BenchmarkDocument(
        id="evt-online-oss-sprint",
        title="Maharashtra Open Source Contribution Sprint",
        description=(
            "Remote-friendly weekend sprint mentoring first-time contributors "
            "across Python, FastAPI, React, and developer tooling repositories."
        ),
        category="sprint",
        city="Online",
        tags=("open-source", "python", "fastapi", "git", "mentorship"),
        format="online",
    ),
    BenchmarkDocument(
        id="evt-kharadi-flutter-jam",
        title="Flutter & Mobile AI App Jam",
        description=(
            "Build cross-platform Android and iOS applications in Kharadi "
            "using Flutter, Dart, on-device inference, and offline-first sync."
        ),
        category="hackathon",
        city="Pune",
        tags=("flutter", "mobile", "android", "dart", "ai"),
        format="in_person",
    ),
    BenchmarkDocument(
        id="evt-nashik-iot-lab",
        title="Smart AgriTech & Embedded IoT Buildathon",
        description=(
            "Hardware and firmware buildathon in Nashik combining ESP32 "
            "sensors, LoRaWAN telemetry, edge ML, and real-time dashboards."
        ),
        category="hackathon",
        city="Nashik",
        tags=("iot", "embedded", "hardware", "agritech", "edge-ml"),
        format="in_person",
    ),
    BenchmarkDocument(
        id="evt-nagpur-data-summit",
        title="Central India Data Engineering Summit",
        description=(
            "One-day conference in Nagpur covering Apache Spark, dbt, streaming "
            "ETL pipelines, lakehouse architectures, and data quality testing."
        ),
        category="conference",
        city="Nagpur",
        tags=("data-engineering", "spark", "etl", "dbt", "analytics"),
        format="in_person",
    ),
    BenchmarkDocument(
        id="evt-mumbai-web3-hack",
        title="Web3 & Zero-Knowledge Proofs Build Week",
        description=(
            "Online and Mumbai hybrid build week for Solidity smart contracts, "
            "zk-SNARK circuits, decentralized identity, and wallet UX."
        ),
        category="hackathon",
        city="Mumbai",
        tags=("web3", "blockchain", "zk", "solidity", "cryptography"),
        format="hybrid",
    ),
    BenchmarkDocument(
        id="evt-pune-startup-demo",
        title="Pune Indie Dev & SaaS Demo Day",
        description=(
            "Showcase evening in Koregaon Park where student teams and solo "
            "founders pitch MVPs, dev tools, and AI SaaS products to mentors "
            "and engineers."
        ),
        category="demo_day",
        city="Pune",
        tags=("startup", "saas", "demo", "ai", "networking"),
        format="in_person",
    ),
)

DEFAULT_BENCHMARK_QUERIES: tuple[BenchmarkQuery, ...] = (
    BenchmarkQuery(
        query="Pune GenAI hackathon",
        relevant_ids=frozenset({"evt-pune-genai-hack"}),
        intent="city_and_topic_hackathon",
    ),
    BenchmarkQuery(
        query="Kubernetes DevOps workshop Pune",
        relevant_ids=frozenset({"evt-hinjewadi-k8s-ws"}),
        intent="multi_term_workshop_lookup",
    ),
    BenchmarkQuery(
        query="React frontend meetup",
        relevant_ids=frozenset({"evt-shivajinagar-react"}),
        intent="category_and_framework",
    ),
    BenchmarkQuery(
        query="cybersecurity CTF competition",
        relevant_ids=frozenset({"evt-coep-cyber-ctf"}),
        intent="security_event_discovery",
    ),
    BenchmarkQuery(
        query="kubernets docker",
        relevant_ids=frozenset({"evt-hinjewadi-k8s-ws"}),
        intent="typo_tolerant_lookup",
    ),
    BenchmarkQuery(
        query="online open source fastapi",
        relevant_ids=frozenset({"evt-online-oss-sprint"}),
        intent="format_and_stack_filter",
    ),
    BenchmarkQuery(
        query="Postgres geospatial search backend",
        relevant_ids=frozenset({"evt-pune-postgres-talk"}),
        intent="technical_topic_paraphrase",
    ),
    BenchmarkQuery(
        query="fintech payments Mumbai",
        relevant_ids=frozenset({"evt-mumbai-fintech-hack"}),
        intent="city_and_domain",
    ),
    BenchmarkQuery(
        query="Flutter mobile AI",
        relevant_ids=frozenset({"evt-kharadi-flutter-jam"}),
        intent="platform_and_topic",
    ),
    BenchmarkQuery(
        query="AI hackathon Pune",
        relevant_ids=frozenset({"evt-pune-genai-hack", "evt-kharadi-flutter-jam"}),
        intent="multi_relevant_discovery",
    ),
)


def _tokenize(text: str) -> list[str]:
    return _TOKEN_RE.findall(text.lower())


def _trigrams(text: str) -> set[str]:
    normalized = " ".join(_tokenize(text))
    if not normalized:
        return set()
    if len(normalized) < 3:
        return {normalized}
    return {normalized[i : i + 3] for i in range(len(normalized) - 2)}


def _trigram_dice(query_trigrams: set[str], field_trigrams: set[str]) -> float:
    if not query_trigrams or not field_trigrams:
        return 0.0
    overlap = len(query_trigrams & field_trigrams)
    if overlap == 0:
        return 0.0
    return (2.0 * overlap) / (len(query_trigrams) + len(field_trigrams))


def _token_prefix_match_score(query_tokens: list[str], field_tokens: list[str]) -> float:
    if not query_tokens or not field_tokens:
        return 0.0
    field_set = set(field_tokens)
    score = 0.0
    for qtok in query_tokens:
        if qtok in field_set:
            score += 1.0
        elif len(qtok) >= 3 and any(
            ftok.startswith(qtok) or qtok.startswith(ftok)
            for ftok in field_set
            if len(ftok) >= 3
        ):
            score += 0.65
    return score / len(query_tokens)


def naive_substring_rank(
    query: str,
    docs: Sequence[BenchmarkDocument],
) -> list[str]:
    """Baseline ranker using exact case-insensitive full-query substring matching."""
    needle = query.strip().lower()
    if not needle:
        return []

    scored: list[tuple[int, str]] = []
    for doc in docs:
        title_text = doc.title.lower()
        body_text = " ".join(
            (
                doc.title,
                doc.description,
                doc.category,
                doc.city,
                " ".join(doc.tags),
                doc.format,
            )
        ).lower()
        if needle not in body_text:
            continue
        score = body_text.count(needle)
        if needle in title_text:
            score += 2
        scored.append((score, doc.id))

    scored.sort(key=lambda item: (-item[0], item[1]))
    return [doc_id for _, doc_id in scored]


def weighted_lexical_rank(
    query: str,
    docs: Sequence[BenchmarkDocument],
) -> list[str]:
    """Field-weighted token, prefix, and character trigram ranker (pure Python)."""
    q_tokens = _tokenize(query)
    if not q_tokens:
        return []
    q_trigrams = _trigrams(query)

    # Field weights reflect HackTrack discovery importance.
    field_weights: dict[str, float] = {
        "title": 4.0,
        "tags": 3.0,
        "category": 2.5,
        "city": 2.0,
        "format": 1.5,
        "description": 1.0,
    }

    scored: list[tuple[float, str]] = []
    for doc in docs:
        fields = {
            "title": doc.title,
            "tags": " ".join(doc.tags),
            "category": doc.category.replace("_", " "),
            "city": doc.city,
            "format": doc.format.replace("_", " "),
            "description": doc.description,
        }

        total_score = 0.0
        for name, weight in field_weights.items():
            value = fields[name]
            f_tokens = _tokenize(value)
            tok_score = _token_prefix_match_score(q_tokens, f_tokens)
            tri_score = _trigram_dice(q_trigrams, _trigrams(value))
            total_score += weight * (0.75 * tok_score + 0.25 * tri_score)

        if total_score > 0.0:
            scored.append((total_score, doc.id))

    scored.sort(key=lambda item: (-item[0], item[1]))
    return [doc_id for _, doc_id in scored]


def precision_at_k(
    retrieved_ids: Sequence[str],
    relevant_ids: AbstractSet[str],
    k: int,
) -> float:
    """Fraction of the top-k retrieved IDs that are relevant."""
    if k <= 0:
        raise ValueError("k must be a positive integer.")
    if not retrieved_ids:
        return 0.0
    top_k = retrieved_ids[:k]
    hits = sum(1 for doc_id in top_k if doc_id in relevant_ids)
    return hits / k


def recall_at_k(
    retrieved_ids: Sequence[str],
    relevant_ids: AbstractSet[str],
    k: int,
) -> float:
    """Fraction of relevant IDs retrieved in the top-k results."""
    if k <= 0:
        raise ValueError("k must be a positive integer.")
    if not relevant_ids:
        return 0.0
    top_k = retrieved_ids[:k]
    hits = len({doc_id for doc_id in top_k if doc_id in relevant_ids})
    return hits / len(relevant_ids)


def ndcg_at_k(
    retrieved_ids: Sequence[str],
    relevant_ids: AbstractSet[str],
    k: int,
) -> float:
    """Binary-relevance Normalized Discounted Cumulative Gain at rank k."""
    if k <= 0:
        raise ValueError("k must be a positive integer.")
    if not relevant_ids or not retrieved_ids:
        return 0.0

    dcg = 0.0
    seen: set[str] = set()
    for rank, doc_id in enumerate(retrieved_ids[:k], start=1):
        if doc_id in relevant_ids and doc_id not in seen:
            seen.add(doc_id)
            dcg += 1.0 / math.log2(rank + 1)

    ideal_hits = min(len(relevant_ids), k)
    idcg = sum(1.0 / math.log2(rank + 1) for rank in range(1, ideal_hits + 1))
    if idcg == 0.0:
        return 0.0
    return dcg / idcg


def reciprocal_rank(
    retrieved_ids: Sequence[str],
    relevant_ids: AbstractSet[str],
) -> float:
    """Reciprocal rank (1/rank) of the first relevant retrieved document."""
    if not relevant_ids:
        return 0.0
    for rank, doc_id in enumerate(retrieved_ids, start=1):
        if doc_id in relevant_ids:
            return 1.0 / rank
    return 0.0


def verify_citations(
    cited_ids: Sequence[str],
    retrieved_ids: Sequence[str] | AbstractSet[str],
) -> float:
    """Return citation correctness: fraction of cited IDs present in retrieved IDs.

    An empty citation list returns 1.0 (no unsupported citations emitted).
    """
    if not cited_ids:
        return 1.0
    allowed = set(retrieved_ids)
    valid = sum(1 for doc_id in cited_ids if doc_id in allowed)
    return valid / len(cited_ids)


def evaluate_retriever(
    rank_fn: RankFn,
    corpus: Sequence[BenchmarkDocument] = DEFAULT_BENCHMARK_CORPUS,
    queries: Sequence[BenchmarkQuery] = DEFAULT_BENCHMARK_QUERIES,
    k: int = 5,
) -> EvaluationReport:
    """Run a retriever across a benchmark suite and return aggregate metrics."""
    if k <= 0:
        raise ValueError("k must be a positive integer.")
    if not queries:
        return EvaluationReport(
            k=k,
            num_queries=0,
            mean_precision_at_k=0.0,
            mean_recall_at_k=0.0,
            mean_ndcg_at_k=0.0,
            mrr=0.0,
            mean_latency_ms=0.0,
            per_query=(),
            precision_at_1=0.0,
            mean_relevant_count=0.0,
            theoretical_max_precision_at_k=0.0,
        )

    per_query: list[QueryEvaluation] = []
    precision_at_1_values: list[float] = []
    relevant_counts: list[int] = []
    max_precision_values: list[float] = []
    for item in queries:
        start = time.perf_counter()
        retrieved = list(rank_fn(item.query, corpus))
        latency_ms = (time.perf_counter() - start) * 1000.0

        precision_at_1_values.append(precision_at_k(retrieved, item.relevant_ids, 1))
        rel_count = len(item.relevant_ids)
        relevant_counts.append(rel_count)
        max_precision_values.append(min(rel_count, k) / k)

        per_query.append(
            QueryEvaluation(
                query=item.query,
                intent=item.intent,
                retrieved_ids=tuple(retrieved[:k]),
                precision_at_k=precision_at_k(retrieved, item.relevant_ids, k),
                recall_at_k=recall_at_k(retrieved, item.relevant_ids, k),
                ndcg_at_k=ndcg_at_k(retrieved, item.relevant_ids, k),
                reciprocal_rank=reciprocal_rank(retrieved, item.relevant_ids),
                latency_ms=latency_ms,
            )
        )

    n = len(per_query)
    return EvaluationReport(
        k=k,
        num_queries=n,
        mean_precision_at_k=sum(q.precision_at_k for q in per_query) / n,
        mean_recall_at_k=sum(q.recall_at_k for q in per_query) / n,
        mean_ndcg_at_k=sum(q.ndcg_at_k for q in per_query) / n,
        mrr=sum(q.reciprocal_rank for q in per_query) / n,
        mean_latency_ms=sum(q.latency_ms for q in per_query) / n,
        per_query=tuple(per_query),
        precision_at_1=sum(precision_at_1_values) / n,
        mean_relevant_count=sum(relevant_counts) / n,
        theoretical_max_precision_at_k=sum(max_precision_values) / n,
    )
