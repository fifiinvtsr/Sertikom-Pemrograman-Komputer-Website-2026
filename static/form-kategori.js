/* ================================
   Frozeria Stok - Form Kategori Logic
   Handles both Tambah & Edit modes
   ================================ */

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
    if (FORM_MODE === 'edit' && KATEGORI_ID > 0) {
        loadKategoriData();
    }
});

// ==========================================
// Load Kategori Data for Edit Mode
// ==========================================

async function loadKategoriData() {
    try {
        const item = await apiFetch(`/kategori-manage/${KATEGORI_ID}`);

        document.getElementById('input-nama').value = item.nama;
        document.getElementById('input-deskripsi').value = item.deskripsi || '';

        // Update page title
        document.title = `Frozeria Stok - Edit ${item.nama}`;
        document.getElementById('btn-simpan').textContent = 'Simpan Kategori';
    } catch (err) {
        showToast('Gagal memuat data kategori', 'danger');
    }
}

// ==========================================
// Form Submit
// ==========================================

async function handleFormSubmit(e) {
    e.preventDefault();

    const payload = {
        nama: document.getElementById('input-nama').value.trim(),
        deskripsi: document.getElementById('input-deskripsi').value.trim()
    };

    if (!payload.nama) {
        showToast('Nama kategori wajib diisi', 'danger');
        return;
    }

    try {
        if (FORM_MODE === 'edit' && KATEGORI_ID > 0) {
            await apiFetch(`/kategori-manage/${KATEGORI_ID}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });
            showToast('Kategori berhasil diperbarui!', 'success');
        } else {
            await apiFetch('/kategori-manage', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            showToast('Kategori berhasil ditambahkan!', 'success');
        }

        // Redirect after brief delay
        setTimeout(() => {
            window.location.href = '/kategori';
        }, 800);

    } catch (err) {
        showToast(err.message || 'Gagal menyimpan kategori', 'danger');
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
