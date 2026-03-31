"""
ExcelAI – Smart Spreadsheet Automation System
FastAPI Backend Application
"""

import io
import json
import tempfile
from pathlib import Path
from typing import Any

import pandas as pd
from fastapi import FastAPI, File, UploadFile, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from data_cleaner import clean_dataframe, get_data_summary
from ai_engine import (
    configure as configure_ai,
    is_configured as ai_is_configured,
    analyze_data,
    suggest_improvements,
    explain_data,
    generate_report,
    suggest_charts,
    auto_highlight,
)
from formula_engine import parse_and_apply_formula

# ─── App Setup ────────────────────────────────────────────────────────────────

app = FastAPI(
    title="ExcelAI API",
    description="Smart Spreadsheet Automation System",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB

# ─── In-Memory State ─────────────────────────────────────────────────────────
# For simplicity, we keep the current session's data in memory.
# In production you'd use a proper session store.

_state: dict[str, Any] = {
    "original_df": None,
    "current_df": None,
    "filename": None,
    "cleaning_report": None,
}


def _df_to_json(df: pd.DataFrame) -> dict[str, Any]:
    """Convert a DataFrame to a JSON-serializable dict."""
    import numpy as np
    df_out = df.copy()
    
    # Pre-process datetimes
    for col in df_out.columns:
        if pd.api.types.is_datetime64_any_dtype(df_out[col]):
            df_out[col] = df_out[col].astype(str)
            
    # Replace all infinite and NaN values with an empty string
    df_out = df_out.replace([np.inf, -np.inf], np.nan)
    df_out = df_out.fillna("")
    
    return {
        "columns": df_out.columns.tolist(),
        "rows": df_out.values.tolist(),
        "shape": {"rows": int(df_out.shape[0]), "columns": int(df_out.shape[1])},
        "dtypes": {col: str(dtype) for col, dtype in df.dtypes.items()},
    }


# ─── Routes ───────────────────────────────────────────────────────────────────

@app.get("/api/health")
async def health():
    return {"status": "ok", "ai_configured": ai_is_configured()}


@app.post("/api/settings/apikey")
async def set_api_key(request: Request):
    """Set the Gemini API key."""
    body = await request.json()
    api_key = body.get("api_key", "").strip()
    if not api_key:
        raise HTTPException(status_code=400, detail="API key cannot be empty.")
    try:
        configure_ai(api_key)
        return {"status": "ok", "message": "Gemini API key configured successfully."}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to configure API key: {e}")


@app.get("/api/settings/status")
async def get_settings_status():
    """Check if API key is set."""
    return {"ai_configured": ai_is_configured()}


@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...)):
    """Upload a CSV or XLSX file and return a preview."""
    # Validate file type
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided.")

    ext = Path(file.filename).suffix.lower()
    if ext not in (".csv", ".xlsx"):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Please upload a .csv or .xlsx file.",
        )

    # Read file content and check size
    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File size ({len(content) / 1024 / 1024:.1f}MB) exceeds the 5MB limit.",
        )

    # Parse into DataFrame
    try:
        if ext == ".csv":
            df = pd.read_csv(io.BytesIO(content))
        else:
            df = pd.read_excel(io.BytesIO(content), engine="openpyxl")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {e}")

    if df.empty:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")

    # Store in state
    _state["original_df"] = df.copy()
    _state["current_df"] = df.copy()
    _state["filename"] = file.filename
    _state["cleaning_report"] = None

    return {
        "message": f"File '{file.filename}' uploaded successfully.",
        "data": _df_to_json(df),
    }


@app.post("/api/clean")
async def clean_data():
    """Run the auto-clean pipeline on the current data."""
    if _state["current_df"] is None:
        raise HTTPException(status_code=400, detail="No file uploaded yet.")

    cleaned_df, report = clean_dataframe(_state["current_df"])
    _state["current_df"] = cleaned_df
    _state["cleaning_report"] = report

    return {
        "message": "Data cleaned successfully.",
        "report": report,
        "data": _df_to_json(cleaned_df),
    }


