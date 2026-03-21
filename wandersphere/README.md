# 🏔️ WanderPeak – Travel Companion App

A full-stack travel web app with a **Python Flask backend**, **SQLite database**, 
**real GPS routing** (OpenStreetMap + OSRM), and beautiful real-photo backgrounds.

---

## 🚀 Quick Start

### Prerequisites
- **Python 3.8+** installed
- Internet connection (for geocoding + routing APIs & Unsplash photos)

### Run on Linux / macOS
```bash
chmod +x run.sh
./run.sh
```

### Run on Windows
Double-click `run.bat`  
*(or run it from Command Prompt)*

Then open your browser at: **http://localhost:5000**

---

## 📁 Project Structure

```
wanderpeak/
├── app.py                  ← Flask backend (all API routes)
├── requirements.txt        ← Python dependencies
├── wanderpeak.db           ← SQLite database (auto-created)
├── run.sh                  ← Linux/macOS launcher
├── run.bat                 ← Windows launcher
├── templates/
│   └── index.html          ← Main HTML page
└── static/
    ├── css/style.css       ← All styles
    ├── js/app.js           ← Frontend JavaScript
    └── uploads/            ← Uploaded memory files (auto-created)
```

---

## 🗺️ Features

### 1. Shortest Route Finder
- Geocodes your From/To text using **OpenStreetMap Nominatim**
- Calculates the real road route via **OSRM** (free, no API key needed)
- Returns turn-by-turn directions with distances

### 2. Travel History
- Add past trips with destination, date, and notes
- Stored in SQLite — persists across restarts
- Delete entries anytime

### 3. Trip Planner
- Plan upcoming trips with name, destination, dates, travel mode, budget
- Full itinerary stored in the database

### 4. Memories
- Upload photos (JPG, PNG, GIF, WebP) and videos (MP4, MOV, WebM)
- Auto-assigned date; optional location tag
- Displayed as matchbox-sized thumbnails with lightbox view
- Files stored in `static/uploads/`

---

## 🔌 APIs Used (Free, No Key Required)
| API | Purpose |
|-----|---------|
| Nominatim (OpenStreetMap) | Geocoding place names to coordinates |
| OSRM (Project OSRM)       | Real road routing + turn directions |
| Unsplash (image URLs)     | Background photos (no API key for static URLs) |

---

## 🛠️ Manual Setup (if scripts don't work)

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python3 app.py
```

---

## 📝 Notes
- The Nominatim API has a 1 request/second rate limit — route finding may take 2–5 seconds
- Uploaded memories are stored locally in `static/uploads/`; back them up separately
- The database file `wanderpeak.db` contains all your trips and plans
