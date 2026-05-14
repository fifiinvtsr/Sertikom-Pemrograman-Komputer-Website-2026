"""
Frozeria Stok - Flask Backend with MySQL Database (Laragon)
"""

import os
import mysql.connector
from flask import Flask, render_template, request, jsonify, send_from_directory
from werkzeug.utils import secure_filename

app = Flask(__name__)

# ==========================================
# Configuration
# ==========================================

UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static', 'uploads')
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 5 * 1024 * 1024  # 5MB max

# Ensure upload folder exists
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# ==========================================
# MySQL Configuration (Laragon default)
# ==========================================

DB_CONFIG = {
    'host': 'localhost',
    'port': 3306,
    'user': 'root',
    'password': '',        # Laragon default: no password
    'database': 'frozeria_stok'
}


# ==========================================
# Database Helper
# ==========================================

def get_db():
    """Get a MySQL database connection."""
    conn = mysql.connector.connect(**DB_CONFIG)
    return conn


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def init_db():
    """Initialize MySQL database, create table, and seed data."""
    # First connect WITHOUT database to create it if needed
    conn = mysql.connector.connect(
        host=DB_CONFIG['host'],
        port=DB_CONFIG['port'],
        user=DB_CONFIG['user'],
        password=DB_CONFIG['password']
    )
    cursor = conn.cursor()

    # Create database if not exists
    cursor.execute("CREATE DATABASE IF NOT EXISTS frozeria_stok")
    cursor.execute("USE frozeria_stok")

    # Create table with all fields including new ones for detail page
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS barang (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nama VARCHAR(255) NOT NULL,
            kategori VARCHAR(100) NOT NULL,
            stok INT NOT NULL DEFAULT 0,
            satuan VARCHAR(50) NOT NULL,
            harga INT NOT NULL DEFAULT 0,
            harga_beli INT NOT NULL DEFAULT 0,
            stok_minimum INT NOT NULL DEFAULT 20,
            berat VARCHAR(100) DEFAULT '',
            lokasi_simpan VARCHAR(100) DEFAULT '',
            foto VARCHAR(255) DEFAULT '',
            deskripsi TEXT DEFAULT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ''')

    # Create kategori table (Langkah 5)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS kategori (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nama VARCHAR(100) NOT NULL UNIQUE,
            deskripsi TEXT DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ''')

    # Add deskripsi column to kategori if missing (migration)
    try:
        cursor.execute("ALTER TABLE kategori ADD COLUMN deskripsi TEXT DEFAULT NULL")
    except mysql.connector.errors.ProgrammingError:
        pass

    # Add new columns if table already exists but lacks them (migration)
    try:
        cursor.execute("ALTER TABLE barang ADD COLUMN harga_beli INT NOT NULL DEFAULT 0")
    except mysql.connector.errors.ProgrammingError:
        pass
    try:
        cursor.execute("ALTER TABLE barang ADD COLUMN stok_minimum INT NOT NULL DEFAULT 20")
    except mysql.connector.errors.ProgrammingError:
        pass
    try:
        cursor.execute("ALTER TABLE barang ADD COLUMN berat VARCHAR(100) DEFAULT ''")
    except mysql.connector.errors.ProgrammingError:
        pass
    try:
        cursor.execute("ALTER TABLE barang ADD COLUMN lokasi_simpan VARCHAR(100) DEFAULT ''")
    except mysql.connector.errors.ProgrammingError:
        pass
    try:
        cursor.execute("ALTER TABLE barang ADD COLUMN foto VARCHAR(255) DEFAULT ''")
    except mysql.connector.errors.ProgrammingError:
        pass

    # Check if data already exists
    cursor.execute('SELECT COUNT(*) FROM barang')
    count = cursor.fetchone()[0]

    if count == 0:
        # (nama, kategori, stok, satuan, harga, harga_beli, stok_minimum, berat, lokasi_simpan, foto, deskripsi)
        seed_data = [
            ('Ayam nugget crispy', 'Ayam', 120, 'pcs', 35000, 28000, 20, '500 gram', 'Rak A-3', '', 'Nugget ayam dengan lapisan tepung crispy, cocok untuk camilan atau bekal. Tersedia dalam kemasan 500 gr berisi ±20 pcs.'),
            ('Sosis sapi premium', 'Sapi', 15, 'pack', 28000, 22000, 20, '300 gram', 'Rak B-1', '', 'Sosis sapi premium berkualitas tinggi.'),
            ('Dim sum udang', 'Seafood', 0, 'box', 45000, 35000, 15, '400 gram', 'Rak C-2', '', 'Dim sum udang segar dengan isian udang pilihan.'),
            ('Bakso urat sapi', 'Sapi', 60, 'pack', 22000, 17000, 20, '250 gram', 'Rak B-2', '', 'Bakso urat sapi kenyal dan gurih.'),
            ('Edamame beku', 'Sayuran', 0, 'pack', 18000, 14000, 20, '300 gram', 'Rak D-1', '', 'Edamame beku siap olah, kaya protein nabati.'),
            ('Chicken katsu', 'Ayam', 85, 'pcs', 32000, 25000, 20, '400 gram', 'Rak A-2', '', 'Chicken katsu renyah dengan lapisan tepung panko.'),
            ('Siomay ikan', 'Seafood', 10, 'pack', 25000, 19000, 15, '350 gram', 'Rak C-1', '', 'Siomay ikan tenggiri segar.'),
            ('Kentang goreng', 'Sayuran', 200, 'pack', 15000, 10000, 30, '500 gram', 'Rak D-3', '', 'Kentang goreng beku siap goreng.'),
            ('Beef patty', 'Sapi', 45, 'pcs', 38000, 30000, 20, '150 gram', 'Rak B-3', '', 'Beef patty 100% daging sapi premium.'),
            ('Ayam popcorn', 'Ayam', 0, 'pack', 27000, 21000, 20, '250 gram', 'Rak A-1', '', 'Ayam popcorn bite size dengan bumbu pedas.'),
            ('Cumi goreng tepung', 'Seafood', 30, 'pack', 42000, 33000, 15, '300 gram', 'Rak C-3', '', 'Cumi goreng tepung renyah.'),
            ('Lumpia sayur', 'Sayuran', 8, 'pack', 20000, 15000, 20, '350 gram', 'Rak D-2', '', 'Lumpia isi sayuran segar dan daging ayam.'),
            ('Sosis ayam', 'Ayam', 75, 'pack', 22000, 17000, 20, '300 gram', 'Rak A-4', '', 'Sosis ayam lembut dan juicy.'),
            ('Otak-otak ikan', 'Seafood', 5, 'pack', 30000, 23000, 15, '400 gram', 'Rak C-4', '', 'Otak-otak ikan khas Palembang.'),
            ('Jagung manis beku', 'Sayuran', 0, 'pack', 12000, 8000, 25, '500 gram', 'Rak D-4', '', 'Jagung manis pipil beku.'),
            ('Chicken wings BBQ', 'Ayam', 40, 'pack', 35000, 27000, 20, '500 gram', 'Rak A-5', '', 'Sayap ayam marinasi BBQ siap panggang.'),
            ('Bakso sapi super', 'Sapi', 18, 'pack', 30000, 23000, 20, '300 gram', 'Rak B-4', '', 'Bakso sapi super jumbo.'),
            ('Tempura udang', 'Seafood', 25, 'box', 48000, 38000, 15, '350 gram', 'Rak C-5', '', 'Tempura udang gaya Jepang.'),
            ('Brokoli beku', 'Sayuran', 55, 'pack', 16000, 11000, 25, '400 gram', 'Rak D-5', '', 'Brokoli beku segar potong kecil.'),
            ('Gyoza ayam', 'Dimsum', 12, 'pack', 26000, 20000, 15, '300 gram', 'Rak E-1', '', 'Gyoza isi ayam dan sayuran.'),
            ('Cordon bleu', 'Ayam', 35, 'pcs', 40000, 32000, 20, '200 gram', 'Rak A-6', '', 'Cordon bleu ayam isi keju dan smoked beef.'),
            ('Rendang sapi beku', 'Sapi', 7, 'pack', 55000, 43000, 10, '250 gram', 'Rak B-5', '', 'Rendang sapi Padang asli, siap hangatkan.'),
            ('Fish finger', 'Seafood', 90, 'pack', 33000, 25000, 20, '400 gram', 'Rak C-6', '', 'Fish finger renyah dari daging ikan dori.'),
            ('Wortel baby beku', 'Sayuran', 3, 'pack', 14000, 9000, 25, '300 gram', 'Rak D-6', '', 'Wortel baby beku pilihan.'),
            ('Dimsum ayam', 'Dimsum', 65, 'box', 38000, 30000, 15, '500 gram', 'Rak E-2', '', 'Dimsum isi ayam dan udang mini.'),
            ('Chicken teriyaki', 'Ayam', 50, 'pack', 34000, 26000, 20, '350 gram', 'Rak A-7', '', 'Ayam teriyaki gaya Jepang.'),
            ('Empek-empek kapal selam', 'Seafood', 0, 'pack', 50000, 40000, 10, '300 gram', 'Rak C-7', '', 'Empek-empek kapal selam isi telur.'),
            ('Mix vegetables', 'Sayuran', 100, 'pack', 17000, 12000, 30, '500 gram', 'Rak D-7', '', 'Campuran sayuran beku (wortel, buncis, jagung).'),
            ('Beef burger patty', 'Sapi', 28, 'pcs', 42000, 33000, 20, '150 gram', 'Rak B-6', '', 'Patty burger sapi ukuran jumbo 150g.'),
            ('Hakao udang', 'Dimsum', 16, 'box', 35000, 27000, 15, '350 gram', 'Rak E-3', '', 'Hakao kulit tipis isi udang segar.'),
            ('Ayam crispy spicy', 'Ayam', 22, 'pack', 29000, 22000, 20, '400 gram', 'Rak A-8', '', 'Ayam goreng crispy level pedas.'),
            ('Bakso ikan tenggiri', 'Seafood', 14, 'pack', 26000, 20000, 15, '300 gram', 'Rak C-8', '', 'Bakso ikan tenggiri kenyal.'),
            ('Corn dog mozarella', 'Ayam', 38, 'pcs', 18000, 13000, 20, '100 gram', 'Rak A-9', '', 'Corn dog isi sosis dan mozarella.'),
            ('Sate sapi beku', 'Sapi', 9, 'pack', 45000, 35000, 10, '250 gram', 'Rak B-7', '', 'Sate sapi bumbu kacang siap bakar.'),
            ('Spring roll sayuran', 'Sayuran', 70, 'pack', 19000, 14000, 25, '300 gram', 'Rak D-8', '', 'Spring roll mini isi sayuran segar.'),
            ('Pangsit goreng', 'Dimsum', 42, 'pack', 23000, 17000, 15, '250 gram', 'Rak E-4', '', 'Pangsit goreng renyah isi ayam.'),
            ('Chicken strip', 'Ayam', 110, 'pack', 31000, 24000, 20, '400 gram', 'Rak A-10', '', 'Chicken strip crispy premium.'),
            ('Udang breaded', 'Seafood', 19, 'pack', 52000, 41000, 15, '300 gram', 'Rak C-9', '', 'Udang breaded besar siap goreng.'),
            ('Tahu bakso beku', 'Sapi', 33, 'pack', 24000, 18000, 20, '350 gram', 'Rak B-8', '', 'Tahu isi bakso sapi pilihan.'),
            ('Pao isi ayam', 'Dimsum', 55, 'box', 28000, 21000, 15, '400 gram', 'Rak E-5', '', 'Bakpao lembut isi ayam.'),
            ('Ayam geprek beku', 'Ayam', 6, 'pack', 27000, 21000, 20, '300 gram', 'Rak A-11', '', 'Ayam geprek sambal bawang siap goreng.'),
            ('Rawon sapi beku', 'Sapi', 11, 'pack', 48000, 38000, 10, '350 gram', 'Rak B-9', '', 'Rawon sapi khas Surabaya.'),
            ('Kerang beku', 'Seafood', 20, 'pack', 36000, 28000, 15, '500 gram', 'Rak C-10', '', 'Kerang beku segar pilihan.'),
            ('Kacang polong beku', 'Sayuran', 88, 'pack', 13000, 9000, 30, '400 gram', 'Rak D-9', '', 'Kacang polong beku manis.'),
            ('Shumai ayam', 'Dimsum', 2, 'box', 32000, 25000, 15, '350 gram', 'Rak E-6', '', 'Shumai ayam udang mini.'),
            ('Chicken drumstick', 'Ayam', 150, 'pcs', 25000, 19000, 25, '200 gram', 'Rak A-12', '', 'Paha bawah ayam marinasi.'),
            ('Iga sapi beku', 'Sapi', 4, 'pack', 65000, 52000, 10, '500 gram', 'Rak B-10', '', 'Iga sapi potong siap masak.'),
            ('Lobster mini beku', 'Seafood', 13, 'pack', 75000, 60000, 10, '300 gram', 'Rak C-11', '', 'Lobster mini beku kualitas ekspor.'),
        ]

        cursor.executemany('''
            INSERT INTO barang (nama, kategori, stok, satuan, harga, harga_beli, stok_minimum, berat, lokasi_simpan, foto, deskripsi)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ''', seed_data)

    # Seed kategori table from existing barang data if empty
    cursor.execute('SELECT COUNT(*) FROM kategori')
    kat_count = cursor.fetchone()[0]
    if kat_count == 0:
        cursor.execute('SELECT DISTINCT kategori FROM barang ORDER BY kategori')
        kategori_rows = cursor.fetchall()
        for row in kategori_rows:
            try:
                cursor.execute('INSERT INTO kategori (nama) VALUES (%s)', (row[0],))
            except mysql.connector.errors.IntegrityError:
                pass

    conn.commit()
    cursor.close()
    conn.close()
    print("  Database 'frozeria_stok' ready with 48 items!")


