// Settings Management
import { auth, db } from './firebase-config.js';
import { doc, setDoc, getDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

// Settings elements
const themeToggle = document.getElementById('theme-toggle');
const autoThemeToggle = document.getElementById('auto-theme-toggle');

// Settings state
let settings = {
    theme: 'light', // 'light', 'dark', 'auto'
    dayStartTime: {
        time: '06:00'
    }
};

// Firebase listener for real-time updates
let settingsListener = null;

// Initialize settings
async function initializeSettings() {
    // تحقق من أننا في صفحة الإعدادات قبل التهيئة
    const settingsPage = document.getElementById('settings-page');
    if (!settingsPage || settingsPage.classList.contains('hidden')) {
        return; // لا نكون في صفحة الإعدادات، لا نحتاج للتهيئة
    }
    
    // Show loading state for settings page
    showSettingsLoading();
    
    try {
        await loadSettings();
        applySettings();
        setupEventListeners();
        // تأكد من تحديث عرض وقت بدء اليوم عند التهيئة
        updateDayStartTimeDisplay();
        hideSettingsLoading();
    } catch (error) {
        console.error('Error initializing settings:', error);
        hideSettingsLoading();
    }
}

// Load settings from Firebase فقط
export async function loadSettings() {
    if (auth.currentUser) {
        try {
            const userSettingsRef = doc(db, 'users', auth.currentUser.uid, 'settings', 'preferences');
            const userSettingsDoc = await getDoc(userSettingsRef);
            if (userSettingsDoc.exists()) {
                const firebaseSettings = userSettingsDoc.data();
                // دمج الإعدادات مع الحفاظ على القيم الافتراضية
                settings = {
                    theme: firebaseSettings.theme || settings.theme,
                    dayStartTime: {
                        time: firebaseSettings.dayStartTime?.time || settings.dayStartTime.time
                    }
                };
            }
        } catch (error) {
            console.error('Error loading settings from Firebase:', error);
            showErrorToast('حدث خطأ في تحميل الإعدادات من السحابة');
        }
    } else {
        // لا تعرض رسالة الخطأ إلا إذا كان المستخدم في صفحة الإعدادات
        const settingsPage = document.getElementById('settings-page');
        if (settingsPage && !settingsPage.classList.contains('hidden')) {
            showErrorToast('يجب تسجيل الدخول لتحميل الإعدادات من السحابة');
        }
    }
    // Check system preference for auto theme
    if (settings.theme === 'auto') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.classList.toggle('dark', prefersDark);
    }
}

// Save settings to Firebase فقط
async function saveSettings() {
    if (auth.currentUser) {
        try {
            const userSettingsRef = doc(db, 'users', auth.currentUser.uid, 'settings', 'preferences');
            await setDoc(userSettingsRef, settings);
            showSuccessToast('تم حفظ الإعدادات بنجاح');
        } catch (error) {
            console.error('Error saving settings to Firebase:', error);
            showErrorToast('حدث خطأ في حفظ الإعدادات في السحابة');
            throw error;
        }
    } else {
        // لا تعرض رسالة الخطأ إلا إذا كان المستخدم في صفحة الإعدادات
        const settingsPage = document.getElementById('settings-page');
        if (settingsPage && !settingsPage.classList.contains('hidden')) {
            showErrorToast('يجب تسجيل الدخول لحفظ الإعدادات في السحابة');
        }
    }
}

// Apply current settings to UI
function applySettings() {
    // Apply theme
    if (settings.theme === 'dark') {
        document.documentElement.classList.add('dark');
        updateThemeToggle(true);
    } else if (settings.theme === 'light') {
        document.documentElement.classList.remove('dark');
        updateThemeToggle(false);
    } else if (settings.theme === 'auto') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.classList.toggle('dark', prefersDark);
        updateThemeToggle(prefersDark);
    }
    // Apply auto theme setting
    updateAutoThemeToggle(settings.theme === 'auto');
    // تعطيل زر الوضع الليلي إذا كان auto
    if (themeToggle) {
        if (settings.theme === 'auto') {
            themeToggle.disabled = true;
            themeToggle.classList.add('opacity-50', 'cursor-not-allowed');
        } else {
            themeToggle.disabled = false;
            themeToggle.classList.remove('opacity-50', 'cursor-not-allowed');
        }
    }
    // Apply day start time - تحديث عرض وقت بدء اليوم دائماً
    updateDayStartTimeDisplay();
}

