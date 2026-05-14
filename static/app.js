/* ================================
   Frozeria Stok - Frontend Logic
   All data operations via REST API (Flask + SQLite)
   ================================ */

// ==========================================
// State
// ==========================================

let allData = [];
let filteredData = [];
let currentPage = 1;
const itemsPerPage = 10;
let editingId = null;
let deletingId = null;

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
    loadAll();
});

async function loadAll() {
    await Promise.all([
        loadSummary(),
        loadKategori(),
        loadBarang()
    ]);
}

// ==========================================
// Summary Cards (from database)
// ==========================================

async function loadSummary() {
    try {
        const summary = await apiFetch('/summary');
        animateValue('total-barang', summary.total_barang);
        animateValue('total-kategori', summary.total_kategori);
        animateValue('stok-menipis', summary.stok_menipis);
        animateValue('stok-habis', summary.stok_habis);
    } catch (err) {
        console.error('Error loading summary:', err);
    }
}

function animateValue(elementId, target) {
    const el = document.getElementById(elementId);
    el.classList.remove('animate-in');
    void el.offsetWidth; // trigger reflow
    el.textContent = target;
    el.classList.add('animate-in');
}

// ==========================================
// Kategori Filter Dropdown (from database)
// ==========================================

async function loadKategori() {
    try {
        const categories = await apiFetch('/kategori');
        const select = document.getElementById('filter-kategori');
        const currentVal = select.value;
        select.innerHTML = '<option value="">Semua kategori</option>';
        categories.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat;
            opt.textContent = cat;
            select.appendChild(opt);
        });
        select.value = currentVal;
    } catch (err) {
        console.error('Error loading kategori:', err);
    }
}

// ==========================================
// Load & Filter Barang (from database)
// ==========================================

async function loadBarang() {
    const searchTerm = document.getElementById('search-input').value.trim();
    const kategori = document.getElementById('filter-kategori').value;

    let url = '/barang?';
    if (searchTerm) url += `search=${encodeURIComponent(searchTerm)}&`;
    if (kategori) url += `kategori=${encodeURIComponent(kategori)}&`;

    try {
        filteredData = await apiFetch(url);
        renderTable();
    } catch (err) {
        console.error('Error loading barang:', err);
    }
}

function filterData() {
    currentPage = 1;
    loadBarang();
}

// ==========================================
// Render Table
// ==========================================

function renderTable() {
    const tbody = document.getElementById('table-body');
    const totalItems = filteredData.length;
    const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;

    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * itemsPerPage;
    const end = Math.min(start + itemsPerPage, totalItems);
    const pageData = filteredData.slice(start, end);

    if (pageData.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6">
                    <div class="empty-state">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                            <path d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                        </svg>
                        <p>Tidak ada barang ditemukan</p>
                    </div>
                </td>
            </tr>
        `;
    } else {
        tbody.innerHTML = pageData.map(item => {
            const stokClass = item.stok === 0 ? 'stok-zero' : item.stok < 20 ? 'stok-low' : 'stok-ok';
            return `
                <tr>
                    <td><strong>${escapeHtml(item.nama)}</strong></td>
                    <td><span class="badge-kategori badge-${item.kategori}">${item.kategori}</span></td>
                    <td><span class="stok-cell ${stokClass}">${item.stok}</span></td>
                    <td>${item.satuan}</td>
                    <td class="harga-cell">Rp ${item.harga.toLocaleString('id-ID')}</td>
                    <td>
                        <div class="action-buttons">
                            <a href="/detail/${item.id}" class="btn btn-sm btn-detail" title="Lihat detail">Detail</a>
                            <a href="/edit/${item.id}" class="btn btn-sm btn-edit" title="Edit barang">Edit</a>
                            <button class="btn btn-sm btn-hapus" onclick="showDeleteConfirm(${item.id}, '${escapeHtml(item.nama).replace(/'/g, "\\'")}')" title="Hapus barang">Hapus</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // Pagination info
    document.getElementById('pagination-info').textContent =
        totalItems === 0
            ? 'Tidak ada data'
            : `Menampilkan ${start + 1}\u2013${end} dari ${totalItems} barang`;

    renderPagination(totalPages);
}

// ==========================================
// Pagination
// ==========================================

function renderPagination(totalPages) {
    const container = document.getElementById('pagination-controls');

    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    let html = '';

    // Prev
    html += `<button class="btn page-btn" onclick="goToPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>\u2039 Prev</button>`;

    // Page numbers
    const maxVisible = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);
    if (endPage - startPage + 1 < maxVisible) {
        startPage = Math.max(1, endPage - maxVisible + 1);
    }

    if (startPage > 1) {
        html += `<button class="btn page-btn" onclick="goToPage(1)">1</button>`;
        if (startPage > 2) html += `<span style="padding: 0 4px; color: #9ca3af;">\u2026</span>`;
    }

    for (let i = startPage; i <= endPage; i++) {
        html += `<button class="btn page-btn ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) html += `<span style="padding: 0 4px; color: #9ca3af;">\u2026</span>`;
        html += `<button class="btn page-btn" onclick="goToPage(${totalPages})">${totalPages}</button>`;
    }

    // Next
    html += `<button class="btn page-btn" onclick="goToPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>Next \u203A</button>`;

    container.innerHTML = html;
}