# ==========================================
# Routes - Pages
# ==========================================

@app.route('/')
def index():
    """Serve the main dashboard page."""
    return render_template('index.html')


@app.route('/detail/<int:barang_id>')
def detail_page(barang_id):
    """Serve the detail page for a specific barang."""
    return render_template('detail.html', barang_id=barang_id)


@app.route('/tambah')
def tambah_page():
    """Serve the add new barang form page."""
    return render_template('form.html', mode='tambah', barang_id=0)


@app.route('/edit/<int:barang_id>')
def edit_page(barang_id):
    """Serve the edit barang form page."""
    return render_template('form.html', mode='edit', barang_id=barang_id)


@app.route('/kategori')
def kategori_page():
    """Serve the kategori management page."""
    return render_template('kategori.html')


@app.route('/tambah-kategori')
def tambah_kategori_page():
    """Serve the add new kategori form page."""
    return render_template('form-kategori.html', mode='tambah', kategori_id=0)


@app.route('/edit-kategori/<int:kategori_id>')
def edit_kategori_page(kategori_id):
    """Serve the edit kategori form page."""
    return render_template('form-kategori.html', mode='edit', kategori_id=kategori_id)


@app.route('/bantuan')
def bantuan_page():
    """Serve the help/guide page."""
    return render_template('bantuan.html')


