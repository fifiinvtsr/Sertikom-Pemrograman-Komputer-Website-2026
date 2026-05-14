/* ================================
   Frozeria Stok - Kategori Page Logic
   ================================ */

let editingKategoriId = null;
let deletingKategoriId = null;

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
});

// ==========================================
// Load Kategori
// ==========================================

async function loadKategori() {
    const search = document.getElementById('search-kategori').value.trim();

    try {
        let url = '/kategori-list';
        if (search) url += `?search=${encodeURIComponent(search)}`;

        const items = await apiFetch(url);
        renderTable(items);
    } catch (err) {
        showToast('Gagal memuat data kategori', 'danger');
    }
}

// ==========================================
// Render Table
// ==========================================

function renderTable(items) {
    const tbody = document.getElementById('kategori-tbody');

    if (items.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align:center; padding: 40px; color: #94a3b8;">
                    Tidak ada kategori ditemukan.
                </td>
            </tr>
        `;
        document.getElementById('kategori-count').textContent = '0 kategori terdaftar';
        return;
    }

    tbody.innerHTML = items.map(item => `
        <tr>
            <td><strong>${escapeHtml(item.nama)}</strong></td>
            <td>${item.jumlah_barang} barang</td>
            <td>${item.created_at || '-'}</td>
            <td>
                <div class="action-buttons">
                    <a href="/edit-kategori/${item.id}" class="btn btn-sm btn-edit" title="Edit kategori">Edit</a>
                    <button class="btn btn-sm btn-hapus" onclick="showDeleteKategori(${item.id}, '${escapeHtml(item.nama).replace(/'/g, "\\\\'")}')" title="Hapus kategori">Hapus</button>
                </div>
            </td>
        </tr>
    `).join('');

    document.getElementById('kategori-count').textContent = `${items.length} kategori terdaftar`;
}

// ==========================================
// Delete Kategori
// ==========================================

function showDeleteKategori(id, nama) {
    deletingKategoriId = id;
    document.getElementById('delete-message').innerHTML =
        `Data <strong>${nama}</strong> akan dihapus secara permanen dari sistem. Tindakan ini tidak dapat dibatalkan.`;
    document.getElementById('modal-delete').classList.add('show');
}

async function confirmDelete() {
    if (!deletingKategoriId) return;

    try {
        await apiFetch(`/kategori-manage/${deletingKategoriId}`, { method: 'DELETE' });
        showToast('Kategori berhasil dihapus.', 'success');
        closeDeleteModal();
        loadKategori();
    } catch (err) {
        showToast(err.message || 'Gagal menghapus kategori', 'danger');
    }

    deletingKategoriId = null;
}

function closeDeleteModal() {
    document.getElementById('modal-delete').classList.remove('show');
    deletingKategoriId = null;
}

// ==========================================
// Utilities
// ==========================================

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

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
