import json
import os
from pathlib import Path

from fastapi import APIRouter, HTTPException

DATA_DIR = Path(os.environ.get("DATA_DIR", Path(__file__).resolve().parents[3]))

router = APIRouter(prefix="/api", tags=["templates"])


def _load_catalog() -> dict:
    catalog_path = DATA_DIR / "catalog.json"
    with open(catalog_path, encoding="utf-8") as f:
        return json.load(f)


@router.get("/catalog")
def get_catalog() -> dict:
    return _load_catalog()


@router.get("/templates/{template_id}")
def get_template(template_id: str) -> dict:
    catalog = _load_catalog()
    template = next(
        (t for t in catalog.get("templates", []) if t.get("id") == template_id),
        None,
    )
    if template is None:
        raise HTTPException(status_code=404, detail=f"Unknown template: {template_id}")

    template_path = DATA_DIR / template["file_path"]
    if not template_path.is_file():
        raise HTTPException(
            status_code=404,
            detail=f"Template file missing on disk: {template['file_path']}",
        )

    markdown = template_path.read_text(encoding="utf-8")
    return {"id": template_id, "markdown": markdown, "template": template}
