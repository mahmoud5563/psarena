// Invoices Page Logic
import { db } from './firebase-config.js';
import { collection, query, where, getDocs, orderBy, limit } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { formatCurrency } from './dashboard.js';
import { getSettings } from './settings.js';

// Pagination state
let currentPage = 1;
const itemsPerPage = 10;
let allInvoices = [];
let filteredInvoices = [];
let invoicesById = {};

// DOM elements
const invoicesTableBody = document.getElementById('invoices-table-body');
const filterSelect = document.getElementById('filter-invoices');
const filterEmployee = document.getElementById('filter-employee');
const filterSource = document.getElementById('filter-source');
const prevPageBtn = document.getElementById('prev-page');
const nextPageBtn = document.getElementById('next-page');
const showingStart = document.getElementById('showing-start');
const showingEnd = document.getElementById('showing-end');
const totalCount = document.getElementById('total-count');

// Helper function to format date
function formatDate(dateField) {
    if (!dateField) return 'غير متوفر';
    if (typeof dateField.toDate === 'function') {
        return dateField.toDate().toLocaleDateString('ar-EG');
    } else if (dateField instanceof Date) {
        return dateField.toLocaleDateString('ar-EG');
    } else if (typeof dateField === 'string') {
        try {
            const dateObj = new Date(dateField);
            return dateObj.toLocaleDateString('ar-EG');
        } catch (e) {
            return dateField;
        }
    } else if (typeof dateField === 'number') {
        try {
            const dateObj = new Date(dateField);
            return dateObj.toLocaleDateString('ar-EG');
        } catch (e) {
            return 'غير متوفر';
        }
    }
    return 'غير متوفر';
}

function getDateForFilter(dateField) {
    if (!dateField) return null;
    if (typeof dateField.toDate === 'function') {
        return dateField.toDate();
    } else if (dateField instanceof Date) {
        return dateField;
    } else if (typeof dateField === 'string') {
        try {
            return new Date(dateField);
        } catch (e) {
            return null;
        }
    } else if (typeof dateField === 'number') {
        try {
            return new Date(dateField);
        } catch (e) {
            return null;
        }
    }
    return null;
}

// Helper function to get day start time based on settings
function getDayStartTime() {
    const settings = getSettings();
    
    // التأكد من وجود إعدادات وقت بدء اليوم
    if (!settings || !settings.dayStartTime || !settings.dayStartTime.time) {
        // إعدادات افتراضية إذا لم تكن موجودة
        console.log('Invoices - Using default day start time: 06:00');
        return { hour: 6, minute: 0 };
    }
    
    const { time } = settings.dayStartTime;
    const [hour, minute] = time.split(':').map(Number);
    
    // الوقت محفوظ بتنسيق 24 ساعة، لذا لا نحتاج للتحويل
    let adjustedHour = hour;
    
    console.log('Invoices - Day Start Settings:', {
        originalTime: time,
        adjustedHour: adjustedHour,
        minute: minute
    });
    
    return { hour: adjustedHour, minute };
}

// Helper function to get the start of the current business day
function getBusinessDayStart() {
    const now = new Date();
    const { hour: dayStartHour, minute: dayStartMinute } = getDayStartTime();
    
    // إنشاء بداية اليوم التجاري لليوم الحالي
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), dayStartHour, dayStartMinute);
    
    // إنشاء بداية اليوم التجاري للأمس
    const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, dayStartHour, dayStartMinute);
    
    // إنشاء بداية اليوم التجاري لغداً
    const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, dayStartHour, dayStartMinute);
    
    // تحديد بداية اليوم التجاري الحالي
    let businessDayStart;
    
    if (now >= todayStart && now < tomorrowStart) {
        // إذا كان الوقت الحالي بين بداية اليوم الحالي وبداية الغد
        businessDayStart = todayStart;
    } else if (now < todayStart) {
        // إذا كان الوقت الحالي قبل بداية اليوم الحالي، فإن اليوم التجاري بدأ بالأمس
        businessDayStart = yesterdayStart;
    } else {
        // إذا كان الوقت الحالي بعد بداية الغد، فإن اليوم التجاري بدأ اليوم
        businessDayStart = todayStart;
    }
    
    // Debug logging
    console.log('Invoices - Day Start Settings:', {
        currentTime: now.toLocaleString('ar-EG'),
        dayStartTime: `${dayStartHour}:${dayStartMinute}`,
        todayStart: todayStart.toLocaleString('ar-EG'),
        yesterdayStart: yesterdayStart.toLocaleString('ar-EG'),
        tomorrowStart: tomorrowStart.toLocaleString('ar-EG'),
        businessDayStart: businessDayStart.toLocaleString('ar-EG'),
        reason: now >= todayStart && now < tomorrowStart ? 'Current time is within today\'s business day' : 
                now < todayStart ? 'Current time is before today\'s business day start' : 
                'Current time is after tomorrow\'s business day start'
    });
    
    return businessDayStart;
}

