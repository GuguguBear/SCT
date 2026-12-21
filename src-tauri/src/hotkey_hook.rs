use parking_lot::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::OnceLock;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::AppHandle;

#[derive(Clone, Debug, Default)]
struct Combo {
    ctrl: bool,
    alt: bool,
    shift: bool,
    super_key: bool,
    vk: u16,
}

static APP: OnceLock<AppHandle> = OnceLock::new();
static COMBO: Mutex<Combo> = Mutex::new(Combo {
    ctrl: false,
    alt: false,
    shift: false,
    super_key: false,
    vk: 0,
});
static KEY_DOWN: AtomicBool = AtomicBool::new(false);
static LAST_FIRE_MS: AtomicU64 = AtomicU64::new(0);

pub fn install(app: AppHandle) {
    let _ = APP.set(app);
    #[cfg(windows)]
    windows_hook::install();
}

pub fn set_combo(value: &str) {
    *COMBO.lock() = parse_combo(value);
    KEY_DOWN.store(false, Ordering::SeqCst);
}

pub fn should_fire() -> bool {
    let now = now_ms();
    let previous = LAST_FIRE_MS.load(Ordering::SeqCst);
    if now.saturating_sub(previous) < 350 {
        return false;
    }
    LAST_FIRE_MS.store(now, Ordering::SeqCst);
    true
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|value| value.as_millis() as u64)
        .unwrap_or(0)
}

fn parse_combo(value: &str) -> Combo {
    let mut combo = Combo::default();
    for raw in value.split('+') {
        let token = raw.trim();
        if token.is_empty() {
            continue;
        }
        match token.to_ascii_lowercase().as_str() {
            "ctrl" | "control" | "commandorcontrol" => combo.ctrl = true,
            "alt" | "option" => combo.alt = true,
            "shift" => combo.shift = true,
            "super" | "meta" | "win" | "cmd" | "command" => combo.super_key = true,
            other => combo.vk = key_vk(other),
        }
    }
    combo
}

fn key_vk(token: &str) -> u16 {
    let upper = token.to_ascii_uppercase();
    if upper.len() == 1 {
        let ch = upper.as_bytes()[0];
        if ch.is_ascii_alphanumeric() {
            return ch as u16;
        }
    }
    if let Some(num) = upper.strip_prefix('F') {
        if let Ok(index) = num.parse::<u16>() {
            if (1..=12).contains(&index) {
                return 0x6F + index;
            }
        }
    }
    match upper.as_str() {
        "SPACE" => 0x20,
        "ARROWLEFT" | "LEFT" => 0x25,
        "ARROWUP" | "UP" => 0x26,
        "ARROWRIGHT" | "RIGHT" => 0x27,
        "ARROWDOWN" | "DOWN" => 0x28,
        _ => 0,
    }
}

fn fire_toggle() {
    let Some(app) = APP.get().cloned() else {
        return;
    };
    tauri::async_runtime::spawn(async move {
        let _ = crate::toggle_favorites_menu(&app).await;
    });
}

#[cfg(windows)]
mod windows_hook {
    use super::{fire_toggle, Combo, COMBO, KEY_DOWN};
    use std::sync::atomic::Ordering;

    const WH_KEYBOARD_LL: i32 = 13;
    const WM_KEYDOWN: usize = 0x0100;
    const WM_KEYUP: usize = 0x0101;
    const WM_SYSKEYDOWN: usize = 0x0104;
    const WM_SYSKEYUP: usize = 0x0105;
    const VK_SHIFT: i32 = 0x10;
    const VK_CONTROL: i32 = 0x11;
    const VK_MENU: i32 = 0x12;
    const VK_LWIN: i32 = 0x5B;
    const VK_RWIN: i32 = 0x5C;

    #[repr(C)]
    struct KbdLlHook {
        vk_code: u32,
        scan_code: u32,
        flags: u32,
        time: u32,
        extra: usize,
    }

    #[link(name = "user32")]
    extern "system" {
        fn SetWindowsHookExW(
            id_hook: i32,
            callback: unsafe extern "system" fn(i32, usize, isize) -> isize,
            module: isize,
            thread_id: u32,
        ) -> isize;
        fn CallNextHookEx(hook: isize, code: i32, wparam: usize, lparam: isize) -> isize;
        fn GetAsyncKeyState(vk: i32) -> i16;
    }

    pub fn install() {
        unsafe {
            let _ = SetWindowsHookExW(WH_KEYBOARD_LL, hook_proc, 0, 0);
        }
    }

    unsafe extern "system" fn hook_proc(code: i32, wparam: usize, lparam: isize) -> isize {
        if code >= 0 {
            let info = &*(lparam as *const KbdLlHook);
            let down = wparam == WM_KEYDOWN || wparam == WM_SYSKEYDOWN;
            let up = wparam == WM_KEYUP || wparam == WM_SYSKEYUP;
            let combo = COMBO.lock().clone();
            if combo.vk != 0 && info.vk_code as u16 == combo.vk {
                if down && !KEY_DOWN.swap(true, Ordering::SeqCst) && modifiers_match(&combo) {
                    fire_toggle();
                } else if up {
                    KEY_DOWN.store(false, Ordering::SeqCst);
                }
            }
        }
        CallNextHookEx(0, code, wparam, lparam)
    }

    fn modifiers_match(combo: &Combo) -> bool {
        down(VK_MENU) == combo.alt
            && down(VK_SHIFT) == combo.shift
            && down(VK_CONTROL) == combo.ctrl
            && (down(VK_LWIN) || down(VK_RWIN)) == combo.super_key
    }

    fn down(vk: i32) -> bool {
        unsafe { GetAsyncKeyState(vk) as u16 & 0x8000 != 0 }
    }
}

#[cfg(test)]
mod tests {
    use super::parse_combo;

    #[test]
    fn parses_alt_shift_q() {
        let combo = parse_combo("Alt+Shift+Q");
        assert!(combo.alt && combo.shift && !combo.ctrl && combo.vk == b'Q' as u16);
    }
}