@app.post("/api/analyze")
async def analyze():
    """Use Gemini to analyze the dataset and return insights."""
    if _state["current_df"] is None:
        raise HTTPException(status_code=400, detail="No file uploaded yet.")
    if not ai_is_configured():
        raise HTTPException(status_code=400, detail="Gemini API key not configured. Go to Settings to add your key.")

    try:
        summary = get_data_summary(_state["current_df"])
        result = analyze_data(summary)
        return {"message": "Analysis complete.", "analysis": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI analysis failed: {e}")


@app.post("/api/suggestions")
async def suggestions():
    """Get AI-powered improvement suggestions."""
    if _state["current_df"] is None:
        raise HTTPException(status_code=400, detail="No file uploaded yet.")
    if not ai_is_configured():
        raise HTTPException(status_code=400, detail="Gemini API key not configured. Go to Settings to add your key.")

    try:
        summary = get_data_summary(_state["current_df"])
        result = suggest_improvements(summary)
        return {"message": "Suggestions ready.", "suggestions": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI suggestions failed: {e}")


@app.post("/api/explain")
async def explain():
    """Get a plain-English explanation of the dataset."""
    if _state["current_df"] is None:
        raise HTTPException(status_code=400, detail="No file uploaded yet.")
    if not ai_is_configured():
        raise HTTPException(status_code=400, detail="Gemini API key not configured. Go to Settings to add your key.")

    try:
        summary = get_data_summary(_state["current_df"])
        result = explain_data(summary)
        return {"message": "Explanation ready.", "explanation": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI explanation failed: {e}")


@app.post("/api/report")
async def report():
    """Generate a full analyst report."""
    if _state["current_df"] is None:
        raise HTTPException(status_code=400, detail="No file uploaded yet.")
    if not ai_is_configured():
        raise HTTPException(status_code=400, detail="Gemini API key not configured. Go to Settings to add your key.")

    try:
        summary = get_data_summary(_state["current_df"])
        result = generate_report(summary)
        return {"message": "Report generated.", "report": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Report generation failed: {e}")


@app.post("/api/suggest-charts")
async def charts():
    """Get AI chart suggestions."""
    if _state["current_df"] is None:
        raise HTTPException(status_code=400, detail="No file uploaded yet.")
    if not ai_is_configured():
        raise HTTPException(status_code=400, detail="Gemini API key not configured. Go to Settings to add your key.")

    try:
        summary = get_data_summary(_state["current_df"])
        result = suggest_charts(summary)
        return {"message": "Chart suggestions ready.", "charts": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chart suggestion failed: {e}")


@app.post("/api/highlight")
async def highlight():
    """Get auto-highlight KPIs and column importance."""
    if _state["current_df"] is None:
        raise HTTPException(status_code=400, detail="No file uploaded yet.")
    if not ai_is_configured():
        raise HTTPException(status_code=400, detail="Gemini API key not configured. Go to Settings to add your key.")

    try:
        summary = get_data_summary(_state["current_df"])
        result = auto_highlight(summary)
        return {"message": "Highlights ready.", "highlights": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Auto-highlight failed: {e}")


@app.post("/api/chart-data")
async def chart_data(request: Request):
    """Compute aggregated chart data for a given chart config."""
    if _state["current_df"] is None:
        raise HTTPException(status_code=400, detail="No file uploaded yet.")

    body = await request.json()
    x_col = body.get("x_column")
    y_col = body.get("y_column")
    agg = body.get("aggregation", "sum")

    df = _state["current_df"]

    if x_col not in df.columns or y_col not in df.columns:
        raise HTTPException(status_code=400, detail=f"Column not found. Available: {df.columns.tolist()}")

    try:
        if agg == "count":
            grouped = df.groupby(x_col).size().reset_index(name="count")
            labels = grouped[x_col].astype(str).tolist()
            values = grouped["count"].tolist()
        else:
            y_series = pd.to_numeric(df[y_col], errors="coerce")
            temp_df = pd.DataFrame({x_col: df[x_col], y_col: y_series})
            if agg == "mean":
                grouped = temp_df.groupby(x_col)[y_col].mean()
            else:
                grouped = temp_df.groupby(x_col)[y_col].sum()
            labels = [str(l) for l in grouped.index.tolist()]
            values = [round(v, 2) if pd.notna(v) else 0 for v in grouped.values.tolist()]
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error computing chart data: {e}")

    return {"labels": labels, "values": values}


@app.post("/api/formula")
async def apply_formula(request: Request):
    """Apply a user-defined formula to create a new column."""
    if _state["current_df"] is None:
        raise HTTPException(status_code=400, detail="No file uploaded yet.")

    body = await request.json()
    formula_str = body.get("formula", "").strip()
    if not formula_str:
        raise HTTPException(status_code=400, detail="Formula cannot be empty.")

    try:
        updated_df, result_info = parse_and_apply_formula(_state["current_df"], formula_str)
        _state["current_df"] = updated_df
        return {
            "message": f"Column '{result_info['new_column']}' created successfully.",
            "result": result_info,
            "data": _df_to_json(updated_df),
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Formula error: {e}")


@app.post("/api/download")
async def download():
    """Download the current data as an XLSX file."""
    if _state["current_df"] is None:
        raise HTTPException(status_code=400, detail="No file uploaded yet.")

    try:
        tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".xlsx")
        df_out = _state["current_df"].copy()
        for col in df_out.columns:
            if pd.api.types.is_datetime64_any_dtype(df_out[col]):
                df_out[col] = df_out[col].dt.strftime("%Y-%m-%d")

        df_out.to_excel(tmp.name, index=False, engine="openpyxl")
        tmp.close()

        original_name = _state.get("filename", "data")
        download_name = Path(original_name).stem + "_processed.xlsx"

        return FileResponse(
            path=tmp.name,
            filename=download_name,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Download failed: {e}")


@app.post("/api/reset")
async def reset():
    """Reset to original uploaded data."""
    if _state["original_df"] is None:
        raise HTTPException(status_code=400, detail="No file uploaded yet.")

    _state["current_df"] = _state["original_df"].copy()
    _state["cleaning_report"] = None

    return {
        "message": "Data reset to original.",
        "data": _df_to_json(_state["current_df"]),
    }