// Update theme toggle button state
function updateThemeToggle(isDark) {
    const sunIcon = document.querySelector('#theme-toggle .toggle-icon.sun');
    const moonIcon = document.querySelector('#theme-toggle .toggle-icon.moon');
    const btn = document.getElementById('theme-toggle');
    
    // تحقق من وجود العناصر قبل استخدامها
    if (!btn) return;
    
    if (isDark) {
        if (sunIcon) sunIcon.style.display = 'none';
        if (moonIcon) moonIcon.style.display = '';
        btn.classList.add('active');
    } else {
        if (sunIcon) sunIcon.style.display = '';
        if (moonIcon) moonIcon.style.display = 'none';
        btn.classList.remove('active');
    }
}

// Update auto theme toggle button state
function updateAutoThemeToggle(isAuto) {
    const btn = document.getElementById('auto-theme-toggle');
    
    // تحقق من وجود العنصر قبل استخدامه
    if (!btn) return;
    
    if (isAuto) {
        btn.classList.add('active');
        btn.setAttribute('aria-checked', 'true');
    } else {
        btn.classList.remove('active');
        btn.setAttribute('aria-checked', 'false');
    }
}

// دالة مساعدة لتحويل الوقت إلى تنسيق 12 ساعة مع صباحاً/مساءً
function formatTime12HourArabic(time24) {
    if (!/^\d{2}:\d{2}$/.test(time24)) return time24;
    let [hour, minute] = time24.split(":").map(Number);
    let period = hour < 12 ? 'صباحاً' : 'مساءً';
    let hour12 = hour % 12;
    if (hour12 === 0) hour12 = 12;
    return `${hour12}:${minute.toString().padStart(2, '0')} ${period}`;
}

// Update day start time display
function updateDayStartTimeDisplay() {
    const dayStartTimeDisplay = document.getElementById('current-day-start-display');
    if (!dayStartTimeDisplay) return;

    if (!settings.dayStartTime || !settings.dayStartTime.time) {
        dayStartTimeDisplay.textContent = formatTime12HourArabic('06:00');
        return;
    }

    // عرض الوقت بتنسيق 12 ساعة مع صباحاً/مساءً
    dayStartTimeDisplay.textContent = formatTime12HourArabic(settings.dayStartTime.time);
    // تم حذف معلومات التصحيح
}

// Setup event listeners
let themeToggleListenerAdded = false;
let autoThemeToggleListenerAdded = false;
function setupEventListeners() {
    // تحقق من أننا في صفحة الإعدادات قبل إعداد event listeners
    const settingsPage = document.getElementById('settings-page');
    if (!settingsPage || settingsPage.classList.contains('hidden')) {
        return; // لا نكون في صفحة الإعدادات، لا نحتاج لإعداد event listeners
    }

    // Theme toggle
    const freshThemeToggle = document.getElementById('theme-toggle');
    if (freshThemeToggle && !themeToggleListenerAdded) {
        freshThemeToggle.addEventListener('click', async () => {
            if (settings.theme === 'auto') {
                settings.theme = 'light';
            } else if (settings.theme === 'light') {
                settings.theme = 'dark';
            } else {
                settings.theme = 'light';
            }
            applySettings();
            await saveSettings();
        });
        themeToggleListenerAdded = true;
    }
    // Auto theme toggle
    const freshAutoThemeToggle = document.getElementById('auto-theme-toggle');
    if (freshAutoThemeToggle && !autoThemeToggleListenerAdded) {
        freshAutoThemeToggle.addEventListener('click', async () => {
            if (settings.theme === 'auto') {
                settings.theme = 'light';
            } else {
                settings.theme = 'auto';
            }
            applySettings();
            await saveSettings();
        });
        autoThemeToggleListenerAdded = true;
    }
    // Listen for system theme changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        if (settings.theme === 'auto') {
            document.documentElement.classList.toggle('dark', e.matches);
            updateThemeToggle(e.matches);
        }
    });
}

