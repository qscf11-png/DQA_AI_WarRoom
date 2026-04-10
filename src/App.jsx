import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// Import background images to ensure correct asset paths after build
import bgHq from './assets/war_room_bg_hd.png';
import bgDqpm from './assets/bg_dqpm_hd.png';
import bgLabEng from './assets/bg_lab_eng_hd.png';
import bgLabTa from './assets/bg_lab_ta_hd.png';

const bgImages = {
  HQ: bgHq,
  DQPM: bgDqpm,
  LAB_ENG: bgLabEng,
  LAB_TA: bgLabTa
};

const DEPT_ORDER = ['DQPM', 'LAB_ENG', 'LAB_TA'];
const API_URL = '/api/data';

function App() {
  const fileInputRef = useRef(null);
  const adminPwdRef = useRef('');
  const [data, setData] = useState(null);
  const [activeSource, setActiveSource] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  // 工具詳情 Modal 狀態
  const [selectedToolMeta, setSelectedToolMeta] = useState(null); // { sourceId, taskId, toolIdx }
  // ROI 總覽 Modal 狀態
  const [showGlobalROI, setShowGlobalROI] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const DEPT_COLORS = {
    DQPM: '#00f2ff',
    LAB_ENG: '#ffbb00',
    LAB_TA: '#ff00ff'
  };

  useEffect(() => {
    fetch(API_URL)
      .then(res => res.json())
      .then(fetchedData => {
        setData(fetchedData);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch data:', err);
        setFetchError('API SERVER OFFLINE. BACKEND INITIALIZATION FAILED.');
        setLoading(false);
      });
  }, []);

  const handlePrevDept = () => {
    if (!activeSource) return;
    const currentIndex = DEPT_ORDER.indexOf(activeSource);
    const prevIndex = (currentIndex - 1 + DEPT_ORDER.length) % DEPT_ORDER.length;
    const nextDeptId = DEPT_ORDER[prevIndex];
    handleSourceSelect(nextDeptId);
  };

  const handleNextDept = () => {
    if (!activeSource) return;
    const currentIndex = DEPT_ORDER.indexOf(activeSource);
    const nextIndex = (currentIndex + 1) % DEPT_ORDER.length;
    const nextDeptId = DEPT_ORDER[nextIndex];
    handleSourceSelect(nextDeptId);
  };

  const handleSourceSelect = (deptId) => {
    setActiveSource(deptId);
    setSelectedTask(null);
    setIsEditing(false);
    if (data[deptId] && data[deptId].tasks.length > 0) {
      const categories = [...new Set(data[deptId].tasks.map(t => t.category))].sort();
      setSelectedCategory(categories[0]);
    } else {
      setSelectedCategory(null);
    }
  };

  // 動態計算邏輯
  const calculateDeptStats = (deptId) => {
    const tasks = data ? data[deptId].tasks : [];
    const total = tasks.length;
    // AI 高效益潛力：評估為「高效益可開發」或「半自動」的任務
    const aiPotentialTasks = tasks.filter(
      t => t.evaluation === '高效益可開發' || t.evaluation === '半自動'
    );
    const aiPotential = aiPotentialTasks.length;
    // 工具化實現率：上述潛力任務中，已有工具上線（tools 不為空）的數量
    const toolized = aiPotentialTasks.filter(t => t.tools && t.tools.length > 0).length;
    return {
      total,
      aiPotential,
      toolized,
      aiPotentialPct: total === 0 ? 0 : Math.round((aiPotential / total) * 100),
      toolizedPct: aiPotential === 0 ? 0 : Math.round((toolized / aiPotential) * 100)
    };
  };
  
  // 計算全站數據聚合
  const calculateGlobalStats = () => {
    if (!data) return null;
    let totalManpower = 0;
    let totalTime = 0;
    let totalCost = 0;
    let countManpower = 0;
    let countTime = 0;
    let countCost = 0;
    let totalTasks = 0;
    let autoTasks = 0;
    let liveTools = 0;

    const parseVal = (v) => {
      if (!v || v === 'N/A') return null;
      const s = String(v).trim();
      
      // 處理百分比或直接數值
      if (s.includes('%')) return parseFloat(s.replace('%', ''));

      // 處理 1小時 -> 10分鐘 這種降幅計算
      if (s.includes('->') || s.includes('➔')) {
        const parts = s.split(/[->➔]/);
        if (parts.length < 2) return null;

        const toMinutes = (str) => {
          if (!str) return 0;
          const clean = str.toLowerCase().trim();
          let minutes = 0;
          
          // 抓取小時
          const hrMatch = clean.match(/([\d.]+)\s*(h|hr|小時)/);
          if (hrMatch) minutes += parseFloat(hrMatch[1]) * 60;
          
          // 抓取分鐘 (如果沒有單位預設為分鐘，或是有 min/m/分鐘)
          const minMatch = clean.match(/([\d.]+)\s*(m|min|分鐘)/);
          if (minMatch) {
            minutes += parseFloat(minMatch[1]);
          } else if (!hrMatch) {
            // 如果連小時都沒對到，嘗試抓純數字
            const numMatch = clean.match(/[\d.]+/);
            if (numMatch) minutes += parseFloat(numMatch[0]);
          }
          return minutes;
        };

        const before = toMinutes(parts[0]);
        const after = toMinutes(parts[1]);
        
        if (before > 0) {
          // 計算節省百分比：(原本 - 現在) / 原本
          return Math.round(((before - after) / before) * 100);
        }
        return null;
      }

      // 如果是純數字或 FTE
      const num = parseFloat(s.replace('FTE', '').trim());
      // 如果數值在 0~1 之間，視為自動換算的百分比
      if (!isNaN(num) && num > 0 && num <= 1 && s.includes('.')) return num * 100;
      return isNaN(num) ? null : num;
    };

    DEPT_ORDER.forEach(dept => {
      const deptData = data[dept];
      if (deptData && deptData.tasks) {
        totalTasks += deptData.tasks.length;
        deptData.tasks.forEach(task => {
          if (task.status === 'automated') autoTasks++;
          if (task.tools) liveTools += task.tools.filter(t => t.status === '已上線').length;

          const roi = task.roi_analysis;
          if (roi) {
            const m = parseVal(roi.benefit_manpower);
            const t = parseVal(roi.benefit_time || roi.time_saved);
            const c = parseVal(roi.benefit_cost);
            
            if (m !== null && !isNaN(m)) { totalManpower += m; countManpower++; }
            if (t !== null && !isNaN(t)) { totalTime += t; countTime++; }
            if (c !== null && !isNaN(c)) { totalCost += c; countCost++; }
          }
        });
      }
    });

    const oldDashboardStats = Object.keys(data).reduce((acc, deptId) => {
      const stats = calculateDeptStats(deptId);
      acc.total += stats.total;
      acc.aiPotential += stats.aiPotential;
      acc.toolized += stats.toolized;
      return acc;
    }, { total: 0, aiPotential: 0, toolized: 0 });

    return {
      avgManpower: countManpower > 0 ? (totalManpower / countManpower).toFixed(1) : 0,
      avgTime: countTime > 0 ? Math.round(totalTime / countTime) : 0,
      totalCost: totalCost.toFixed(1),
      totalTasks,
      autoTasks,
      liveTools,
      automationRate: totalTasks > 0 ? Math.round((autoTasks / totalTasks) * 100) : 0,
      
      // Original Dashboard Metrics
      total: oldDashboardStats.total,
      aiPotential: oldDashboardStats.aiPotential,
      toolized: oldDashboardStats.toolized,
      aiPotentialPct: oldDashboardStats.total === 0 ? 0 : Math.round((oldDashboardStats.aiPotential / oldDashboardStats.total) * 100),
      toolizedPct: oldDashboardStats.aiPotential === 0 ? 0 : Math.round((oldDashboardStats.toolized / oldDashboardStats.aiPotential) * 100)
    };
  };

  const globalStats = calculateGlobalStats();

  if (fetchError) {
    return (
      <div className="war-room-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#0a0f16' }}>
        <h2 style={{ color: '#ff0033', textShadow: '0 0 20px #ff0033', fontFamily: 'Orbitron, sans-serif', letterSpacing: '2px', textAlign: 'center' }}>
          {fetchError}<br/><span style={{ fontSize: '1rem', color: '#aaaaaa' }}>請確認 Node.js 後端伺服器 (Port 3001) 已成功啟動</span>
        </h2>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="war-room-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#0a0f16' }}>
        <h2 style={{ color: '#00f2ff', textShadow: '0 0 20px #00f2ff', fontFamily: 'Orbitron, sans-serif', letterSpacing: '2px' }}>INITIALIZING COMMAND CENTER...</h2>
      </div>
    );
  }

  // 舊的統計邏輯已移除，改用 calculateGlobalStats() 產出的資料


  const handleSaveTask = async (sourceId, taskId, updatedTask) => {
    const newData = { ...data };
    const source = newData[sourceId];
    const taskIndex = source.tasks.findIndex(t => t.id === taskId);
    source.tasks[taskIndex] = updatedTask;
    
    // Update local state first for fast response
    setData(newData);
    setIsEditing(false);
    setSelectedTask(updatedTask);
    
    // Persist to backend server
    try {
      await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newData),
      });
      console.log('Task saved successfully to server');
    } catch (err) {
      console.error('Failed to save task to server:', err);
    }
  };

  const handleCreateTask = async (sourceId) => {
    const newData = { ...data };
    const source = newData[sourceId];
    
    // Create new blank task
    const newTask = {
      id: `task_${Date.now()}`,
      title: "新項目",
      category: selectedCategory || "未分類",
      evaluation: "維持人工",
      reason: "請填寫評估原因",
      status: "manual",
      roi_score: "low",
      type: "new",
      roi_analysis: {
        cost: "N/A",
        benefit_manpower: "N/A",
        benefit_time: "N/A",
        benefit_cost: "N/A",
        error_rate: "N/A"
      },
      tools: []
    };
    
    source.tasks.unshift(newTask); // Add to top
    
    setData(newData);
    setSelectedTask(newTask);
    setIsEditing(true);
    
    try {
      await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newData),
      });
      console.log('New task created on server');
    } catch (err) {
      console.error('Failed to create task on server:', err);
    }
  };

  const handleDeleteTask = async (sourceId, taskId) => {
    // 移除 window.confirm，因為在某些瀏覽器容器內會被靜默阻擋並返回 false，導致無法刪除
    // 改交由 EditTaskView 組件本身的 Delete 按鈕切換狀態來做防呆
    
    // Deep copy to ensure React triggers re-render 
    const newData = JSON.parse(JSON.stringify(data));
    const source = newData[sourceId];
    source.tasks = source.tasks.filter(t => t.id !== taskId);
    
    // 立即更新前端，關閉編輯面板
    setData(newData);
    setIsEditing(false);
    setSelectedTask(null);
    
    try {
      await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newData),
      });
    console.log('Task deleted from server');
    } catch (err) {
      console.error('Failed to delete task from server:', err);
    }
  };

  // 儲存工具詳情（usage、status、attachments、progress）
  const handleSaveTool = async (sourceId, taskId, toolIdx, updatedTool) => {
    const newData = JSON.parse(JSON.stringify(data));
    const task = newData[sourceId].tasks.find(t => t.id === taskId);
    if (task && task.tools[toolIdx] !== undefined) {
      task.tools[toolIdx] = updatedTool;
    }
    setData(newData);
    // 同步更新 selectedTask 讓畫面即時反映
    if (selectedTask && selectedTask.id === taskId) {
      setSelectedTask(task);
    }
    try {
      await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newData)
      });
    } catch (err) {
      console.error('工具儲存失敗:', err);
    }
  };

  return (
    <div className="war-room-container">
      <input 
        type="file" 
        style={{ display: 'none' }} 
        accept=".xlsx, .xls" 
        ref={fileInputRef} 
        onChange={async (e) => {
          const file = e.target.files[0];
          if (!file) return;

          const pwd = prompt('請輸入管理員密碼以進行數據覆蓋及同步：');
          if (!pwd) {
            e.target.value = null;
            return;
          }

          setIsImporting(true);
          const formData = new FormData();
          formData.append('file', file);
          try {
            const res = await fetch(API_URL.replace('/data', '/import'), {
              method: 'POST',
              headers: { 'x-admin-password': pwd },
              body: formData
            });
            if (res.ok) {
              alert('匯入成功！資料已更新。');
              window.location.reload(); 
            } else {
              const err = await res.json();
              alert('匯入失敗: ' + (err.error || '密碼錯誤或檔案格式不符'));
            }
          } catch (err) {
            alert('匯入發生錯誤，請檢查網路連線或伺服器狀態');
            console.error(err);
          } finally {
            setIsImporting(false);
            e.target.value = null;
          }
        }} 
      />
      <div className="scene-layer">
        <AnimatePresence mode="wait">
          <motion.div 
            key={activeSource || 'HQ'}
            className="background-image-layer" 
            style={{ backgroundImage: `url(${activeSource ? bgImages[activeSource] : bgImages.HQ})` }}
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.8, ease: "easeInOut" }}
          ></motion.div>
        </AnimatePresence>
        
        <div className="header-container">
          <h1>DQA AI 總司令部</h1>
        </div>

        {!activeSource && (
          <>
            <motion.div
              className="system-ops-container"
              style={{ position: 'absolute', top: '25px', left: '35px', display: 'flex', gap: '15px', zIndex: 100 }}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <button 
                className="hud-action-btn primary"
                title="查看全系統 AI 核算效益"
                onClick={() => setShowGlobalROI(true)}
              >
                <span style={{ fontSize: '1.2em' }}>📊</span> ROI Overview
              </button>
            </motion.div>

            <motion.div
              className="system-ops-container"
              style={{ position: 'absolute', top: '25px', right: '35px', display: 'flex', gap: '15px', zIndex: 100 }}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <button 
                className="hud-action-btn"
                title="匯出所有戰情數據為 Excel"
                onClick={() => window.location.href = API_URL.replace('/data', '/export')}
              >
                <span style={{ fontSize: '1.2em' }}>⬇️</span> EXCEL 匯出
              </button>
            <button 
                className="hud-action-btn danger"
                title="透過 Excel 覆蓋戰情數據 (僅限管理員)"
                onClick={() => {
                  if (isImporting) return;
                  if (fileInputRef.current) {
                    fileInputRef.current.click();
                  }
                }}
                disabled={isImporting}
              >
                <span style={{ fontSize: '1.2em' }}>{isImporting ? '⏳' : '⬆️'}</span> {isImporting ? '同步中...' : '權限覆蓋'}
              </button>
            </motion.div>
          </>
        )}

        {!activeSource && (
          <motion.div 
            className="global-dashboard" 
            initial={{ opacity: 0, y: -20, x: "-50%" }} 
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -20, x: "-50%" }}
            transition={{ duration: 0.5 }}
          >
            <div className="dashboard-title">GLOBAL AUTOMATION OVERVIEW</div>
            <div className="dashboard-stats">
              <div className="stat-box">
                <div className="stat-label">總任務數</div>
                <div className="stat-value">{globalStats.total}</div>
              </div>
              <div className="stat-box">
                <div className="stat-label">AI 高效益潛力</div>
                <div className="stat-value" style={{ color: '#00f2ff' }}>{globalStats.aiPotential}<span style={{ fontSize: '1rem', opacity: 0.7, marginLeft: '4px' }}>項</span></div>
                <div style={{ fontSize: '0.75rem', color: '#00f2ff', opacity: 0.7, marginTop: '4px' }}>{globalStats.aiPotentialPct}% 佔比</div>
              </div>
              <div className="stat-box">
                <div className="stat-label">工具化實現率</div>
                <div className="stat-value" style={{ color: '#00ff88' }}>{globalStats.toolizedPct}%</div>
                <div style={{ fontSize: '0.75rem', color: '#00ff88', opacity: 0.7, marginTop: '4px' }}>{globalStats.toolized} / {globalStats.aiPotential} 項已上線</div>
              </div>
            </div>
          </motion.div>
        )}

        <AnimatePresence>
          {!activeSource && (
            <motion.div 
              className="interaction-layer" 
              exit={{ opacity: 0, scale: 1.5, pointerEvents: 'none' }} 
              transition={{ duration: 0.6 }}
            >
              {Object.entries({ DQPM: 'hotspot-dqpm', LAB_ENG: 'hotspot-eng', LAB_TA: 'hotspot-ta' }).map(([deptId, className]) => {
                const stats = calculateDeptStats(deptId);
                const color = DEPT_COLORS[deptId];
                return (
                  <div key={deptId} className={`energy-source-hotspot ${className}`} onClick={() => handleSourceSelect(deptId)}>
                    <div className="battery-level" style={{ height: `${stats.toolizedPct}%`, backgroundColor: color, boxShadow: `0 0 20px ${color}` }}></div>
                    <div className="glow-indicator" style={{ color: color }}></div>
                    <div className="battery-text" style={{ color: color }}>{stats.toolizedPct}%</div>
                  </div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {!activeSource && (
            <motion.div 
              className="legend-container"
              exit={{ opacity: 0, y: 30 }}
              transition={{ duration: 0.4 }}
            >
              <div className="legend-item">
                <div className="dot" style={{ backgroundColor: '#00f2ff' }}></div>
                <span>DQPM</span>
              </div>
              <div className="legend-item">
                <div className="dot" style={{ backgroundColor: '#ffbb00' }}></div>
                <span>LAB ENG</span>
              </div>
              <div className="legend-item">
                <div className="dot" style={{ backgroundColor: '#ff00ff' }}></div>
                <span>LAB TA</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {activeSource && (
          <motion.div 
            className="level-1-container"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
             <div className="hq-back-btn" onClick={() => { setActiveSource(null); setSelectedCategory(null); setSelectedTask(null); setIsEditing(false); }}>
               <span>◂</span> RETURN TO COMMAND CENTER
            </div>

            <div className="nav-arrow nav-left" onClick={handlePrevDept}>‹</div>
            <div className="nav-arrow nav-right" onClick={handleNextDept}>›</div>

            <div className="dept-layout">
              {/* Left Panel: Dept Dashboard */}
              <div className="dept-left-panel">
                <CategoryDashboard 
                  sourceId={activeSource} 
                  source={data[activeSource]}
                  color={DEPT_COLORS[activeSource]}
                  selectedCategory={selectedCategory}
                  onSelectCategory={(cat) => { setSelectedCategory(cat); setSelectedTask(null); setIsEditing(false); }}
                />
              </div>

              {/* Right Panel: Tasks or Details */}
              <div className="dept-right-panel">
                <AnimatePresence mode="wait">
                  {!selectedTask ? (
                    <motion.div key="list" className="panel-glass" initial={{ x: 50, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }} transition={{ duration: 0.3 }}>
                      <SourcePanel 
                        sourceId={activeSource} 
                        source={data[activeSource]} 
                        selectedCategory={selectedCategory}
                        onSelectTask={setSelectedTask} 
                        onCreateTask={() => handleCreateTask(activeSource)}
                      />
                    </motion.div>
                  ) : (
                    <motion.div key="detail" className="panel-glass" initial={{ x: 50, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }} transition={{ duration: 0.3 }}>
                      {isEditing ? (
                        <EditTaskView 
                          sourceId={activeSource}
                          task={selectedTask}
                          onSave={handleSaveTask}
                          onCancel={() => {
                            // If user cancels editing a brand new task before saving any info, delete it.
                            if (selectedTask.title === "新項目" && selectedTask.type === "new") {
                                handleDeleteTask(activeSource, selectedTask.id);
                            } else {
                                setIsEditing(false);
                            }
                          }}
                          onDelete={handleDeleteTask}
                        />
                      ) : (
                        <TaskPanelView 
                          task={selectedTask} 
                          sourceId={activeSource}
                          onBack={() => setSelectedTask(null)}
                          onEdit={() => setIsEditing(true)}
                          onOpenTool={(toolIdx) => setSelectedToolMeta({ sourceId: activeSource, taskId: selectedTask.id, toolIdx })}
                        />
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="made-by">Made by Anna</div>

      {/* ROI 總覽 Modal */}
      <AnimatePresence>
        {showGlobalROI && (
          <GlobalROIModal 
            stats={globalStats} 
            onClose={() => setShowGlobalROI(false)} 
          />
        )}
      </AnimatePresence>

      {/* 工具詳情 Modal */}
      <AnimatePresence>
        {selectedToolMeta && (
          <ToolDetailModal
            tool={data[selectedToolMeta.sourceId].tasks.find(t => t.id === selectedToolMeta.taskId).tools[selectedToolMeta.toolIdx]}
            sourceId={selectedToolMeta.sourceId}
            taskId={selectedToolMeta.taskId}
            toolIdx={selectedToolMeta.toolIdx}
            onClose={() => setSelectedToolMeta(null)}
            onSave={handleSaveTool}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function CategoryDashboard({ sourceId, source, color, selectedCategory, onSelectCategory }) {
  const categories = [...new Set(source.tasks.map(t => t.category))].sort();
  const title = sourceId === 'LAB_ENG' ? 'LAB ENGINEERING' : sourceId.replace('_', ' ');
  return (
    <div className="dept-dashboard-content category-dashboard" style={{ borderColor: color, boxShadow: `0 20px 40px rgba(0,0,0,0.6), inset 3px 0 0 ${color}` }}>
      <div className="dept-header">
        <div className="dept-icon" style={{ color }}>{sourceId === 'DQPM' ? '📊' : sourceId === 'LAB_ENG' ? '⚙️' : '🔬'}</div>
        <div className="dept-title-group">
          <h2 style={{ color, textShadow: `0 0 15px currentColor` }}>{title}</h2>
          <p>CATEGORY NAVIGATION</p>
        </div>
      </div>
      
      <div className="category-list" style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {categories.map((cat, idx) => (
          <div 
            key={idx} 
            className={`category-nav-item ${selectedCategory === cat ? 'active' : ''}`}
            onClick={() => onSelectCategory(cat)}
            style={{ 
              padding: '12px 15px', 
              borderRadius: '8px',
              cursor: 'pointer',
              border: `1px solid ${selectedCategory === cat ? color : 'rgba(255,255,255,0.1)'}`,
              background: selectedCategory === cat ? `${color}22` : 'rgba(0,0,0,0.3)',
              color: selectedCategory === cat ? '#ffffff' : '#aaaaaa',
              fontWeight: selectedCategory === cat ? 'bold' : 'normal',
              boxShadow: selectedCategory === cat ? `0 0 10px ${color}44` : 'none',
              transition: 'all 0.3s ease'
            }}
          >
            {cat}
          </div>
        ))}
      </div>
    </div>
  );
}

function SourcePanel({ sourceId, source, selectedCategory, onSelectTask, onCreateTask }) {
  const tasksToShow = selectedCategory 
    ? source.tasks.filter(t => t.category === selectedCategory)
    : source.tasks;

  return (
    <div>
      <div className="section-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <span>📈 {selectedCategory ? `${selectedCategory.replace(/^[0-9.]+\s*/, '')} 項目清單` : '運作項目清單'}</span>
        <button 
          className="create-btn" 
          onClick={onCreateTask}
          style={{ fontSize: '0.85rem', padding: '6px 15px', background: 'rgba(0,242,255,0.1)', border: '1px solid #00f2ff', color: '#00f2ff', borderRadius: '8px', cursor: 'pointer', boxShadow: '0 0 10px rgba(0,242,255,0.2)' }}
        >
          + 新增項目
        </button>
      </div>
      
      {tasksToShow.length > 0 ? (
        <div style={{ marginBottom: '30px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {tasksToShow.map(task => (
            <div key={task.id} className="card-item" onClick={() => onSelectTask(task)}>
              <div className="card-title-group" style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
                <div className="card-title">{task.title}</div>
                <ROIMiniBadge roi={task.roi_analysis} />
              </div>
              <div className="card-right">
                <div className="status-badge" style={{ 
                  color: task.evaluation.includes('高效益') ? '#00ff88' : 
                         task.evaluation.includes('低效益') ? '#ffbb00' : 
                         task.evaluation.includes('半自動') ? '#8888ff' : '#aaaaaa'
                }}>
                  {task.evaluation}
                </div>
                <span className="arrow-icon">›</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ textAlign: 'center', opacity: 0.5, padding: '30px' }}>此分類下目前無項目</div>
      )}
    </div>
  );
}

function TaskPanelView({ task, sourceId, onBack, onEdit, onOpenTool }) {
  const isAutomated = task.status === 'automated';
  const isHighRoi = task.roi_score === 'high';

  const totalTools = task.tools ? task.tools.length : 0;
  const liveTools = task.tools ? task.tools.filter(t => t.status === '已上線').length : 0;
  const completionRate = totalTools > 0 ? Math.round((liveTools / totalTools) * 100) : 0;
  
  let compositeStatusText = '';
  let compositeStatusClass = '';

  if (totalTools > 0) {
    if (completionRate === 100) {
      compositeStatusText = '🟢 完全自動化';
      compositeStatusClass = 'tag-auto';
    } else if (completionRate > 0) {
      compositeStatusText = `🟡 部分自動化 (${completionRate}%)`;
      compositeStatusClass = 'tag-high-roi'; 
    } else {
      compositeStatusText = '⏳ 工具開發中';
      compositeStatusClass = 'tag-manual';
    }
  } else {
     compositeStatusText = isAutomated ? '⏳ 規劃中 (尚無工具)' : '👤 維持人工';
     compositeStatusClass = 'tag-manual';
  }

  return (
    <div className="task-detail-container">
      <div className="hq-back-btn" style={{ position: 'relative', top: 0, left: 0, display: 'inline-flex', marginBottom: '20px', padding: '8px 16px' }} onClick={onBack}>
        <span>◂</span> 返回項目清單
      </div>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '25px', gap: '20px' }}>
        <h2 className="detail-title" style={{ margin: 0, lineHeight: 1.3, fontSize: '1.6rem' }}>{task.title}</h2>
        <button className="save-btn" onClick={onEdit} style={{ fontSize: '0.85rem', padding: '8px 25px', flexShrink: 0 }}>編輯</button>
      </div>
      
      <div className="detail-badges" style={{ marginBottom: '30px' }}>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <div className={`tag ${compositeStatusClass}`}>
             {compositeStatusText}
          </div>
          <div className={`tag ${isHighRoi ? 'tag-high-roi' : 'tag-low-roi'}`}>
             {isHighRoi ? '⚡ 高效益' : '📉 低效益'}
          </div>
        </div>

        {totalTools > 0 && (
          <div style={{ marginTop: '20px' }}>
             <div style={{ fontSize: '0.85rem', color: '#ccc', marginBottom: '8px', display: 'flex', justifyContent: 'space-between' }}>
               <span>工具上線進度</span>
               <span>{liveTools} / {totalTools}</span>
             </div>
             <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', overflow: 'hidden' }}>
               <div style={{ 
                 width: `${completionRate}%`, 
                 height: '100%', 
                 background: completionRate === 100 ? '#00ff88' : '#ffbb00',
                 transition: 'width 0.5s ease',
                 boxShadow: completionRate === 100 ? '0 0 10px #00ff88' : 'none'
               }} />
             </div>
          </div>
        )}
      </div>

      <div className="detail-section" style={{ padding: '20px', background: 'rgba(255,255,255,0.03)', borderRadius: '16px', marginBottom: '25px' }}>
        <div className="detail-section-label" style={{ color: '#00f2ff', marginBottom: '10px' }}>
          <span>ℹ️</span> 系統評估與原因
        </div>
        <div className="reason-content" style={{ fontSize: '0.95rem', fontStyle: 'normal' }}>
          <strong style={{ color: 'white' }}>評估結果：</strong> <span style={{ color: '#00ff88' }}>{task.evaluation}</span><br/>
          <span style={{ opacity: 0.7, marginTop: '8px', display: 'inline-block' }}>{task.reason}</span>
        </div>
      </div>

      <div className="roi-grid">
        <div className="roi-box roi-input">
          <div className="roi-label">🔻 投入資源 / 成本</div>
          <div className="roi-value">{task.roi_analysis?.cost || 'N/A'}</div>
        </div>
        <div className="roi-box roi-output" style={{ padding: '12px' }}>
          <div className="roi-label" style={{ marginBottom: '10px' }}>✅ 預期效益</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {(() => {
              const formatValue = (v) => {
                if (v === undefined || v === null) return 'N/A';
                const s = String(v).trim();
                const num = Number(s);
                if (!isNaN(num) && s !== '' && num > 0 && num <= 1 && (s.includes('.') || s === '1')) {
                  return `${Math.round(num * 100)}%`;
                }
                return s;
              };

              const bp = formatValue(task.roi_analysis?.benefit_manpower);
              const bt = formatValue(task.roi_analysis?.benefit_time ?? task.roi_analysis?.time_saved);
              const bc = formatValue(task.roi_analysis?.benefit_cost);
              
              const renderValue = (val) => {
                if (val.includes('->')) {
                  const parts = val.split('->');
                  return (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ textDecoration: 'line-through', opacity: 0.6 }}>{parts[0].trim()}</span>
                      <span style={{ color: '#00ff88' }}>➔</span>
                      <span>{parts[1].trim()}</span>
                    </span>
                  );
                }
                return val;
              };

              return (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.85em', opacity: 0.7, width: '35px' }}>👤 人力</span>
                    <div className="roi-value" style={{ margin: 0, fontSize: '0.9em' }}>{renderValue(bp)}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.85em', opacity: 0.7, width: '35px' }}>⏳ 時間</span>
                    <div className="roi-value" style={{ margin: 0, fontSize: '0.9em' }}>{renderValue(bt)}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.85em', opacity: 0.7, width: '35px' }}>💰 成本</span>
                    <div className="roi-value" style={{ margin: 0, fontSize: '0.9em' }}>{renderValue(bc)}</div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
        <div className="roi-box roi-output">
          <div className="roi-label">🛡️ 防呆與錯誤率提升</div>
          <div className="roi-value">{task.roi_analysis?.error_rate || 'N/A'}</div>
        </div>
      </div>

      <div className="detail-section" style={{ marginTop: '30px', padding: '0' }}>
        <div className="detail-section-label" style={{ color: '#ffbb00', marginBottom: '15px' }}>
          <span>🛠️</span> 工具規劃與總覽
        </div>
        <div className="detail-content tools-list">
          {task.tools.length > 0 ? (
            task.tools.map((tool, idx) => {
              // 狀態顏色對照
              const statusColor = {
                '待開始': '#aaaaaa',
                '規劃中': '#888888',
                '開發中': '#ffbb00',
                '已上線': '#00ff88',
                '維護中': '#00f2ff'
              }[tool.status] || '#666666';
              return (
                <div
                  key={idx}
                  className="tool-item tool-item-clickable"
                  onClick={() => onOpenTool && onOpenTool(idx)}
                  title="點擊查看 / 編輯工具詳情"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div className="tool-name">{tool.name}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {tool.status && (
                        <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: '20px', border: `1px solid ${statusColor}`, color: statusColor }}>
                          {tool.status}
                        </span>
                      )}
                      <span style={{ color: '#aaa', fontSize: '1rem' }}>›</span>
                    </div>
                  </div>
                  {tool.benefit && <div className="tool-benefit">💡 工具描述: {tool.benefit}</div>}
                </div>
              );
            })
          ) : (
            <div style={{ opacity: 0.5, fontStyle: 'italic', fontSize: '0.95rem', padding: '15px', border: '1px dashed rgba(255,255,255,0.2)', borderRadius: '8px', textAlign: 'center' }}>
              任務目前尚未配置任何自動化輔助工具。
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EditTaskView({ sourceId, task, onSave, onCancel, onDelete }) {
  const [editedTask, setEditedTask] = useState({ ...task });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const addTool = () => {
    setEditedTask({ ...editedTask, tools: [...editedTask.tools, { name: '', benefit: '' }] });
  };

  const updateTool = (idx, field, value) => {
    const newTools = [...editedTask.tools];
    newTools[idx][field] = value;
    setEditedTask({ ...editedTask, tools: newTools });
  };

  const updateRoiAnalysis = (field, value) => {
    setEditedTask({ 
      ...editedTask, 
      roi_analysis: { ...editedTask.roi_analysis, [field]: value } 
    });
  };

  return (
    <div className="detail-view" style={{ paddingBottom: '20px' }}>
      <div className="back-link" onClick={onCancel}>
        ← 取消編輯
      </div>
      
      <div style={{ display: 'grid', gap: '20px', marginTop: '15px' }}>
        <div>
          <label className="category-label" style={{ display: 'block', margin: '0 0 10px 0' }}>任務標題</label>
          <input 
            className="edit-field"
            value={editedTask.title}
            onChange={(e) => setEditedTask({ ...editedTask, title: e.target.value })}
            placeholder="請輸入任務名稱"
            style={{ fontSize: '1.2rem', padding: '12px' }}
          />
        </div>
        <div>
          <label className="category-label" style={{ display: 'block', margin: '0 0 10px 0' }}>專案分類 (Category)</label>
          <input 
            className="edit-field"
            value={editedTask.category}
            onChange={(e) => setEditedTask({ ...editedTask, category: e.target.value })}
            placeholder="例如: API 壓力測試、硬體維護..."
          />
        </div>
        <div>
          <label className="category-label" style={{ display: 'block', margin: '0 0 10px 0' }}>評估等級</label>
          <select 
            className="edit-field"
            value={editedTask.evaluation}
            onChange={(e) => {
              const val = e.target.value;
              let newStatus = editedTask.status;
              let newRoi = editedTask.roi_score;

              if (val.includes('高效益') || val.includes('半自動')) {
                newStatus = 'automated';
                newRoi = 'high';
              } else {
                newStatus = 'manual';
                newRoi = 'low';
              }

              setEditedTask({ 
                ...editedTask, 
                evaluation: val,
                status: newStatus,
                roi_score: newRoi
              });
            }}
          >
            <option value="高效益可開發">高效益可開發</option>
            <option value="半自動">半自動</option>
            <option value="低效益">低效益</option>
            <option value="維持人工">維持人工</option>
          </select>
        </div>
        
        <div>
          <label className="category-label" style={{ display: 'block', margin: '0 0 10px 0' }}>評估原因</label>
          <textarea 
            className="edit-field" 
            rows="3"
            value={editedTask.reason}
            onChange={(e) => setEditedTask({ ...editedTask, reason: e.target.value })}
          />
        </div>

        <div>
          <label className="category-label" style={{ display: 'block', margin: '0 0 10px 0' }}>💡 ROI 評估</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ minWidth: '120px', color: '#ccc', fontSize: '0.9rem' }}>投入資源/成本</span>
              <input className="edit-field" value={editedTask.roi_analysis?.cost || ''} onChange={(e) => updateRoiAnalysis('cost', e.target.value)} />
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ minWidth: '120px', color: '#ccc', fontSize: '0.9rem' }}>預期人力效益</span>
              <input className="edit-field" value={editedTask.roi_analysis?.benefit_manpower || ''} onChange={(e) => updateRoiAnalysis('benefit_manpower', e.target.value)} placeholder="如：1人 -> 0人 或 N/A" />
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ minWidth: '120px', color: '#ccc', fontSize: '0.9rem' }}>預期時間效益</span>
              <input className="edit-field" value={editedTask.roi_analysis?.benefit_time || editedTask.roi_analysis?.time_saved || ''} onChange={(e) => updateRoiAnalysis('benefit_time', e.target.value)} placeholder="如：5hr -> 0.5hr 或 N/A" />
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ minWidth: '120px', color: '#ccc', fontSize: '0.9rem' }}>預期成本效益</span>
              <input className="edit-field" value={editedTask.roi_analysis?.benefit_cost || ''} onChange={(e) => updateRoiAnalysis('benefit_cost', e.target.value)} placeholder="如：$1000 -> $0 或 N/A" />
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ minWidth: '120px', color: '#ccc', fontSize: '0.9rem' }}>防呆與錯誤率</span>
              <input className="edit-field" value={editedTask.roi_analysis?.error_rate || ''} onChange={(e) => updateRoiAnalysis('error_rate', e.target.value)} />
            </div>
          </div>
        </div>

        <div>
          <label className="category-label" style={{ display: 'block', margin: '0 0 10px 0' }}>工具規劃與效益</label>
          {editedTask.tools.map((tool, idx) => (
            <div key={idx} style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
              <input 
                className="edit-field" 
                style={{ flex: 1 }}
                placeholder="工具名稱"
                value={tool.name}
                onChange={(e) => updateTool(idx, 'name', e.target.value)}
              />
              <input 
                className="edit-field" 
                style={{ flex: 2 }}
                placeholder="工具描述"
                value={tool.benefit}
                onChange={(e) => updateTool(idx, 'benefit', e.target.value)}
              />
            </div>
          ))}
          <button 
            className="edit-field" 
            style={{ width: 'auto', marginTop: '5px', cursor: 'pointer', fontSize: '0.85rem' }}
            onClick={addTool}
          >
            + 新增工具
          </button>
        </div>
      </div>
      
      <div style={{ display: 'flex', gap: '15px', marginTop: '30px', justifyContent: 'space-between', alignItems: 'center' }}>
        {!confirmDelete ? (
          <button 
            onClick={() => setConfirmDelete(true)}
            style={{ background: 'none', border: '1px solid #ff4444', color: '#ff4444', padding: '6px 15px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.9rem', opacity: 0.8 }}
          >
            🗑️ 刪除此項目
          </button>
        ) : (
          <button 
            onClick={() => onDelete(sourceId, task.id)}
            style={{ background: '#ff0033', border: 'none', color: '#ffffff', padding: '6px 15px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 'bold', boxShadow: '0 0 15px rgba(255,0,51,0.5)', animation: 'pulse 1s infinite' }}
          >
            ⚠️ 再次點擊確認刪除
          </button>
        )}
        <div style={{ display: 'flex', gap: '10px' }}>
            <button className="panel-close-btn" style={{ fontSize: '1rem', opacity: 0.5 }} onClick={onCancel}>取消</button>
            <button className="save-btn" onClick={() => onSave(sourceId, task.id, editedTask)}>儲存並返回</button>
        </div>
      </div>
    </div>
  );
}

function GlobalROIModal({ stats, onClose }) {
  if (!stats) return null;
  return (
    <motion.div 
      className="modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div 
        className="roi-global-modal panel-glass"
        initial={{ scale: 0.9, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.9, y: 20, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        style={{ width: '90%', maxWidth: '800px', padding: '40px', position: 'relative' }}
      >
        <div className="modal-close" onClick={onClose} style={{ position: 'absolute', top: '20px', right: '20px', fontSize: '1.5rem', cursor: 'pointer', opacity: 0.5 }}>×</div>
        
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <h2 style={{ fontSize: '2rem', color: '#00f2ff', textShadow: '0 0 20px rgba(0,242,255,0.5)', marginBottom: '10px' }}>AI 效益總覽</h2>
          <div style={{ fontSize: '0.9rem', color: '#aaa', letterSpacing: '2px' }}>GLOBAL ROI OVERVIEW</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '40px' }}>
          <div className="roi-stat-card">
            <div className="icon">👤</div>
            <div className="label">平均人力節省</div>
            <div className="value" style={{ color: '#00f2ff' }}>{stats.avgManpower}<span className="unit">FTE / 項目</span></div>
          </div>
          <div className="roi-stat-card">
            <div className="icon">⏳</div>
            <div className="label">平均時間優化</div>
            <div className="value" style={{ color: '#00ff88' }}>{stats.avgTime}<span className="unit">%</span></div>
          </div>
          <div className="roi-stat-card">
            <div className="icon">💰</div>
            <div className="label">預估成本節省</div>
            <div className="value" style={{ color: '#ffbb00' }}>{stats.totalCost}<span className="unit">M+ (總計)</span></div>
          </div>
        </div>

        <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '15px', padding: '25px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }}>
          <div>
            <div style={{ fontSize: '0.85rem', color: '#888', marginBottom: '15px' }}>自動化達成進度</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', fontSize: '1.1rem' }}>
              <span>工具化實現率</span>
              <span style={{ color: '#00ff88' }}>{stats.automationRate}%</span>
            </div>
            <div style={{ height: '10px', background: 'rgba(255,255,255,0.1)', borderRadius: '5px', overflow: 'hidden' }}>
              <div style={{ width: `${stats.automationRate}%`, height: '100%', background: 'linear-gradient(to right, #00ff88, #00f2ff)', boxShadow: '0 0 10px #00ff88' }}></div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', borderLeft: '1px solid rgba(255,255,255,0.1)', paddingLeft: '30px' }}>
            <div style={{ marginBottom: '10px', color: '#ccc' }}>• 總監管任務數：{stats.totalTasks} 項</div>
            <div style={{ color: '#ccc' }}>• 已上線工具量：{stats.liveTools} 套</div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function ROIMiniBadge({ roi }) {
  if (!roi) return null;
  
  const formatValue = (v) => {
    if (v === undefined || v === null || v === 'N/A') return null;
    const s = String(v).trim();
    const num = Number(s);
    if (!isNaN(num) && s !== '' && num > 0 && num <= 1 && (s.includes('.') || s === '1')) {
      return `${Math.round(num * 100)}%`;
    }
    // 不要再做 split() 了，保留原本完整的 "1小時->10分鐘"
    return s;
  };

  const manpower = formatValue(roi.benefit_manpower);
  const time = formatValue(roi.benefit_time || roi.time_saved);
  const cost = formatValue(roi.benefit_cost);

  if (!manpower && !time && !cost) return null;

  const renderBadgeText = (val, prefixWord) => {
    if (val.includes('->')) {
      return val.replace('->', ' ➔ ');
    }
    return `${prefixWord} ${val}`;
  };

  return (
    <div style={{ display: 'flex', gap: '8px', marginTop: '2px', flexWrap: 'wrap' }}>
      {time && time !== 'N/A' && (
        <span className="roi-mini-tag" style={{ border: '1px solid rgba(0, 255, 136, 0.3)', color: '#00ff88' }}>
           ⏳ {renderBadgeText(time, '省時')}
        </span>
      )}
      {manpower && manpower !== 'N/A' && (
        <span className="roi-mini-tag" style={{ border: '1px solid rgba(0, 242, 255, 0.3)', color: '#00f2ff' }}>
           👤 {renderBadgeText(manpower, '省力')}
        </span>
      )}
      {cost && cost !== 'N/A' && (
        <span className="roi-mini-tag" style={{ border: '1px solid rgba(255, 187, 0, 0.3)', color: '#ffbb00' }}>
           💰 {renderBadgeText(cost, '節省')}
        </span>
      )}
    </div>
  );
}

export default App;

const UPLOAD_API = `http://${window.location.hostname}:3001/api/upload`;
const STATIC_BASE = `http://${window.location.hostname}:3001`;
const TOOL_STATUSES = ['待開始', '規劃中', '開發中', '已上線', '維護中'];
const STATUS_COLORS = { 
  '待開始': '#aaaaaa',
  '規劃中': '#888888',
  '開發中': '#ffbb00', 
  '已上線': '#00ff88', 
  '維護中': '#00f2ff' 
};

function FileUploadZone({ onUploaded, label = '拖放或點擊上傳附件' }) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = React.useRef();

  const handleFiles = async (files) => {
    setUploading(true);
    const results = [];
    for (const file of Array.from(files)) {
      console.log(`[Frontend] 開始上傳檔案: ${file.name}, 大小: ${file.size} bytes`);
      const formData = new FormData();
      formData.append('file', file);
      try {
        const res = await fetch(UPLOAD_API, { method: 'POST', body: formData });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({ error: `伺服器回應錯誤 (${res.status})` }));
          throw new Error(errData.error || '上傳失敗');
        }
        const json = await res.json();
        console.log(`[Frontend] 上傳成功: ${file.name}`, json);
        results.push(json);
      } catch (e) {
        console.error('[Frontend] 上傳發生異常:', e);
        alert(`檔案「${file.name}」上傳失敗！\n原因：${e.message}\n\n若檔案較大或為執行檔，請確認後端伺服器已重啟並檢查網路連線。`);
      }
    }
    setUploading(false);
    onUploaded(results);
  };

  return (
    <div
      className={`upload-drop-zone ${dragging ? 'dragging' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
      onClick={() => inputRef.current.click()}
    >
      <input ref={inputRef} type="file" multiple style={{ display: 'none' }} onChange={(e) => handleFiles(e.target.files)} />
      {uploading ? (
        <span style={{ color: '#00f2ff' }}>⏳ 上傳中...</span>
      ) : (
        <>
          <div style={{ fontSize: '1.8rem', marginBottom: '6px' }}>📎</div>
          <div style={{ fontSize: '0.85rem', color: '#aaa' }}>{label}</div>
          <div style={{ fontSize: '0.72rem', color: '#666', marginTop: '4px' }}>支援圖片、文件、EXE、ZIP 等任意格式</div>
        </>
      )}
    </div>
  );
}

function AttachmentList({ attachments, onRemove }) {
  if (!attachments || attachments.length === 0) return null;
  return (
    <div className="attachment-list">
      {attachments.map((att, i) => {
        const isUrl = att.url && (att.url.startsWith('http://') || att.url.startsWith('https://'));
        const linkUrl = isUrl ? att.url : `${STATIC_BASE}${att.url}`;
        
        return (
          <div key={i} className="attachment-item">
            {att.type === 'image' ? (
              <a href={linkUrl} target="_blank" rel="noreferrer">
                <img src={linkUrl} alt={att.filename} style={{ maxHeight: '80px', borderRadius: '6px', objectFit: 'cover' }} />
              </a>
            ) : att.type === 'link' ? (
              <a href={linkUrl} target="_blank" rel="noreferrer" className="file-attachment-link">
                🔗 {att.filename || att.url}
              </a>
            ) : (
              <a href={linkUrl} download={att.filename} className="file-attachment-link">
                📄 {att.filename}
              </a>
            )}
            {onRemove && (
              <button className="attachment-remove-btn" onClick={() => onRemove(i)}>✕</button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function LinkInput({ onAdd }) {
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [show, setShow] = useState(false);

  if (!show) {
    return (
      <button 
        className="save-btn" 
        style={{ fontSize: '0.8rem', padding: '6px 15px', marginTop: '10px', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)' }}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShow(true); }}
      >
        🔗 新增超連結
      </button>
    );
  }

  return (
    <div style={{ display: 'flex', gap: '8px', marginTop: '10px', alignItems: 'center' }}>
      <input 
        className="edit-field" 
        style={{ flex: 1, padding: '6px 10px', minHeight: '30px', fontSize: '0.9rem' }} 
        placeholder="網站連結 (https://...)" 
        value={url} 
        onChange={(e) => setUrl(e.target.value)} 
      />
      <input 
        className="edit-field" 
        style={{ flex: 1, padding: '6px 10px', minHeight: '30px', fontSize: '0.9rem' }} 
        placeholder="顯示名稱 (選填)" 
        value={name} 
        onChange={(e) => setName(e.target.value)} 
      />
      <button 
        className="save-btn" 
        style={{ padding: '6px 15px', fontSize: '0.85rem' }} 
        onClick={(e) => {
          e.preventDefault();
          if (!url) return;
          const finalUrl = url.startsWith('http') ? url : `https://${url}`;
          onAdd({ type: 'link', url: finalUrl, filename: name || finalUrl });
          setUrl('');
          setName('');
          setShow(false);
        }}
      >
        新增
      </button>
      <button 
        className="panel-close-btn" 
        style={{ padding: '6px 10px', fontSize: '0.85rem', opacity: 0.7 }} 
        onClick={(e) => { e.preventDefault(); setShow(false); }}
      >
        取消
      </button>
    </div>
  );
}

function ToolDetailModal({ tool, sourceId, taskId, toolIdx, onClose, onSave }) {
  const [tab, setTab] = useState('usage'); // 'usage' | 'progress'
  const [edited, setEdited] = useState({
    ...tool,
    status: tool.status || '規劃中',
    usage: tool.usage || '',
    attachments: tool.attachments || [],
    progress: tool.progress || []
  });
  const [newNote, setNewNote] = useState('');
  const [newNoteAttachments, setNewNoteAttachments] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  // ESC 關閉
  React.useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const handleSave = async () => {
    setIsSaving(true);
    await onSave(sourceId, taskId, toolIdx, edited);
    setIsSaving(false);
    onClose();
  };

  const handleAddNote = () => {
    if (!newNote.trim() && newNoteAttachments.length === 0) return;
    const today = new Date().toLocaleDateString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '-');
    const entry = { date: today, note: newNote.trim(), attachments: newNoteAttachments };
    setEdited(prev => ({ ...prev, progress: [entry, ...prev.progress] }));
    setNewNote('');
    setNewNoteAttachments([]);
  };

  const statusColor = STATUS_COLORS[edited.status] || '#888';

  return (
    <motion.div
      className="tool-modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        className="tool-modal"
        initial={{ scale: 0.92, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.92, opacity: 0, y: 20 }}
        transition={{ type: 'spring', damping: 20 }}
      >
        {/* Header */}
        <div className="tool-modal-header">
          <div>
            <div style={{ fontSize: '0.75rem', color: '#888', marginBottom: '4px', letterSpacing: '2px' }}>🛠️ TOOL DETAIL</div>
            <h2 style={{ margin: 0, fontSize: '1.4rem', color: 'white' }}>{edited.name}</h2>
            {edited.benefit && <div style={{ color: '#aaa', fontSize: '0.85rem', marginTop: '4px' }}>💡 工具描述: {edited.benefit}</div>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
            {/* 狀態選擇 */}
            <select
              value={edited.status}
              onChange={(e) => setEdited(prev => ({ ...prev, status: e.target.value }))}
              style={{
                background: 'rgba(0,0,0,0.5)',
                border: `1px solid ${statusColor}`,
                color: statusColor,
                padding: '4px 10px',
                borderRadius: '20px',
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
            >
              {TOOL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <button className="tool-modal-close-btn" onClick={onClose}>✕</button>
          </div>
        </div>

        {/* Tab 切換 */}
        <div className="tool-modal-tabs">
          <button className={`modal-tab ${tab === 'usage' ? 'active' : ''}`} onClick={() => setTab('usage')}>📖 使用說明</button>
          <button className={`modal-tab ${tab === 'progress' ? 'active' : ''}`} onClick={() => setTab('progress')}>
            📊 開發進度
            {edited.progress.length > 0 && <span className="tab-badge">{edited.progress.length}</span>}
          </button>
        </div>

        {/* Tab 內容 */}
        <div className="tool-modal-body">
          {tab === 'usage' && (
            <div>
              <textarea
                className="tool-modal-textarea"
                placeholder="描述工具的使用方式、安裝步驟、注意事項... （支援 Markdown）"
                value={edited.usage}
                onChange={(e) => setEdited(prev => ({ ...prev, usage: e.target.value }))}
                rows={7}
              />
              <div style={{ marginTop: '16px' }}>
                <div style={{ fontSize: '0.8rem', color: '#aaa', marginBottom: '8px' }}>📎 附件（使用截圖、說明文件、影片等）</div>
                <AttachmentList
                  attachments={edited.attachments}
                  onRemove={(i) => setEdited(prev => ({ ...prev, attachments: prev.attachments.filter((_, idx) => idx !== i) }))}
                />
                <FileUploadZone onUploaded={(files) => setEdited(prev => ({ ...prev, attachments: [...prev.attachments, ...files] }))} />
                <LinkInput onAdd={(linkObj) => setEdited(prev => ({ ...prev, attachments: [...prev.attachments, linkObj] }))} />
              </div>
            </div>
          )}

          {tab === 'progress' && (
            <div>
              {/* 新增進度備註 */}
              <div className="progress-add-box">
                <textarea
                  className="tool-modal-textarea"
                  placeholder="描述目前進度、遇到的問題、或想分享的成果..."
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  rows={3}
                />
                <AttachmentList
                  attachments={newNoteAttachments}
                  onRemove={(i) => setNewNoteAttachments(prev => prev.filter((_, idx) => idx !== i))}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: '10px' }}>
                  <div style={{ flex: 1 }}>
                    <FileUploadZone label="點擊附加截圖或檔案" onUploaded={(files) => setNewNoteAttachments(prev => [...prev, ...files])} />
                    <LinkInput onAdd={(linkObj) => setNewNoteAttachments(prev => [...prev, linkObj])} />
                  </div>
                  <button className="save-btn" style={{ flexShrink: 0, marginLeft: '12px', padding: '8px 20px' }} onClick={handleAddNote}>
                    📮 發布更新
                  </button>
                </div>
              </div>

              {/* 進度時間軸 */}
              {edited.progress.length > 0 ? (
                <div className="progress-timeline">
                  {edited.progress.map((entry, i) => (
                    <div key={i} className="timeline-entry">
                      <div className="timeline-dot" style={{ background: statusColor }} />
                      <div className="timeline-content">
                        <div className="timeline-date">{entry.date}</div>
                        <div className="timeline-note">{entry.note}</div>
                        <AttachmentList attachments={entry.attachments || []} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '30px', opacity: 0.4, fontSize: '0.9rem' }}>尚無進度記錄，發布第一筆更新吧！</div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="tool-modal-footer">
          <button className="panel-close-btn" style={{ opacity: 0.5 }} onClick={onClose}>取消</button>
          <button className="save-btn" onClick={handleSave} disabled={isSaving}>
            {isSaving ? '⏳ 儲存中...' : '💾 儲存變更'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
