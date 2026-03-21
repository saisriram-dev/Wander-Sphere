"""
WanderPeak – Flask Backend
Routes: /, /api/route, /api/trips, /api/plans, /api/memories
"""
from flask import Flask, request, jsonify, send_from_directory, render_template
import sqlite3, os, uuid, requests
from datetime import datetime
from werkzeug.utils import secure_filename

app = Flask(__name__)

UPLOAD_FOLDER  = os.path.join('static', 'uploads')
ALLOWED_EXT    = {'png','jpg','jpeg','gif','webp','mp4','mov','avi','webm'}
DB_PATH        = 'wanderpeak.db'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024

HEADERS = {'User-Agent': 'WanderPeak/1.0'}
NOMINATIM = 'https://nominatim.openstreetmap.org/search'
OSRM      = 'http://router.project-osrm.org/route/v1/driving'

LOCATION_POOL = [
    'Ooty, Tamil Nadu','Munnar, Kerala','Kodaikanal, Tamil Nadu',
    'Coorg, Karnataka','Hampi, Karnataka','Varkala, Kerala',
    'Pondicherry','Yercaud, Salem','Wayanad, Kerala',
    'Alleppey, Kerala','Spiti Valley, HP','Leh, Ladakh',
]

# ── DB ──────────────────────────────────────────
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS trips(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        destination TEXT NOT NULL, date TEXT NOT NULL,
        notes TEXT, created_at TEXT NOT NULL)''')
    c.execute('''CREATE TABLE IF NOT EXISTS plans(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL, destination TEXT NOT NULL,
        start_date TEXT NOT NULL, end_date TEXT, mode TEXT,
        budget TEXT, notes TEXT, created_at TEXT NOT NULL)''')
    c.execute('''CREATE TABLE IF NOT EXISTS memories(
        id TEXT PRIMARY KEY, filename TEXT NOT NULL,
        original_name TEXT, file_type TEXT NOT NULL,
        date TEXT NOT NULL, location TEXT, created_at TEXT NOT NULL)''')
    conn.commit(); conn.close()

init_db()

def allowed_file(fn):
    return '.' in fn and fn.rsplit('.',1)[1].lower() in ALLOWED_EXT

# ── Pages ────────────────────────────────────────
@app.route('/')
def index(): return render_template('index.html')

# ── Route Finder ─────────────────────────────────
def geocode(place):
    r = requests.get(NOMINATIM,
        params={'q':place,'format':'json','limit':1},
        headers=HEADERS, timeout=10).json()
    if not r: raise ValueError(f'Location not found: {place}')
    return float(r[0]['lat']), float(r[0]['lon']), r[0]['display_name']

def humanise(step):
    m   = step.get('maneuver',{})
    mt  = m.get('type','')
    mod = m.get('modifier','')
    nm  = step.get('name','').strip()
    ref = step.get('ref','').strip()
    rd  = (f'{nm} ({ref})' if nm and ref else nm or ref or 'unnamed road')
    table = {
        'depart':'Start heading {mod} on {rd}',
        'arrive':'Arrive at your destination 🎉',
        'turn':'Turn {mod} onto {rd}',
        'continue':'Continue {mod} on {rd}',
        'new name':'Road becomes {rd}',
        'merge':'Merge {mod} onto {rd}',
        'on ramp':'Take the ramp {mod} onto {rd}',
        'off ramp':'Take exit {mod} toward {rd}',
        'fork':'Keep {mod} at the fork onto {rd}',
        'end of road':'Turn {mod} at end of road onto {rd}',
        'roundabout':'Enter roundabout, take exit onto {rd}',
        'rotary':'Enter rotary, take exit onto {rd}',
    }
    tpl = table.get(mt, '{mt} onto {rd}')
    return tpl.format(mod=mod, rd=rd, mt=mt).strip(' .')

@app.route('/api/route', methods=['POST'])
def find_route():
    data = request.get_json(force=True)
    frm  = (data.get('from') or '').strip()
    to   = (data.get('to')   or '').strip()
    if not frm or not to:
        return jsonify({'error':'Both from and to are required'}), 400
    try:
        flat,flon,fnm = geocode(frm)
        tlat,tlon,tnm = geocode(to)
    except ValueError as e:
        return jsonify({'error':str(e)}), 404
    except requests.RequestException:
        return jsonify({'error':'Geocoding service unavailable'}), 503

    try:
        osrm = requests.get(
            f'{OSRM}/{flon},{flat};{tlon},{tlat}',
            params={'steps':'true','overview':'full','geometries':'geojson'},
            timeout=15).json()
    except requests.RequestException:
        return jsonify({'error':'Routing service unavailable'}), 503

    if osrm.get('code') != 'Ok':
        return jsonify({'error':f'Routing failed: {osrm.get("message","unknown")}'}), 500

    route = osrm['routes'][0]
    dist  = route['distance']
    dur   = route['duration']
    coords = route['geometry']['coordinates']  # [[lon,lat], ...]

    steps = []
    for leg in route['legs']:
        for step in leg['steps']:
            d = step.get('distance',0)
            if d < 20 and step.get('maneuver',{}).get('type') not in ('depart','arrive'):
                continue
            steps.append({
                'instruction': humanise(step),
                'distance': f'{d/1000:.2f} km' if d>=1000 else f'{int(d)} m',
                'duration': f'{int(step.get("duration",0)//60)} min',
            })

    h,m = int(dur//3600), int((dur%3600)//60)
    return jsonify({
        'from': fnm, 'to': tnm,
        'from_coords': [flat, flon],
        'to_coords':   [tlat, tlon],
        'geometry': [[c[1],c[0]] for c in coords],  # flip to [lat,lon]
        'steps': steps,
        'distance': f'{dist/1000:.1f} km',
        'duration': f'{h}h {m}m' if h else f'{m}m',
    })

# ── Trips ────────────────────────────────────────
@app.route('/api/trips', methods=['GET'])
def get_trips():
    conn = get_db()
    rows = conn.execute('SELECT * FROM trips ORDER BY created_at DESC').fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/trips', methods=['POST'])
def add_trip():
    d = request.get_json(force=True)
    dest  = (d.get('destination') or '').strip()
    date  = (d.get('date')        or '').strip()
    notes = (d.get('notes')       or '').strip()
    if not dest or not date:
        return jsonify({'error':'destination and date required'}), 400
    conn = get_db()
    cur  = conn.execute('INSERT INTO trips(destination,date,notes,created_at) VALUES(?,?,?,?)',
                        (dest,date,notes,datetime.utcnow().isoformat()))
    conn.commit()
    row = conn.execute('SELECT * FROM trips WHERE id=?',(cur.lastrowid,)).fetchone()
    conn.close()
    return jsonify(dict(row)), 201

@app.route('/api/trips/<int:tid>', methods=['DELETE'])
def del_trip(tid):
    conn = get_db()
    conn.execute('DELETE FROM trips WHERE id=?',(tid,)); conn.commit(); conn.close()
    return jsonify({'deleted':tid})

# ── Plans ────────────────────────────────────────
@app.route('/api/plans', methods=['GET'])
def get_plans():
    conn = get_db()
    rows = conn.execute('SELECT * FROM plans ORDER BY created_at DESC').fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/plans', methods=['POST'])
def add_plan():
    d    = request.get_json(force=True)
    name = (d.get('name')        or '').strip()
    dest = (d.get('destination') or '').strip()
    st   = (d.get('start_date')  or '').strip()
    if not name or not dest or not st:
        return jsonify({'error':'name, destination, start_date required'}), 400
    conn = get_db()
    cur  = conn.execute(
        'INSERT INTO plans(name,destination,start_date,end_date,mode,budget,notes,created_at) VALUES(?,?,?,?,?,?,?,?)',
        (name,dest,st,d.get('end_date',''),d.get('mode',''),d.get('budget',''),d.get('notes',''),
         datetime.utcnow().isoformat()))
    conn.commit()
    row = conn.execute('SELECT * FROM plans WHERE id=?',(cur.lastrowid,)).fetchone()
    conn.close()
    return jsonify(dict(row)), 201

@app.route('/api/plans/<int:pid>', methods=['DELETE'])
def del_plan(pid):
    conn = get_db()
    conn.execute('DELETE FROM plans WHERE id=?',(pid,)); conn.commit(); conn.close()
    return jsonify({'deleted':pid})

# ── Memories ────────────────────────────────────
@app.route('/api/memories', methods=['GET'])
def get_memories():
    conn = get_db()
    rows = conn.execute('SELECT * FROM memories ORDER BY created_at DESC').fetchall()
    conn.close()
    result = []
    for r in rows:
        d = dict(r); d['url'] = f'/static/uploads/{d["filename"]}'; result.append(d)
    return jsonify(result)

@app.route('/api/memories', methods=['POST'])
def upload_memory():
    if 'file' not in request.files: return jsonify({'error':'No file'}), 400
    f = request.files['file']
    if not f.filename or not allowed_file(f.filename):
        return jsonify({'error':'Invalid file'}), 400
    ext  = f.filename.rsplit('.',1)[1].lower()
    uid  = str(uuid.uuid4())
    fn   = f'{uid}.{ext}'
    f.save(os.path.join(app.config['UPLOAD_FOLDER'], fn))
    ft   = 'video' if ext in {'mp4','mov','avi','webm'} else 'image'
    loc  = (request.form.get('location') or '').strip()
    if not loc:
        import random; loc = random.choice(LOCATION_POOL)
    dt = datetime.now().strftime('%d %b %Y')
    conn = get_db()
    conn.execute('INSERT INTO memories(id,filename,original_name,file_type,date,location,created_at) VALUES(?,?,?,?,?,?,?)',
                 (uid,fn,secure_filename(f.filename),ft,dt,loc,datetime.utcnow().isoformat()))
    conn.commit(); conn.close()
    return jsonify({'id':uid,'url':f'/static/uploads/{fn}','file_type':ft,'date':dt,'location':loc}), 201

@app.route('/api/memories/<string:mid>', methods=['DELETE'])
def del_memory(mid):
    conn = get_db()
    row  = conn.execute('SELECT filename FROM memories WHERE id=?',(mid,)).fetchone()
    if not row: conn.close(); return jsonify({'error':'Not found'}), 404
    path = os.path.join(app.config['UPLOAD_FOLDER'], row['filename'])
    if os.path.exists(path): os.remove(path)
    conn.execute('DELETE FROM memories WHERE id=?',(mid,)); conn.commit(); conn.close()
    return jsonify({'deleted':mid})

@app.route('/static/uploads/<path:filename>')
def uploaded_file(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
