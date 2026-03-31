"""
Formula Engine for ExcelAI
Parses user-defined formulas and creates new computed columns.
"""

import re
import pandas as pd
from typing import Any


def parse_and_apply_formula(df: pd.DataFrame, formula_str: str) -> tuple[pd.DataFrame, dict[str, Any]]:
    """
    Parse a formula string like "Total = price * quantity" and apply it.

    Supported operations: +, -, *, /, %
    Supports constants and column references.

    Returns (updated_df, result_info).
    """
    df = df.copy()

    # Parse "new_col = expression"
    match = re.match(r"^\s*(\w[\w\s]*?)\s*=\s*(.+)$", formula_str.strip())
    if not match:
        raise ValueError(
            "Invalid formula format. Use: NewColumn = column1 * column2\n"
            "Examples:\n"
            "  Total = price * quantity\n"
            "  Profit = revenue - cost\n"
            "  Tax = total * 0.18"
        )

    new_col_name = match.group(1).strip().lower().replace(" ", "_")
    expression = match.group(2).strip()

    # Tokenize the expression
    tokens = re.split(r"(\s*[\+\-\*/%]\s*)", expression)
    tokens = [t.strip() for t in tokens if t.strip()]

    if not tokens:
        raise ValueError("Empty expression after parsing.")

    # Build a safe expression by mapping column references
    safe_expr_parts = []
    columns_used = []
    df_cols_lower = {c.lower(): c for c in df.columns}

    for token in tokens:
        if token in ("+", "-", "*", "/", "%"):
            safe_expr_parts.append(token)
        else:
            # Try as a number
            try:
                float(token)
                safe_expr_parts.append(token)
                continue
            except ValueError:
                pass

            # Try as a column name (case-insensitive)
            token_lower = token.lower().replace(" ", "_")
            if token_lower in df_cols_lower:
                actual_col = df_cols_lower[token_lower]
                columns_used.append(actual_col)
                safe_expr_parts.append(f'df["{actual_col}"]')
            else:
                # Try fuzzy match
                found = False
                for col_lower, col_actual in df_cols_lower.items():
                    if token_lower in col_lower or col_lower in token_lower:
                        columns_used.append(col_actual)
                        safe_expr_parts.append(f'df["{col_actual}"]')
                        found = True
                        break
                if not found:
                    available = ", ".join(df.columns.tolist())
                    raise ValueError(
                        f'Column "{token}" not found.\n'
                        f"Available columns: {available}"
                    )

    # Evaluate the expression safely
    safe_expr = " ".join(safe_expr_parts)
    try:
        result = eval(safe_expr)  # noqa: S307
    except Exception as e:
        raise ValueError(f"Error evaluating formula: {e}")

    # Assign result
    df[new_col_name] = result

    return df, {
        "new_column": new_col_name,
        "formula": formula_str.strip(),
        "columns_used": columns_used,
        "expression_evaluated": safe_expr,
        "sample_values": [
            round(v, 2) if isinstance(v, float) else v
            for v in df[new_col_name].head(5).tolist()
        ],
    }
