// Charts Logic
import { formatCurrency } from './dashboard.js';
import { getSettings } from './settings.js';

let salesChartInstance = null;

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
        return { hour: 6, minute: 0 };
    }
    
    const { time } = settings.dayStartTime;
    const [hour, minute] = time.split(':').map(Number);
    
    // الوقت محفوظ بتنسيق 24 ساعة، لذا لا نحتاج للتحويل
    let adjustedHour = hour;
    
    return { hour: adjustedHour, minute };
}

// Helper function to get the start of a specific business day
function getBusinessDayStartForDate(date) {
    const { hour: dayStartHour, minute: dayStartMinute } = getDayStartTime();
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), dayStartHour, dayStartMinute);
}

export function updateSalesChart(invoices) {
    const ctx = document.getElementById('salesChart').getContext('2d');
    const labels = [];
    const data = [];

    // Prepare data for the last 7 days using business day start time
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dayStr = d.toLocaleDateString('ar-EG', { weekday: 'short', day: 'numeric' });
        labels.push(dayStr);

        const businessDayStart = getBusinessDayStartForDate(d);
        const businessDayEnd = new Date(businessDayStart.getTime() + 24 * 60 * 60 * 1000);
        const dailyTotal = invoices
            .filter(inv => {
                const invoiceDate = getDateForFilter(inv.created_at);
                if (!invoiceDate) return false;
                return invoiceDate >= businessDayStart && invoiceDate < businessDayEnd;
            })
            .reduce((sum, inv) => sum + inv.total_amount, 0);
        
        data.push(dailyTotal);
    }
    
    if(salesChartInstance) {
        salesChartInstance.destroy();
    }

    salesChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'إجمالي المبيعات',
                data: data,
                borderColor: 'rgba(59, 130, 246, 1)',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                fill: true,
                tension: 0.4,
                pointBackgroundColor: 'rgba(59, 130, 246, 1)',
                pointBorderColor: '#fff',
                pointHoverRadius: 7,
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: 'rgba(59, 130, 246, 1)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return value + ' $';
                        }
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    rtl: true,
                    xAlign: 'center',
                    yAlign: 'bottom',
                    backgroundColor: '#1e293b',
                    titleFont: { family: 'Cairo' },
                    bodyFont: { family: 'Cairo' },
                    callbacks: {
                        label: function(context) {
                            return `المبيعات: ${formatCurrency(context.raw)}`;
                        }
                    }
                }
            }
        }
    });
} 