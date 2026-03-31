"""
AI Engine for ExcelAI
Integrates with Google Gemini API for data analysis and insights.
"""

import json
from typing import Any, Optional
from google import genai


_client: Optional[genai.Client] = None


_is_mock = False


def configure(api_key: str) -> None:
    """Configure the Gemini client with an API key."""
    global _client, _is_mock
    if api_key.lower() == "mock":
        _is_mock = True
        return
    _is_mock = False
    _client = genai.Client(api_key=api_key)


def is_configured() -> bool:
    """Check if the Gemini client has been configured."""
    return _client is not None or _is_mock


def _call_gemini(prompt: str) -> str:
    """Send a prompt to Gemini and return text response."""
    if _is_mock:
        return _handle_mock_prompt(prompt)

    if not _client:
        raise RuntimeError("Gemini API key not configured. Please set your API key in Settings.")

    response = _client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt,
    )
    return response.text or ""


def _handle_mock_prompt(prompt: str) -> str:
    """Return static JSON depending on the function calling it."""
    if "data_quality_score" in prompt:
        return json.dumps({
            "insights": [
                {"title": "Consistent Sales Growth", "description": "Sales have grown by 15% over the last quarter.", "type": "trend", "severity": "info"},
                {"title": "High Customer Churn", "description": "Churn rate increased to 5% in Region West.", "type": "anomaly", "severity": "warning"}
            ],
            "data_quality_score": 92,
            "summary": "Overall data looks clean with consistent formatting. No major anomalies found."
        })
    elif "chart_type" in prompt:
        return json.dumps({
            "charts": [
                {"title": "Sales by Region", "type": "bar", "x_column": "Region", "y_column": "Sales", "description": "Bar chart showing sales distribution."},
                {"title": "Monthly Revenue", "type": "line", "x_column": "Date", "y_column": "Revenue", "description": "Line chart showing revenue over time."}
            ]
        })
    elif "kpis" in prompt and "column_highlights" in prompt:
        return json.dumps({
            "key_insight": "Revenue is up 12% compared to last period.",
            "kpis": [
                {"label": "Total Revenue", "value": 150000, "prefix": "$", "suffix": "", "status": "good", "trend": "up", "description": "Overall revenue generated."},
                {"label": "Total Orders", "value": 1205, "prefix": "", "suffix": "", "status": "good", "trend": "up", "description": "Total number of orders."}
            ],
            "column_highlights": [
                {"column": "Revenue", "importance": "high", "reason": "Primary metric driving analysis.", "status": "good"},
                {"column": "Cost", "importance": "medium", "reason": "Important for profit calculation.", "status": "warning"}
            ]
        })
    elif "executive_summary" in prompt:
        return json.dumps({
            "title": "Mock Business Performance Report",
            "executive_summary": "The business has shown stable growth with an increase in overall revenue and active users.",
            "sections": [
                {"heading": "Sales Performance", "content": "Sales targets were met across all major regions."},
                {"heading": "Customer Retention", "content": "Retention remains high, though there is room for improvement in the Western region."}
            ],
            "recommendations": ["Expand marketing in the Western region.", "Focus on upselling existing customers."],
            "conclusion": "With strong fundamentals, the next quarter looks promising."
        })
    else:
        return "This is a mock textual explanation of the data. It appears to contain columns related to business metrics."


def analyze_data(data_summary: dict[str, Any]) -> dict[str, Any]:
    """
    Analyze dataset and return structured insights.
    """
    prompt = f"""You are a senior data analyst. Analyze this dataset summary and provide exactly 5-8 key insights.

Dataset Summary:
{json.dumps(data_summary, indent=2, default=str)}

Return a valid JSON object with this exact structure (no markdown, no code fences, just raw JSON):
{{
    "insights": [
        {{
            "title": "Short insight title",
            "description": "Detailed 1-2 sentence explanation",
            "type": "trend|anomaly|pattern|recommendation",
            "severity": "info|warning|critical"
        }}
    ],
    "data_quality_score": 85,
    "summary": "2-3 sentence overall summary of the dataset"
}}
"""
    raw = _call_gemini(prompt)
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[-1]
        raw = raw.rsplit("```", 1)[0]
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {
            "insights": [{"title": "Analysis Complete", "description": raw[:500], "type": "pattern", "severity": "info"}],
            "data_quality_score": 0,
            "summary": raw[:300],
        }


def suggest_improvements(data_summary: dict[str, Any]) -> dict[str, Any]:
    """
    Suggest data quality improvements.
    """
    prompt = f"""You are a data quality expert. Review this dataset and suggest improvements.

Dataset Summary:
{json.dumps(data_summary, indent=2, default=str)}

Return a valid JSON object (no markdown, no code fences, just raw JSON):
{{
    "suggestions": [
        {{
            "issue": "Short issue description",
            "column": "affected_column_name or null",
            "fix": "How to fix it",
            "priority": "high|medium|low"
        }}
    ]
}}
"""
    raw = _call_gemini(prompt)
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[-1]
        raw = raw.rsplit("```", 1)[0]
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"suggestions": [{"issue": "Analysis complete", "column": None, "fix": raw[:300], "priority": "medium"}]}


