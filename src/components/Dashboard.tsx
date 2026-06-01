import React from 'react';
import type { Book, Session, ReadingGoal } from '../types';
import { Flame, Clock, BookOpen, Layers, Award } from 'lucide-react';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip as ChartTooltip,
  Legend,
  ArcElement,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  ChartTooltip,
  Legend,
  ArcElement
);

interface DashboardProps {
  books: Book[];
  sessions: Session[];
  goal: ReadingGoal;
}

export const Dashboard: React.FC<DashboardProps> = ({ books, sessions, goal }) => {
  // 1. Calculate General KPI Totals
  const currentYear = new Date().getFullYear();
  const totalBooks = books.length;
  const readingBooks = books.filter(b => b.status === 'reading').length;
  // Annual goal should only count books finished in the current year
  const completedThisYear = books.filter(
    b => b.status === 'completed' && b.dateCompleted && new Date(b.dateCompleted).getFullYear() === currentYear,
  ).length;
  
  const totalTimeReadMins = sessions.reduce((acc, s) => acc + s.duration, 0);
  const totalHours = Math.floor(totalTimeReadMins / 60);
  const remainingMins = totalTimeReadMins % 60;
  const totalTimeStr = totalHours > 0 ? `${totalHours} sa ${remainingMins} dk` : `${remainingMins} dk`;
  
  const totalPagesRead = sessions.reduce((acc, s) => acc + s.pagesRead, 0);
  
  // Calculate average reading speed (pages per minute)
  const averageSpeed = totalTimeReadMins > 0 ? (totalPagesRead / totalTimeReadMins).toFixed(1) : '0';

  // 2. Calculate Streaks
  // Use UTC date strings to stay consistent with how sessions store their `date` (toISOString)
  const toDateStr = (d: Date) => d.toISOString().split('T')[0];
  const readingDates = new Set(sessions.map(s => s.date));

  const calculateStreak = (): number => {
    if (readingDates.size === 0) return 0;

    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setUTCDate(today.getUTCDate() - 1);

    // Streak only counts if the user read today or yesterday
    const hasReadToday = readingDates.has(toDateStr(today));
    if (!hasReadToday && !readingDates.has(toDateStr(yesterday))) return 0;

    // Count consecutive days backwards from the most recent active day
    const cursor = hasReadToday ? today : yesterday;
    let streak = 0;
    while (readingDates.has(toDateStr(cursor))) {
      streak++;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }

    return streak;
  };

  const currentStreak = calculateStreak();

  // 3. Reconstruct Year Heatmap Data
  const getHeatmapData = () => {
    const data: { dateStr: string; minutes: number; dayOfWeek: number }[] = [];
    const today = new Date();
    
    // Start from 364 days ago (to complete a 52-week year grid ending on today)
    const startDate = new Date();
    startDate.setDate(today.getDate() - 364);
    
    // Iterate from startDate to today
    const currentDate = new Date(startDate);
    while (currentDate <= today) {
      const dateStr = currentDate.toISOString().split('T')[0];
      // Sum minutes read on this day
      const dailyMinutes = sessions
        .filter(s => s.date === dateStr)
        .reduce((sum, s) => sum + s.duration, 0);
        
      data.push({
        dateStr,
        minutes: dailyMinutes,
        dayOfWeek: currentDate.getDay(),
      });
      
      currentDate.setDate(currentDate.getDate() + 1);
    }
    return data;
  };

  const heatmapDays = getHeatmapData();

  // Structure heatmap into columns representing weeks
  const weeks: typeof heatmapDays[] = [];
  let currentWeek: typeof heatmapDays = [];
  
  // To line up grid correctly, pad the start of the first week
  const firstDayOfWeek = heatmapDays[0]?.dayOfWeek || 0;
  for (let i = 0; i < firstDayOfWeek; i++) {
    currentWeek.push({ dateStr: '', minutes: 0, dayOfWeek: i });
  }

  heatmapDays.forEach(day => {
    currentWeek.push(day);
    if (day.dayOfWeek === 6) { // End of week (Saturday)
      weeks.push(currentWeek);
      currentWeek = [];
    }
  });
  
  if (currentWeek.length > 0) {
    weeks.push(currentWeek);
  }

  const getHeatmapColorClass = (mins: number) => {
    if (mins === 0) return 'level-0';
    if (mins <= 15) return 'level-1';
    if (mins <= 30) return 'level-2';
    if (mins <= 60) return 'level-3';
    return 'level-4';
  };

  // 4. Generate Monthly Chart Data
  const getMonthlyData = () => {
    const months = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    const monthlyMinutes = new Array(12).fill(0);

    sessions.forEach(s => {
      const date = new Date(s.timestamp || s.date);
      // Only aggregate the current year so months from different years don't get mixed
      if (date.getFullYear() !== currentYear) return;
      const monthIdx = date.getMonth();
      monthlyMinutes[monthIdx] += s.duration;
    });

    return {
      labels: months,
      datasets: [
        {
          label: `Okuma Süresi (Dakika) - ${currentYear}`,
          data: monthlyMinutes,
          backgroundColor: 'rgba(99, 102, 241, 0.75)',
          borderColor: 'rgba(99, 102, 241, 1)',
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    };
  };

  const monthlyChartData = getMonthlyData();

  // 5. Generate Formats Doughnut Chart Data
  const getFormatData = () => {
    const formats = { kobo: 0, xteink: 0, manual: 0 };
    books.forEach(b => {
      formats[b.format] = (formats[b.format] || 0) + 1;
    });

    return {
      labels: ['Kobo e-Reader', 'Xteink e-Ink', 'Manuel Giriş'],
      datasets: [
        {
          data: [formats.kobo, formats.xteink, formats.manual],
          backgroundColor: [
            'rgba(6, 182, 212, 0.75)',  // Cyan
            'rgba(245, 158, 11, 0.75)', // Amber
            'rgba(99, 102, 241, 0.75)'  // Indigo
          ],
          borderColor: [
            'rgba(6, 182, 212, 1)',
            'rgba(245, 158, 11, 1)',
            'rgba(99, 102, 241, 1)'
          ],
          borderWidth: 1,
        },
      ],
    };
  };

  const formatChartData = getFormatData();

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: '#9ca3af',
          font: { family: 'Outfit' },
        },
      },
    },
    scales: {
      x: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { color: '#9ca3af', font: { family: 'Outfit' } },
      },
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { color: '#9ca3af', font: { family: 'Outfit' } },
      },
    },
  };

  const formatChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          color: '#9ca3af',
          font: { family: 'Outfit' },
        },
      },
    },
  };

  return (
    <div className="fade-in">
      {/* KPIs Grid */}
      <div className="stats-grid">
        <div className="card stat-card">
          <div className="stat-icon">
            <BookOpen size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-value">{totalBooks}</span>
            <span className="stat-label">Toplam Kitap ({readingBooks} Okunuyor)</span>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon">
            <Clock size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-value">{totalTimeStr}</span>
            <span className="stat-label">Toplam Okuma Süresi</span>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon">
            <Layers size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-value">{totalPagesRead}</span>
            <span className="stat-label">Toplam Okunan Sayfa</span>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon">
            <Flame size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-value">{currentStreak} gün</span>
            <span className="stat-label">Mevcut Okuma Serisi</span>
          </div>
        </div>
      </div>

      {/* Streaks & Annual Goal Card */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '30px' }}>
        <div className="card goal-card">
          <div className="flex-between">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '18px', fontWeight: 600 }}>
              <Award color="var(--success)" size={20} />
              {currentYear} Okuma Hedefi
            </h3>
            <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
              {completedThisYear} / {goal.annualTarget} Kitap
            </span>
          </div>
          <div className="goal-progress-bar">
            <div
              className="goal-progress"
              style={{ width: `${Math.min(100, (completedThisYear / goal.annualTarget) * 100)}%` }}
            />
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Yıllık hedefinize ulaşmak için %{Math.round((completedThisYear / goal.annualTarget) * 100) || 0} tamamladınız. Harika gidiyorsunuz!
          </p>
        </div>

        <div className="card goal-card">
          <div className="flex-between">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '18px', fontWeight: 600 }}>
              <Flame color="var(--warning)" size={20} />
              Günlük Okuma Hedefi
            </h3>
            <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
              Hedef: {goal.dailyMinutesTarget} Dakika
            </span>
          </div>
          <p style={{ fontSize: '14px', lineHeight: 1.5 }}>
            Günlük hedefinizi tamamlamak, düzenli okuma alışkanlığı kazanmanıza ve kitaplarınızı daha hızlı bitirmenize yardımcı olur.
          </p>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', borderTop: '1px solid var(--card-border)', paddingTop: '10px', marginTop: 'auto' }}>
            Ortalama Okuma Hızı: <strong>{averageSpeed} sayfa/dakika</strong>
          </div>
        </div>
      </div>

      {/* Reading Heatmap */}
      <div className="card heatmap-card">
        <h3 className="chart-title" style={{ marginBottom: '15px' }}>Okuma Takvimi (Son 1 Yıl)</h3>
        <div className="heatmap-grid">
          {/* Months Headers Row */}
          <div className="heatmap-months">
            {weeks.map((week, weekIdx) => {
              // Show month label only at the start of weeks
              const firstDay = week.find(d => d.dateStr !== '');
              if (firstDay && new Date(firstDay.dateStr).getDate() <= 7) {
                const monthName = new Date(firstDay.dateStr).toLocaleString('tr-TR', { month: 'short' });
                return <span key={weekIdx} className="heatmap-month-label">{monthName}</span>;
              }
              return <span key={weekIdx} style={{ width: '14px' }} />;
            })}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {[0, 1, 2, 3, 4, 5, 6].map(dayOfWeek => {
              const dayLabels = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
              return (
                <div key={dayOfWeek} className="heatmap-row">
                  <span className="heatmap-day-label">
                    {dayOfWeek % 2 === 1 ? dayLabels[dayOfWeek] : ''}
                  </span>
                  <div className="heatmap-days">
                    {weeks.map((week, weekIdx) => {
                      const day = week[dayOfWeek];
                      if (!day || day.dateStr === '') {
                        return <div key={weekIdx} className="heatmap-cell" style={{ opacity: 0 }} />;
                      }
                      
                      const dateObj = new Date(day.dateStr);
                      const formattedDate = dateObj.toLocaleDateString('tr-TR', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric'
                      });
                      const tooltipText = `${day.minutes} dakika okundu • ${formattedDate}`;

                      return (
                        <div
                          key={weekIdx}
                          className={`heatmap-cell ${getHeatmapColorClass(day.minutes)}`}
                          data-tooltip={tooltipText}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="heatmap-legend">
          <span>Daha Az</span>
          <div className="legend-cells">
            <div className="heatmap-cell level-0" data-tooltip="0 dakika" />
            <div className="heatmap-cell level-1" data-tooltip="1-15 dakika" />
            <div className="heatmap-cell level-2" data-tooltip="16-30 dakika" />
            <div className="heatmap-cell level-3" data-tooltip="31-60 dakika" />
            <div className="heatmap-cell level-4" data-tooltip=">60 dakika" />
          </div>
          <span>Daha Çok</span>
        </div>
      </div>

      {/* Visual Charts */}
      <div className="chart-row">
        <div className="card chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Aylık Okuma Dağılımı ({currentYear})</h3>
          </div>
          <div className="chart-wrapper">
            <Bar data={monthlyChartData} options={chartOptions} />
          </div>
        </div>

        <div className="card chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Cihaz / Format Dağılımı</h3>
          </div>
          <div className="chart-wrapper">
            <Doughnut data={formatChartData} options={formatChartOptions} />
          </div>
        </div>
      </div>
    </div>
  );
};
