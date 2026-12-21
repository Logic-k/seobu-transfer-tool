import argparse
import hashlib
import importlib.util
import json
import math
import re
import threading
from pathlib import Path
from typing import Any

import pymupdf
import uvicorn
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_CORPUS_JSONL = BASE_DIR / "data" / "official_corpus.jsonl"
DOCS_DIR = BASE_DIR / "docs"
TRIAL_DIR = BASE_DIR / "trial_dir"

SYNONYMS: dict[str, list[str]] = {
    "스쿨버스": ["통학차량", "어린이통학버스"],
    "통학버스": ["통학차량", "어린이통학버스"],
    "통학차량": ["통학차량", "가산점"],
    "육휴": ["육아휴직"],
    "부장": ["보직교사", "보직"],
    "클립": ["스테이플러", "철하지", "봉투"],
    "노란": ["노란색", "황색", "표지"],
    "다자녀": ["다자녀", "3자녀", "2자녀", "임신"],
    "영도": ["영도구", "4구역"],
    "사송": ["인편", "전자발송"],
    "과원": ["과원교사", "소요연한"],
    "청간": ["교육지원청간", "타지원청", "제13조"],
    "충원": ["충원세부계획", "서식 1-4", "서식 1-5"],
}

PARTICLE_RE = re.compile(
    r"(으로부터|에서의|에서|으로|까지|부터|에게|한테|에는|에도|과는|와는|이나|으며|며|은|는|이|가|을|를|의|에|로|과|와|도|만)$"
)


def strip_particle(token: str) -> str:
    if len(token) < 3:
        return token
    stripped = PARTICLE_RE.sub("", token)
    return stripped if len(stripped) >= 2 else token


def tokenize(text: str) -> list[str]:
    cleaned = re.sub(r"[^\w.\-]", " ", text.lower(), flags=re.UNICODE)
    out: list[str] = []
    for raw in cleaned.split():
        if len(raw) >= 2:
            out.append(strip_particle(raw))
    return out


def extract_terms(query: str) -> list[str]:
    q = query.strip().lower()
    if not q:
        return []
    cleaned = re.sub(r"[^\w.\-]", " ", q, flags=re.UNICODE)
    terms: list[str] = []
    seen: set[str] = set()
    for raw in cleaned.split():
        if len(raw) < 2:
            continue
        for cand in [raw, strip_particle(raw)]:
            if len(cand) >= 2 and cand not in seen:
                seen.add(cand)
                terms.append(cand)
        school_stem = re.sub(r"(초등학교|유치원|초)$", "", strip_particle(raw))
        if len(school_stem) >= 2 and school_stem not in seen:
            seen.add(school_stem)
            terms.append(school_stem)
        for key, syns in SYNONYMS.items():
            if key in raw:
                for s in syns:
                    sl = s.lower()
                    if sl not in seen:
                        seen.add(sl)
                        terms.append(sl)
    for m in re.findall(r"(제\s*\d+\s*조|별표\s*\d+|서식\s*\d+(?:-\d+)?)", q):
        compact = re.sub(r"\s+", "", m)
        if compact not in seen:
            seen.add(compact)
            terms.append(compact)
    return terms[:16]


def clean_text(raw: str) -> str:
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = text.replace("\u200b", "").replace("\ufeff", "").replace("\u00a0", " ")
    lines = [re.sub(r"[ \t]+$", "", ln) for ln in text.split("\n")]
    out: list[str] = []
    blank = 0
    for ln in lines:
        if not ln.strip():
            blank += 1
            if blank <= 1:
                out.append("")
        else:
            blank = 0
            out.append(ln)
    return "\n".join(out).strip()


def detect_hint(text: str, short_title: str, page: int) -> str:
    for pat in [
        r"(제\s*\d+\s*조(?:\s*의\s*\d+)?(?:\([^)]+\))?)",
        r"(<\s*별표\s*\d+[^>]*>)",
        r"(【?\s*서식\s*\d+(?:\s*-\s*\d+)?\s*】?[^\n]{0,24})",
    ]:
        m = re.search(pat, text)
        if m:
            return re.sub(r"\s+", " ", m.group(1)).strip()[:48]
    for ln in text.split("\n"):
        s = re.sub(r"\s+", " ", ln).strip()
        if len(s) >= 4:
            return s[:48]
    return f"{short_title} {page}쪽"


