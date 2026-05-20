import React, { useState, useEffect } from 'react';
import { GlassCard } from '../../components/ui/GlassCard';
import { 
  Bell, 
  Volume2, 
  Vibrate, 
  Terminal, 
  Play, 
  Square, 
  Clock, 
  Trash2, 
  ShieldCheck, 
  AlertTriangle,
  History,
  Zap
} from 'lucide-react';
import { 
  sendNotification, 
  stopAlarm, 
  addLog, 
  subscribeToLogs, 
  getNotificationPermissionStatus,
  requestNotificationPermission 
} from '../../lib/notifications';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../lib/firebase';
import { doc, updateDoc, arrayUnion, collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { cn } from '../../lib/utils';

export default function Settings() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<string[]>([]);
  const [permissionStatus, setPermissionStatus] = useState(getNotificationPermissionStatus());
  const [isAlarmPlaying, setIsAlarmPlaying] = useState(false);
  const [timetableId, setTimetableId] = useState<string | null>(null);
  const [settings, setSettings] = useState({
    notifications: true,
    alarmSound: true,
    vibration: true
  });

  useEffect(() => {
    const saved = localStorage.getItem('timemint_settings');
    if (saved) setSettings(JSON.parse(saved));
  }, []);

  const toggleSetting = (key: keyof typeof settings) => {
    const next = { ...settings, [key]: !settings[key] };
    setSettings(next);
    localStorage.setItem('timemint_settings', JSON.stringify(next));
    addLog(`${String(key)} toggled: ${next[key]}`);
  };

  useEffect(() => {
    const unsubscribeLogs = subscribeToLogs(setLogs);
    
    if (user) {
      const q = query(
        collection(db, 'users', user.uid, 'timetables'),
        orderBy('createdAt', 'desc')
      );
      const unsubscribeTimetable = onSnapshot(q, (snapshot) => {
        if (!snapshot.empty) setTimetableId(snapshot.docs[0].id);
      });
      return () => {
        unsubscribeLogs();
        unsubscribeTimetable();
      };
    }
    
    return unsubscribeLogs;
  }, [user]);

  const handleRequestPermission = async () => {
    addLog("User clicked 'Authorize Notifications'");
    const granted = await handlePermissionRequest();
    if (granted) {
      addLog("Permission GRANTED message triggered");
      sendNotification("TimeMint: Notifications Enabled!", {
        body: "You will now receive reminders for your activities."
      });
      alert("Notifications Enabled Successfully! You're all set.");
    } else {
      addLog("Permission check failed or denied.");
    }
  };

  const handlePermissionRequest = async () => {
    const granted = await requestNotificationPermission();
    setPermissionStatus(getNotificationPermissionStatus());
    return granted;
  };

  const testQuickNotification = () => {
    sendNotification("Test Notification", {
      body: "This is a satisfying test notification from TimeMint.",
      tag: "test"
    });
  };

  const testAlarm = () => {
    setIsAlarmPlaying(true);
    sendNotification("Test Alarm Incoming", {
      body: "The alarm sound is now playing. Press 'Stop' to silence.",
      tag: "alarm",
      requireInteraction: true
    });
  };

  const handleStopAlarm = () => {
    stopAlarm();
    setIsAlarmPlaying(false);
  };

  const scheduleTestActivity = async (minutes: number) => {
    if (!user || !timetableId) {
      addLog("Error: No active timetable found to schedule test.");
      return;
    }

    const now = new Date();
    const startTime = new Date(now.getTime() + minutes * 60000);
    const endTime = new Date(startTime.getTime() + 15 * 60000);

    const formatTime = (date: Date) => {
      return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    };

    const newActivity = {
      id: crypto.randomUUID(),
      name: `🚀 Self-Test (${minutes}m)`,
      start: formatTime(startTime),
      end: formatTime(endTime),
      category: 'System',
      priority: 'high',
      completed: false,
      notificationsEnabled: true
    };

    try {
      await updateDoc(doc(db, 'users', user.uid, 'timetables', timetableId), {
        activities: arrayUnion(newActivity)
      });
      addLog(`Scheduled test activity for T+${minutes}m (${newActivity.start})`);
    } catch (err) {
      addLog(`Failed to schedule test: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <header>
        <h1 className="text-3xl font-display font-bold text-white tracking-tight">Mission Control</h1>
        <p className="text-slate-400 text-sm">System diagnostic and workspace settings.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Permission card */}
        <GlassCard className="p-6 border-white/10">
          <div className="flex items-center gap-3 mb-6">
            <div className={cn(
              "p-2 rounded-xl",
              permissionStatus === 'granted' ? "bg-emerald-500/20 text-emerald-400" : "bg-amber-500/20 text-amber-400"
            )}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3 className="text-white font-bold">Privacy Permissions</h3>
              <p className="text-xs text-slate-500 uppercase font-black">Status: {permissionStatus}</p>
            </div>
          </div>

          {permissionStatus !== 'granted' ? (
            <div className="space-y-4">
              <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex gap-3">
                <AlertTriangle className="text-amber-500 shrink-0" size={18} />
                <p className="text-xs text-amber-200/70 leading-relaxed">
                  Notifications are disabled. TimeMint needs permission to trigger your scheduled routines and alarms.
                </p>
              </div>
              <button onClick={handleRequestPermission} className="w-full btn-primary py-3">
                Authorize Notifications
              </button>
            </div>
          ) : (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center gap-3">
              <ShieldCheck className="text-emerald-500" size={20} />
              <p className="text-sm text-emerald-200/80 font-medium tracking-tight">System access granted.</p>
            </div>
          )}
        </GlassCard>

        {/* Global toggles */}
        <GlassCard className="p-6 border-white/10">
           <h3 className="text-white font-bold mb-4">System Overrides</h3>
           <div className="space-y-4">
              {[
                { id: 'notifications', icon: Bell, label: 'Notifications', desc: 'Global push events' },
                { id: 'alarmSound', icon: Volume2, label: 'Alarm Sound', desc: 'Audible alerts for tasks' },
                { id: 'vibration', icon: Vibrate, label: 'Haptic Feedback', desc: 'Vibration on mobile' },
              ].map((item) => (
                <div key={item.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-800 text-slate-400 rounded-lg">
                      <item.icon size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">{item.label}</p>
                      <p className="text-[10px] text-slate-500">{item.desc}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => toggleSetting(item.id as keyof typeof settings)}
                    className={cn(
                      "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
                      settings[item.id as keyof typeof settings] ? "bg-primary-600" : "bg-slate-800"
                    )}
                  >
                    <span className={cn(
                      "inline-block h-3 w-3 transform rounded-full bg-white transition-transform",
                      settings[item.id as keyof typeof settings] ? "translate-x-5" : "translate-x-1"
                    )} />
                  </button>
                </div>
              ))}
           </div>
        </GlassCard>
      </div>

      {/* Developer Testing Panel */}
      <h2 className="text-xl font-bold text-white pt-4 flex items-center gap-2">
        <Zap size={20} className="text-primary-400" />
        Developer Diagnostics
      </h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <GlassCard className="p-6 border-primary-500/20 bg-primary-500/5 relative z-10">
          <h3 className="text-sm font-black uppercase text-primary-400 tracking-widest mb-6">Immediate Stress Tests</h3>
          <div className="grid grid-cols-2 gap-4">
            <button 
              onClick={() => {
                addLog("Settings: Test Notify clicked");
                testQuickNotification();
              }}
              className="flex flex-col items-center gap-3 p-4 bg-white/5 rounded-2xl hover:bg-white/10 transition-colors border border-white/5 cursor-pointer relative z-20"
            >
              <Bell className="text-primary-400" size={24} />
              <span className="text-xs font-bold text-white">Test Notify</span>
            </button>
            <button 
              onClick={() => {
                addLog(`Settings: ${isAlarmPlaying ? 'Stop' : 'Start'} Alarm clicked`);
                isAlarmPlaying ? handleStopAlarm() : testAlarm();
              }}
              className={cn(
                "flex flex-col items-center gap-3 p-4 rounded-2xl transition-colors border cursor-pointer relative z-20",
                isAlarmPlaying 
                  ? "bg-red-500/20 border-red-500/30 animate-pulse" 
                  : "bg-white/5 border-white/5 hover:bg-white/10"
              )}
            >
              {isAlarmPlaying ? <Square className="text-red-400" size={24} /> : <Play className="text-white" size={24} />}
              <span className="text-xs font-bold text-white">{isAlarmPlaying ? 'Stop Alarm' : 'Test Alarm'}</span>
            </button>
          </div>

          <h3 className="text-[10px] font-black uppercase text-slate-500 tracking-widest mt-8 mb-4">Timed Execution Tests</h3>
          <div className="flex gap-2 relative z-20">
            {[0.16, 1, 2, 5].map(m => (
              <button 
                key={m}
                onClick={() => {
                  addLog(`Settings: Schedule T+${m} clicked`);
                  if (m < 1) {
                     addLog("10s Countdown Started...");
                     setTimeout(() => {
                       sendNotification("10s TEST COMPLETE", { body: "Your timed mission trigger worked perfectly.", tag: 'alarm' });
                     }, 10000);
                  } else {
                    scheduleTestActivity(m);
                  }
                }}
                className="flex-1 p-3 bg-slate-800 hover:bg-slate-700 rounded-xl text-[10px] font-bold text-white border border-white/5 cursor-pointer"
              >
                {m < 1 ? '10 sec' : `T+${m} min`}
              </button>
            ))}
          </div>
        </GlassCard>

        {/* Console Logs */}
        <GlassCard className="flex flex-col h-[320px] bg-black/40 border-white/10 overflow-hidden">
          <div className="p-3 border-b border-white/10 bg-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal size={14} className="text-emerald-400" />
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Real-time Logs</span>
            </div>
            <button onClick={() => addLog('Log cleared')} className="p-1 text-slate-600 hover:text-slate-400">
              <History size={14} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-[10px] sm:text-xs">
            <AnimatePresence initial={false}>
              {logs.map((log, i) => (
                <motion.div 
                  key={log + i}
                  initial={{ opacity: 0, x: -5 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={cn(
                    "p-2 rounded border-l-2",
                    log.includes('FAILED') ? "bg-red-500/10 border-red-500 text-red-200" :
                    log.includes('Permission') ? "bg-blue-500/10 border-blue-500 text-blue-200" :
                    "bg-white/5 border-slate-700 text-slate-300"
                  )}
                >
                  {log}
                </motion.div>
              ))}
            </AnimatePresence>
            {!logs.length && (
              <div className="h-full flex items-center justify-center text-slate-600 italic">
                Awaiting mission events...
              </div>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
