// Navigation Logic
import { fetchAndDisplayData } from './dashboard.js';
import { loadInvoicesPage } from './invoices.js';
import { loadSettingsForPage, stopSettingsListener, startSettingsListener } from './settings.js';

// Navigation elements
const navDashboard = document.getElementById('nav-dashboard');
const navInvoices = document.getElementById('nav-invoices');
const navSettings = document.getElementById('nav-settings');
const dashboardPage = document.getElementById('dashboard-page');
const invoicesPage = document.getElementById('invoices-page');
const settingsPage = document.getElementById('settings-page');
const mobilePageTitle = document.getElementById('mobile-page-title');
const desktopPageTitle = document.getElementById('desktop-page-title');

// Current page state
let currentPage = 'dashboard';
let currentUserId = null;

// Navigation functions
export function navigateToDashboard() {
    currentPage = 'dashboard';
    
    // تحقق من وجود العناصر قبل استخدامها
    if (dashboardPage) dashboardPage.classList.remove('hidden');
    if (invoicesPage) invoicesPage.classList.add('hidden');
    if (settingsPage) settingsPage.classList.add('hidden');
    
    // إيقاف مراقبة الإعدادات عند الانتقال من صفحة الإعدادات
    stopSettingsListener();
    
    // Update navigation styles
    updateNavigationStyles();
    
    // Update page titles
    if (mobilePageTitle) mobilePageTitle.textContent = 'لوحة التحكم';
    if (desktopPageTitle) desktopPageTitle.textContent = 'لوحة التحكم الرئيسية';
    
    // تأكد من تحميل الإعدادات قبل تحميل لوحة التحكم
    import('./settings.js').then(settingsModule => {
        return settingsModule.loadSettings().then(() => {
            // Import and call dashboard functions after settings are loaded
            return import('./dashboard.js').then(dashboardModule => {
                if (currentUserId) {
                    return dashboardModule.fetchAndDisplayData(currentUserId);
                }
            });
        });
    }).catch(error => {
        console.error('Error loading settings for dashboard:', error);
        // Load dashboard data even if settings fail
        import('./dashboard.js').then(dashboardModule => {
            if (currentUserId) {
                dashboardModule.fetchAndDisplayData(currentUserId);
            }
        });
    });
    
    // Close mobile sidebar
    closeMobileSidebar();
}

export function navigateToInvoices() {
    currentPage = 'invoices';
    
    // تحقق من وجود العناصر قبل استخدامها
    if (dashboardPage) dashboardPage.classList.add('hidden');
    if (invoicesPage) invoicesPage.classList.remove('hidden');
    if (settingsPage) settingsPage.classList.add('hidden');
    
    // إيقاف مراقبة الإعدادات عند الانتقال من صفحة الإعدادات
    stopSettingsListener();
    
    // Update navigation styles
    updateNavigationStyles();
    
    // Update page titles
    if (mobilePageTitle) mobilePageTitle.textContent = 'الفواتير';
    if (desktopPageTitle) desktopPageTitle.textContent = 'إدارة الفواتير';
    
    // تأكد من تحميل الإعدادات قبل تحميل الفواتير
    import('./settings.js').then(settingsModule => {
        return settingsModule.loadSettings().then(() => {
            // Load invoices data
            if (currentUserId) {
                return loadInvoicesPage(currentUserId);
            }
        });
    }).catch(error => {
        console.error('Error loading settings for invoices:', error);
        // Load invoices data even if settings fail
        if (currentUserId) {
            loadInvoicesPage(currentUserId);
        }
    });
    
    // Close mobile sidebar
    closeMobileSidebar();
}

export function navigateToSettings() {
    currentPage = 'settings';
    
    // تحقق من وجود العناصر قبل استخدامها
    if (dashboardPage) dashboardPage.classList.add('hidden');
    if (invoicesPage) invoicesPage.classList.add('hidden');
    if (settingsPage) settingsPage.classList.remove('hidden');
    
    // Update navigation styles
    updateNavigationStyles();
    
    // Update page titles
    if (mobilePageTitle) mobilePageTitle.textContent = 'الإعدادات';
    if (desktopPageTitle) desktopPageTitle.textContent = 'إعدادات النظام';
    
    // Load settings from Firebase دائماً عند فتح صفحة الإعدادات
    loadSettingsForPage();
    
    // Close mobile sidebar
    closeMobileSidebar();
}

function updateNavigationStyles() {
    // Remove active styles from all nav links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('text-slate-700', 'bg-blue-50', 'border-blue-500');
        link.classList.add('text-slate-600');
    });
    
    // Add active styles to current page
    if (currentPage === 'dashboard' && navDashboard) {
        navDashboard.classList.remove('text-slate-600');
        navDashboard.classList.add('text-slate-700', 'bg-blue-50', 'border-blue-500');
    } else if (currentPage === 'invoices' && navInvoices) {
        navInvoices.classList.remove('text-slate-600');
        navInvoices.classList.add('text-slate-700', 'bg-blue-50', 'border-blue-500');
    } else if (currentPage === 'settings' && navSettings) {
        navSettings.classList.remove('text-slate-600');
        navSettings.classList.add('text-slate-700', 'bg-blue-50', 'border-blue-500');
    }
}

function closeMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    
    if (sidebar) {
        sidebar.classList.remove('open');
    }
    
    if (overlay) {
        overlay.classList.remove('active');
        setTimeout(() => {
            overlay.remove();
        }, 300);
    }
}

// Event listeners - تحقق من وجود العناصر قبل إضافة event listeners
if (navDashboard) {
    navDashboard.addEventListener('click', (e) => {
        e.preventDefault();
        navigateToDashboard();
    });
}

if (navInvoices) {
    navInvoices.addEventListener('click', (e) => {
        e.preventDefault();
        navigateToInvoices();
    });
}

if (navSettings) {
    navSettings.addEventListener('click', (e) => {
        e.preventDefault();
        navigateToSettings();
    });
}

// Export function to set current user
export function setCurrentUser(uid) {
    currentUserId = uid;
}

// Export function to initialize navigation
export function initializeNavigation(uid) {
    setCurrentUser(uid);
    navigateToDashboard();
} 