// Modal Logic
import { formatCurrency } from './dashboard.js';

// Modal elements
const invoiceModal = document.getElementById('invoice-modal');
const modalContent = document.getElementById('modal-content');
const closeModalButton = document.getElementById('close-modal-button');

export function showInvoiceModal(invoice) {
    // تحقق من وجود العناصر قبل استخدامها
    if (!invoiceModal || !modalContent) {
        console.error('Modal elements not found');
        return;
    }
    
    const modalInvoiceId = document.getElementById('modal-invoice-id');
    const modalInvoiceDate = document.getElementById('modal-invoice-date');
    const modalEmployeeName = document.getElementById('modal-employee-name');
    const modalSourceName = document.getElementById('modal-source-name');
    const modalDiscount = document.getElementById('modal-discount');
    const modalTotalAmount = document.getElementById('modal-total-amount');
    const itemsTable = document.getElementById('modal-items-table');
    
    // تحقق من وجود جميع العناصر المطلوبة
    if (!modalInvoiceId || !modalInvoiceDate || !modalEmployeeName || 
        !modalSourceName || !modalDiscount || !modalTotalAmount || !itemsTable) {
        console.error('Some modal elements not found');
        return;
    }
    
    modalInvoiceId.textContent = invoice.local_report_id;
    
    // Handle different date formats
    let dateText = 'N/A';
    if (invoice.created_at) {
        if (typeof invoice.created_at.toDate === 'function') {
            // Firestore timestamp
            dateText = invoice.created_at.toDate().toLocaleString('ar-EG');
        } else if (invoice.created_at instanceof Date) {
            // JavaScript Date object
            dateText = invoice.created_at.toLocaleString('ar-EG');
        } else if (typeof invoice.created_at === 'string') {
            // String date
            try {
                const date = new Date(invoice.created_at);
                dateText = date.toLocaleString('ar-EG');
            } catch (e) {
                dateText = invoice.created_at;
            }
        } else if (typeof invoice.created_at === 'number') {
            // Timestamp number
            try {
                const date = new Date(invoice.created_at);
                dateText = date.toLocaleString('ar-EG');
            } catch (e) {
                dateText = 'N/A';
            }
        }
    }
    
    modalInvoiceDate.textContent = dateText;
    modalEmployeeName.textContent = invoice.employee_name || 'N/A';
    modalSourceName.textContent = invoice.source_name || 'N/A';
    modalDiscount.textContent = formatCurrency(invoice.discount || 0);
    modalTotalAmount.textContent = formatCurrency(invoice.total_amount || 0);

    itemsTable.innerHTML = ''; // Clear previous items

    if (invoice.items && Array.isArray(invoice.items)) {
        invoice.items.forEach(item => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="px-3 md:px-4 py-3 text-right text-sm">${item.name}</td>
                <td class="px-3 md:px-4 py-3 text-center text-sm">${item.quantity}</td>
                <td class="px-3 md:px-4 py-3 text-center text-sm">${formatCurrency(item.price)}</td>
            `;
            itemsTable.appendChild(row);
        });
    }
    
    invoiceModal.classList.remove('hidden');
    modalContent.classList.remove('modal-leave');
    modalContent.classList.add('modal-enter');
}

export function hideInvoiceModal() {
    // تحقق من وجود العناصر قبل استخدامها
    if (!invoiceModal || !modalContent) {
        console.error('Modal elements not found');
        return;
    }
    
    modalContent.classList.remove('modal-enter');
    modalContent.classList.add('modal-leave');
    setTimeout(() => {
        invoiceModal.classList.add('hidden');
    }, 300); // Wait for animation to finish
}

// تحقق من وجود العناصر قبل إضافة event listeners
if (closeModalButton) {
    closeModalButton.addEventListener('click', hideInvoiceModal);
}

if (invoiceModal) {
    invoiceModal.addEventListener('click', (e) => {
        if (e.target === invoiceModal) {
            hideInvoiceModal();
        }
    });
}

// Close modal on escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && invoiceModal && !invoiceModal.classList.contains('hidden')) {
        hideInvoiceModal();
    }
}); 