function goToPage(page) {
    currentPage = page;
    renderTable();
    document.getElementById('table-section').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ==========================================
// Tambah Barang
// ==========================================

function showTambahBarang() {
    editingId = null;
    document.getElementById('modal-form-title').textContent = 'Tambah Barang Baru';
    document.getElementById('btn-simpan').textContent = 'Simpan';
    document.getElementById('barang-form').reset();
    document.getElementById('modal-form').classList.add('show');
}

// ==========================================
// Edit Barang
// ==========================================

async function showEditBarang(id) {
    try {
        const item = await apiFetch(`/barang/${id}`);
        editingId = id;
        document.getElementById('modal-form-title').textContent = 'Edit Barang';
        document.getElementById('btn-simpan').textContent = 'Update';
        document.getElementById('input-nama').value = item.nama;
        document.getElementById('input-kategori').value = item.kategori;
        document.getElementById('input-satuan').value = item.satuan;
        document.getElementById('input-stok').value = item.stok;
        document.getElementById('input-harga').value = item.harga;
        // New fields - safely handle if elements exist
        const stokMinEl = document.getElementById('input-stok-min');
        const hargaBeliEl = document.getElementById('input-harga-beli');
        const beratEl = document.getElementById('input-berat');
        const lokasiEl = document.getElementById('input-lokasi');
        if (stokMinEl) stokMinEl.value = item.stok_minimum || 20;
        if (hargaBeliEl) hargaBeliEl.value = item.harga_beli || 0;
        if (beratEl) beratEl.value = item.berat || '';
        if (lokasiEl) lokasiEl.value = item.lokasi_simpan || '';
        document.getElementById('input-deskripsi').value = item.deskripsi || '';
        document.getElementById('modal-form').classList.add('show');
    } catch (err) {
        showToast('Gagal memuat data barang', 'danger');
    }
}

// ==========================================
// Form Submit (Tambah / Edit) — saves to database
// ==========================================

async function handleFormSubmit(e) {
    e.preventDefault();

    const stokMinEl = document.getElementById('input-stok-min');
    const hargaBeliEl = document.getElementById('input-harga-beli');
    const beratEl = document.getElementById('input-berat');
    const lokasiEl = document.getElementById('input-lokasi');

    const payload = {
        nama: document.getElementById('input-nama').value.trim(),
        kategori: document.getElementById('input-kategori').value,
        satuan: document.getElementById('input-satuan').value,
        stok: parseInt(document.getElementById('input-stok').value) || 0,
        harga: parseInt(document.getElementById('input-harga').value) || 0,
        stok_minimum: stokMinEl ? parseInt(stokMinEl.value) || 20 : 20,
        harga_beli: hargaBeliEl ? parseInt(hargaBeliEl.value) || 0 : 0,
        berat: beratEl ? beratEl.value.trim() : '',
        lokasi_simpan: lokasiEl ? lokasiEl.value.trim() : '',
        deskripsi: document.getElementById('input-deskripsi').value.trim()
    };

    try {
        if (editingId) {
            await apiFetch(`/barang/${editingId}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });
            showToast('Barang berhasil diperbarui!', 'success');
        } else {
            await apiFetch('/barang', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            showToast('Barang berhasil ditambahkan!', 'success');
        }

        closeFormModal();
        await loadAll();
    } catch (err) {
        showToast(err.message || 'Gagal menyimpan data', 'danger');
    }
}

function closeFormModal() {
    document.getElementById('modal-form').classList.remove('show');
    editingId = null;
}

// ==========================================
// Delete — removes from database
// ==========================================

function showDeleteConfirm(id, nama) {
    deletingId = id;
    document.getElementById('delete-message').innerHTML =
        `Data <strong>${nama}</strong> akan dihapus secara permanen dari sistem. Tindakan ini tidak dapat dibatalkan.`;
    document.getElementById('modal-delete').classList.add('show');
}

async function confirmDelete() {
    if (deletingId === null) return;

    try {
        await apiFetch(`/barang/${deletingId}`, { method: 'DELETE' });
        closeDeleteModal();
        showToast('Barang berhasil dihapus dari database.', 'danger');
        await loadAll();
    } catch (err) {
        showToast('Gagal menghapus barang', 'danger');
    }
}

function closeDeleteModal() {
    document.getElementById('modal-delete').classList.remove('show');
    deletingId = null;
}

// Detail button now navigates to /detail/<id> page

// ==========================================
// Modal overlay click
// ==========================================

function closeModalOnOverlay(e) {
    if (e.target === e.currentTarget) {
        closeFormModal();
    }
}

// ==========================================
// Toast Notification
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

// ==========================================
// Utilities
// ==========================================

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
