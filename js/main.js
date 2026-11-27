import WindowManager from './modules/windowManager.js';
import UIIcons from './modules/uiIcons.js';
import { Taskbar } from './modules/taskbar.js';
import StartMenu from './modules/startMenu.js';
import ContextMenu from './modules/contextMenu.js';
import FileSystem from './modules/fileSystem.js';
import Packages from './modules/packages.js';
import UserActivity from './modules/userActivity.js';
import SystemConfig from './modules/systemConfig.js';
import Scaling from './modules/scaling.js';
import Touch from './modules/touch.js';
import DesktopIcons from './modules/desktopIcons.js';
import AppSystem from './modules/appSystem.js';
import Search from './modules/search.js';
import Notifications from './modules/notifications.js';
import Cursor from './modules/cursor.js';
import BackgroundApps from './modules/backgroundApps.js';
import ClipboardManager from './modules/clipboardManager.js';
import VirtualDesktops from './modules/virtualDesktops.js';
import CrashMonitor from './modules/crashMonitor.js';
import Keyboard from './modules/keyboard.js';
import VirtualKeyboard from './modules/virtualKeyboard.js';
import Users from './modules/users.js';
import FSGuard from './modules/fsGuard.js';
import UAC from './modules/uac.js';
import LoginScreen from './modules/loginScreen.js';
import IframeViewportFix from './modules/iframeViewportFix.js';
import IframeHibernation from './modules/iframeHibernation.js';
import Sessions from './modules/sessions.js';
import LockScreen from './modules/lockScreen.js';
import WindowState from './modules/windowState.js';
import NetworkStatus from './modules/networkStatus.js';
import Tray from './modules/tray.js';
import Shortcuts from './modules/shortcuts.js';
import LinkRouter from './modules/linkRouter.js';
import Sounds from './modules/sounds.js';
import CoreStore from './modules/coreStore.js';

// Filesystem access policy: app code may always touch its own AppData,
// anything else requires the 'filesystem' permission (see fsGuard.js).
// Must be wired before any app can run; shell code stays unguarded.
// window._FSGuard is the escape hatch every OS module's asShell() uses to
// shield its writes from app attribution — without it all per-user OS
// saves (config, pins, activity, ...) are denied while an app is focused.
window._FSGuard = FSGuard;
window._Users = Users;
window._UAC = UAC;
window._FileSystem = FileSystem;
window._Sessions = Sessions;
window._Shortcuts = Shortcuts;
// Scaling owns the shell's zoom factor; SystemConfig nudges it when the
// machine-wide display scaling changes.
window._Scaling = Scaling;
// Small shell API for apps that must trigger a session transition (e.g.
// Settings > Accounts > Sign out) without importing the shell modules.
window._Shell = {
    signIn: (id) => Sessions.signIn(id),
    activate: (id) => Sessions.activate(id),
    signOut: (id) => Sessions.signOut(id || Sessions.getActive()),
    activeUser: () => Sessions.getActive(),
    signedIn: () => Sessions.list(),
    lock: () => LockScreen.lock(),
    sleep: () => LockScreen.sleep(),
    restart: () => LockScreen.restart(),
    shutdown: () => LockScreen.shutdown(),
    switchUser: () => LockScreen.switchUser(),
    logout: () => LockScreen.logout()
};
FileSystem.setAccessChecker(FSGuard.check);
// Write policy: reads keep the access checker; mutations additionally need
// elevation for protected zones such as /Program Files (see fsGuard.js).
FileSystem.setWriteChecker(FSGuard.checkWrite);