# ==========================================
# API Routes
# ==========================================

@app.route('/api/barang', methods=['GET'])
def get_barang():
    """Get all barang with optional search and category filter."""
    search = request.args.get('search', '').strip()
    kategori = request.args.get('kategori', '').strip()

    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    query = 'SELECT * FROM barang WHERE 1=1'
    params = []

    if search:
        query += ' AND LOWER(nama) LIKE %s'
        params.append(f'%{search.lower()}%')

    if kategori:
        query += ' AND kategori = %s'
        params.append(kategori)

    query += ' ORDER BY id ASC'

    cursor.execute(query, params)
    rows = cursor.fetchall()
    cursor.close()
    conn.close()

    return jsonify(rows)


@app.route('/api/barang/<int:barang_id>', methods=['GET'])
def get_barang_by_id(barang_id):
    """Get a single barang by ID."""
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute('SELECT * FROM barang WHERE id = %s', (barang_id,))
    row = cursor.fetchone()
    cursor.close()
    conn.close()

    if row is None:
        return jsonify({'error': 'Barang tidak ditemukan'}), 404

    return jsonify(row)


@app.route('/api/barang', methods=['POST'])
def create_barang():
    """Create a new barang."""
    data = request.get_json()

    required = ['nama', 'kategori', 'stok', 'satuan', 'harga']
    for field in required:
        if field not in data or data[field] == '':
            return jsonify({'error': f'Field {field} wajib diisi'}), 400

    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute('''
        INSERT INTO barang (nama, kategori, stok, satuan, harga, harga_beli, stok_minimum, berat, lokasi_simpan, deskripsi)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
    ''', (
        data['nama'],
        data['kategori'],
        int(data['stok']),
        data['satuan'],
        int(data['harga']),
        int(data.get('harga_beli', 0)),
        int(data.get('stok_minimum', 20)),
        data.get('berat', ''),
        data.get('lokasi_simpan', ''),
        data.get('deskripsi', '')
    ))
    conn.commit()

    new_id = cursor.lastrowid
    cursor.execute('SELECT * FROM barang WHERE id = %s', (new_id,))
    row = cursor.fetchone()
    cursor.close()
    conn.close()

    return jsonify(row), 201


