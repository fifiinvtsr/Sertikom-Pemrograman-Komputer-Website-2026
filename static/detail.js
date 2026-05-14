/* ================================
   Frozeria Stok - Detail Page Logic
   ================================ */

let currentItem = null;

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
    loadDetail();
});

// ==========================================
// Load Detail from Database
// ==========================================

async function loadDetail() {
    try {
        const item = await apiFetch(`/barang/${BARANG_ID}`);
        currentItem = item;
        renderDetail(item);
    } catch (err) {
        document.getElementById('detail-card').innerHTML = `
            <div class="empty-state">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                    <path d="M12 9v4M12 17h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
                </svg>
                <p>Barang tidak ditemukan</p>
                <a href="/" class="btn btn-primary" style="margin-top: 16px;">Kembali ke Dashboard</a>
            </div>
        `;
    }
}

// ==========================================
// Render Detail
// ==========================================

function renderDetail(item) {
    // Name & category
    document.getElementById('product-name').textContent = item.nama;
    const katBadge = document.getElementById('product-kategori');
    katBadge.textContent = item.kategori;
    katBadge.className = `badge-kategori badge-${item.kategori}`;

    // Photo
    const photoEl = document.getElementById('product-photo');
    const placeholderEl = document.getElementById('photo-placeholder');
    if (item.foto) {
        photoEl.src = `/static/uploads/${item.foto}`;
        photoEl.style.display = 'block';
        placeholderEl.style.display = 'none';
    } else {
        photoEl.style.display = 'none';
        placeholderEl.style.display = 'flex';
    }

    // Info grid
    document.getElementById('val-stok').textContent = `${item.stok} ${item.satuan}`;
    document.getElementById('val-stok-min').textContent = `${item.stok_minimum} ${item.satuan}`;
    document.getElementById('val-harga-jual').textContent = `Rp ${item.harga.toLocaleString('id-ID')}`;
    document.getElementById('val-harga-beli').textContent = `Rp ${item.harga_beli.toLocaleString('id-ID')}`;
    document.getElementById('val-berat').textContent = item.berat || '-';
    document.getElementById('val-lokasi').textContent = item.lokasi_simpan || '-';
    document.getElementById('val-deskripsi').textContent = item.deskripsi || '-';

    // Update page title
    document.title = `Frozeria Stok - ${item.nama}`;
}

// ==========================================
// Upload Foto
// ==========================================

async function uploadFoto(input) {
    if (!input.files || !input.files[0]) return;

    const formData = new FormData();
    formData.append('foto', input.files[0]);

    try {
        const res = await fetch(`${API_BASE}/barang/${BARANG_ID}/foto`, {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload gagal');

        currentItem = data;
        renderDetail(data);
        showToast('Foto berhasil diupload!', 'success');
    } catch (err) {
        showToast(err.message || 'Gagal mengupload foto', 'danger');
    }

    // Reset input
    input.value = '';
}

// ==========================================
// Edit Barang
// ==========================================

function editBarang() {
    if (!currentItem) return;

    document.getElementById('input-nama').value = currentItem.nama;
    document.getElementById('input-kategori').value = currentItem.kategori;
    document.getElementById('input-satuan').value = currentItem.satuan;
    document.getElementById('input-stok').value = currentItem.stok;
    document.getElementById('input-stok-min').value = currentItem.stok_minimum;
    document.getElementById('input-harga').value = currentItem.harga;
    document.getElementById('input-harga-beli').value = currentItem.harga_beli;
    document.getElementById('input-berat').value = currentItem.berat || '';
    document.getElementById('input-lokasi').value = currentItem.lokasi_simpan || '';
    document.getElementById('input-deskripsi').value = currentItem.deskripsi || '';

    document.getElementById('modal-form').classList.add('show');
}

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
        const updated = await apiFetch(`/barang/${BARANG_ID}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
        });
        currentItem = updated;
        renderDetail(updated);
        closeFormModal();
        showToast('Barang berhasil diperbarui!', 'success');
    } catch (err) {
        showToast(err.message || 'Gagal menyimpan data', 'danger');
    }
}

function closeFormModal() {
    document.getElementById('modal-form').classList.remove('show');
}

function closeModalOnOverlay(e) {
    if (e.target === e.currentTarget) {
        closeFormModal();
    }
}

// ==========================================
// Hapus Barang
// ==========================================

function hapusBarang() {
    if (!currentItem) return;
    document.getElementById('delete-message').innerHTML =
        `Data <strong>${currentItem.nama}</strong> akan dihapus secara permanen dari sistem. Tindakan ini tidak dapat dibatalkan.`;
    document.getElementById('modal-delete').classList.add('show');
}

async function confirmDelete() {
    try {
        await apiFetch(`/barang/${BARANG_ID}`, { method: 'DELETE' });
        closeDeleteModal();
        showToast('Barang berhasil dihapus.', 'danger');
        setTimeout(() => { window.location.href = '/'; }, 1000);
    } catch (err) {
        showToast('Gagal menghapus barang', 'danger');
    }
}

function closeDeleteModal() {
    document.getElementById('modal-delete').classList.remove('show');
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