// The shell is started by the bootstrap in index.html, which loads this
// module from the service worker (the OS core lives in OPFS). DOMContentLoaded
// has already fired by then, so the boot sequence is an explicit entry point
// rather than an event listener.
let storageResetInProgress = false;
export async function boot() {
    window.SystemConfig = SystemConfig;

    // Device connectivity: paints the tray Wi-Fi indicator and gives online
    // features a shared, clean "you're offline" surface. Runs before the
    // shell so the icon is correct from the first paint.
    NetworkStatus.init();

    // Phase 1 — the MACHINE, not a user: filesystem + account store only.
    // The login screen can therefore show the picker immediately; nothing
    // per-user is preloaded. The CHOSEN profile boots in phase 2, after
    // sign-in (see bootShell / activateSession below), the way Windows loads
    // a profile only once you pick it.
    await FileSystem.init();

    // Browser storage can be cleared under a running OS (DevTools → delete
    // everything in OPFS, or "clear site data" from the browser settings).
    // The filesystem notices that its snapshot vanished and refuses to write
    // the old session back; the machine then starts over from the factory
    // defaults — accounts, registry and settings included — instead of just
    // losing the files.
    window.addEventListener('fs-storage-lost', () => {
        if (storageResetInProgress) return;
        storageResetInProgress = true;
        import('./modules/factoryReset.js')
            .then((mod) => mod.default.wipe())
            .catch(() => { /* the fresh in-memory tree still stands */ })
            .then(() => { window.location.reload(); });
    });
    Users.loadAccounts();

    // Mirror the installed OS core (OPFS) into \Windows so the operating
    // system's own files are visible in File Explorer — read-only. This is
    // machine-level work: it happens before anyone signs in.
    try { await CoreStore.init(); } catch (e) { /* the mirror is optional */ }

    // Device display settings (resolution and scaling) are global:
    // read them before the shell exists so the boot / login / lock screens
    // already render at the device's configuration.
    SystemConfig.initGlobal();
    Scaling.init();
    WindowManager.setScale(Scaling.getScale());

    // Concurrent sessions: main owns the shell, so it injects the hooks that
    // Sessions calls to build the shell once and re-point it per profile.
    Sessions.setHooks({ onBoot: bootShell, onActivate: activateSession, onClose: closeSession });

    const desktop = document.getElementById('desktop');
    const taskbar = document.getElementById('taskbar');
    const wallpaper = document.getElementById('wallpaper');
    if (desktop) desktop.style.opacity = '0';
    if (taskbar) taskbar.style.opacity = '0';
    if (wallpaper) wallpaper.style.opacity = '0';

    // Boot animation → user picker → sign-in → profile load → desktop.
    LoginScreen.bootSequence({ onSignIn: (id) => Sessions.signIn(id) });
}

// One-time shell construction for the FIRST profile to sign in: everything
// that builds DOM or global wiring (windows, taskbar, start menu, ...) plus
// the package/app catalog. Later profiles reuse this shell and only run the
// per-user activate() hooks.
let shellPromise = null;
function bootShell() {
    if (!shellPromise) {
        shellPromise = bootShellOnce().catch((err) => {
            // A failed first boot must not leave the shell marked as built:
            // the next sign-in retries it instead of half-initializing.
            shellPromise = null;
            throw err;
        });
    }
    return shellPromise;
}

async function bootShellOnce() {
    Scaling.apply();
    WindowManager.setScale(Scaling.getScale());
    Scaling.setOnScaleChange((newScale) => {
        WindowManager.setScale(newScale);
    });

    // iPhone/iPad Safari iframe letterboxing fix — must be live before the
    // first window with an iframe is created; no-op on other engines.
    IframeViewportFix.init();

    // iOS Safari reloads the whole page when its renderer runs out of memory,
    // so on Apple touch devices a hidden window releases its embedded
    // documents instead of keeping the game engine resident. No-op elsewhere.
    IframeHibernation.init();

    // Concurrent sessions: every window is tagged with the session that
    // created it, and only the foreground session's windows are visible.
    WindowManager.setUserProvider({ getActiveId: () => Sessions.getActive() });

    // Package store + app catalog: machine-wide, run once.
    await Packages.init();
    await AppSystem.init();

    WindowManager.init();
    Taskbar.init();
    Tray.init();
    StartMenu.init();
    ContextMenu.init();
    DesktopIcons.init();
    Shortcuts.init();
    // Hyperlinks inside the OS open in the built-in Browser, never in a host
    // tab outside the desktop.
    LinkRouter.init();
    Touch.init();
    Search.init();
    Notifications.init();
    ClipboardManager.init();
    VirtualDesktops.init();
    CrashMonitor.init();
    VirtualKeyboard.init();
    LockScreen.init();

    // ShellIcons: the system icon library (our shell32.dll) — every app can
    // use these via `import UIIcons from '../modules/uiIcons.js'` or the
    // global `window.ShellIcons` (same object).
    window.ShellIcons = UIIcons;
    window.UIIcons = UIIcons;
    window._modules = { ContextMenu, Cursor, UIIcons, ShellIcons: UIIcons, VirtualDesktops, CrashMonitor, VirtualKeyboard, Sessions, LockScreen };

    WindowManager.setOnFocusChanged((appId) => {
        if (appId) {
            Taskbar.setActiveApp(appId);
            FSGuard.setActiveApp(appId);
        } else {
            Taskbar.clearActiveApp();
            // Desktop has the focus: shell context, no app attribution.
            FSGuard.setActiveApp(null);
        }
    });

    WindowManager.setOnWindowCreated((appId, windowData) => {
        Taskbar.addRunningApp(appId, windowData);
        FSGuard.setActiveApp(appId);
    });

    WindowManager.setOnWindowClosed((appId, windowId) => {
        Taskbar.removeRunningApp(appId, windowId);
    });

    WindowManager.setOnWindowMinimized(() => {
        Taskbar.updateRunningState();
    });

    setupDesktopContextMenu();
    setupTaskbarContextMenu();
    setupWindowTitleBarContextMenu();
    setupScreenshotCapture();
    setupSystemShortcuts();

    // Empty-desktop click clearing is handled by DesktopIcons (it owns the
    // multi-selection set and the marquee suppress flag).

    // Background apps/services: wiring here, per-profile revive in
    // activateSession (concurrent sessions each keep their own headless apps).
    try { await BackgroundApps.init(); } catch (e) { /* never block sign-in */ }
}

