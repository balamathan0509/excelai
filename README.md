# ExcelAI – Smart Spreadsheet Automation System

A full-stack web application that lets you upload Excel/CSV files, automatically clean data, generate AI-powered insights via Google Gemini, create charts, and download processed files.

## ✨ Features

- **File Upload** – Drag & drop CSV/XLSX files (max 5MB)
- **Auto Clean** – Remove duplicates, handle missing values, fix data types
- **AI Insights** – Gemini-powered analysis with data quality scoring
- **Smart Charts** – Auto-generated visualizations using Chart.js
- **Formula Builder** – Create computed columns with simple expressions
- **Report Generation** – Full analyst-style reports via AI
- **Data Export** – Download processed data as XLSX

## 📋 Prerequisites

- **Python 3.10+** installed
- **Google Gemini API key** (get one at [aistudio.google.com](https://aistudio.google.com/apikey))

## 🚀 Quick Start

### 1. Install Backend Dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 2. Start the Backend Server

```bash
cd backend
uvicorn main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`
API docs at `http://localhost:8000/docs`

### 3. Open the Frontend

Open `frontend/index.html` directly in your browser, or use a local HTTP server:

```bash
cd frontend
python -m http.server 3000
```

Then visit `http://localhost:3000`

### 4. Configure Gemini API Key

1. Click the **Settings** button in the sidebar
2. Paste your Gemini API key
3. Click **Save API Key**

### 5. Try It Out!

1. Upload the included `backend/sample_data.csv`
2. Click **Auto Clean** to see the cleaning engine in action
3. Click **Explain Data** for an AI explanation
4. Navigate to **AI Insights** for detailed analysis
5. Check **Charts** for auto-generated visualizations
6. Try formulas like `total = quantity * unit_price`
7. Click **Download** to get the processed file

## 🗂️ Project Structure

```
excel-ai/
├── backend/
│   ├── main.py              # FastAPI application
│   ├── data_cleaner.py      # Pandas cleaning pipeline
│   ├── ai_engine.py         # Gemini API integration
│   ├── formula_engine.py    # Formula parser
│   ├── requirements.txt     # Python dependencies
│   └── sample_data.csv      # Sample test data
├── frontend/
│   ├── index.html           # Main page
│   ├── css/styles.css       # Dark theme stylesheet
│   └── js/
│       ├── api.js           # Backend API client
│       ├── app.js           # Main app controller
│       ├── upload.js        # File upload handler
│       ├── table.js         # Data table renderer
│       └── charts.js        # Chart.js integration
└── README.md
```

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML, CSS, JavaScript, Chart.js |
| Backend | Python, FastAPI, Pandas, OpenPyXL |
| AI | Google Gemini 2.5 Flash via `google-genai` SDK |
| Design | Custom dark theme, glassmorphism, Inter font |