class CorpusStore:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self.pages: dict[tuple[str, int], dict[str, Any]] = {}
        self.doc_titles: set[str] = set()
        self.extra_doc_count: int = 0
        self.chunks: list[dict[str, Any]] = []
        self.df: dict[str, int] = {}
        self.avg_len: float = 40.0
        self.autorag_installed = importlib.util.find_spec("autorag") is not None
        self.runner: Any = None
        self.reload()

    def _try_load_autorag_runner(self) -> None:
        self.runner = None
        if not self.autorag_installed or not TRIAL_DIR.exists():
            return
        try:
            from autorag.deploy import Runner  # type: ignore

            self.runner = Runner.from_trial_folder(str(TRIAL_DIR))
        except Exception:
            self.runner = None

    def reload(self) -> None:
        with self._lock:
            pages: dict[tuple[str, int], dict[str, Any]] = {}
            doc_titles: set[str] = set()
            extra_docs = 0

            if DEFAULT_CORPUS_JSONL.exists():
                for line in DEFAULT_CORPUS_JSONL.read_text(encoding="utf-8").splitlines():
                    if not line.strip():
                        continue
                    item = json.loads(line)
                    doc_id = str(item["doc_id"])
                    page = int(item["page"])
                    pages[(doc_id, page)] = {
                        "doc_id": doc_id,
                        "doc_title": item["doc_title"],
                        "short_title": item["short_title"],
                        "page": page,
                        "total_pages": int(item["total_pages"]),
                        "section_hint": item.get("section_hint") or f"{item['short_title']} {page}쪽",
                        "contents": item["contents"],
                        "is_extra": False,
                    }
                    doc_titles.add(doc_id)

            DOCS_DIR.mkdir(parents=True, exist_ok=True)
            for fp in sorted(DOCS_DIR.rglob("*")):
                if not fp.is_file():
                    continue
                ext = fp.suffix.lower()
                if ext not in {".pdf", ".txt", ".md"}:
                    continue
                rel = fp.relative_to(DOCS_DIR).as_posix()
                digest = hashlib.sha1(rel.encode("utf-8")).hexdigest()[:10]
                doc_id = f"extra_{digest}"
                short_title = fp.stem[:26]
                doc_title = f"[추가문서] {fp.stem}"

                if ext == ".pdf":
                    try:
                        pdf = pymupdf.open(str(fp))
                        total = len(pdf)
                        for idx in range(total):
                            pnum = idx + 1
                            txt = clean_text(pdf[idx].get_text("text") or "")
                            if not txt:
                                txt = f"[{short_title} {pnum}쪽]"
                            pages[(doc_id, pnum)] = {
                                "doc_id": doc_id,
                                "doc_title": doc_title,
                                "short_title": short_title,
                                "page": pnum,
                                "total_pages": total,
                                "section_hint": detect_hint(txt, short_title, pnum),
                                "contents": txt,
                                "is_extra": True,
                            }
                        pdf.close()
                        doc_titles.add(doc_id)
                        extra_docs += 1
                    except Exception:
                        continue
                else:
                    try:
                        txt = clean_text(fp.read_text(encoding="utf-8", errors="replace"))
                        if not txt:
                            continue
                        pages[(doc_id, 1)] = {
                            "doc_id": doc_id,
                            "doc_title": doc_title,
                            "short_title": short_title,
                            "page": 1,
                            "total_pages": 1,
                            "section_hint": detect_hint(txt, short_title, 1),
                            "contents": txt,
                            "is_extra": True,
                        }
                        doc_titles.add(doc_id)
                        extra_docs += 1
                    except Exception:
                        continue

            chunks: list[dict[str, Any]] = []
            df: dict[str, int] = {}
            total_len = 0
            for page_rec in pages.values():
                paras = [p.strip() for p in re.split(r"\n{2,}", page_rec["contents"]) if p.strip()]
                if not paras:
                    paras = [page_rec["contents"]]
                merged: list[str] = []
                buf = ""
                for p in paras:
                    if not buf:
                        buf = p
                    elif len(buf) + len(p) + 1 <= 440:
                        buf = f"{buf}\n{p}"
                    else:
                        merged.append(buf)
                        buf = p
                if buf:
                    merged.append(buf)

                for c_text in merged:
                    toks = tokenize(c_text)
                    freq: dict[str, int] = {}
                    for tk in toks:
                        freq[tk] = freq.get(tk, 0) + 1
                    for ut in freq.keys():
                        df[ut] = df.get(ut, 0) + 1
                    length = max(1, len(toks))
                    total_len += length
                    chunks.append(
                        {
                            "page_rec": page_rec,
                            "text": c_text,
                            "lower_compact": re.sub(r"\s+", "", c_text.lower()),
                            "freq": freq,
                            "length": length,
                        }
                    )

            self.pages = pages
            self.doc_titles = doc_titles
            self.extra_doc_count = extra_docs
            self.chunks = chunks
            self.df = df
            self.avg_len = (total_len / len(chunks)) if chunks else 40.0
            self._try_load_autorag_runner()

    @property
    def engine_name(self) -> str:
        if self.runner is not None:
            return "autorag-runner"
        return "pymupdf-bm25-compat"

    def search(self, query: str, top_k: int = 6) -> list[dict[str, Any]]:
        with self._lock:
            terms = extract_terms(query)
            if not terms or not self.chunks:
                return []

            n_docs = len(self.chunks)
            k1 = 1.4
            b = 0.3
            compact_q = re.sub(r"\s+", "", query.strip().lower())
            best_by_page: dict[tuple[str, int], dict[str, Any]] = {}

            for ch in self.chunks:
                bm25 = 0.0
                unique_idf_bonus = 0.0
                matched: set[str] = set()
                lower_txt = ch["text"].lower()
                freq = ch["freq"]
                ch_len = ch["length"]

                for term in terms:
                    stripped = strip_particle(term)
                    df_val = self.df.get(stripped, self.df.get(term, 0))
                    idf = (
                        math.log(1.0 + (n_docs - df_val + 0.5) / (df_val + 0.5))
                        if df_val > 0
                        else 1.5
                    )
                    tf = freq.get(stripped, freq.get(term, 0))
                    if tf == 0 and (term in lower_txt or term in ch["lower_compact"]):
                        tf = 1
                    if tf > 0:
                        matched.add(term)
                        denom = tf + k1 * (1.0 - b + b * (ch_len / self.avg_len))
                        bm25 += idf * ((tf * (k1 + 1.0)) / denom)
                        unique_idf_bonus += idf * 0.75

                if bm25 <= 0:
                    continue
                bm25 += unique_idf_bonus

                if len(compact_q) >= 3 and compact_q in ch["lower_compact"]:
                    bm25 += 4.5
                page_rec = ch["page_rec"]
                if page_rec.get("is_extra"):
                    bm25 *= 1.08

                key = (page_rec["doc_id"], page_rec["page"])
                prev = best_by_page.get(key)
                if prev is None or bm25 > prev["raw_score"]:
                    merged_terms = set(prev["matched_terms"]) if prev else set()
                    merged_terms.update(matched)
                    excerpt = ch["text"][:420] + ("…" if len(ch["text"]) > 420 else "")
                    best_by_page[key] = {
                        "page_rec": page_rec,
                        "excerpt": excerpt,
                        "raw_score": bm25,
                        "matched_terms": merged_terms,
                    }
                else:
                    prev["matched_terms"].update(matched)

            ranked = sorted(best_by_page.values(), key=lambda x: x["raw_score"], reverse=True)
            if not ranked:
                return []

            max_raw = max(4.0, ranked[0]["raw_score"])
            results: list[dict[str, Any]] = []
            for item in ranked[:top_k]:
                rec = item["page_rec"]
                cov = min(1.0, len(item["matched_terms"]) / max(1, min(4, len(terms))))
                norm = min(0.99, round(0.55 * (item["raw_score"] / max_raw) + 0.45 * cov, 2))
                results.append(
                    {
                        "id": f"autorag_{rec['doc_id']}_p{rec['page']}",
                        "doc_id": rec["doc_id"],
                        "doc_title": rec["doc_title"],
                        "short_title": rec["short_title"],
                        "page": rec["page"],
                        "total_pages": rec["total_pages"],
                        "section_hint": rec["section_hint"],
                        "excerpt": item["excerpt"],
                        "full_page_text": rec["contents"],
                        "score": norm,
                        "matched_terms": sorted(item["matched_terms"]),
                    }
                )
            return results

    def get_page(self, doc_id: str, page: int) -> dict[str, Any] | None:
        with self._lock:
            return self.pages.get((doc_id, page))