@app.route('/api/barang/<int:barang_id>', methods=['PUT'])
def update_barang(barang_id):
    """Update an existing barang."""
    data = request.get_json()

    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    cursor.execute('SELECT * FROM barang WHERE id = %s', (barang_id,))
    existing = cursor.fetchone()
    if existing is None:
        cursor.close()
        conn.close()
        return jsonify({'error': 'Barang tidak ditemukan'}), 404

    cursor.execute('''
        UPDATE barang SET nama=%s, kategori=%s, stok=%s, satuan=%s, harga=%s,
        harga_beli=%s, stok_minimum=%s, berat=%s, lokasi_simpan=%s, deskripsi=%s
        WHERE id=%s
    ''', (
        data.get('nama', existing['nama']),
        data.get('kategori', existing['kategori']),
        int(data.get('stok', existing['stok'])),
        data.get('satuan', existing['satuan']),
        int(data.get('harga', existing['harga'])),
        int(data.get('harga_beli', existing['harga_beli'])),
        int(data.get('stok_minimum', existing['stok_minimum'])),
        data.get('berat', existing['berat']),
        data.get('lokasi_simpan', existing['lokasi_simpan']),
        data.get('deskripsi', existing['deskripsi']),
        barang_id
    ))
    conn.commit()

    cursor.execute('SELECT * FROM barang WHERE id = %s', (barang_id,))
    row = cursor.fetchone()
    cursor.close()
    conn.close()

    return jsonify(row)


