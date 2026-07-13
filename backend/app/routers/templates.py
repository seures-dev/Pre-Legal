from pathlib import Path

from fastapi import APIRouter, HTTPException

from app.catalog import DATA_DIR, find_template, load_catalog

router = APIRouter(prefix="/api", tags=["templates"])


@router.get("/catalog")
def get_catalog() -> dict:
    return load_catalog()


@router.get("/templates/{template_id}")
def get_template(template_id: str) -> dict:
    catalog = load_catalog()
    template = find_template(catalog, template_id)
    if template is None:
        raise HTTPException(status_code=404, detail=f"Unknown template: {template_id}")

    template_path: Path = DATA_DIR / template["file_path"]
    if not template_path.is_file():
        raise HTTPException(
            status_code=404,
            detail=f"Template file missing on disk: {template['file_path']}",
        )

    markdown = template_path.read_text(encoding="utf-8")
    return {"id": template_id, "markdown": markdown, "template": template}