store = CorpusStore()
app = FastAPI(title="Seobu Transfer AutoRAG Sidecar", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SearchReq(BaseModel):
    query: str
    top_k: int = 6


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "ok": True,
        "engine": store.engine_name,
        "autorag_installed": store.autorag_installed,
        "doc_count": len(store.doc_titles),
        "page_count": len(store.pages),
        "extra_doc_count": store.extra_doc_count,
    }


@app.post("/search")
def search(req: SearchReq) -> dict[str, Any]:
    hits = store.search(req.query, max(1, min(20, req.top_k)))
    return {
        "engine": store.engine_name,
        "hits": hits,
    }


@app.get("/page")
def get_page(doc_id: str = Query(...), page: int = Query(..., ge=1)) -> dict[str, Any]:
    rec = store.get_page(doc_id, page)
    if rec is None:
        raise HTTPException(status_code=404, detail="해당 문서 페이지를 찾을 수 없습니다.")
    return rec


@app.post("/reindex")
def reindex() -> dict[str, Any]:
    store.reload()
    return health()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seobu Transfer AutoRAG Sidecar Server")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (use 0.0.0.0 with --lan)")
    parser.add_argument("--port", type=int, default=8765, help="Port number (default: 8765)")
    parser.add_argument("--lan", action="store_true", help="Bind 0.0.0.0 for HomeDroid/LAN access")
    args = parser.parse_args()
    bind_host = "0.0.0.0" if args.lan else args.host
    uvicorn.run(app, host=bind_host, port=args.port, log_level="warning")