@app.route('/api/barang/<int:barang_id>/foto', methods=['POST'])
def upload_foto(barang_id):
    """Upload foto for a barang."""
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute('SELECT * FROM barang WHERE id = %s', (barang_id,))
    existing = cursor.fetchone()
    if existing is None:
        cursor.close()
        conn.close()
        return jsonify({'error': 'Barang tidak ditemukan'}), 404

    if 'foto' not in request.files:
        cursor.close()
        conn.close()
        return jsonify({'error': 'Tidak ada file yang diupload'}), 400

    file = request.files['foto']
    if file.filename == '':
        cursor.close()
        conn.close()
        return jsonify({'error': 'Tidak ada file yang dipilih'}), 400

    if file and allowed_file(file.filename):
        # Delete old photo if exists
        if existing['foto']:
            old_path = os.path.join(app.config['UPLOAD_FOLDER'], existing['foto'])
            if os.path.exists(old_path):
                os.remove(old_path)

        ext = file.filename.rsplit('.', 1)[1].lower()
        filename = f"barang_{barang_id}.{ext}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)

        cursor.execute('UPDATE barang SET foto = %s WHERE id = %s', (filename, barang_id))
        conn.commit()

        cursor.execute('SELECT * FROM barang WHERE id = %s', (barang_id,))
        row = cursor.fetchone()
        cursor.close()
        conn.close()

        return jsonify(row)
    else:
        cursor.close()
        conn.close()
        return jsonify({'error': 'Format file tidak didukung. Gunakan JPG, PNG, GIF, atau WEBP.'}), 400