// Helper function to get the start of a specific business day
function getBusinessDayStartForDate(date) {
    const { hour: dayStartHour, minute: dayStartMinute } = getDayStartTime();
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), dayStartHour, dayStartMinute);
}

// تُعيد تاريخ اليوم التجاري (yyyy-mm-dd) بناءً على وقت الفاتورة ووقت بدء اليوم
function getBusinessDayString(date, dayStartHour, dayStartMinute) {
    const businessDayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate(), dayStartHour, dayStartMinute);
    if (date < businessDayStart) {
        // قبل بداية اليوم التجاري، إذًا اليوم التجاري هو اليوم السابق
        const prevDay = new Date(businessDayStart.getTime() - 24 * 60 * 60 * 1000);
        return prevDay.toISOString().slice(0, 10);
    } else {
        // اليوم التجاري هو اليوم الحالي
        return businessDayStart.toISOString().slice(0, 10);
    }
}

export async function loadInvoicesPage(uid) {
    try {
        invoicesTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="px-4 py-8 text-center text-slate-400">
                    <div class="flex flex-col items-center">
                        <div class="loading-spinner mb-2"></div>
                        <p>جاري تحميل الفواتير...</p>
                    </div>
                </td>
            </tr>
        `;

        const invoicesRef = collection(db, "invoices");
        let q = query(invoicesRef, where("firebase_uid", "==", uid));
        let querySnapshot;
        try {
            querySnapshot = await getDocs(q);
        } catch (indexError) {
            console.log("Index not ready, trying without orderBy...");
            q = query(invoicesRef, where("firebase_uid", "==", uid));
            querySnapshot = await getDocs(q);
        }
        allInvoices = [];
        invoicesById = {};
        querySnapshot.forEach((doc) => {
            const invoice = { id: doc.id, ...doc.data() };
            allInvoices.push(invoice);
            invoicesById[invoice.id] = invoice;
        });
        allInvoices.sort((a, b) => {
            const dateA = getDateForFilter(a.created_at);
            const dateB = getDateForFilter(b.created_at);
            if (dateA && dateB) {
                return dateB - dateA;
            }
            return 0;
        });
        filteredInvoices = [...allInvoices];
        currentPage = 1;
        setupEventListeners();
        renderInvoices();
        // بعد جلب الفواتير
        fillEmployeeFilter(allInvoices);
    } catch (error) {
        console.error("Error fetching invoices: ", error);
        invoicesTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="px-4 py-8 text-center text-red-500">
                    حدث خطأ في تحميل الفواتير. يرجى المحاولة مرة أخرى.
                </td>
            </tr>
        `;
    }
}

function fillEmployeeFilter(invoices) {
    if (!filterEmployee) return;
    const names = Array.from(new Set(invoices.map(inv => inv.employee_name).filter(Boolean)));
    filterEmployee.innerHTML = '<option value="all">كل الموظفين</option>' + names.map(name => `<option value="${name}">${name}</option>`).join('');
}

