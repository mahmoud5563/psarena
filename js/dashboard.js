// Dashboard Logic
import { db } from './firebase-config.js';
import { collection, query, where, getDocs, orderBy, limit } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { updateSalesChart } from './charts.js';
import { showInvoiceModal } from './modal.js';
import { getSettings, loadSettings } from './settings.js';

// Helper function to get date for filtering
function getDateForFilter(dateField) {
    if (!dateField) return null;
    
    if (typeof dateField.toDate === 'function') {
        // Firestore timestamp
        return dateField.toDate();
    } else if (dateField instanceof Date) {
        // JavaScript Date object
        return dateField;
    } else if (typeof dateField === 'string') {
        // String date
        try {
            return new Date(dateField);
        } catch (e) {
            return null;
        }
    } else if (typeof dateField === 'number') {
        // Timestamp number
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
        console.log('Dashboard - Using default day start time: 06:00');
        return { hour: 6, minute: 0 };
    }
    
    const { time } = settings.dayStartTime;
    const [hour, minute] = time.split(':').map(Number);
    
    // الوقت محفوظ بتنسيق 24 ساعة، لذا لا نحتاج للتحويل
    let adjustedHour = hour;
    
    console.log('Dashboard - Day Start Settings:', {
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
    console.log('Dashboard - Day Start Settings:', {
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

// Data fetching and display logic
export async function fetchAndDisplayData(uid) {
    try {
        const invoicesRef = collection(db, "invoices");
        // Try with simple query first, then with complex query if needed
        let q = query(invoicesRef, where("firebase_uid", "==", uid));
        let querySnapshot;
        
        try {
            querySnapshot = await getDocs(q);
        } catch (indexError) {
            console.log("Index not ready, trying without orderBy...");
            // If index error, try without orderBy
            q = query(invoicesRef, where("firebase_uid", "==", uid));
            querySnapshot = await getDocs(q);
        }
        
        const invoices = [];
        querySnapshot.forEach((doc) => {
            invoices.push({ id: doc.id, ...doc.data() });
        });

        // Sort manually if needed
        invoices.sort((a, b) => {
            const dateA = getDateForFilter(a.created_at);
            const dateB = getDateForFilter(b.created_at);
            
            if (dateA && dateB) {
                return dateB - dateA;
            }
            return 0;
        });

        updateDashboardCards(invoices);
        updateSalesChart(invoices);
        updateRecentInvoices(invoices);

        return Promise.resolve(); // Return resolved promise for loading management

    } catch (error) {
        console.error("Error fetching invoices: ", error);
        // Show user-friendly error message
        const listElement = document.getElementById('recent-invoices-list');
        listElement.innerHTML = '<p class="text-red-500 text-center py-4">حدث خطأ في تحميل البيانات. يرجى المحاولة مرة أخرى.</p>';
        
        return Promise.reject(error); // Return rejected promise for error handling
    }
}

export function formatCurrency(amount) {
    return `${amount.toFixed(2)} $`;
}

export function updateDashboardCards(invoices) {
    // Use business day start time from settings
    const { hour: dayStartHour, minute: dayStartMinute } = getDayStartTime();
    const now = new Date();
    const todayBusinessDay = getBusinessDayString(now, dayStartHour, dayStartMinute);
    // Filter today's invoices
    const todayInvoicesArr = invoices.filter(inv => {
        const invoiceDate = getDateForFilter(inv.created_at);
        if (!invoiceDate) return false;
        // استخدم اليوم التجاري بدلاً من اليوم الميلادي
        return getBusinessDayString(invoiceDate, dayStartHour, dayStartMinute) === todayBusinessDay;
    });
    
    // إجمالي الدخل اليوم فقط
    const totalRevenue = todayInvoicesArr.reduce((sum, inv) => sum + inv.total_amount, 0);
    // عدد فواتير اليوم فقط
    const totalInvoices = todayInvoicesArr.length;
    const todayInvoices = todayInvoicesArr.length;

    document.getElementById('total-revenue').textContent = formatCurrency(totalRevenue);
    document.getElementById('total-invoices').textContent = totalInvoices;
    document.getElementById('today-invoices').textContent = todayInvoices;
    
    // إضافة معلومات التصحيح
    addDashboardDebugInfo(dayStartHour, dayStartMinute, todayInvoicesArr);
}

// دالة لإضافة معلومات التصحيح في Dashboard
function addDashboardDebugInfo(dayStartHour, dayStartMinute, todayInvoices) {
    // البحث عن عنصر معلومات التصحيح أو إنشاؤه
    let debugInfo = document.getElementById('dashboard-debug-info');
    if (!debugInfo) {
        debugInfo = document.createElement('div');
        debugInfo.id = 'dashboard-debug-info';
        debugInfo.className = 'mt-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg text-sm border border-yellow-200 dark:border-yellow-800';
        
        // إضافة العنصر بعد بطاقات الإحصائيات
        const statsContainer = document.querySelector('.stats-grid') || document.querySelector('.grid.grid-cols-1.md\\:grid-cols-3.gap-6');
        if (statsContainer && statsContainer.parentNode) {
            statsContainer.parentNode.insertBefore(debugInfo, statsContainer.nextSibling);
        }
    }
    
    debugInfo.innerHTML = `
        <div class="font-semibold text-yellow-700 dark:text-yellow-300 mb-2">معلومات إحصائيات اليوم:</div>
        <div class="space-y-1 text-yellow-600 dark:text-yellow-400">
            <div>بداية اليوم التجاري: ${dayStartHour}:${dayStartMinute}</div>
            <div>نهاية اليوم التجاري: ${dayStartHour + 24}:${dayStartMinute}</div>
            <div>عدد فواتير اليوم: ${todayInvoices.length}</div>
            <div>إجمالي دخل اليوم: ${formatCurrency(todayInvoices.reduce((sum, inv) => sum + inv.total_amount, 0))}</div>
        </div>
    `;
}

export function updateRecentInvoices(invoices) {
    const listElement = document.getElementById('recent-invoices-list');
    listElement.innerHTML = ''; // Clear previous content

    if (invoices.length === 0) {
         listElement.innerHTML = '<p class="text-slate-400 text-center py-4">لا توجد فواتير لعرضها.</p>';
         return;
    }

    const recent = invoices.slice(0, 5); // Get latest 5
    recent.forEach(inv => {
        const invoiceDiv = document.createElement('div');
        invoiceDiv.className = 'invoice-item flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 cursor-pointer';
        invoiceDiv.onclick = () => showInvoiceModal(inv);
        
        // Handle different date formats
        let date = 'غير متوفر';
        if (inv.created_at) {
            if (typeof inv.created_at.toDate === 'function') {
                // Firestore timestamp
                date = inv.created_at.toDate().toLocaleDateString('ar-EG');
            } else if (inv.created_at instanceof Date) {
                // JavaScript Date object
                date = inv.created_at.toLocaleDateString('ar-EG');
            } else if (typeof inv.created_at === 'string') {
                // String date
                try {
                    const dateObj = new Date(inv.created_at);
                    date = dateObj.toLocaleDateString('ar-EG');
                } catch (e) {
                    date = inv.created_at;
                }
            } else if (typeof inv.created_at === 'number') {
                // Timestamp number
                try {
                    const dateObj = new Date(inv.created_at);
                    date = dateObj.toLocaleDateString('ar-EG');
                } catch (e) {
                    date = 'غير متوفر';
                }
            }
        }

        invoiceDiv.innerHTML = `
            <div class="flex items-center">
                <div class="bg-blue-100 p-2 rounded-full mr-3 ml-3">
                    <i data-lucide="file-text" class="w-5 h-5 text-blue-500"></i>
                </div>
                <div>
                    <p class="font-semibold text-slate-700">${inv.source_name || 'فاتورة'}</p>
                    <p class="text-xs text-slate-500">${date}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <p class="font-bold text-slate-800">${formatCurrency(inv.total_amount)}</p>
                <button class="px-2 py-1 text-xs bg-green-100 text-green-600 rounded-lg hover:bg-green-200 transition-colors open-invoice-btn" data-invoice-id="${inv.id}">فتح الفاتورة</button>
            </div>
        `;
        listElement.appendChild(invoiceDiv);
        // زر فتح الفاتورة
        const openBtn = invoiceDiv.querySelector('.open-invoice-btn');
        if (openBtn) {
            openBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                window.open(`invoice-view.html?id=${inv.id}`, '_blank');
            });
        }
    });
    if (typeof lucide !== 'undefined') {
        lucide.createIcons(); // Re-render icons
    }
} 

// دالة لتحديث البيانات عند تغيير الإعدادات
export async function refreshDashboardData(uid) {
    try {
        await fetchAndDisplayData(uid);
    } catch (error) {
        console.error("Error refreshing dashboard data:", error);
    }
}

// تم إزالة استدعاء loadSettings من هنا لتجنب رسالة الخطأ
// سيتم استدعاؤها بعد تسجيل الدخول في auth.js