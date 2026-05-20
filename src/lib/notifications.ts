export const getNotificationPermissionStatus = () => {
  if (!("Notification" in window)) return 'unsupported';
  return Notification.permission;
};

export const requestNotificationPermission = async () => {
  addLog("Permission request initiated...");
  if (!("Notification" in window)) {
    addLog("FAILED: Browser does not support Notifications.");
    alert("This browser does not support desktop notifications.");
    return false;
  }

  try {
    const permission = await Notification.requestPermission();
    addLog(`Permission result: ${permission}`);
    if (permission === 'denied') {
       alert("Notification permission denied. Please enable them in your browser settings to receive reminders.");
    } else if (permission === 'granted') {
       addLog("SUCCESS: Notifications authorized.");
    }
    return permission === "granted";
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    addLog(`ERROR: ${msg}`);
    console.error("Error requesting notification permission:", error);
    alert(`Could not request notifications: ${msg}`);
    return false;
  }
};

let activeAlarm: HTMLAudioElement | null = null;
let alarmStateSubscribers: ((active: boolean, title?: string) => void)[] = [];

export const stopAlarm = () => {
  if (activeAlarm) {
    activeAlarm.pause();
    activeAlarm.currentTime = 0;
    activeAlarm = null;
    addLog('Alarm stopped manually');
    alarmStateSubscribers.forEach(sub => sub(false));
  }
};

export const subscribeToAlarmState = (callback: (active: boolean, title?: string) => void) => {
  alarmStateSubscribers.push(callback);
  callback(!!activeAlarm);
  return () => {
    const index = alarmStateSubscribers.indexOf(callback);
    if (index > -1) alarmStateSubscribers.splice(index, 1);
  };
};

const logs: string[] = [];
const logSubscribers: ((logs: string[]) => void)[] = [];

export const addLog = (message: string) => {
  const timestamp = new Date().toLocaleTimeString();
  const entry = `[${timestamp}] ${message}`;
  logs.unshift(entry);
  if (logs.length > 50) logs.pop();
  logSubscribers.forEach(sub => sub([...logs]));
};

export const subscribeToLogs = (callback: (logs: string[]) => void) => {
  logSubscribers.push(callback);
  callback([...logs]);
  return () => {
    const index = logSubscribers.indexOf(callback);
    if (index > -1) logSubscribers.splice(index, 1);
  };
};

export const sendNotification = (title: string, options?: NotificationOptions) => {
  const savedSettings = localStorage.getItem('timemint_settings');
  const settings = savedSettings ? JSON.parse(savedSettings) : { notifications: true, alarmSound: true, vibration: true };

  if (Notification.permission === "granted" && settings.notifications) {
    addLog(`Sending notification: ${title}`);
    const notification = new Notification(title, {
      icon: '/vite.svg',
      badge: '/vite.svg',
      ...options
    } as any);

    // Handle vibration for mobile
    if ("vibrate" in navigator && settings.vibration) {
      navigator.vibrate([200, 100, 200]);
    }

    // Handle alarm sound if needed
    if (options?.tag === 'alarm') {
      stopAlarm(); // Stop any current alarm
      
      if (settings.alarmSound) {
        const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
        activeAlarm = audio;
        audio.loop = true;
        audio.play().catch(e => {
          addLog(`Audio play blocked: ${e.message}`);
          console.log("Audio play blocked", e);
        });
      }
      alarmStateSubscribers.forEach(sub => sub(true, title));
    }

    return notification;
  } else {
    if (!settings.notifications) {
      addLog(`Notification blocked: Global notification setting is OFF.`);
    } else {
      addLog(`FAILED: Notification permission not granted for: ${title}`);
    }
  }
  return null;
};
