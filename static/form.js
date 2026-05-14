/* ================================
   Frozeria Stok - Form Page Logic
   Handles both Tambah & Edit modes
   ================================ */

let selectedFile = null;

// ==========================================
// API Helper
// ==========================================

const API_BASE = '/api';

async function apiFetch(url, options = {}) {
    const res = await fetch(`${API_BASE}${url}`, {
        headers: { 'Content-Type': 'application/json' },
        ...options
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan');
    return data;
}

// ==========================================
// Initialize
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
    loadKategori();
    setupDragDrop();

    if (FORM_MODE === 'edit' && BARANG_ID > 0) {
        loadBarangData();
    }
});

// ==========================================
// Load Kategori from Database
// ==========================================

async function loadKategori() {
    try {
        const categories = await apiFetch('/kategori');
        const select = document.getElementById('input-kategori');
        // Keep the first placeholder option
        select.innerHTML = '<option value="">Pilih kategori</option>';

        categories.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat;
            opt.textContent = cat;
            select.appendChild(opt);
        });

        // If editing, re-set the value after options are loaded
        if (FORM_MODE === 'edit' && select.dataset.pendingValue) {
            select.value = select.dataset.pendingValue;
            delete select.dataset.pendingValue;
        }
    } catch (err) {
        console.error('Error loading kategori:', err);
    }
}

// ==========================================
// Load Barang Data for Edit Mode
// ==========================================

async function loadBarangData() {
    try {
        const item = await apiFetch(`/barang/${BARANG_ID}`);

        document.getElementById('input-nama').value = item.nama;

        // Set kategori (may need to wait for options to load)
        const katSelect = document.getElementById('input-kategori');
        if (katSelect.options.length > 1) {
            katSelect.value = item.kategori;
        } else {
            katSelect.dataset.pendingValue = item.kategori;
        }

        document.getElementById('input-satuan').value = item.satuan;
        document.getElementById('input-stok').value = item.stok;
        document.getElementById('input-stok-min').value = item.stok_minimum;
        document.getElementById('input-harga').value = item.harga;
        document.getElementById('input-harga-beli').value = item.harga_beli;
        document.getElementById('input-berat').value = item.berat || '';
        document.getElementById('input-lokasi').value = item.lokasi_simpan || '';
        document.getElementById('input-deskripsi').value = item.deskripsi || '';

        // Show existing photo
        if (item.foto) {
            const preview = document.getElementById('photo-preview');
            preview.src = `/static/uploads/${item.foto}`;
            preview.style.display = 'block';
            document.getElementById('dropzone-placeholder').style.display = 'none';
            document.getElementById('btn-hapus-foto').style.display = 'inline-flex';
        }

        // Update page title and button
        document.title = `Frozeria Stok - Edit ${item.nama}`;
        document.getElementById('btn-simpan').textContent = 'Simpan Barang';
    } catch (err) {
        showToast('Gagal memuat data barang', 'danger');
    }
}

// ==========================================
// Photo Upload & Drag-Drop
// ==========================================

function setupDragDrop() {
    const dropzone = document.getElementById('photo-dropzone');

    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
    });

    dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('dragover');
    });

    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');

        const files = e.dataTransfer.files;
        if (files.length > 0) {
            const file = files[0];
            if (validateFile(file)) {
                selectedFile = file;
                showPreview(file);
            }
        }
    });
}

function validateFile(file) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
        showToast('Format file tidak didukung. Gunakan JPG atau PNG.', 'danger');
        return false;
    }
    if (file.size > 2 * 1024 * 1024) {
        showToast('Ukuran file maksimal 2 MB.', 'danger');
        return false;
    }
    return true;
}

function previewPhoto(input) {
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];

    if (validateFile(file)) {
        selectedFile = file;
        showPreview(file);
    } else {
        input.value = '';
    }
}

function showPreview(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        const preview = document.getElementById('photo-preview');
        preview.src = e.target.result;
        preview.style.display = 'block';
        document.getElementById('dropzone-placeholder').style.display = 'none';
        document.getElementById('btn-hapus-foto').style.display = 'inline-flex';
    };
    reader.readAsDataURL(file);
}

function clearPhoto() {
    selectedFile = null;
    document.getElementById('foto-input').value = '';
    document.getElementById('photo-preview').style.display = 'none';
    document.getElementById('photo-preview').src = '';
    document.getElementById('dropzone-placeholder').style.display = 'flex';
    document.getElementById('btn-hapus-foto').style.display = 'none';
}

// ==========================================
// Form Submit
// ==========================================

async function handleFormSubmit(e) {
    e.preventDefault();

    const payload = {
        nama: document.getElementById('input-nama').value.trim(),
        kategori: document.getElementById('input-kategori').value,
        satuan: document.getElementById('input-satuan').value,
        stok: parseInt(document.getElementById('input-stok').value) || 0,
        stok_minimum: parseInt(document.getElementById('input-stok-min').value) || 20,
        harga: parseInt(document.getElementById('input-harga').value) || 0,
        harga_beli: parseInt(document.getElementById('input-harga-beli').value) || 0,
        berat: document.getElementById('input-berat').value.trim(),
        lokasi_simpan: document.getElementById('input-lokasi').value.trim(),
        deskripsi: document.getElementById('input-deskripsi').value.trim()
    };

    try {
        let result;
        if (FORM_MODE === 'edit' && BARANG_ID > 0) {
            result = await apiFetch(`/barang/${BARANG_ID}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });
        } else {
            result = await apiFetch('/barang', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
        }

        // Upload photo if selected
        if (selectedFile && result.id) {
            await uploadPhoto(result.id);
        }

        showToast(
            FORM_MODE === 'edit' ? 'Barang berhasil diperbarui!' : 'Barang berhasil ditambahkan!',
            'success'
        );

        // Redirect after brief delay
        setTimeout(() => {
            window.location.href = `/detail/${result.id}`;
        }, 800);

    } catch (err) {
        showToast(err.message || 'Gagal menyimpan data', 'danger');
    }
}

async function uploadPhoto(barangId) {
    const formData = new FormData();
    formData.append('foto', selectedFile);

    try {
        const res = await fetch(`${API_BASE}/barang/${barangId}/foto`, {
            method: 'POST',
            body: formData
        });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || 'Upload foto gagal');
        }
    } catch (err) {
        console.error('Photo upload error:', err);
        // Don't block the form submission for photo errors
    }
}

// ==========================================
// Toast
// ==========================================

function showToast(message, type = 'success') {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            ${type === 'success'
                ? '<path d="M20 6L9 17l-5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
                : '<path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
            }
        </svg>
        ${message}
    `;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('toast-hide');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}
