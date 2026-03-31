"""
Data Cleaning Engine for ExcelAI
Performs automatic data preprocessing using Pandas.
"""

import pandas as pd
import numpy as np
from typing import Any


def clean_dataframe(df: pd.DataFrame) -> tuple[pd.DataFrame, list[dict[str, Any]]]:
    """
    Run the full cleaning pipeline on a DataFrame.
    Returns (cleaned_df, cleaning_report).
    """
    report: list[dict[str, Any]] = []
    df = df.copy()

    # 1. Normalize column names
    original_cols = df.columns.tolist()
    df.columns = [
        str(c).strip().lower().replace(" ", "_").replace("-", "_").replace(".", "_")
        for c in df.columns
    ]
    renamed = {o: n for o, n in zip(original_cols, df.columns) if o != n}
    if renamed:
        report.append({
            "action": "Normalized Column Names",
            "icon": "✏️",
            "details": f"Renamed {len(renamed)} column(s): {', '.join(f'{k} → {v}' for k, v in list(renamed.items())[:5])}",
            "count": len(renamed),
        })

    # 2. Trim whitespace from string columns
    str_cols = df.select_dtypes(include=["object"]).columns
    trimmed_count = 0
    for col in str_cols:
        original = df[col].copy()
        df[col] = df[col].apply(lambda x: x.strip() if isinstance(x, str) else x)
        trimmed_count += (original != df[col]).sum()
    if trimmed_count > 0:
        report.append({
            "action": "Trimmed Whitespace",
            "icon": "✂️",
            "details": f"Removed leading/trailing spaces in {trimmed_count} cell(s)",
            "count": int(trimmed_count),
        })

    # 3. Remove duplicate rows
    dup_count = df.duplicated().sum()
    if dup_count > 0:
        df = df.drop_duplicates().reset_index(drop=True)
        report.append({
            "action": "Removed Duplicates",
            "icon": "🗑️",
            "details": f"Removed {dup_count} exact duplicate row(s)",
            "count": int(dup_count),
        })

    # 4. Auto-detect and convert date columns
    date_converted = []
    for col in df.select_dtypes(include=["object"]).columns:
        sample = df[col].dropna().head(20)
        if len(sample) == 0:
            continue
        try:
            parsed = pd.to_datetime(sample, dayfirst=False, format="mixed")
            success_rate = parsed.notna().sum() / len(sample)
            if success_rate >= 0.7:
                df[col] = pd.to_datetime(df[col], format="mixed", errors="coerce")
                date_converted.append(col)
        except (ValueError, TypeError):
            pass
    if date_converted:
        report.append({
            "action": "Converted Date Columns",
            "icon": "📅",
            "details": f"Detected and converted {len(date_converted)} column(s) to dates: {', '.join(date_converted)}",
            "count": len(date_converted),
        })

    # 5. Auto-detect and convert numeric columns
    num_converted = []
    for col in df.select_dtypes(include=["object"]).columns:
        sample = df[col].dropna().head(20)
        if len(sample) == 0:
            continue
        try:
            cleaned_sample = sample.astype(str).str.replace(",", "").str.replace("$", "").str.replace("€", "").str.replace("£", "")
            parsed = pd.to_numeric(cleaned_sample, errors="coerce")
            success_rate = parsed.notna().sum() / len(sample)
            if success_rate >= 0.7:
                df[col] = pd.to_numeric(
                    df[col].astype(str).str.replace(",", "").str.replace("$", "").str.replace("€", "").str.replace("£", ""),
                    errors="coerce",
                )
                num_converted.append(col)
        except (ValueError, TypeError):
            pass
    if num_converted:
        report.append({
            "action": "Converted Numeric Columns",
            "icon": "🔢",
            "details": f"Converted {len(num_converted)} column(s) to numbers: {', '.join(num_converted)}",
            "count": len(num_converted),
        })

    # 6. Handle missing values
    missing_before = df.isnull().sum().sum()
    if missing_before > 0:
        for col in df.columns:
            null_count = df[col].isnull().sum()
            if null_count == 0:
                continue

            if pd.api.types.is_numeric_dtype(df[col]):
                median_val = df[col].median()
                df[col] = df[col].fillna(median_val)
            elif pd.api.types.is_datetime64_any_dtype(df[col]):
                df[col] = df[col].ffill().bfill()
            else:
                mode_vals = df[col].mode()
                if len(mode_vals) > 0:
                    df[col] = df[col].fillna(mode_vals[0])
                else:
                    df[col] = df[col].fillna("Unknown")

        missing_after = df.isnull().sum().sum()
        report.append({
            "action": "Handled Missing Values",
            "icon": "🩹",
            "details": f"Filled {int(missing_before - missing_after)} missing value(s) using median/mode/forward-fill strategies",
            "count": int(missing_before - missing_after),
        })

    # 7. Summary
    if not report:
        report.append({
            "action": "No Issues Found",
            "icon": "✅",
            "details": "Your data looks clean! No changes were needed.",
            "count": 0,
        })

    return df, report


def _safe_num(val) -> float | int:
    """Convert numpy numeric types to native Python for JSON safety."""
    if isinstance(val, (np.integer,)):
        return int(val)
    if isinstance(val, (np.floating,)):
        v = float(val)
        if np.isnan(v) or np.isinf(v):
            return 0
        return v
    if isinstance(val, float):
        if np.isnan(val) or np.isinf(val):
            return 0
        return val
    return val


def get_data_summary(df: pd.DataFrame) -> dict[str, Any]:
    """
    Generate a summary of the DataFrame for AI analysis.
    All values are converted to JSON-safe native Python types.
    """
    summary = {
        "shape": {"rows": int(df.shape[0]), "columns": int(df.shape[1])},
        "columns": [],
        "missing_values": {},
        "sample_rows": [],
    }

    for col in df.columns:
        col_info: dict[str, Any] = {
            "name": col,
            "dtype": str(df[col].dtype),
            "null_count": int(df[col].isnull().sum()),
            "unique_count": int(df[col].nunique()),
        }
        if pd.api.types.is_numeric_dtype(df[col]):
            desc = df[col].describe()
            col_info["stats"] = {
                "mean": round(float(_safe_num(desc.get("mean", 0))), 2),
                "std": round(float(_safe_num(desc.get("std", 0))), 2),
                "min": round(float(_safe_num(desc.get("min", 0))), 2),
                "max": round(float(_safe_num(desc.get("max", 0))), 2),
            }
        elif pd.api.types.is_datetime64_any_dtype(df[col]):
            col_info["range"] = {
                "min": str(df[col].min()),
                "max": str(df[col].max()),
            }
        else:
            top_values = df[col].value_counts().head(5).to_dict()
            col_info["top_values"] = {str(k): int(v) for k, v in top_values.items()}

        summary["columns"].append(col_info)

    missing = df.isnull().sum()
    summary["missing_values"] = {col: int(v) for col, v in missing.items() if v > 0}

    sample = df.head(5).copy()
    for col in sample.columns:
        if pd.api.types.is_datetime64_any_dtype(sample[col]):
            sample[col] = sample[col].astype(str)
    summary["sample_rows"] = sample.fillna("").to_dict(orient="records")

    return summary
