// Provider icons share the executable. Explorer records the original tooltip
// from TrayIconBuilder even when the live usage tooltip changes.
fn is_app_icon(path: &str, tooltip: &str, exe: &str) -> bool {
    tooltip == "OpenTokenUsage" && path.eq_ignore_ascii_case(exe)
}

/// Read Explorer's choice directly so moving the icon in Windows stays effective.
#[tauri::command]
pub fn tray_clock_visibility(visible: Option<bool>) -> Result<bool, String> {
    #[cfg(windows)]
    {
        use winreg::RegKey;
        use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_SET_VALUE};

        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let settings = RegKey::predef(HKEY_CURRENT_USER)
            .open_subkey(r"Control Panel\NotifyIconSettings")
            .map_err(|e| e.to_string())?;
        for name in settings.enum_keys().flatten() {
            let Ok(entry) = settings.open_subkey(&name) else {
                continue;
            };
            let path: String = entry.get_value("ExecutablePath").unwrap_or_default();
            let tooltip: String = entry.get_value("InitialTooltip").unwrap_or_default();
            if !is_app_icon(&path, &tooltip, &exe.to_string_lossy()) {
                continue;
            }
            if let Some(show) = visible {
                settings
                    .open_subkey_with_flags(&name, KEY_READ | KEY_SET_VALUE)
                    .and_then(|key| key.set_value("IsPromoted", &u32::from(show)))
                    .map_err(|e| e.to_string())?;
            }
            return entry
                .get_value::<u32, _>("IsPromoted")
                .map(|value| value != 0)
                .map_err(|e| e.to_string());
        }
    }
    Err("Windows has not registered the app icon".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_matches_the_current_installations_main_icon() {
        let exe = r"C:\Apps\opentokenusage.exe";
        assert!(is_app_icon(&exe.to_uppercase(), "OpenTokenUsage", exe));
        assert!(!is_app_icon(exe, "Codex", exe));
        assert!(!is_app_icon(exe, "", exe));
        assert!(!is_app_icon(
            r"C:\debug\opentokenusage.exe",
            "OpenTokenUsage",
            exe
        ));
    }
}