def explain_data(data_summary: dict[str, Any]) -> dict[str, Any]:
    """
    Generate a plain-English explanation of the dataset.
    """
    prompt = f"""You are a friendly data analyst explaining a dataset to a non-technical person.

Dataset Summary:
{json.dumps(data_summary, indent=2, default=str)}

Return a valid JSON object (no markdown, no code fences, just raw JSON):
{{
    "explanation": "3-5 paragraph plain English explanation of what this dataset is about, what each column means, and what stories the data tells.",
    "key_facts": [
        "Fact 1 about the data",
        "Fact 2 about the data",
        "Fact 3 about the data"
    ],
    "data_type": "sales|financial|survey|inventory|other",
    "time_range": "description of time range if applicable, or null"
}}
"""
    raw = _call_gemini(prompt)
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[-1]
        raw = raw.rsplit("```", 1)[0]
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"explanation": raw[:500], "key_facts": [], "data_type": "other", "time_range": None}


def generate_report(data_summary: dict[str, Any]) -> dict[str, Any]:
    """
    Generate a comprehensive analyst report.
    """
    prompt = f"""You are a professional business analyst. Generate a comprehensive report for this dataset.

Dataset Summary:
{json.dumps(data_summary, indent=2, default=str)}

Return a valid JSON object (no markdown, no code fences, just raw JSON):
{{
    "title": "Report title",
    "executive_summary": "2-3 sentence executive summary",
    "sections": [
        {{
            "heading": "Section heading",
            "content": "Detailed section content (2-4 sentences)"
        }}
    ],
    "recommendations": [
        "Actionable recommendation 1",
        "Actionable recommendation 2"
    ],
    "conclusion": "Final concluding paragraph"
}}
"""
    raw = _call_gemini(prompt)
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[-1]
        raw = raw.rsplit("```", 1)[0]
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {
            "title": "Data Analysis Report",
            "executive_summary": raw[:300],
            "sections": [],
            "recommendations": [],
            "conclusion": "",
        }


def suggest_charts(data_summary: dict[str, Any]) -> dict[str, Any]:
    """
    Suggest the best chart types and column pairings for visualization.
    """
    prompt = f"""You are a data visualization expert. Given this dataset summary, suggest 2-4 charts that would best visualize the data.

Dataset Summary:
{json.dumps(data_summary, indent=2, default=str)}

Return a valid JSON object (no markdown, no code fences, just raw JSON):
{{
    "charts": [
        {{
            "type": "bar|line|pie|doughnut",
            "title": "Chart title",
            "description": "Why this chart is useful",
            "x_column": "column_name for x-axis (labels)",
            "y_column": "column_name for y-axis (values)",
            "aggregation": "sum|mean|count"
        }}
    ]
}}

IMPORTANT: Only use column names that exist in the dataset. The available columns are: {[c['name'] for c in data_summary.get('columns', [])]}
For pie/doughnut charts, x_column is the label column and y_column is the value column.
"""
    raw = _call_gemini(prompt)
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[-1]
        raw = raw.rsplit("```", 1)[0]
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"charts": []}


def auto_highlight(data_summary: dict[str, Any]) -> dict[str, Any]:
    """
    Identify key metrics, important columns, and generate KPI highlights.
    """
    prompt = f"""You are a senior business intelligence analyst. Analyze this dataset and extract the most important KPIs and column highlights.

Dataset Summary:
{json.dumps(data_summary, indent=2, default=str)}

Return a valid JSON object (no markdown, no code fences, just raw JSON):
{{
    "key_insight": "One sentence headline insight about the most important finding, e.g. 'Sales dropped 23% in March compared to February'",
    "kpis": [
        {{
            "label": "Short KPI name (e.g. Total Revenue, Avg Price)",
            "value": 12345.67,
            "prefix": "$" or "" or null,
            "suffix": "%" or "units" or "" or null,
            "trend": "up|down|neutral",
            "status": "good|warning|risk",
            "description": "Brief context for this KPI"
        }}
    ],
    "column_highlights": [
        {{
            "column": "column_name",
            "importance": "high|medium|low",
            "status": "good|warning|risk",
            "reason": "Why this column matters or needs attention"
        }}
    ]
}}

Rules:
- Provide exactly 4-6 KPIs derived from the numeric columns
- KPI values MUST be numbers (not strings)
- Highlight 3-5 most important columns
- Be specific with the key insight — reference actual values from the data
- status "good" = performing well, "warning" = needs attention, "risk" = problematic
"""
    raw = _call_gemini(prompt)
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[-1]
        raw = raw.rsplit("```", 1)[0]
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {
            "key_insight": "Analysis complete. Review the data for more details.",
            "kpis": [],
            "column_highlights": [],
        }