function setupEventListeners() {
    filterSelect.addEventListener('change', () => filterInvoices());
    if (filterEmployee) filterEmployee.addEventListener('change', () => filterInvoices());
    if (filterSource) filterSource.addEventListener('change', () => filterInvoices());
    prevPageBtn.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            renderInvoices();
        }
    });
    nextPageBtn.addEventListener('click', () => {
        const maxPages = Math.ceil(filteredInvoices.length / itemsPerPage);
        if (currentPage < maxPages) {
            currentPage++;
            renderInvoices();
        }
    });
}

function filterInvoices() {
    let filtered = allInvoices;
    // التاريخ
    const dateType = filterSelect.value;
    if (dateType !== 'all') {
        switch (dateType) {
            case 'today':
                const businessDayStart = getBusinessDayStart();
                const businessDayEnd = new Date(businessDayStart.getTime() + 24 * 60 * 60 * 1000);
                filtered = filtered.filter(invoice => {
                    const invoiceDate = getDateForFilter(invoice.created_at);
                    if (!invoiceDate) return false;
                    return invoiceDate >= businessDayStart && invoiceDate < businessDayEnd;
                });
                
                // إضافة معلومات التصحيح للفلاتر
                addFilterDebugInfo(dateType, businessDayStart, businessDayEnd);
                break;
            case 'week':
                const weekStart = getBusinessDayStart();
                const weekAgo = new Date(weekStart.getTime() - 7 * 24 * 60 * 60 * 1000);
                filtered = filtered.filter(invoice => {
                    const invoiceDate = getDateForFilter(invoice.created_at);
                    if (!invoiceDate) return false;
                    return invoiceDate >= weekAgo;
                });
                
                addFilterDebugInfo(dateType, weekAgo, null);
                break;
            case 'month':
                const monthStart = getBusinessDayStart();
                const monthAgo = new Date(monthStart.getTime() - 30 * 24 * 60 * 60 * 1000);
                filtered = filtered.filter(invoice => {
                    const invoiceDate = getDateForFilter(invoice.created_at);
                    if (!invoiceDate) return false;
                    return invoiceDate >= monthAgo;
                });
                
                addFilterDebugInfo(dateType, monthAgo, null);
                break;
        }
    } else {
        // إزالة معلومات التصحيح إذا لم يتم اختيار فلتر تاريخ
        removeFilterDebugInfo();
    }
    // الموظف
    const emp = filterEmployee.value;
    if (emp && emp !== 'all') {
        filtered = filtered.filter(inv => inv.employee_name === emp);
    }
    // المصدر
    const src = filterSource.value;
    if (src && src !== 'all') {
        filtered = filtered.filter(inv => inv.source_name && inv.source_name.includes(src));
    }
    filteredInvoices = filtered;
    currentPage = 1;
    renderInvoices();
}

// عند تصفية الفواتير لليوم الحالي، استخدم اليوم التجاري
export function filterTodayInvoices(invoices) {
    const { hour: dayStartHour, minute: dayStartMinute } = getDayStartTime();
    const now = new Date();
    const todayBusinessDay = getBusinessDayString(now, dayStartHour, dayStartMinute);
    return invoices.filter(inv => {
        const invoiceDate = getDateForFilter(inv.created_at);
        if (!invoiceDate) return false;
        return getBusinessDayString(invoiceDate, dayStartHour, dayStartMinute) === todayBusinessDay;
    });
}

