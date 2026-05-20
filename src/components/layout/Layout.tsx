import React, { useEffect, useState, useRef } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Navbar } from './Navbar';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { 
  sendNotification, 
  addLog, 
  subscribeToAlarmState, 
  stopAlarm,
  getNotificationPermissionStatus,
  requestNotificationPermission
} from '../../lib/notifications';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, AlertCircle, Volume2, X } from 'lucide-react';

interface Activity {
  id: string;
  name: string;
  start: string;
  notificationsEnabled?: boolean;
}

export const Layout: React.FC = () => {
  const { user, userData, loading } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const sentNotifications = useRef<Set<string>>(new Set());
  const [isAlarmActive, setIsAlarmActive] = useState(false);
  const [activeActivity, setActiveActivity] = useState<string | null>(null);

  useEffect(() => {
    const status = getNotificationPermissionStatus();
    if (status === 'default') {
      requestNotificationPermission();
    }
  }, []);

  useEffect(() => {
    const unsubscribeAlarm = subscribeToAlarmState((active, title) => {
      setIsAlarmActive(active);
      if (active && title) setActiveActivity(title);
    });
    return () => unsubscribeAlarm();
  }, []);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'users', user.uid, 'timetables'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        const latest = snapshot.docs[0].data();
        setActivities(latest.activities || []);
      }
    });

    const interval = setInterval(() => {
      const now = new Date();
      const currentTime = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      
      activities.forEach(activity => {
        if (!activity.notificationsEnabled) return;

        const notificationKey = `${activity.id}-${currentTime}`;
        if (activity.start === currentTime && !sentNotifications.current.has(notificationKey)) {
          sentNotifications.current.add(notificationKey);
          setActiveActivity(activity.name);
          
          sendNotification(`${activity.name} Starts Now!`, {
            body: `It is currently ${activity.start}. Time to begin your scheduled activity.`,
            tag: 'alarm',
            requireInteraction: true
          });
          
          addLog(`Triggered activity notification: ${activity.name}`);
        }
      });

      // Cleanup old keys after 5 minutes to keep it lean
      if (now.getMinutes() % 5 === 0) {
        sentNotifications.current.clear();
      }
    }, 10000); // Check every 10 seconds for precision

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [user, activities]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-slate-950">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="w-16 h-16 bg-primary-600 rounded-2xl flex items-center justify-center text-white">
            <span className="text-2xl font-bold">T</span>
          </div>
          <span className="text-gray-500 font-medium">Loading TimeMint...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" />;
  }

  // Redirect to onboarding if not done
  if (userData && !userData.onboarded && window.location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" />;
  }

  return (
    <div className="min-h-screen bg-surface-950 text-slate-200">
      {/* Immersive background decorative elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-[10%] -left-[10%] w-[500px] h-[500px] rounded-full bg-primary-400/10 blur-[120px]"></div>
        <div className="absolute top-[40%] -right-[5%] w-[400px] h-[400px] rounded-full bg-accent-500/10 blur-[100px]"></div>
      </div>

      <Navbar />
      <main className="lg:pl-64 pt-16 lg:pt-0 pb-24 lg:pb-8 min-h-screen relative z-10">
        <div className="max-w-6xl mx-auto p-6 lg:p-12">
          <Outlet />
        </div>
      </main>

      {/* Fullscreen Alarm Overlay */}
      <AnimatePresence>
        {isAlarmActive && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-6"
          >
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xl animate-pulse" />
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-emerald-600 rounded-[40px] p-10 text-center shadow-2xl shadow-emerald-500/20"
            >
              <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-8 animate-bounce">
                <Bell size={48} className="text-white" />
              </div>
              <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-white/60 mb-2">TimeWindow Mission Trigger</h2>
              <h1 className="text-4xl font-display font-bold text-white mb-4 leading-tight">
                {activeActivity || 'Activity'} Started
              </h1>
              <p className="text-white/80 text-lg mb-10 font-medium tracking-tight">Your scheduled mission sequence is now active.</p>
              
              <div className="flex flex-col gap-4">
                <button 
                  onClick={stopAlarm}
                  className="w-full h-16 bg-white text-emerald-600 rounded-3xl font-black uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-transform shadow-xl"
                >
                  Confirm & Commence
                </button>
                <button 
                  onClick={stopAlarm}
                  className="text-white/60 text-xs font-bold uppercase tracking-widest hover:text-white transition-colors"
                >
                  Snooze 5 Minutes
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