// Show settings loading state
function showSettingsLoading() {
    // Check if we're on the settings page
    const settingsPage = document.getElementById('settings-page');
    if (!settingsPage) return;
    
    // Create loading overlay
    const loadingOverlay = document.createElement('div');
    loadingOverlay.id = 'settings-loading-overlay';
    loadingOverlay.className = 'fixed inset-0 bg-white bg-opacity-90 dark:bg-gray-900 dark:bg-opacity-90 z-50 flex items-center justify-center';
    loadingOverlay.innerHTML = `
        <div class="flex flex-col items-center">
            <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mb-4"></div>
            <p class="text-gray-600 dark:text-gray-300 text-lg">جاري تحميل الإعدادات...</p>
        </div>
    `;
    
    document.body.appendChild(loadingOverlay);
}

// Hide settings loading state
function hideSettingsLoading() {
    const loadingOverlay = document.getElementById('settings-loading-overlay');
    if (loadingOverlay) {
        loadingOverlay.remove();
    }
}

// Show success toast notification
function showSuccessToast(message) {
    // إزالة أي Toast أخضر قديم
    const oldToast = document.querySelector('.fixed.top-4.right-4.bg-green-500');
    if (oldToast) oldToast.remove();
    // Create toast element
    const toast = document.createElement('div');
    toast.className = 'fixed top-4 right-4 bg-green-500 text-white px-6 py-4 rounded-lg shadow-lg z-50 transform transition-all duration-300 translate-x-full flex items-center';
    toast.innerHTML = `
        <div class="flex items-center">
            <svg class="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path>
            </svg>
            <span>${message}</span>
        </div>
    `;
    
    document.body.appendChild(toast);
    
    // Animate in
    setTimeout(() => {
        toast.classList.remove('translate-x-full');
    }, 100);
    
    // Animate out and remove
    setTimeout(() => {
        toast.classList.add('translate-x-full');
        setTimeout(() => {
            if (document.body.contains(toast)) {
                document.body.removeChild(toast);
            }
        }, 300);
    }, 3000);
}

// Show error toast notification
function showErrorToast(message) {
    // Create toast element
    const toast = document.createElement('div');
    toast.className = 'fixed top-4 right-4 bg-red-500 text-white px-6 py-4 rounded-lg shadow-lg z-50 transform transition-all duration-300 translate-x-full flex items-center';
    toast.innerHTML = `
        <div class="flex items-center">
            <svg class="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"></path>
            </svg>
            <span>${message}</span>
        </div>
    `;
    
    document.body.appendChild(toast);
    
    // Animate in
    setTimeout(() => {
        toast.classList.remove('translate-x-full');
    }, 100);
    
    // Animate out and remove
    setTimeout(() => {
        toast.classList.add('translate-x-full');
        setTimeout(() => {
            if (document.body.contains(toast)) {
                document.body.removeChild(toast);
            }
        }, 300);
    }, 4000);
}

// Export functions
export function getSettings() {
    return settings;
}

export async function setTheme(theme) {
    settings.theme = theme;
    applySettings();
    await saveSettings();
}

// دالة لتحديث عرض وقت بدء اليوم من السحابة
export async function refreshDayStartTimeDisplay() {
    try {
        // إعادة تحميل الإعدادات من Firebase
        await loadSettings();
        // تحديث العرض
        updateDayStartTimeDisplay();
    } catch (error) {
        console.error('Error refreshing day start time display:', error);
    }
}

