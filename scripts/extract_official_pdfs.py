import json
import os
import re
from pathlib import Path

import pymupdf

UPLOAD_DIR = Path(
    r"C:\Users\김민오\.gemini\antigravity\brain\1b54533c-7515-468d-b8e0-a1899e3024bf\.user_uploaded"
)
ROOT_DIR = Path(r"d:\서부교육지원청_전보관련")
TS_OUT = ROOT_DIR / "src" / "data" / "officialPdfFullText.ts"
JSONL_OUT = ROOT_DIR / "autorag_sidecar" / "data" / "official_corpus.jsonl"

PDF_SPECS = [
    {
        "doc_id": "doc_criteria",
        "filename": "media_1797211281474_79c9cc37.pdf",
        "title": "2027학년도 유·초등교원, 교육전문직원 인사관리기준",
        "short_title": "인사관리기준",
    },
    {
        "doc_id": "doc_detail",
        "filename": "media_1797211281475_2ec629c1.pdf",
        "title": "2027학년도 유·초등교원 인사관리세부기준",
        "short_title": "인사관리세부기준",
    },
    {
        "doc_id": "doc_forms",
        "filename": "media_1797211158693_e2a30880.pdf",
        "title": "2027학년도 유·초등교원 전보관련서류작성요령",
        "short_title": "전보서류작성요령",
    },
]


def clean_page_text(raw: str) -> str:
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = text.replace("\u200b", "").replace("\ufeff", "").replace("\u00a0", " ")
    lines = [re.sub(r"[ \t]+$", "", ln) for ln in text.split("\n")]
    out_lines: list[str] = []
    blank_run = 0
    for ln in lines:
        if not ln.strip():
            blank_run += 1
            if blank_run <= 1:
                out_lines.append("")
        else:
            blank_run = 0
            out_lines.append(ln)
    return "\n".join(out_lines).strip()


def detect_section_hint(text: str, short_title: str, page: int) -> str:
    if not text:
        return f"{short_title} {page}쪽"
    patterns = [
        r"(제\s*\d+\s*조(?:\s*의\s*\d+)?(?:\([^)]+\))?)",
        r"(<\s*별표\s*\d+[^>]*>)",
        r"(【?\s*서식\s*\d+(?:\s*-\s*\d+)?\s*】?[^\n]{0,24})",
        r"([ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]\.\s*[^\n]{2,36})",
    ]
    for pat in patterns:
        m = re.search(pat, text)
        if m:
            hint = re.sub(r"\s+", " ", m.group(1)).strip()
            return hint[:48]
    for ln in text.split("\n"):
        s = re.sub(r"\s+", " ", ln).strip()
        if len(s) >= 4 and not s.isdigit() and not re.fullmatch(r"[-–—\s\d]+", s):
            return s[:48]
    return f"{short_title} {page}쪽"


def main() -> None:
    docs_meta = []
    all_pages = []

    for spec in PDF_SPECS:
        pdf_path = UPLOAD_DIR / spec["filename"]
        if not pdf_path.exists():
            raise FileNotFoundError(f"Missing official PDF: {pdf_path}")

        doc = pymupdf.open(str(pdf_path))
        total_pages = len(doc)
        docs_meta.append(
            {
                "docId": spec["doc_id"],
                "title": spec["title"],
                "shortTitle": spec["short_title"],
                "totalPages": total_pages,
            }
        )

        doc_chars = 0
        for idx in range(total_pages):
            page_num = idx + 1
            raw_text = doc[idx].get_text("text") or ""
            cleaned = clean_page_text(raw_text)
            if not cleaned:
                cleaned = f"[{spec['short_title']} {page_num}쪽 — 표지 또는 서식 구분면]"
            doc_chars += len(cleaned)
            hint = detect_section_hint(cleaned, spec["short_title"], page_num)
            all_pages.append(
                {
                    "id": f"{spec['doc_id']}_p{page_num}",
                    "docId": spec["doc_id"],
                    "docTitle": spec["title"],
                    "shortTitle": spec["short_title"],
                    "page": page_num,
                    "totalPages": total_pages,
                    "sectionHint": hint,
                    "text": cleaned,
                }
            )
        doc.close()
        print(
            f"[OK] {spec['short_title']}: {total_pages} pages, {doc_chars} chars"
        )

    TS_OUT.parent.mkdir(parents=True, exist_ok=True)
    ts_lines = [
        "// Auto-generated verbatim text corpus from 2027 official Busan PEN PDFs.",
        "// Do not hand-edit; regenerate with scripts/extract_official_pdfs.py.",
        "",
        "export interface OfficialPdfDocMeta {",
        "  docId: string;",
        "  title: string;",
        "  shortTitle: string;",
        "  totalPages: number;",
        "}",
        "",
        "export interface OfficialPdfPageRecord {",
        "  id: string;",
        "  docId: string;",
        "  docTitle: string;",
        "  shortTitle: string;",
        "  page: number;",
        "  totalPages: number;",
        "  sectionHint: string;",
        "  text: string;",
        "}",
        "",
        f"export const OFFICIAL_PDF_DOCS: OfficialPdfDocMeta[] = {json.dumps(docs_meta, ensure_ascii=False, indent=2)};",
        "",
        f"export const OFFICIAL_PDF_PAGES: OfficialPdfPageRecord[] = {json.dumps(all_pages, ensure_ascii=False, indent=2)};",
        "",
    ]
    TS_OUT.write_text("\n".join(ts_lines), encoding="utf-8")

    JSONL_OUT.parent.mkdir(parents=True, exist_ok=True)
    with JSONL_OUT.open("w", encoding="utf-8") as f:
        for rec in all_pages:
            jsonl_item = {
                "doc_id": rec["docId"],
                "doc_title": rec["docTitle"],
                "short_title": rec["shortTitle"],
                "page": rec["page"],
                "total_pages": rec["totalPages"],
                "section_hint": rec["sectionHint"],
                "contents": rec["text"],
            }
            f.write(json.dumps(jsonl_item, ensure_ascii=False) + "\n")

    print(
        f"EXTRACTED_TOTAL docs={len(docs_meta)} pages={len(all_pages)} -> {TS_OUT} & {JSONL_OUT}"
    )


if __name__ == "__main__":
    main()