// A profile became the foreground session: swap every per-user module onto
// its data and re-apply visibility / wallpaper / taskbar. Runs for the first
// sign-in too (after bootShell built the shell).
async function activateSession(userId) {
    await bootShell();
    WindowState.activate(userId);
    SystemConfig.activate();
    Packages.activate();
    UserActivity.activate();
    Notifications.activate();
    StartMenu.activate();
    DesktopIcons.activate();
    Shortcuts.activate();
    Taskbar.activate();
    VirtualDesktops.activate(userId);
    try { await BackgroundApps.activate(userId); } catch (e) { /* keep the session usable */ }
    Tray.activate(userId);
    WindowManager.applyVisibility();
    Sounds.login();
}

// A session is ending (sign out): close its windows and stop its headless
// apps, leaving the other sessions untouched.
async function closeSession(userId) {
    Sounds.logout();
    try { WindowManager.closeWindowsForUser(userId); } catch (e) { /* noop */ }
    try { await BackgroundApps.stopUser(userId); } catch (e) { /* noop */ }
    try { Tray.closeUser(userId); } catch (e) { /* noop */ }
}

// The service worker is registered by the bootstrap in index.html, before
// this module is ever loaded: it has to install the OS core into OPFS first.
// Nothing to do here.

function setupDesktopContextMenu() {
    const desktop = document.getElementById('desktop');
    desktop.addEventListener('contextmenu', (e) => {
        if (e.target.closest('.app-window') || e.target.closest('.desktop-icon')) return;
        e.preventDefault();
        ContextMenu.show(e.clientX, e.clientY, [
            { label: 'View', icon: UIIcons.action('view'), disabled: true },
            { label: 'Sort by', icon: UIIcons.action('sort'), disabled: true },
            { label: 'Refresh', icon: UIIcons.action('refresh'), action: () => { DesktopIcons.render(); } },
            'separator',
            { label: 'New folder', icon: UIIcons.action('newFolder'), action: () => { DesktopIcons.createNewFolder(); } },
            { label: 'New text file', icon: UIIcons.action('newFile'), action: () => { DesktopIcons.createNewFile(); } },
            { label: 'New shortcut', icon: UIIcons.action('shortcut'), action: () => { Shortcuts.wizard(Users.home(['Desktop'])); } },
            'separator',
            { label: 'Display settings', icon: UIIcons.action('display'), action: () => { Taskbar.openApp('settings', { page: 'system', subPage: 'display' }); } },
            { label: 'Personalize', icon: UIIcons.action('personalize'), action: () => { Taskbar.openApp('settings', { page: 'personalization' }); } }
        ]);
    });
}

function setupTaskbarContextMenu() {
    const taskbar = document.getElementById('taskbar');
    taskbar.addEventListener('contextmenu', (e) => {
        if (e.target.closest('.app-btn')) return;
        e.preventDefault();
        ContextMenu.show(e.clientX, e.clientY, [
            { label: 'Task Manager', icon: UIIcons.action('taskManager'), action: () => { Taskbar.openApp('taskManager'); } },
            'separator',
            { label: 'Taskbar settings', icon: UIIcons.action('taskbarSettings'), action: () => { Taskbar.openApp('settings', { page: 'personalization' }); } }
        ]);
    });
}

function setupWindowTitleBarContextMenu() {
    document.addEventListener('contextmenu', (e) => {
        const header = e.target.closest('.window-header');
        if (!header) return;
        if (e.target.closest('.window-controls')) return;
        e.preventDefault();
        const win = header.closest('.app-window');
        const winId = win.id;
        ContextMenu.show(e.clientX, e.clientY, [
            { label: 'Restore', icon: UIIcons.action('restore'), action: () => WindowManager.toggleMaximize(WindowManager._getWindow(winId)) },
            { label: 'Move', icon: UIIcons.action('move'), disabled: true },
            { label: 'Size', icon: UIIcons.action('size'), disabled: true },
            { label: 'Minimize', icon: UIIcons.action('minimize'), action: () => { WindowManager.setMinimized(winId, true); Taskbar.updateRunningState(); } },
            { label: 'Maximize', icon: UIIcons.action('maximize'), action: () => WindowManager.toggleMaximize(WindowManager._getWindow(winId)) },
            'separator',
            { label: 'Close', icon: UIIcons.action('close'), action: () => WindowManager.closeWindow(winId) }
        ]);
    });
}

