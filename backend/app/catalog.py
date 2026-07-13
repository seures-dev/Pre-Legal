import json
import os
from pathlib import Path

DATA_DIR = Path(os.environ.get("DATA_DIR", Path(__file__).resolve().parents[2]))


def load_catalog() -> dict:
    catalog_path = DATA_DIR / "catalog.json"
    with open(catalog_path, encoding="utf-8") as f:
        return json.load(f)


def find_template(catalog: dict, template_id: str) -> dict | None:
    return next(
        (t for t in catalog.get("templates", []) if t.get("id") == template_id),
        None,
    )