@app.route('/api/barang/<int:barang_id>', methods=['DELETE'])
def delete_barang(barang_id):
    """Delete a barang by ID."""
    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    cursor.execute('SELECT * FROM barang WHERE id = %s', (barang_id,))
    existing = cursor.fetchone()
    if existing is None:
        cursor.close()
        conn.close()
        return jsonify({'error': 'Barang tidak ditemukan'}), 404

    # Delete photo file if exists
    if existing['foto']:
        old_path = os.path.join(app.config['UPLOAD_FOLDER'], existing['foto'])
        if os.path.exists(old_path):
            os.remove(old_path)

    cursor.execute('DELETE FROM barang WHERE id = %s', (barang_id,))
    conn.commit()
    cursor.close()
    conn.close()

    return jsonify({'message': 'Barang berhasil dihapus'})


@app.route('/api/summary', methods=['GET'])
def get_summary():
    """Get summary statistics for dashboard cards."""
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute('SELECT COUNT(*) FROM barang')
    total_barang = cursor.fetchone()[0]

    cursor.execute('SELECT COUNT(DISTINCT kategori) FROM barang')
    total_kategori = cursor.fetchone()[0]

    cursor.execute('SELECT COUNT(*) FROM barang WHERE stok > 0 AND stok < 20')
    stok_menipis = cursor.fetchone()[0]

    cursor.execute('SELECT COUNT(*) FROM barang WHERE stok = 0')
    stok_habis = cursor.fetchone()[0]

    cursor.close()
    conn.close()

    return jsonify({
        'total_barang': total_barang,
        'total_kategori': total_kategori,
        'stok_menipis': stok_menipis,
        'stok_habis': stok_habis
    })


