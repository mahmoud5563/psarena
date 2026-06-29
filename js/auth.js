// Authentication Logic
import { auth } from './firebase-config.js';
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { initializeNavigation } from './navigation.js';

// حماية فورية لصفحة index.html
if (window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/')) {
    // إخفاء محتوى لوحة التحكم حتى يتم التحقق من حالة تسجيل الدخول
    const dashboardContainer = document.getElementById('dashboard-container');
    if (dashboardContainer) {
        dashboardContainer.classList.add('hidden');
    }
    
    // إظهار شاشة التحميل
    const dashboardLoading = document.getElementById('dashboard-loading');
    if (dashboardLoading) {
        dashboardLoading.classList.remove('hidden');
    }
}

// حماية فورية لصفحة login.html
if (window.location.pathname.endsWith('login.html')) {
    // إظهار شاشة التحميل في صفحة تسجيل الدخول
    const body = document.body;
    if (body) {
        const loadingDiv = document.createElement('div');
        loadingDiv.id = 'login-loading';
        loadingDiv.className = 'fixed inset-0 bg-white z-50 flex items-center justify-center';
        loadingDiv.innerHTML = `
            <div class="text-center">
                <div class="loading-spinner mx-auto mb-4" style="width: 40px; height: 40px;"></div>
                <p class="text-slate-600 font-semibold">جاري التحقق من حالة تسجيل الدخول...</p>
            </div>
        `;
        body.appendChild(loadingDiv);
    }
}

// DOM Elements - تحقق من وجود العناصر قبل استخدامها
const loginContainer = document.getElementById('login-container');
const dashboardContainer = document.getElementById('dashboard-container');
const dashboardLoading = document.getElementById('dashboard-loading');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const loginButton = document.getElementById('login-button');
const loginText = document.getElementById('login-text');
const loginSpinner = document.getElementById('login-spinner');
const logoutButton = document.getElementById('logout-button');
const userDisplayName = document.getElementById('user-display-name');

// Mobile sidebar elements - تحقق من وجود العناصر قبل استخدامها
const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
const sidebar = document.getElementById('sidebar');
const closeSidebar = document.getElementById('close-sidebar');

// Authentication Logic - تحقق من وجود loginForm قبل إضافة event listener
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = loginForm.email.value;
        const password = loginForm.password.value;
        if (loginError) loginError.textContent = '';

        // Show loading state
        if (loginButton) loginButton.disabled = true;
        if (loginText) loginText.classList.add('hidden');
        if (loginSpinner) loginSpinner.classList.remove('hidden');

        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;
            console.log('User signed in:', user.uid);
            // إذا كنا في صفحة login.html، حوّل المستخدم إلى index.html
            if (window.location.pathname.endsWith('login.html')) {
                window.location.href = 'index.html';
            }
        } catch (error) {
            if (loginError) loginError.textContent = 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
            console.error("Login Error:", error);
            // Reset loading state on error
            if (loginButton) loginButton.disabled = false;
            if (loginText) loginText.classList.remove('hidden');
            if (loginSpinner) loginSpinner.classList.add('hidden');
        }
    });
}

// تحقق من وجود logoutButton قبل إضافة event listener
if (logoutButton) {
    logoutButton.addEventListener('click', () => {
        // إيقاف مراقبة الإعدادات قبل تسجيل الخروج
        import('./settings.js').then(settingsModule => {
            settingsModule.stopSettingsListener();
        }).catch(error => {
            console.error('Error stopping settings listener:', error);
        });
        
        signOut(auth);
    });
}

// Mobile sidebar functionality - تحقق من وجود العناصر قبل استخدامها
if (mobileMenuToggle) {
    mobileMenuToggle.addEventListener('click', () => {
        if (sidebar) sidebar.classList.add('open');
        // Add overlay
        const overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay';
        overlay.id = 'sidebar-overlay';
        document.body.appendChild(overlay);
        
        setTimeout(() => {
            overlay.classList.add('active');
        }, 10);
        
        overlay.addEventListener('click', closeSidebarHandler);
    });
}

if (closeSidebar) {
    closeSidebar.addEventListener('click', closeSidebarHandler);
}

function closeSidebarHandler() {
    if (sidebar) sidebar.classList.remove('open');
    const overlay = document.getElementById('sidebar-overlay');
    if (overlay) {
        overlay.classList.remove('active');
        setTimeout(() => {
            overlay.remove();
        }, 300);
    }
}

// Auth state observer
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User is signed in
        if (loginContainer) loginContainer.classList.add('hidden');
        if (dashboardLoading) dashboardLoading.classList.remove('hidden');
        if (userDisplayName) userDisplayName.textContent = user.displayName || user.email;
        
        // Initialize navigation and dashboard - فقط إذا كنا في index.html
        if (window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/')) {
            initializeNavigation(user.uid);
            
            // Load settings first, then dashboard
            import('./settings.js').then(settingsModule => {
                return settingsModule.loadSettings().then(() => {
                    // Start settings listener for real-time updates
                    settingsModule.startSettingsListener();
                    
                    // Import and call dashboard functions after settings are loaded
                    return import('./dashboard.js').then(dashboardModule => {
                        return dashboardModule.fetchAndDisplayData(user.uid);
                    });
                });
            }).then(() => {
                // Hide loading and show dashboard
                if (dashboardLoading) dashboardLoading.classList.add('hidden');
                if (dashboardContainer) dashboardContainer.classList.remove('hidden');
            }).catch((error) => {
                console.error("Error loading dashboard:", error);
                if (dashboardLoading) dashboardLoading.classList.add('hidden');
                if (dashboardContainer) dashboardContainer.classList.remove('hidden');
            });
        }
        
        // إذا كان المستخدم مسجل دخول وهو في صفحة login.html، وجهه إلى index.html
        if (window.location.pathname.endsWith('login.html')) {
            window.location.href = 'index.html';
        } else {
            // إزالة شاشة التحميل من صفحة login.html إذا لم يتم التوجيه
            const loginLoading = document.getElementById('login-loading');
            if (loginLoading) {
                loginLoading.remove();
            }
        }
    } else {
        // User is signed out
        if (loginContainer) loginContainer.classList.remove('hidden');
        if (dashboardContainer) dashboardContainer.classList.add('hidden');
        if (dashboardLoading) dashboardLoading.classList.add('hidden');
        if (sidebar) sidebar.classList.remove('open');
        const overlay = document.getElementById('sidebar-overlay');
        if (overlay) {
            overlay.remove();
        }
        
        // Reset login button state
        if (loginButton) loginButton.disabled = false;
        if (loginText) loginText.classList.remove('hidden');
        if (loginSpinner) loginSpinner.classList.add('hidden');
        
        // إزالة شاشة التحميل من صفحة login.html
        const loginLoading = document.getElementById('login-loading');
        if (loginLoading) {
            loginLoading.remove();
        }
        
        // حماية صفحة index.html - توجيه المستخدم إلى صفحة تسجيل الدخول
        if (window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/')) {
            // تأخير قصير للتأكد من أن الصفحة تم تحميلها بالكامل
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 100);
        }
    }
});

// Initial call to render icons
if (typeof lucide !== 'undefined') {
    lucide.createIcons();
} else {
    console.log("Lucide not loaded, icons may not display properly");
} 