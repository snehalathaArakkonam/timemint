import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../lib/firebase';
import { collection, query, orderBy, onSnapshot, updateDoc, doc } from 'firebase/firestore';
import { GlassCard } from '../../components/ui/GlassCard';
import { 
  Clock, 
  Edit3, 
  Plus, 
  Trash2, 
  ChevronDown, 
  Save, 
  X,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence, Reorder } from 'motion/react';
import { cn } from '../../lib/utils';
import { TaskModal } from '../../components/ui/TaskModal';
import { 
  requestNotificationPermission, 
  getNotificationPermissionStatus, 
  addLog,
  sendNotification,
  stopAlarm
} from '../../lib/notifications';
import { Bell, Play, Zap, Bug } from 'lucide-react';

interface Activity {
  id: string;
  name: string;
  start: string;
  end: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  notificationsEnabled?: boolean;
}

interface Timetable {
  id: string;
  activities: Activity[];
}

export default function TimetableTable() {
  const { user } = useAuth();
  const [timetable, setTimetable] = useState<Timetable | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<Activity>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPermissionAlertOpen, setIsPermissionAlertOpen] = useState(false);

  useEffect(() => {
    const status = getNotificationPermissionStatus();
    if (status === 'denied' || status === 'default') {
      setIsPermissionAlertOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'users', user.uid, 'timetables'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        const latest = snapshot.docs[0];
        const data = latest.data() as Timetable;
        data.id = latest.id;
        setTimetable(data);
      }
    });

    return () => unsubscribe();
  }, [user]);

  const checkOverlap = (activities: Activity[]) => {
    const sorted = [...activities].sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i].end > sorted[i+1].start) {
        return `Overlap detected: "${sorted[i].name}" ends after "${sorted[i+1].name}" starts.`;
      }
    }
    return null;
  };

  const handleReorder = async (newOrder: Activity[]) => {
    if (!timetable || !user) return;
    setTimetable({ ...timetable, activities: newOrder });
    try {
      await updateDoc(doc(db, 'users', user.uid, 'timetables', timetable.id), {
        activities: newOrder
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (activityId: string) => {
    if (!timetable || !user) return;
    const updated = timetable.activities.filter(a => a.id !== activityId);
    try {
      await updateDoc(doc(db, 'users', user.uid, 'timetables', timetable.id), {
        activities: updated
      });
    } catch (err) {
      console.error(err);
    }
  };

  const startEditing = (activity: Activity) => {
    setEditingId(activity.id);
    setEditValues(activity);
  };

  const saveEdit = async () => {
    if (!timetable || !user || !editingId) return;
    const updated = timetable.activities.map(a => 
      a.id === editingId ? { ...a, ...editValues } as Activity : a
    );
    
    const overlapError = checkOverlap(updated);
    if (overlapError) {
      setError(overlapError);
      setTimeout(() => setError(null), 5000);
      return;
    }

    try {
      await updateDoc(doc(db, 'users', user.uid, 'timetables', timetable.id), {
        activities: updated
      });
      setEditingId(null);
      setError(null);
    } catch (err) {
      console.error(err);
    }
  };

  const toggleNotification = async (activityId: string) => {
    if (!timetable || !user) return;
    const updated = timetable.activities.map(a => 
      a.id === activityId ? { ...a, notificationsEnabled: !a.notificationsEnabled } : a
    );
    try {
      await updateDoc(doc(db, 'users', user.uid, 'timetables', timetable.id), {
        activities: updated
      });
    } catch (err) {
      console.error(err);
    }
  };

  const toggleStatus = async (activityId: string) => {
    if (!timetable || !user) return;
    const updated = timetable.activities.map(a => 
      a.id === activityId ? { ...a, completed: !a.completed } : a
    );
    try {
      await updateDoc(doc(db, 'users', user.uid, 'timetables', timetable.id), {
        activities: updated
      });
    } catch (err) {
      console.error(err);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-500/20 text-red-400';
      case 'medium': return 'bg-amber-500/20 text-amber-400';
      default: return 'bg-emerald-500/20 text-emerald-400';
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Dev Mode Testing Bar */}
      <div className="bg-primary-600/10 border border-primary-500/20 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary-500/20 text-primary-400 rounded-xl">
             <Bug size={18} />
          </div>
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-primary-400">Dev Mode</p>
            <p className="text-[10px] text-slate-500 font-medium tracking-tight">Mission Control Diagnostic Active</p>
          </div>
        </div>

        <div className="flex items-center gap-2 relative z-50">
          <button 
            onClick={() => {
              addLog("Dev: Test Notify clicked");
              sendNotification("Diagnostic Test", { body: "Browser notification payload delivered successfully." });
            }}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-[10px] font-bold text-white flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Bell size={12} />
            Test Notify
          </button>
          <button 
            onClick={() => {
              addLog("Dev: Test Alarm clicked");
              sendNotification("ALARM TRIGGERED", { body: "Emergency mission sequence starting...", tag: 'alarm' });
            }}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-[10px] font-bold text-white flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Zap size={12} />
            Test Alarm
          </button>
          <button 
            onClick={() => {
              addLog("Dev: 10s Trigger clicked");
              addLog("10s Countdown Started...");
              setTimeout(() => {
                sendNotification("10s TEST COMPLETE", { body: "Your timed mission trigger worked perfectly.", tag: 'alarm' });
              }, 10000);
            }}
            className="px-4 py-2 bg-primary-600 text-white rounded-xl text-[10px] font-black uppercase tracking-tighter hover:scale-105 transition-all shadow-lg shadow-primary-600/20 cursor-pointer"
          >
            Launch 10s Trigger
          </button>
        </div>
      </div>

      <header className="sticky top-0 z-10 bg-slate-950/80 backdrop-blur-md py-6 flex items-center justify-between border-b border-white/5 mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white tracking-tight">TimeMint <span className="text-primary-400">Routine</span></h1>
          <p className="text-slate-400 text-sm">Design Your Perfect Day.</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden md:flex flex-col items-end">
            <p className="text-[10px] font-black uppercase text-slate-500 tracking-tighter">Daily Progress</p>
            <p className="text-lg font-bold text-white">
              {timetable ? Math.round((timetable.activities.filter(a => a.completed).length / (timetable.activities.length || 1)) * 100) : 0}%
            </p>
          </div>
          <button 
            onClick={() => setIsTaskModalOpen(true)}
            className="w-12 h-12 bg-primary-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-primary-600/20 hover:scale-105 transition-transform"
          >
            <Plus size={24} />
          </button>
        </div>
      </header>
      
      <AnimatePresence>
        {isPermissionAlertOpen && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="mb-6 overflow-hidden"
          >
            <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/20 text-amber-500 rounded-lg">
                  <AlertCircle size={20} />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Notifications are Restricted</p>
                  <p className="text-xs text-slate-400">Enable them to receive your scheduled routine reminders.</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={async () => {
                    addLog("Alert: Enable clicked");
                    const granted = await requestNotificationPermission();
                    if (granted) {
                      addLog("Alert permission granted");
                      setIsPermissionAlertOpen(false);
                      alert("Notifications Enabled Successfully!");
                    } else {
                      addLog("Alert permission denied or failed");
                    }
                  }}
                  className="px-4 py-2 bg-amber-500 text-black text-xs font-black uppercase rounded-xl hover:bg-amber-400 transition-colors cursor-pointer relative z-50 shadow-lg"
                >
                  Enable
                </button>
                <button onClick={() => setIsPermissionAlertOpen(false)} className="p-2 text-slate-500 hover:text-white">
                  <X size={18} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <motion.div 
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 text-red-400 text-sm overflow-hidden"
        >
          <AlertCircle size={20} />
          {error}
        </motion.div>
      )}

      <GlassCard className="overflow-hidden border-white/10 shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-white/5 border-b border-white/10">
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Time Window</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Mission Activity</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Notification</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Status</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">Actions</th>
              </tr>
            </thead>
            <Reorder.Group axis="y" values={timetable?.activities || []} onReorder={handleReorder} as="tbody" className="divide-y divide-white/5">
                <AnimatePresence mode="popLayout">
                  {timetable?.activities.map((activity) => (
                    <Reorder.Item 
                      key={activity.id} 
                      value={activity}
                      as="tr"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className={cn(
                        "hover:bg-white/[0.03] transition-colors group cursor-grab active:cursor-grabbing",
                        editingId === activity.id && "bg-primary-400/5",
                        activity.completed && "opacity-60"
                      )}
                    >
                      <td className="px-6 py-4">
                      {editingId === activity.id ? (
                        <div className="flex items-center gap-2">
                          <input 
                            type="time" 
                            className="bg-slate-800 border-none rounded-lg text-xs px-2 py-1 text-white outline-none ring-1 ring-white/10 focus:ring-primary-400"
                            value={editValues.start}
                            onChange={e => setEditValues({ ...editValues, start: e.target.value })}
                          />
                          <span className="text-slate-500">→</span>
                          <input 
                            type="time" 
                            className="bg-slate-800 border-none rounded-lg text-xs px-2 py-1 text-white outline-none ring-1 ring-white/10 focus:ring-primary-400"
                            value={editValues.end}
                            onChange={e => setEditValues({ ...editValues, end: e.target.value })}
                          />
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "p-2 rounded-lg text-white",
                            activity.completed ? "bg-slate-800" : "bg-primary-600/20 text-primary-400"
                          )}>
                            <Clock size={14} />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-white uppercase tracking-tight">{activity.start} - {activity.end}</p>
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {editingId === activity.id ? (
                        <div className="space-y-2">
                          <input 
                            type="text" 
                            className="w-full bg-slate-800 border-none rounded-lg text-sm px-3 py-1.5 text-white outline-none ring-1 ring-white/10 focus:ring-primary-400"
                            value={editValues.name}
                            onChange={e => setEditValues({ ...editValues, name: e.target.value })}
                          />
                          <div className="flex gap-2">
                            <span className="text-[10px] text-slate-500 uppercase font-black">Priority:</span>
                             {(['low', 'medium', 'high'] as const).map(p => (
                               <button 
                                key={p}
                                type="button"
                                onClick={() => setEditValues({ ...editValues, priority: p })}
                                className={cn(
                                  "text-[10px] px-2 py-0.5 rounded-full uppercase font-bold",
                                  editValues.priority === p ? getPriorityColor(p) : "bg-white/5 text-slate-500"
                                )}
                               >
                                 {p}
                               </button>
                             ))}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <p className={cn(
                            "text-sm font-semibold transition-all",
                            activity.completed ? "text-slate-500 line-through" : "text-slate-100"
                          )}>
                            {activity.name}
                          </p>
                          <span className={cn(
                            "text-[9px] uppercase font-black tracking-widest",
                            activity.completed ? "text-slate-600" : "text-primary-500"
                          )}>
                            {activity.category}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                       <button
                        onClick={() => toggleNotification(activity.id)}
                        className={cn(
                          "relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none ring-2 ring-white/5",
                          activity.notificationsEnabled ? "bg-primary-600" : "bg-slate-800"
                        )}
                       >
                         <span
                          className={cn(
                            "inline-block h-3 w-3 transform rounded-full bg-white transition-transform",
                            activity.notificationsEnabled ? "translate-x-5" : "translate-x-1"
                          )}
                         />
                       </button>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => toggleStatus(activity.id)}
                        className={cn(
                          "relative px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-tighter transition-all ring-1 flex items-center justify-center gap-2 overflow-hidden",
                          activity.completed 
                            ? "bg-emerald-500/10 text-emerald-400 ring-emerald-500/30" 
                            : "bg-white/5 text-slate-400 ring-white/10 hover:bg-white/10"
                        )}
                      >
                        <AnimatePresence mode="wait">
                          {activity.completed ? (
                            <motion.span
                              key="completed"
                              initial={{ y: 20, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              exit={{ y: -20, opacity: 0 }}
                              className="flex items-center gap-1.5"
                            >
                              <CheckCircle2 size={12} className="text-emerald-400" />
                              Done
                            </motion.span>
                          ) : (
                            <motion.span
                              key="pending"
                              initial={{ y: 20, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              exit={{ y: -20, opacity: 0 }}
                            >
                              Pending
                            </motion.span>
                          )}
                        </AnimatePresence>

                        {activity.completed && (
                          <motion.div
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1.5, opacity: 0 }}
                            transition={{ duration: 0.5 }}
                            className="absolute inset-0 bg-emerald-500/20 rounded-full"
                          />
                        )}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {editingId === activity.id ? (
                          <>
                            <button onClick={saveEdit} className="p-2 text-emerald-400 hover:bg-emerald-400/10 rounded-lg transition-colors">
                              <Save size={18} />
                            </button>
                            <button onClick={() => setEditingId(null)} className="p-2 text-slate-400 hover:bg-slate-400/10 rounded-lg transition-colors">
                              <X size={18} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button 
                              onClick={() => startEditing(activity)}
                              className="p-2 text-slate-500 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                            >
                              <Edit3 size={18} />
                            </button>
                            <button 
                              onClick={() => handleDelete(activity.id)}
                              className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-400/5 rounded-lg transition-colors"
                            >
                              <Trash2 size={18} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </Reorder.Item>
                ))}
              </AnimatePresence>
            </Reorder.Group>
          </table>
        </div>
        
        {!timetable?.activities.length && (
          <div className="py-32 flex flex-col items-center text-center">
            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6 text-slate-700">
               <AlertCircle size={40} />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">No active missions</h3>
            <p className="text-slate-500 max-w-xs text-sm">Your time management matrix is clear. Add an activity or use AI assistant to build your day.</p>
          </div>
        )}
      </GlassCard>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8">
        <div className="p-6 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-white/5 rounded-3xl">
          <p className="text-[10px] font-black uppercase text-indigo-400 tracking-widest mb-2">Focus Mode</p>
          <h4 className="text-white font-bold text-lg">Pomodoro Sprints</h4>
          <p className="text-slate-400 text-xs mt-1">Boost productivity with 25-minute concentrated work sessions.</p>
        </div>
        <div className="p-6 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-white/5 rounded-3xl">
          <p className="text-[10px] font-black uppercase text-emerald-400 tracking-widest mb-2">Health Matrix</p>
          <h4 className="text-white font-bold text-lg">Balance Status</h4>
          <p className="text-slate-400 text-xs mt-1">You have scheduled enough breaks to maintain peak mental state.</p>
        </div>
        <div className="p-6 bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-white/5 rounded-3xl">
          <p className="text-[10px] font-black uppercase text-amber-400 tracking-widest mb-2">Smart Suggestion</p>
          <h4 className="text-white font-bold text-lg">Hydration Check</h4>
          <p className="text-slate-400 text-xs mt-1">Don't forget to add water breaks every 2 hours in your matrix.</p>
        </div>
      </div>

      <TaskModal 
        isOpen={isTaskModalOpen} 
        onClose={() => setIsTaskModalOpen(false)} 
        timetableId={timetable?.id}
        activities={timetable?.activities}
      />
    </div>
  );
}