// دالة لإضافة معلومات التصحيح للفلاتر
function addFilterDebugInfo(filterType, startDate, endDate) {
    // البحث عن عنصر معلومات التصحيح أو إنشاؤه
    let debugInfo = document.getElementById('filter-debug-info');
    if (!debugInfo) {
        debugInfo = document.createElement('div');
        debugInfo.id = 'filter-debug-info';
        debugInfo.className = 'mt-4 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg text-sm border border-green-200 dark:border-green-800';
        
        // إضافة العنصر بعد فلاتر الفواتير
        const filterContainer = document.querySelector('.filter-container') || document.querySelector('.flex.gap-4');
        if (filterContainer) {
            filterContainer.appendChild(debugInfo);
        }
    }
    
    let filterText = '';
    switch (filterType) {
        case 'today':
            filterText = `فواتير اليوم (من ${startDate.toLocaleString('ar-EG')} إلى ${endDate.toLocaleString('ar-EG')})`;
            break;
        case 'week':
            filterText = `فواتير الأسبوع (من ${startDate.toLocaleString('ar-EG')} إلى الآن)`;
            break;
        case 'month':
            filterText = `فواتير الشهر (من ${startDate.toLocaleString('ar-EG')} إلى الآن)`;
            break;
    }
    
    debugInfo.innerHTML = `
        <div class="font-semibold text-green-700 dark:text-green-300 mb-2">معلومات الفلتر النشط:</div>
        <div class="text-green-600 dark:text-green-400">
            <div>${filterText}</div>
            <div class="mt-1 text-xs">عدد الفواتير المطابقة: ${filteredInvoices.length}</div>
        </div>
    `;
}

// دالة لإزالة معلومات التصحيح
function removeFilterDebugInfo() {
    const debugInfo = document.getElementById('filter-debug-info');
    if (debugInfo) {
        debugInfo.remove();
    }
}

function renderInvoices() {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const pageInvoices = filteredInvoices.slice(startIndex, endIndex);
    if (pageInvoices.length === 0) {
        invoicesTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="px-4 py-8 text-center text-slate-400">
                    لا توجد فواتير لعرضها
                </td>
            </tr>
        `;
        updatePagination();
        return;
    }
    invoicesTableBody.innerHTML = pageInvoices.map(invoice => {
        const date = formatDate(invoice.created_at);
        return `
            <tr class="hover:bg-slate-50 cursor-pointer" data-invoice-id="${invoice.id}">
                <td class="px-4 py-3 text-right">
                    <div class="font-semibold text-slate-700">${invoice.local_report_id || 'غير محدد'}</div>
                </td>
                <td class="px-4 py-3 text-right text-sm text-slate-500">${date}</td>
                <td class="px-4 py-3 text-right text-sm text-slate-500">${invoice.employee_name || 'غير محدد'}</td>
                <td class="px-4 py-3 text-right text-sm text-slate-500">${invoice.source_name || 'غير محدد'}</td>
                <td class="px-4 py-3 text-center font-bold text-slate-800">${formatCurrency(invoice.total_amount || 0)}</td>
                <td class="px-4 py-3 text-center flex gap-2 justify-center">
                    <button class="px-3 py-1 text-xs bg-green-100 text-green-600 rounded-lg hover:bg-green-200 transition-colors open-invoice-btn" data-invoice-id="${invoice.id}">
                        فتح الفاتورة
                    </button>
                </td>
            </tr>
        `;
    }).join('');
    // Add event listeners for open-invoice buttons فقط
    pageInvoices.forEach(invoice => {
        const openBtns = invoicesTableBody.querySelectorAll(`button.open-invoice-btn[data-invoice-id='${invoice.id}']`);
        openBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                window.open(`invoice-view.html?id=${invoice.id}`, '_blank');
            });
        });
        // Also allow clicking the row
        const row = invoicesTableBody.querySelector(`tr[data-invoice-id='${invoice.id}']`);
        if (row) {
            row.addEventListener('click', (e) => {
                // Prevent double trigger if button is clicked
                if (e.target.tagName.toLowerCase() === 'button') return;
                // لم يعد هناك عرض تفاصيل
            });
        }
    });
    updatePagination();
}

function updatePagination() {
    const totalItems = filteredInvoices.length;
    const maxPages = Math.ceil(totalItems / itemsPerPage);
    const start = (currentPage - 1) * itemsPerPage + 1;
    const end = Math.min(currentPage * itemsPerPage, totalItems);
    showingStart.textContent = totalItems > 0 ? start : 0;
    showingEnd.textContent = end;
    totalCount.textContent = totalItems;
    prevPageBtn.disabled = currentPage <= 1;
    nextPageBtn.disabled = currentPage >= maxPages;
} 