// دالة لبدء مراقبة التغييرات في الإعدادات من Firebase
function startSettingsListener() {
    if (!auth.currentUser) return;
    
    // إيقاف المراقب السابق إذا كان موجوداً
    if (settingsListener) {
        settingsListener();
        settingsListener = null;
    }
    
    const userSettingsRef = doc(db, 'users', auth.currentUser.uid, 'settings', 'preferences');
    
    settingsListener = onSnapshot(userSettingsRef, (doc) => {
        if (doc.exists()) {
            const firebaseSettings = doc.data();
            // تحديث الإعدادات المحلية مع الحفاظ على القيم الافتراضية
            settings = {
                theme: firebaseSettings.theme || settings.theme,
                dayStartTime: {
                    time: firebaseSettings.dayStartTime?.time || settings.dayStartTime.time
                }
            };
            
            // تحديث العرض إذا كنا في صفحة الإعدادات
            const settingsPage = document.getElementById('settings-page');
            if (settingsPage && !settingsPage.classList.contains('hidden')) {
                updateDayStartTimeDisplay();
            }
            
            // تحديث Dashboard إذا كنا في الصفحة الرئيسية
            const dashboardContainer = document.getElementById('dashboard-container');
            if (dashboardContainer && !dashboardContainer.classList.contains('hidden')) {
                // استيراد وتحديث Dashboard
                import('./dashboard.js').then(dashboardModule => {
                    dashboardModule.refreshDashboardData(auth.currentUser.uid);
                }).catch(error => {
                    console.error('Error refreshing dashboard:', error);
                });
            }
            
            // تحديث صفحة الفواتير إذا كنا فيها
            const invoicesPage = document.getElementById('invoices-page');
            if (invoicesPage && !invoicesPage.classList.contains('hidden')) {
                // استيراد وتحديث الفواتير
                import('./invoices.js').then(invoicesModule => {
                    invoicesModule.loadInvoicesPage(auth.currentUser.uid);
                }).catch(error => {
                    console.error('Error refreshing invoices:', error);
                });
            }
        }
    }, (error) => {
        console.error('Error listening to settings changes:', error);
    });
}

// دالة لإيقاف مراقبة التغييرات
export function stopSettingsListener() {
    if (settingsListener) {
        settingsListener();
        settingsListener = null;
    }
}

// تصدير دالة بدء المراقبة للاستخدام في ملفات أخرى
export { startSettingsListener };

// Function to load settings when settings page is opened
export async function loadSettingsForPage() {
    // تحقق من أننا في صفحة الإعدادات
    const settingsPage = document.getElementById('settings-page');
    if (!settingsPage || settingsPage.classList.contains('hidden')) {
        return; // لا نكون في صفحة الإعدادات
    }
    
    showSettingsLoading();
    
    try {
        await loadSettings();
        applySettings();
        setupEventListeners();
        // تأكد من تحديث عرض وقت بدء اليوم دائماً عند فتح صفحة الإعدادات
        updateDayStartTimeDisplay();
        
        // بدء مراقبة التغييرات في الإعدادات
        startSettingsListener();
        
        hideSettingsLoading();
    } catch (error) {
        console.error('Error loading settings for page:', error);
        hideSettingsLoading();
    }
}

// --- دوال المودال الجديد لوقت بدء اليوم ---

document.addEventListener('DOMContentLoaded', () => {
    const openModalBtn = document.getElementById('open-day-start-modal');
    const modal = document.getElementById('new-day-start-modal');
    const saveBtn = document.getElementById('save-new-day-start');
    const cancelBtn = document.getElementById('cancel-new-day-start');
    const timeInput = document.getElementById('new-day-start-time-input');
    const display = document.getElementById('current-day-start-display');

    // تحقق من وجود كل العناصر المطلوبة قبل تنفيذ أي شيء
    if (!openModalBtn || !modal || !saveBtn || !cancelBtn || !timeInput || !display) return;

    // تحديث عرض الوقت الحالي عند تحميل الصفحة
    function updateDayStartDisplay() {
        if (settings.dayStartTime && settings.dayStartTime.time) {
            display.textContent = formatTime12HourArabic(settings.dayStartTime.time);
            timeInput.value = settings.dayStartTime.time;
        } else {
            display.textContent = formatTime12HourArabic('06:00');
            timeInput.value = '06:00';
        }
        // تحديث العرض الرئيسي أيضاً
        updateDayStartTimeDisplay();
    }

    // فتح المودال
    openModalBtn.addEventListener('click', () => {
        updateDayStartDisplay();
        modal.style.display = 'flex';
    });
    // إغلاق المودال
    cancelBtn.addEventListener('click', () => {
        modal.style.display = 'none';
    });
    // حفظ الوقت الجديد
    saveBtn.addEventListener('click', async () => {
        const newTime = timeInput.value;
        if (!/^\d{2}:\d{2}$/.test(newTime)) {
            alert('الرجاء اختيار وقت صحيح');
            return;
        }
        settings.dayStartTime = { time: newTime };
        await saveSettings();
        updateDayStartDisplay();
        updateDayStartTimeDisplay(); // تحديث العرض الرئيسي
        modal.style.display = 'none';
    });

    // عند تحميل الصفحة أو تغيير الإعدادات
    updateDayStartDisplay();
}); 