function setupSystemShortcuts() {
    // Alt+F4 closes the focused window (through close handlers, so apps
    // can veto on unsaved changes). Note: real desktop browsers reserve
    // Alt+F4 for themselves and may never deliver it — harmless then.
    Keyboard.register('ALT+F4', () => {
        const focused = document.querySelector('.app-window.focused');
        if (!focused) return false;
        WindowManager.requestClose(focused.id);
    }, { system: true, description: 'Close focused window' });
}

function screenshotName() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `Screenshot ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} `
        + `${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}.png`;
}

// Grab one real frame from the screen the user picks in the browser's own
// capture prompt. Nothing is recorded or uploaded; the stream is stopped at once.
async function captureScreenFrame() {
    const media = navigator.mediaDevices;
    if (!media || typeof media.getDisplayMedia !== 'function') throw new Error('unsupported');
    const stream = await media.getDisplayMedia({ video: true, audio: false });
    const video = document.createElement('video');
    try {
        video.muted = true;
        video.playsInline = true;
        video.srcObject = stream;
        await new Promise((resolve, reject) => {
            if (video.readyState >= 2) { resolve(); return; }
            video.onloadedmetadata = resolve;
            video.oncanplay = resolve;
            video.onerror = () => reject(new Error('capture failed'));
        });
        await video.play();
        // Wait for the first presented frame; requestVideoFrameCallback is the
        // reliable way, with a short timer for browsers that lack it.
        await new Promise((resolve) => {
            let done = false;
            const finish = () => { if (!done) { done = true; resolve(); } };
            if (typeof video.requestVideoFrameCallback === 'function') video.requestVideoFrameCallback(finish);
            setTimeout(finish, 400);
        });
        if (!video.videoWidth || !video.videoHeight) throw new Error('capture failed');
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
        return await new Promise((resolve, reject) => {
            canvas.toBlob(b => b ? resolve(b) : reject(new Error('capture failed')), 'image/png');
        });
    } finally {
        try { stream.getTracks().forEach(t => t.stop()); } catch (e) { /* already stopped */ }
        video.srcObject = null;
    }
}

async function takeScreenshot(ownerId) {
    // The prompt can outlive the session that opened it. Report only to that
    // profile, so a filename never appears in somebody else's notifications.
    const notify = (title, message, opts) => {
        const current = Users.getCurrent();
        if (ownerId && (!current || current.id !== ownerId)) return;
        Notifications.info(title, message, opts);
    };
    let blob;
    try {
        blob = await captureScreenFrame();
    } catch (err) {
        // Cancelling the browser's capture picker is not an error.
        if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) return;
        notify('Screenshot unavailable',
            'This browser cannot capture the screen. Use the Snipping Tool instead.',
            { appId: 'system', icon: UIIcons.action('camera', 20) });
        return;
    }
    const fileName = screenshotName();
    // The capture prompt can outlive a session switch: keep writing to the
    // profile that pressed PrintScreen, as shell-owned work.
    const home = Users.homeFor(ownerId);
    const pictures = Users.homeFor(ownerId, ['Pictures']);
    const icon = UIIcons.action('camera', 20);
    let saved = false;
    try {
        if (!FSGuard.asShell(() => FileSystem.itemExists(pictures))()) {
            FSGuard.asShell(() => FileSystem.createFolder(home, 'Pictures'))();
        }
        saved = await FSGuard.asShell(() => FileSystem.writeFileBlob(pictures, fileName, blob, 'png'))();
    } catch (e) { saved = false; }
    if (saved) {
        notify('Screenshot saved', `Pictures/${fileName}`, { appId: 'system', icon, tag: 'screenshot' });
    } else {
        notify('Screenshot failed', 'The picture could not be saved to Pictures.', { appId: 'system', icon, tag: 'screenshot' });
    }
}

function setupScreenshotCapture() {
    Keyboard.register('PRINTSCREEN', (e) => {
        e.preventDefault();
        const owner = Users.getCurrent();
        takeScreenshot(owner ? owner.id : null).catch(() => { /* screenshot is best-effort */ });
    }, { system: true, description: 'Take screenshot' });
}