@app.route('/api/kategori', methods=['GET'])
def get_kategori():
    """Get distinct list of categories (for dropdown)."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT DISTINCT nama FROM kategori ORDER BY nama')
    rows = cursor.fetchall()
    cursor.close()
    conn.close()

    return jsonify([row[0] for row in rows])


@app.route('/api/kategori-list', methods=['GET'])
def get_kategori_list():
    """Get all categories with item count for the kategori page."""
    search = request.args.get('search', '').strip()

    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    query = '''
        SELECT k.id, k.nama, k.created_at,
               (SELECT COUNT(*) FROM barang b WHERE b.kategori = k.nama) AS jumlah_barang
        FROM kategori k
    '''
    params = []

    if search:
        query += ' WHERE LOWER(k.nama) LIKE %s'
        params.append(f'%{search.lower()}%')

    query += ' ORDER BY k.nama ASC'

    cursor.execute(query, params)
    rows = cursor.fetchall()
    cursor.close()
    conn.close()

    # Convert datetime to string
    for row in rows:
        if row.get('created_at'):
            row['created_at'] = row['created_at'].strftime('%d %b %Y')

    return jsonify(rows)


@app.route('/api/kategori-manage/<int:kat_id>', methods=['GET'])
def get_kategori_by_id(kat_id):
    """Get a single category by ID."""
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute('SELECT * FROM kategori WHERE id = %s', (kat_id,))
    row = cursor.fetchone()
    cursor.close()
    conn.close()

    if not row:
        return jsonify({'error': 'Kategori tidak ditemukan'}), 404

    if row.get('created_at'):
        row['created_at'] = row['created_at'].strftime('%d %b %Y')
    return jsonify(row)


@app.route('/api/kategori-manage', methods=['POST'])
def create_kategori():
    """Create a new category."""
    data = request.get_json()
    nama = data.get('nama', '').strip()
    deskripsi = data.get('deskripsi', '').strip()

    if not nama:
        return jsonify({'error': 'Nama kategori wajib diisi'}), 400

    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute('INSERT INTO kategori (nama, deskripsi) VALUES (%s, %s)', (nama, deskripsi))
        conn.commit()
        new_id = cursor.lastrowid
        cursor.execute('SELECT * FROM kategori WHERE id = %s', (new_id,))
        row = cursor.fetchone()
        if row.get('created_at'):
            row['created_at'] = row['created_at'].strftime('%d %b %Y')
        cursor.close()
        conn.close()
        return jsonify(row), 201
    except mysql.connector.errors.IntegrityError:
        cursor.close()
        conn.close()
        return jsonify({'error': f'Kategori "{nama}" sudah ada'}), 409


@app.route('/api/kategori-manage/<int:kat_id>', methods=['PUT'])
def update_kategori(kat_id):
    """Update a category name."""
    data = request.get_json()
    nama_baru = data.get('nama', '').strip()

    if not nama_baru:
        return jsonify({'error': 'Nama kategori wajib diisi'}), 400

    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    # Get the old name first
    cursor.execute('SELECT nama FROM kategori WHERE id = %s', (kat_id,))
    old = cursor.fetchone()
    if not old:
        cursor.close()
        conn.close()
        return jsonify({'error': 'Kategori tidak ditemukan'}), 404

    old_nama = old['nama']

    try:
        deskripsi = data.get('deskripsi', '').strip()
        cursor.execute('UPDATE kategori SET nama = %s, deskripsi = %s WHERE id = %s', (nama_baru, deskripsi, kat_id))
        # Also update all barang that reference this category
        cursor.execute('UPDATE barang SET kategori = %s WHERE kategori = %s', (nama_baru, old_nama))
        conn.commit()

        cursor.execute('SELECT * FROM kategori WHERE id = %s', (kat_id,))
        row = cursor.fetchone()
        if row.get('created_at'):
            row['created_at'] = row['created_at'].strftime('%d %b %Y')
        cursor.close()
        conn.close()
        return jsonify(row)
    except mysql.connector.errors.IntegrityError:
        cursor.close()
        conn.close()
        return jsonify({'error': f'Kategori "{nama_baru}" sudah ada'}), 409


@app.route('/api/kategori-manage/<int:kat_id>', methods=['DELETE'])
def delete_kategori(kat_id):
    """Delete a category. Only allowed if no barang uses it."""
    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    cursor.execute('SELECT nama FROM kategori WHERE id = %s', (kat_id,))
    kat = cursor.fetchone()
    if not kat:
        cursor.close()
        conn.close()
        return jsonify({'error': 'Kategori tidak ditemukan'}), 404

    # Check if any barang uses this category
    cursor.execute('SELECT COUNT(*) AS cnt FROM barang WHERE kategori = %s', (kat['nama'],))
    count = cursor.fetchone()['cnt']
    if count > 0:
        cursor.close()
        conn.close()
        return jsonify({'error': f'Tidak dapat menghapus. Masih ada {count} barang dalam kategori ini.'}), 400

    cursor.execute('DELETE FROM kategori WHERE id = %s', (kat_id,))
    conn.commit()
    cursor.close()
    conn.close()

    return jsonify({'message': 'Kategori berhasil dihapus'})

# ==========================================
# Initialize and Run
# ==========================================

if __name__ == '__main__':
    print("=" * 50)
    print("  Frozeria Stok - Initializing...")
    print("  Database: MySQL (Laragon)")
    print("=" * 50)
    init_db()
    print("=" * 50)
    print("  Server Running at http://localhost:5000")
    print("  phpMyAdmin: http://localhost/phpmyadmin")
    print("=" * 50)
    app.run(debug=True, port=5000)
